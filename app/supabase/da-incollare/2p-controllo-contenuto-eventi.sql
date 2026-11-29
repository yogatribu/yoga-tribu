-- Controllo del contenuto degli eventi (dopo 1p-contenuto-eventi.sql).
-- Si incolla nell'SQL Editor e si preme Run. Finisce SEMPRE con un messaggio rosso: è voluto, serve a non lasciare nulla nel database.
-- Il messaggio elenca i controlli: ogni riga deve cominciare con OK.

do $$
declare
  esiti text := '';
  r jsonb; n int; ok boolean;
begin
  insert into public.events (tipo, titolo, da, luogo, posti, studio_origine, solo_studio, slug, contenuto, descrizione)
  values ('ritiro', 'PROVA CONTROLLO pagina', current_date + 40, 'Luogo', 10, 'tribu', null, 'prova-controllo-pagina',
          '{"paragrafi": ["Testo uno"], "foto": {"hero": "abc/foto.webp", "heroAlt": "Una foto"}, "incluso": ["Pratica"]}'::jsonb, 'Breve');
  insert into public.events (tipo, titolo, da, luogo, posti, studio_origine, solo_studio, slug)
  values ('workshop', 'PROVA CONTROLLO solo Pozzo', current_date + 41, 'Luogo', 10, 'pozzo', 'pozzo', 'prova-controllo-solo-pozzo');

  r := public.evento_del_sito('tribu', 'prova-controllo-pagina');
  esiti := esiti || case when r->>'titolo' = 'PROVA CONTROLLO pagina' and r #>> '{contenuto,foto,hero}' = 'abc/foto.webp' and r #>> '{contenuto,paragrafi,0}' = 'Testo uno' then 'OK' else 'DA SISTEMARE' end || E' · la pagina di un evento arriva con il suo contenuto\n';

  esiti := esiti || case when public.evento_del_sito('pozzo', 'prova-controllo-pagina') is not null then 'OK' else 'DA SISTEMARE' end || E' · un evento condiviso si vede anche dall''altro studio\n';
  esiti := esiti || case when public.evento_del_sito('tribu', 'prova-controllo-solo-pozzo') is null then 'OK' else 'DA SISTEMARE' end || E' · un evento solo del Pozzo non si vede da Yoga Tribù\n';
  esiti := esiti || case when public.evento_del_sito('altro', 'prova-controllo-pagina') is null and public.evento_del_sito('tribu', 'non-esiste') is null then 'OK' else 'DA SISTEMARE' end || E' · studio o indirizzo sbagliati non restituiscono nulla\n';

  select x into r from jsonb_array_elements(public.eventi_del_sito('tribu')) x where x->>'slug' = 'prova-controllo-pagina';
  esiti := esiti || case when r->>'foto' = 'abc/foto.webp' and (r->>'con_pagina')::boolean then 'OK' else 'DA SISTEMARE' end || E' · l''elenco dà la foto di copertina e dice che c''è la pagina\n';
  select count(*) into n from jsonb_array_elements(public.eventi_del_sito('tribu')) x, jsonb_object_keys(x) k
  where k not in ('id', 'slug', 'tipo', 'titolo', 'descrizione', 'da', 'a', 'date', 'ora', 'orario', 'luogo', 'prezzo_cent', 'su_richiesta', 'insegnanti', 'studio', 'foto', 'foto_alt', 'con_pagina', 'liberi', 'chiuso');
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · l''elenco ha solo campi pubblici\n';

  ok := false;
  begin insert into public.events (tipo, titolo, da, luogo, posti, studio_origine, slug) values ('workshop', 'PROVA CONTROLLO doppio', current_date + 50, 'Luogo', 5, 'tribu', 'prova-controllo-pagina');
  exception when unique_violation then ok := true; end;
  esiti := esiti || case when ok then 'OK' else 'DA SISTEMARE' end || E' · due eventi non possono avere lo stesso indirizzo\n';

  ok := false;
  begin insert into public.events (tipo, titolo, da, luogo, posti, studio_origine, slug) values ('workshop', 'PROVA CONTROLLO slug', current_date + 50, 'Luogo', 5, 'tribu', 'Indirizzo Sbagliato!');
  exception when check_violation then ok := true; end;
  esiti := esiti || case when ok then 'OK' else 'DA SISTEMARE' end || E' · un indirizzo con spazi o maiuscole è rifiutato\n';

  esiti := esiti || case when exists (select 1 from storage.buckets where id = 'eventi' and public) then 'OK' else 'DA SISTEMARE' end || E' · l''archivio delle foto esiste ed è pubblico in lettura\n';
  select count(*) into n from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'eventi_foto_%';
  esiti := esiti || case when n in (3, 4) then 'OK' else 'DA SISTEMARE' end || E' · le foto le caricano, cambiano e tolgono solo i responsabili (3 regole prima della 1t, 4 dopo)\n';
  select count(*) into n from pg_policies where schemaname = 'storage' and tablename = 'objects' and (roles::text like '%anon%' or roles::text like '%public%') and (policyname like 'eventi_foto_%');
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · chi non è entrato non può scrivere nell''archivio\n';

  esiti := esiti || case when has_function_privilege('anon', 'public.evento_del_sito(text,text)', 'execute') and has_function_privilege('anon', 'public.eventi_del_sito(text)', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · il sito (anon) può usare le due funzioni\n';
  select count(*) into n from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon';
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · nessuna tabella è aperta a chi non è entrato\n';

  raise exception E'CONTROLLO DEL CONTENUTO DEGLI EVENTI (non resta nulla nel database)\n%', esiti;
end
$$;
