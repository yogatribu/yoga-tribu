-- Regali automatici: chi è nato (o si è iscritto) il 29 febbraio riceve il regalo il 28 febbraio negli anni non bisestili.
-- Si incolla nell'SQL Editor di Supabase DOPO la migrazione 0023. Si può rilanciare senza danni.
--
-- Problema 27 del controllo completo. Come prima: un omaggio per ricorrenza e per anno, niente a chi ha i crediti illimitati.
-- La funzione accetta ora una data di prova (p_oggi): la pianificazione del database la chiama senza e vale la data di oggi a Roma.

create or replace function public.festeggia_oggi(p_giorno date, p_oggi date) returns boolean
language sql immutable set search_path = ''
as $$
  select p_giorno is not null and (
    to_char(p_giorno, 'MM-DD') = to_char(p_oggi, 'MM-DD')
    or (
      to_char(p_giorno, 'MM-DD') = '02-29' and to_char(p_oggi, 'MM-DD') = '02-28'
      and not (extract(year from p_oggi)::int % 4 = 0 and (extract(year from p_oggi)::int % 100 <> 0 or extract(year from p_oggi)::int % 400 = 0))
    )
  )
$$;
revoke execute on function public.festeggia_oggi(date, date) from public, anon, authenticated;

drop function if exists public.regali_automatici();

create or replace function public.regali_automatici(p_oggi date default null) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  oggi date := coalesce(p_oggi, (now() at time zone 'Europe/Rome')::date);
  anno text := to_char(coalesce(p_oggi, (now() at time zone 'Europe/Rome')::date), 'YYYY');
  fatti integer := 0;
  n integer;
begin
  insert into public.credit_ledger (studio_id, person_id, delta, motivo)
  select p.studio_id, p.id, 1, 'Omaggio compleanno ' || anno
  from public.people p
  join public.studio_settings s on s.studio_id = p.studio_id and s.chiave = 'regalo_compleanni' and s.valore = 'true'::jsonb
  where p.attivo and not p.crediti_illimitati and p.data_nascita is not null
    and public.festeggia_oggi(p.data_nascita, oggi)
    and not exists (select 1 from public.credit_ledger l where l.person_id = p.id and l.motivo = 'Omaggio compleanno ' || anno);
  get diagnostics n = row_count;
  fatti := fatti + n;

  insert into public.credit_ledger (studio_id, person_id, delta, motivo)
  select p.studio_id, p.id, 1, 'Omaggio anniversario ' || anno
  from public.people p
  join public.studio_settings s on s.studio_id = p.studio_id and s.chiave = 'regalo_anniversari' and s.valore = 'true'::jsonb
  where p.attivo and not p.crediti_illimitati
    and p.iscritto_il <= oggi - interval '1 year'
    and public.festeggia_oggi(p.iscritto_il, oggi)
    and not exists (select 1 from public.credit_ledger l where l.person_id = p.id and l.motivo = 'Omaggio anniversario ' || anno);
  get diagnostics n = row_count;
  return fatti + n;
end
$$;

-- Lo lancia solo la pianificazione del database, non l'app.
revoke execute on function public.regali_automatici(date) from public, anon, authenticated;

-- La pianificazione chiama la funzione per nome: continua a funzionare (stessa riga, senza data).
