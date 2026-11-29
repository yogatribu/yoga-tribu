-- Controllo degli eventi sul sito (dopo 1n-eventi-sul-sito.sql).
-- Si incolla nell'SQL Editor e si preme Run. Finisce SEMPRE con un messaggio rosso: è voluto, serve a non lasciare nulla nel database.
-- Il messaggio elenca i controlli: ogni riga deve cominciare con OK.

do $$
declare
  esiti text := '';
  r jsonb; n int; liberi int;
  id_tribu uuid; id_pozzo uuid; id_entrambi uuid; id_passato uuid; id_percorso uuid;
begin
  insert into public.events (tipo, titolo, da, luogo, posti, iscritti_fissi, studio_origine, solo_studio, passo)
  values ('workshop', 'PROVA CONTROLLO solo Tribu', current_date + 30, 'Studio', 10, 4, 'tribu', 'tribu', null) returning id into id_tribu;
  insert into public.events (tipo, titolo, da, luogo, posti, studio_origine, solo_studio)
  values ('workshop', 'PROVA CONTROLLO solo Pozzo', current_date + 31, 'Studio', 10, 'pozzo', 'pozzo') returning id into id_pozzo;
  insert into public.events (tipo, titolo, da, luogo, posti, studio_origine, solo_studio)
  values ('seminario', 'PROVA CONTROLLO entrambi', current_date + 32, 'Studio', 10, 'tribu', null) returning id into id_entrambi;
  insert into public.events (tipo, titolo, da, luogo, posti, studio_origine, solo_studio)
  values ('workshop', 'PROVA CONTROLLO passato', current_date - 5, 'Studio', 10, 'tribu', null) returning id into id_passato;
  insert into public.events (tipo, titolo, da, luogo, posti, studio_origine, solo_studio, passo)
  values ('percorso', 'PROVA CONTROLLO percorso', current_date + 33, 'Studio', 10, 'tribu', null, 'neonatale') returning id into id_percorso;

  r := public.eventi_del_sito('tribu');
  select count(*) into n from jsonb_array_elements(r) x where x->>'titolo' like 'PROVA CONTROLLO%';
  esiti := esiti || case when n = 2 and r::text like '%solo Tribu%' and r::text like '%entrambi%' and r::text not like '%solo Pozzo%' then 'OK' else 'DA SISTEMARE' end || E' · sul sito di Yoga Tribù: il suo evento e quello condiviso, non quello solo del Pozzo\n';

  r := public.eventi_del_sito('pozzo');
  select count(*) into n from jsonb_array_elements(r) x where x->>'titolo' like 'PROVA CONTROLLO%';
  esiti := esiti || case when n = 2 and r::text like '%solo Pozzo%' and r::text like '%entrambi%' and r::text not like '%solo Tribu%' then 'OK' else 'DA SISTEMARE' end || E' · sul sito del Pozzo: il suo evento e quello condiviso, non quello solo di Tribù\n';

  esiti := esiti || case when public.eventi_del_sito('tribu')::text not like '%PROVA CONTROLLO passato%' then 'OK' else 'DA SISTEMARE' end || E' · gli eventi passati non compaiono\n';
  esiti := esiti || case when public.eventi_del_sito('tribu')::text not like '%PROVA CONTROLLO percorso%' and public.eventi_del_sito('pozzo')::text not like '%PROVA CONTROLLO percorso%' then 'OK' else 'DA SISTEMARE' end || E' · i percorsi di Sara non compaiono mai\n';
  esiti := esiti || case when public.eventi_del_sito('altro') = '[]'::jsonb then 'OK' else 'DA SISTEMARE' end || E' · uno studio sconosciuto non restituisce nulla\n';

  select (x->>'liberi')::int into liberi from jsonb_array_elements(public.eventi_del_sito('tribu')) x where x->>'titolo' = 'PROVA CONTROLLO solo Tribu';
  esiti := esiti || case when liberi = 6 then 'OK' else 'DA SISTEMARE' end || E' · i posti liberi tengono conto degli iscritti fissi\n';

  select count(*) into n from jsonb_array_elements(public.eventi_del_sito('tribu')) x, jsonb_object_keys(x) k
  where k not in ('id', 'slug', 'tipo', 'titolo', 'descrizione', 'da', 'a', 'date', 'ora', 'orario', 'luogo', 'prezzo_cent', 'su_richiesta', 'insegnanti', 'studio', 'foto', 'foto_alt', 'con_pagina', 'liberi', 'chiuso');
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · la risposta ha solo i campi pubblici (nessun nome, telefono o nota)\n';

  esiti := esiti || case when has_function_privilege('anon', 'public.eventi_del_sito(text)', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · il sito (anon) può usare la funzione\n';
  select count(*) into n from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon';
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · nessuna tabella è aperta a chi non è entrato\n';

  raise exception E'CONTROLLO DEGLI EVENTI SUL SITO (non resta nulla nel database)\n%', esiti;
end
$$;
