-- Scadenza dei regali: un anno per le lezioni, fino alla fine dell'evento per un posto (migrazione 0027). Si incolla nell'SQL Editor di Supabase e si preme Run. Si può rilanciare senza danni.
-- Poi si incolla 2y-controllo-regali-scadenza.sql.

-- Prima la scadenza era sempre di un anno: un evento tra più di un anno avrebbe avuto il regalo scaduto prima dell'evento.
create or replace function public.crea_regalo(
  p_studio text,
  p_tipo text,
  p_crediti integer,
  p_evento uuid,
  p_persona uuid,
  p_per_nome text,
  p_da_nome text,
  p_messaggio text,
  p_gia_accreditato boolean default false
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_oggi date := (now() at time zone 'Europe/Rome')::date;
  v_da text := left(trim(coalesce(p_da_nome, '')), 40);
  v_per text := nullif(left(trim(coalesce(p_per_nome, '')), 40), '');
  v_msg text := nullif(left(trim(coalesce(p_messaggio, '')), 140), '');
  v_titolo text;
  v_crediti integer := 0;
  v_ev public.events;
  v_p public.people;
  v_alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_codice text;
  v_bytes bytea;
  i integer;
  v_prove integer := 0;
  v_scade date := (now() at time zone 'Europe/Rome')::date + 1;
begin
  if auth.uid() is null or p_studio not in ('tribu', 'pozzo') or not public.e_staff(p_studio) then raise exception 'non_permesso'; end if;
  if length(v_da) < 1 then raise exception 'da'; end if;
  if p_persona is not null then
    select * into v_p from public.people where id = p_persona and studio_id = p_studio;
    if not found then raise exception 'persona'; end if;
    if v_per is null then v_per := left(v_p.nome, 40); end if;
  end if;
  if p_tipo = 'lezioni' then
    if p_crediti is null or p_crediti < 1 or p_crediti > 20 then raise exception 'crediti'; end if;
    v_crediti := p_crediti;
    v_scade := v_oggi + interval '1 year';
    v_titolo := case when p_crediti = 1 then 'Una lezione' else p_crediti || ' lezioni' end;
  elsif p_tipo = 'evento' then
    select * into v_ev from public.events where id = p_evento;
    if not found or v_ev.tipo = 'percorso' or v_ev.da < v_oggi or (v_ev.solo_studio is not null and v_ev.solo_studio <> p_studio) then raise exception 'evento'; end if;
    v_titolo := left(v_ev.titolo, 120);
    v_scade := coalesce(v_ev.a, v_ev.da);   -- il regalo vale per quell'evento: finisce quando finisce l'evento, non prima
  else
    raise exception 'tipo';
  end if;

  loop
    v_bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    v_codice := case p_studio when 'tribu' then 'TRI' else 'POZ' end || '-';
    for i in 0..5 loop
      v_codice := v_codice || substr(v_alfabeto, (get_byte(v_bytes, i) % 31) + 1, 1);
      if i = 2 then v_codice := v_codice || '-'; end if;
    end loop;
    begin
      insert into public.gifts (studio_id, codice, tipo, titolo, crediti, event_id, person_id, da_nome, per_nome, messaggio, gia_accreditato, scade_il, creato_da)
      values (p_studio, v_codice, p_tipo, v_titolo, v_crediti, case when p_tipo = 'evento' then p_evento end, p_persona, v_da, v_per, v_msg,
              coalesce(p_gia_accreditato, false) and p_tipo = 'lezioni', v_scade, auth.uid());
      return v_codice;
    exception when unique_violation then
      v_prove := v_prove + 1;
      if v_prove > 8 then raise exception 'codice'; end if;
    end;
  end loop;
end
$$;


-- I regali a eventi già dati: la scadenza diventa l'ultimo giorno dell'evento (se è già passato non si tocca).
update public.gifts g set scade_il = coalesce(e.a, e.da)
from public.events e
where g.event_id = e.id and g.tipo = 'evento' and g.stato = 'attivo' and coalesce(e.a, e.da) >= (now() at time zone 'Europe/Rome')::date;

revoke execute on function public.crea_regalo(text, text, integer, uuid, uuid, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.crea_regalo(text, text, integer, uuid, uuid, text, text, text, boolean) to authenticated;
