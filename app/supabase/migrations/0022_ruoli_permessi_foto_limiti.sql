-- Gruppo 1 del controllo completo (docs/controllo-completo.md): ruoli, permessi fini, foto per studio, modulo del sito, limiti dell'assistente.
-- Si incolla nell'SQL Editor di Supabase DOPO la migrazione 0021. Si può rilanciare senza danni.
--
-- Cosa cambia:
-- 1. (problema 1) I ruoli non si scrivono più dall'app: li assegnano solo i trigger (dall'elenco degli insegnanti e da accessi_extra).
--    Un responsabile che non è il titolare non può nemmeno cambiare l'email o l'attivo di una riga "Responsabile".
-- 2. (problema 10) Percorsi solo ai responsabili e a chi ha fa_percorsi; il percorso resta sempre dello studio che lo crea;
--    iscrizioni agli eventi cancellabili solo dai responsabili; crediti illimitati solo dai responsabili; planner scritto solo dai responsabili.
-- 3. (problema 12) Foto degli eventi: ogni responsabile tocca solo la cartella del proprio studio, e può leggerla (serve a cancellarla davvero).
-- 4. (problema 11) Modulo di contatto del sito: limite per indirizzo (5 all'ora, 15 al giorno), limite per studio solo come freno di emergenza.
-- 5. (problema 21) Assistente: un uso chiuso non si riapre, e nessuno legge gli identificativi degli usi in corso.

-- ======================================================================
-- 1. Ruoli: nessuna scrittura diretta su memberships
-- ======================================================================

drop policy if exists memberships_responsabile_inserimento on public.memberships;
drop policy if exists memberships_responsabile_modifica on public.memberships;
revoke insert, update, delete on public.memberships from authenticated;

-- Solo il titolare accende o spegne "Responsabile", e solo lui cambia email o "attivo" di chi lo è.
-- Dal SQL Editor (nessun utente collegato) si può sempre.
create or replace function public.solo_titolare_cambia_responsabili() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return new; end if;
  if public.ruolo_in(new.studio_id) is distinct from 'gestione' then
    if (tg_op = 'INSERT' and new.responsabile)
       or (tg_op = 'UPDATE' and (
         new.responsabile is distinct from old.responsabile
         or (old.responsabile and (
           lower(trim(coalesce(new.email, ''))) is distinct from lower(trim(coalesce(old.email, '')))
           or new.attivo is distinct from old.attivo
           or new.studio_id is distinct from old.studio_id
         ))
       )) then
      raise exception 'Solo il titolare può cambiare i responsabili';
    end if;
  end if;
  return new;
end
$$;
revoke execute on function public.solo_titolare_cambia_responsabili() from public, anon, authenticated;

-- ======================================================================
-- 2. Permessi fini
-- ======================================================================

-- Chi può gestire i percorsi di uno studio: i responsabili e l'insegnante segnata con fa_percorsi (oggi Sara).
create or replace function public.puo_percorsi(p_studio text) returns boolean
language sql stable security definer set search_path = ''
as $$ select public.e_responsabile(p_studio) or public.e_insegnante_percorsi(p_studio) $$;
revoke execute on function public.puo_percorsi(text) from public, anon;
grant execute on function public.puo_percorsi(text) to authenticated;

-- Eventi: li crea e li modifica chi è responsabile dello studio di origine; i percorsi anche chi ha fa_percorsi.
-- Un percorso resta sempre solo dello studio che lo crea (mai visibile all'altro studio).
drop policy if exists events_inserimento on public.events;
create policy events_inserimento on public.events for insert to authenticated with check (
  creato_da = auth.uid()
  and (public.e_responsabile(studio_origine) or (tipo = 'percorso' and public.e_insegnante_percorsi(studio_origine)))
  and (solo_studio is null or solo_studio = studio_origine)
  and (tipo <> 'percorso' or solo_studio = studio_origine)
);
drop policy if exists events_modifica on public.events;
create policy events_modifica on public.events for update to authenticated
  using (public.e_responsabile(studio_origine) or (tipo = 'percorso' and public.e_insegnante_percorsi(studio_origine)))
  with check (
    (public.e_responsabile(studio_origine) or (tipo = 'percorso' and public.e_insegnante_percorsi(studio_origine)))
    and (solo_studio is null or solo_studio = studio_origine)
    and (tipo <> 'percorso' or solo_studio = studio_origine)
  );
drop policy if exists events_eliminazione on public.events;
create policy events_eliminazione on public.events for delete to authenticated
  using (public.e_responsabile(studio_origine) or (tipo = 'percorso' and public.e_insegnante_percorsi(studio_origine)));

-- Iscrizioni: agli eventi normali le inserisce e le cambia lo staff, le cancellano solo i responsabili.
-- Ai percorsi (dati legati alla gravidanza) lavora solo chi gestisce i percorsi.
drop policy if exists registrations_inserimento on public.event_registrations;
create policy registrations_inserimento on public.event_registrations for insert to authenticated with check (
  public.e_staff(studio_id) and creato_da = auth.uid()
  and exists (select 1 from public.events e where e.id = event_id
              and ((e.solo_studio is null) or (e.solo_studio = event_registrations.studio_id)))
  and (person_id is null or exists (select 1 from public.people p where p.id = person_id and p.studio_id = event_registrations.studio_id))
  and (not public.evento_e_percorso(event_id) or public.puo_percorsi(studio_id))
);
drop policy if exists registrations_modifica on public.event_registrations;
create policy registrations_modifica on public.event_registrations for update to authenticated
  using (public.e_staff(studio_id) and (not public.evento_e_percorso(event_id) or public.puo_percorsi(studio_id)))
  with check (public.e_staff(studio_id) and (not public.evento_e_percorso(event_id) or public.puo_percorsi(studio_id)));
drop policy if exists registrations_eliminazione on public.event_registrations;
create policy registrations_eliminazione on public.event_registrations for delete to authenticated
  using (public.e_responsabile(studio_id) or (public.evento_e_percorso(event_id) and public.puo_percorsi(studio_id)));

-- Crediti illimitati: li accende o spegne solo un responsabile (lo schermo lo nasconde già, qui lo impone il database).
create or replace function public.solo_responsabile_cambia_illimitati() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return new; end if;
  if (tg_op = 'INSERT' and new.crediti_illimitati)
     or (tg_op = 'UPDATE' and new.crediti_illimitati is distinct from old.crediti_illimitati) then
    if not public.e_responsabile(new.studio_id) then
      raise exception 'Solo un responsabile può cambiare i crediti illimitati';
    end if;
  end if;
  return new;
end
$$;
revoke execute on function public.solo_responsabile_cambia_illimitati() from public, anon, authenticated;
drop trigger if exists persone_solo_responsabile_illimitati on public.people;
create trigger persone_solo_responsabile_illimitati before insert or update on public.people
for each row execute function public.solo_responsabile_cambia_illimitati();

-- Planner dei contenuti: lo usano solo i responsabili (la schermata è già solo loro). Lo staff lo può ancora leggere.
drop policy if exists posts_inserimento on public.content_posts;
create policy posts_inserimento on public.content_posts for insert to authenticated with check (public.e_responsabile(studio_id));
drop policy if exists posts_modifica on public.content_posts;
create policy posts_modifica on public.content_posts for update to authenticated
  using (public.e_responsabile(studio_id)) with check (public.e_responsabile(studio_id));

-- ======================================================================
-- 3. Foto degli eventi: una cartella per studio
-- ======================================================================
-- Le foto stanno in "<studio>/<nome>.webp". Un responsabile tocca solo la cartella del proprio studio.
-- La lettura per i responsabili serve a cancellare davvero: senza, il file resterebbe e la foto pubblica al suo indirizzo.

drop policy if exists eventi_foto_inserimento on storage.objects;
drop policy if exists eventi_foto_modifica on storage.objects;
drop policy if exists eventi_foto_eliminazione on storage.objects;
drop policy if exists eventi_foto_lettura on storage.objects;

create policy eventi_foto_lettura on storage.objects for select to authenticated
  using (bucket_id = 'eventi' and (storage.foldername(name))[1] in ('tribu', 'pozzo') and public.e_responsabile((storage.foldername(name))[1]));
create policy eventi_foto_inserimento on storage.objects for insert to authenticated
  with check (bucket_id = 'eventi' and (storage.foldername(name))[1] in ('tribu', 'pozzo') and public.e_responsabile((storage.foldername(name))[1]));
create policy eventi_foto_modifica on storage.objects for update to authenticated
  using (bucket_id = 'eventi' and (storage.foldername(name))[1] in ('tribu', 'pozzo') and public.e_responsabile((storage.foldername(name))[1]))
  with check (bucket_id = 'eventi' and (storage.foldername(name))[1] in ('tribu', 'pozzo') and public.e_responsabile((storage.foldername(name))[1]));
create policy eventi_foto_eliminazione on storage.objects for delete to authenticated
  using (bucket_id = 'eventi' and (storage.foldername(name))[1] in ('tribu', 'pozzo') and public.e_responsabile((storage.foldername(name))[1]));

-- ======================================================================
-- 4. Modulo di contatto del sito: limite per indirizzo
-- ======================================================================
-- Si conserva solo un'impronta dell'indirizzo (non l'indirizzo), cambia ogni giorno e si cancella dopo due giorni.
-- L'indirizzo lo dà il servizio che sta davanti al database (intestazione cf-connecting-ip, poi x-real-ip, poi x-forwarded-for).
-- Senza indirizzo (per esempio dal SQL Editor) il limite per indirizzo non si applica.

create table if not exists public.contatti_sito_tentativi (
  id bigint generated always as identity primary key,
  impronta text not null,
  creato_il timestamptz not null default now()
);
create index if not exists contatti_sito_tentativi_idx on public.contatti_sito_tentativi (impronta, creato_il);
alter table public.contatti_sito_tentativi enable row level security;
revoke all on public.contatti_sito_tentativi from anon, authenticated;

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
  v_ip text;
  v_imp text;
begin
  -- Un robot compila anche il campo nascosto: finge che sia andata bene e non salva nulla.
  if trim(coalesce(p_trappola, '')) <> '' then return 'ok'; end if;

  if p_studio not in ('tribu', 'pozzo') then return 'errore'; end if;
  if length(v_nome) < 2 then return 'nome'; end if;
  if v_tel <> '' and (length(v_cifre) < 6 or length(v_cifre) > 15) then return 'telefono'; end if;
  if v_email <> '' and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then return 'email'; end if;
  if v_tel = '' and v_email = '' then return 'recapito'; end if;

  -- Limite per indirizzo: 5 invii all'ora e 15 al giorno.
  begin
    v_ip := coalesce(
      nullif(trim(current_setting('request.headers', true)::json ->> 'cf-connecting-ip'), ''),
      nullif(trim(current_setting('request.headers', true)::json ->> 'x-real-ip'), ''),
      nullif(trim(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1)), '')
    );
  exception when others then
    v_ip := null;
  end;
  if v_ip is not null then
    v_imp := encode(sha256(convert_to(v_ip || '|' || v_oggi::text, 'UTF8')), 'hex');
    delete from public.contatti_sito_tentativi where creato_il < now() - interval '2 days';
    if (select count(*) from public.contatti_sito_tentativi where impronta = v_imp and creato_il > now() - interval '1 hour') >= 5
       or (select count(*) from public.contatti_sito_tentativi where impronta = v_imp and creato_il > now() - interval '1 day') >= 15 then
      return 'troppi';
    end if;
    insert into public.contatti_sito_tentativi (impronta) values (v_imp);
  end if;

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
    -- Stesso contatto che riscrive entro un'ora: non si aggiunge altro (evita raffiche).
    if exists (select 1 from public.lead_events e where e.lead_id = v_id and e.tipo = 'nota' and e.testo like 'Ha riscritto dal sito%' and e.creato_il > now() - interval '1 hour') then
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

  -- Freno di emergenza per studio (se qualcuno aggira il limite per indirizzo): 60 contatti nuovi all'ora.
  if (select count(*) from public.leads where studio_id = p_studio and fonte = 'Sito' and creato_il > now() - interval '1 hour') >= 60 then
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

revoke execute on function public.contatto_dal_sito(text, text, text, text, text, text, text) from public, authenticated;
grant execute on function public.contatto_dal_sito(text, text, text, text, text, text, text) to anon;

-- ======================================================================
-- 5. Assistente: i limiti non si aggirano
-- ======================================================================

alter table public.assistant_usage add column if not exists chiuso boolean not null default false;

-- Nessuno legge gli usi dall'app: l'identificativo di un uso in corso lo conosce solo la funzione che l'ha prenotato.
-- I numeri del giorno restano disponibili con ass_limiti_oggi; il registro completo si guarda dal pannello di Supabase.
drop policy if exists usage_lettura on public.assistant_usage;
revoke select on public.assistant_usage from authenticated;

-- Un uso si chiude una volta sola: dopo, i numeri non si cambiano più.
create or replace function public.ass_chiudi_uso(p_id uuid, p_in int, p_out int) returns void
language sql security definer set search_path = ''
as $$
  update public.assistant_usage set token_in = greatest(coalesce(p_in, 0), 0), token_out = greatest(coalesce(p_out, 0), 0), chiuso = true
  where id = p_id and user_id = auth.uid() and not chiuso
$$;

-- Si restituisce solo un uso ancora aperto (la chiamata al servizio non è mai partita).
create or replace function public.ass_rilascia(p_id uuid) returns void
language sql security definer set search_path = ''
as $$
  delete from public.assistant_usage where id = p_id and user_id = auth.uid() and not chiuso and token_in = 0 and token_out = 0
$$;

revoke execute on function public.ass_chiudi_uso(uuid, int, int), public.ass_rilascia(uuid) from public, anon;
grant execute on function public.ass_chiudi_uso(uuid, int, int), public.ass_rilascia(uuid) to authenticated;
