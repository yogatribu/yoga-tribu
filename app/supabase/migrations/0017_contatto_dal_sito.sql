-- Il modulo di contatto del sito pubblico manda i messaggi in Interessati.
-- Si incolla nell'SQL Editor di Supabase DOPO la migrazione 0016.
--
-- Il sito è pubblico, quindi chiunque può chiamare questa funzione: per questo fa solo una cosa (aggiungere un contatto o una nota),
-- controlla tutto quello che riceve e non restituisce mai dati. Nessuna tabella viene aperta a chi non è entrato.
-- Controlli: campo trappola per i robot, lunghezze e formati, massimo 20 messaggi nuovi all'ora per studio,
-- e chi scrive due volte non crea un doppione ma aggiunge una nota al contatto che c'è già.

create or replace function public.contatto_dal_sito(
  p_studio text,
  p_nome text,
  p_telefono text,
  p_email text,
  p_cerca text,
  p_messaggio text,
  p_trappola text default ''
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_nome text := left(trim(coalesce(p_nome, '')), 80);
  v_tel text := regexp_replace(coalesce(p_telefono, ''), '[^0-9+]', '', 'g');
  v_cifre text := regexp_replace(coalesce(p_telefono, ''), '[^0-9]', '', 'g');
  v_email text := lower(left(trim(coalesce(p_email, '')), 120));
  v_cerca text := nullif(left(trim(coalesce(p_cerca, '')), 60), '');
  v_msg text := nullif(left(trim(coalesce(p_messaggio, '')), 1000), '');
  v_nota text;
  v_oggi date := (now() at time zone 'Europe/Rome')::date;
  v_id uuid;
begin
  -- Un robot compila anche il campo nascosto: finge che sia andata bene e non salva nulla.
  if trim(coalesce(p_trappola, '')) <> '' then return 'ok'; end if;

  if p_studio not in ('tribu', 'pozzo') then return 'errore'; end if;
  if length(v_nome) < 2 then return 'nome'; end if;
  if v_tel <> '' and (length(v_cifre) < 6 or length(v_cifre) > 15) then return 'telefono'; end if;
  if v_email <> '' and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then return 'email'; end if;
  if v_tel = '' and v_email = '' then return 'recapito'; end if;

  v_nota := nullif(concat_ws(E'\n', v_msg, case when v_email <> '' then 'Email: ' || v_email end), '');

  -- Ha già scritto? Si riconosce dal telefono (ultime 9 cifre) o dall'email.
  select l.id into v_id from public.leads l
  where l.studio_id = p_studio
    and (
      (v_cifre <> '' and length(v_cifre) >= 6 and right(regexp_replace(coalesce(l.telefono, ''), '[^0-9]', '', 'g'), 9) = right(v_cifre, 9))
      or (v_email <> '' and position(v_email in lower(coalesce(l.nota, ''))) > 0)
    )
  order by l.creato_il desc limit 1;

  if v_id is not null then
    -- Stesso contatto che riscrive entro 10 minuti: non si aggiunge altro (evita raffiche).
    if exists (select 1 from public.lead_events e where e.lead_id = v_id and e.tipo = 'nota' and e.testo like 'Ha riscritto dal sito%' and e.creato_il > now() - interval '10 minutes') then
      return 'ok';
    end if;
    insert into public.lead_events (lead_id, studio_id, tipo, testo)
    values (v_id, p_studio, 'nota', 'Ha riscritto dal sito' || coalesce(': ' || v_msg, '.'));
    -- Se l'avevamo chiuso torna tra gli interessati, e in ogni caso c'è da rispondere oggi.
    update public.leads set
      fase = case when fase = 'non_prosegue' then 'interessato'::public.fase_contatto else fase end,
      motivo_chiusura = case when fase = 'non_prosegue' then null else motivo_chiusura end,
      richiamo_il = case when fase = 'iscritto' then richiamo_il else v_oggi end
    where id = v_id;
    return 'ok';
  end if;

  if (select count(*) from public.leads where studio_id = p_studio and fonte = 'Sito' and creato_il > now() - interval '1 hour') >= 20 then
    return 'troppi';
  end if;

  insert into public.leads (studio_id, nome, telefono, fonte, cerca, nota, richiamo_il)
  values (p_studio, v_nome, nullif(v_tel, ''), 'Sito', v_cerca, v_nota, v_oggi)
  returning id into v_id;

  insert into public.lead_events (lead_id, studio_id, tipo, testo)
  values (v_id, p_studio, 'nota', 'Primo contatto dal sito');

  return 'ok';
end
$$;

-- Unica funzione aperta a chi non è entrato (apposta): il modulo del sito.
revoke execute on function public.contatto_dal_sito(text, text, text, text, text, text, text) from public, authenticated;
grant execute on function public.contatto_dal_sito(text, text, text, text, text, text, text) to anon;
