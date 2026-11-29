-- Contenuto completo degli eventi: tutto ciò che ha la pagina di un evento sul sito (testi, programma, cosa è incluso, foto, ospite...).
-- Si incolla nell'SQL Editor di Supabase DOPO la migrazione 0018. Si può rilanciare senza danni.
--
-- Cosa si aggiunge:
-- 1. slug: l'indirizzo della pagina dell'evento (per esempio "ritiro-in-marocco-2027"), unico.
-- 2. contenuto: i testi e le foto della pagina, in un solo campo strutturato (vedi app/src/domain/contenuto-evento.ts per l'elenco dei campi).
-- 3. un archivio pubblico "eventi" per le foto: le vede chiunque (servono al sito), le caricano e le tolgono solo i responsabili.
-- 4. due funzioni di sola lettura per il sito: l'elenco (con foto e indirizzo della pagina) e la pagina di un evento.
--    Come per la 0018 non escono mai nomi, telefoni degli allievi, note né iscritti.

alter table public.events add column if not exists slug text;
alter table public.events add column if not exists contenuto jsonb not null default '{}'::jsonb;

alter table public.events drop constraint if exists events_slug_formato;
alter table public.events add constraint events_slug_formato check (slug is null or (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 90));
alter table public.events drop constraint if exists events_slug_key;
alter table public.events add constraint events_slug_key unique (slug);
alter table public.events drop constraint if exists events_contenuto_ok;
alter table public.events add constraint events_contenuto_ok check (jsonb_typeof(contenuto) = 'object' and pg_column_size(contenuto) <= 60000);

-- Archivio delle foto. Pubblico in lettura (le foto stanno sul sito); solo immagini, al massimo 4 MB ciascuna.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('eventi', 'eventi', true, 4194304, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists eventi_foto_inserimento on storage.objects;
drop policy if exists eventi_foto_modifica on storage.objects;
drop policy if exists eventi_foto_eliminazione on storage.objects;
create policy eventi_foto_inserimento on storage.objects for insert to authenticated
  with check (bucket_id = 'eventi' and (public.e_responsabile('tribu') or public.e_responsabile('pozzo')));
create policy eventi_foto_modifica on storage.objects for update to authenticated
  using (bucket_id = 'eventi' and (public.e_responsabile('tribu') or public.e_responsabile('pozzo')))
  with check (bucket_id = 'eventi' and (public.e_responsabile('tribu') or public.e_responsabile('pozzo')));
create policy eventi_foto_eliminazione on storage.objects for delete to authenticated
  using (bucket_id = 'eventi' and (public.e_responsabile('tribu') or public.e_responsabile('pozzo')));

-- Elenco per il sito (sostituisce quello della 0018: in più indirizzo della pagina, orario scritto e foto di copertina).
create or replace function public.eventi_del_sito(p_studio text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(t.x order by t.x->>'da', t.x->>'ora'), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'id', e.id,
      'slug', e.slug,
      'tipo', e.tipo,
      'titolo', e.titolo,
      'descrizione', e.descrizione,
      'da', e.da,
      'a', e.a,
      'date', e.date_incontri,
      'ora', e.ora,
      'orario', e.orario,
      'luogo', e.luogo,
      'prezzo_cent', e.prezzo_cent,
      'su_richiesta', e.su_richiesta,
      'insegnanti', e.insegnanti,
      'studio', e.studio_origine,
      'foto', e.contenuto #>> '{foto,hero}',
      'foto_alt', e.contenuto #>> '{foto,heroAlt}',
      'con_pagina', e.slug is not null and e.contenuto <> '{}'::jsonb,
      'liberi', greatest(0, e.posti - e.iscritti_fissi - (
        select count(*)::integer from public.event_registrations r
        where r.event_id = e.id and r.stato in ('in_attesa', 'confermata')
      )),
      'chiuso', e.chiuso
    ) as x
    from public.events e
    where p_studio in ('tribu', 'pozzo')
      and e.tipo <> 'percorso'
      and (e.solo_studio is null or e.solo_studio = p_studio)
      and coalesce(e.a, e.da) >= (now() at time zone 'Europe/Rome')::date
    order by e.da
    limit 60
  ) t
$$;

-- La pagina di un evento: tutti i campi pubblici più il contenuto. Chi chiede un evento riservato all'altro studio riceve niente.
create or replace function public.evento_del_sito(p_studio text, p_slug text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', e.id,
    'slug', e.slug,
    'tipo', e.tipo,
    'titolo', e.titolo,
    'descrizione', e.descrizione,
    'da', e.da,
    'a', e.a,
    'date', e.date_incontri,
    'ora', e.ora,
    'orario', e.orario,
    'luogo', e.luogo,
    'prezzo_cent', e.prezzo_cent,
    'su_richiesta', e.su_richiesta,
    'insegnanti', e.insegnanti,
    'studio', e.studio_origine,
    'contenuto', e.contenuto,
    'liberi', greatest(0, e.posti - e.iscritti_fissi - (
      select count(*)::integer from public.event_registrations r
      where r.event_id = e.id and r.stato in ('in_attesa', 'confermata')
    )),
    'chiuso', e.chiuso,
    'passato', coalesce(e.a, e.da) < (now() at time zone 'Europe/Rome')::date
  )
  from public.events e
  where p_studio in ('tribu', 'pozzo')
    and e.tipo <> 'percorso'
    and e.slug = p_slug
    and (e.solo_studio is null or e.solo_studio = p_studio)
$$;

revoke execute on function public.eventi_del_sito(text) from public, authenticated;
grant execute on function public.eventi_del_sito(text) to anon;
revoke execute on function public.evento_del_sito(text, text) from public, authenticated;
grant execute on function public.evento_del_sito(text, text) to anon;
