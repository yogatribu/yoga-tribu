-- Controllo della scadenza dei regali (dopo 1y-regali-scadenza-eventi.sql).
-- Si incolla nell'SQL Editor e si preme Run. Finisce SEMPRE con un messaggio rosso: è voluto, serve a non lasciare nulla nel database.
-- Il messaggio elenca i controlli: ogni riga deve cominciare con OK. Se una riga dice DA SISTEMARE, mandami il messaggio intero.

do $$
declare
  esiti text := '';
  oggi date := (now() at time zone 'Europe/Rome')::date;
  u uuid := gen_random_uuid();
  p uuid := gen_random_uuid();
  e_vicino uuid := gen_random_uuid();
  e_lungo uuid := gen_random_uuid();
  e_lontano uuid := gen_random_uuid();
  c1 text; c2 text; c3 text; c4 text;
  n int;
begin
  insert into auth.users (id, email) values (u, 'ins@prova.invalid');
  insert into public.memberships (user_id, studio_id, ruolo) values (u, 'tribu', 'insegnante');
  insert into public.people (id, studio_id, nome) values (p, 'tribu', 'Prova');
  insert into public.events (id, tipo, titolo, da, luogo, posti, studio_origine) values (e_vicino, 'workshop', 'Approfondimento vicino', oggi + 30, 'Studio', 5, 'tribu');
  insert into public.events (id, tipo, titolo, da, a, luogo, posti, studio_origine) values (e_lungo, 'ritiro', 'Ritiro di cinque giorni', oggi + 100, oggi + 104, 'Altrove', 5, 'tribu');
  insert into public.events (id, tipo, titolo, da, a, luogo, posti, studio_origine) values (e_lontano, 'ritiro', 'Ritiro tra più di un anno', oggi + 500, oggi + 505, 'Lontano', 5, 'tribu');

  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  c1 := public.crea_regalo('tribu', 'lezioni', 3, null, p, null, 'Glenda', null);
  c2 := public.crea_regalo('tribu', 'evento', 0, e_vicino, p, null, 'Glenda', null);
  c3 := public.crea_regalo('tribu', 'evento', 0, e_lungo, p, null, 'Glenda', null);
  c4 := public.crea_regalo('tribu', 'evento', 0, e_lontano, p, null, 'Glenda', null);
  execute 'reset role';

  select count(*) into n from public.gifts where codice = c1 and scade_il = oggi + interval '1 year';
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · le lezioni regalate valgono un anno\n';
  select count(*) into n from public.gifts where codice = c2 and scade_il = oggi + 30;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · un posto a un evento di un giorno vale fino al giorno dell''evento\n';
  select count(*) into n from public.gifts where codice = c3 and scade_il = oggi + 104;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · per un ritiro vale fino all''ultimo giorno del ritiro\n';
  select count(*) into n from public.gifts where codice = c4 and scade_il = oggi + 505;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · un evento tra più di un anno non ha il regalo scaduto prima dell''evento\n';
  execute 'set local role anon';
  esiti := esiti || case when public.regalo_del_codice(c4) ->> 'stato' = 'attivo' then 'OK' else 'DA SISTEMARE' end || E' · quel regalo risulta attivo dal sito\n';
  execute 'reset role';

  -- Il giorno dopo l'evento il regalo è scaduto
  update public.gifts set scade_il = oggi - 1 where codice = c2;
  execute 'set local role anon';
  esiti := esiti || case when public.regalo_del_codice(c2) ->> 'stato' = 'scaduto' then 'OK' else 'DA SISTEMARE' end || E' · il giorno dopo l''evento il regalo risulta scaduto\n';
  execute 'reset role';

  raise exception E'CONTROLLO DELLA SCADENZA DEI REGALI (non resta nulla nel database)\n%', esiti;
end
$$;
