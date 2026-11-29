-- Controllo dei regali con codice (dopo 1x-regali.sql).
-- Si incolla nell'SQL Editor e si preme Run. Finisce SEMPRE con un messaggio rosso: è voluto, serve a non lasciare nulla nel database.
-- Il messaggio elenca i controlli: ogni riga deve cominciare con OK. Se una riga dice DA SISTEMARE, mandami il messaggio intero.

do $$
declare
  esiti text := '';
  oggi date := (now() at time zone 'Europe/Rome')::date;
  u_ins uuid := gen_random_uuid();     -- insegnante di Tribù
  u_adm uuid := gen_random_uuid();     -- amministrazione di Tribù
  u_pz uuid := gen_random_uuid();      -- amministrazione del Pozzo
  u_no uuid := gen_random_uuid();      -- ha un account ma nessun ruolo
  p_tr uuid := gen_random_uuid();
  p_pz uuid := gen_random_uuid();
  p_il uuid := gen_random_uuid();      -- crediti illimitati
  e_ok uuid := gen_random_uuid();
  e_pass uuid := gen_random_uuid();
  e_pc uuid := gen_random_uuid();
  e_pz uuid := gen_random_uuid();
  e_pieno uuid := gen_random_uuid();
  c1 text; c2 text; c3 text; c4 text; c5 text; c6 text; c7 text; c8 text; c9 text; c10 text;
  j jsonb;
  msg text;
  n int;
  i int;
begin
  insert into auth.users (id, email) values (u_ins, 'ins@prova.invalid'), (u_adm, 'adm@prova.invalid'), (u_pz, 'pz@prova.invalid'), (u_no, 'no@prova.invalid');
  insert into public.memberships (user_id, studio_id, ruolo) values (u_ins, 'tribu', 'insegnante'), (u_adm, 'tribu', 'amministrazione'), (u_pz, 'pozzo', 'amministrazione');
  insert into public.people (id, studio_id, nome, cognome) values (p_tr, 'tribu', 'Alessandra', 'Prova'), (p_pz, 'pozzo', 'Persona', 'Pozzo');
  insert into public.people (id, studio_id, nome, crediti_illimitati) values (p_il, 'tribu', 'Illimitata', true);
  insert into public.events (id, tipo, titolo, da, luogo, posti, studio_origine) values
    (e_ok, 'workshop', 'Approfondimento prova', oggi + 30, 'Studio di prova', 3, 'tribu'),
    (e_pass, 'workshop', 'Evento passato', oggi - 3, 'Studio di prova', 3, 'tribu'),
    (e_pz, 'seminario', 'Seminario del Pozzo', oggi + 20, 'Colico', 3, 'pozzo');
  insert into public.events (id, tipo, titolo, da, luogo, posti, studio_origine, passo) values (e_pc, 'percorso', 'Percorso di prova', oggi + 10, 'Studio di prova', 3, 'tribu', 'pertutti');
  insert into public.events (id, tipo, titolo, da, luogo, posti, iscritti_fissi, studio_origine) values (e_pieno, 'incontro', 'Incontro al completo', oggi + 15, 'Studio di prova', 1, 1, 'tribu');
  update public.events set solo_studio = 'pozzo' where id = e_pz;

  -- ================= DARE UN REGALO =================
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  c1 := public.crea_regalo('tribu', 'lezioni', 2, null, p_tr, null, 'Glenda', 'Buon compleanno!');
  esiti := esiti || case when c1 ~ '^TRI-[A-HJKMNP-Z2-9]{3}-[A-HJKMNP-Z2-9]{3}$' then 'OK' else 'DA SISTEMARE' end || E' · un insegnante dà un regalo e il codice ha la forma giusta (senza 0, O, 1, I, L)\n';
  select count(*) into n from public.gifts where codice = c1 and crediti = 2 and per_nome = 'Alessandra' and stato = 'attivo' and scade_il = oggi + interval '1 year' and da_nome = 'Glenda' and not gia_accreditato;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · il regalo ha il nome della persona, dura un anno ed è attivo\n';
  c2 := public.crea_regalo('tribu', 'evento', 0, e_ok, null, 'Giulia', 'Yoga Tribù', null);
  select count(*) into n from public.gifts where codice = c2 and tipo = 'evento' and titolo = 'Approfondimento prova' and event_id = e_ok;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · un posto a un evento prende il titolo dell''evento\n';

  msg := '';
  begin perform public.crea_regalo('tribu', 'evento', 0, e_pass, null, null, 'Glenda', null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'evento' then 'OK' else 'DA SISTEMARE' end || E' · non si regala un evento già passato\n';
  msg := '';
  begin perform public.crea_regalo('tribu', 'evento', 0, e_pc, null, null, 'Glenda', null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'evento' then 'OK' else 'DA SISTEMARE' end || E' · i percorsi di Sara non si regalano\n';
  msg := '';
  begin perform public.crea_regalo('tribu', 'evento', 0, e_pz, null, null, 'Glenda', null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'evento' then 'OK' else 'DA SISTEMARE' end || E' · non si regala un evento riservato all''altro studio\n';
  msg := '';
  begin perform public.crea_regalo('tribu', 'lezioni', 0, null, null, null, 'Glenda', null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'crediti' then 'OK' else 'DA SISTEMARE' end || E' · le lezioni sono da 1 a 20 (zero no)\n';
  msg := '';
  begin perform public.crea_regalo('tribu', 'lezioni', 21, null, null, null, 'Glenda', null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'crediti' then 'OK' else 'DA SISTEMARE' end || E' · e non più di 20\n';
  msg := '';
  begin perform public.crea_regalo('tribu', 'lezioni', 1, null, p_pz, null, 'Glenda', null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'persona' then 'OK' else 'DA SISTEMARE' end || E' · la persona deve essere di questo studio\n';
  msg := '';
  begin perform public.crea_regalo('tribu', 'lezioni', 1, null, null, null, '   ', null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'da' then 'OK' else 'DA SISTEMARE' end || E' · serve il nome di chi regala\n';
  msg := '';
  begin perform public.crea_regalo('tribu', 'buono', 1, null, null, null, 'Glenda', null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'tipo' then 'OK' else 'DA SISTEMARE' end || E' · per ora solo lezioni ed eventi (il buono in denaro aspetta il parere del commercialista)\n';

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_pz, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin perform public.crea_regalo('tribu', 'lezioni', 1, null, null, null, 'Prova', null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_permesso' then 'OK' else 'DA SISTEMARE' end || E' · il Pozzo non dà regali a nome di Tribù\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_no, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin perform public.crea_regalo('tribu', 'lezioni', 1, null, null, null, 'Prova', null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_permesso' then 'OK' else 'DA SISTEMARE' end || E' · chi non ha un ruolo non dà regali\n';

  -- ================= LA TABELLA =================
  select count(*) into n from public.gifts;
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · chi non ha un ruolo non legge i regali\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_pz, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.gifts;
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · il Pozzo non legge i regali di Tribù\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.gifts;
  esiti := esiti || case when n = 2 then 'OK' else 'DA SISTEMARE' end || E' · l''insegnante di Tribù legge i regali di Tribù\n';
  msg := '';
  begin insert into public.gifts (studio_id, codice, tipo, titolo, crediti, da_nome, scade_il) values ('tribu', 'TRI-AAA-BBB', 'lezioni', 'X', 1, 'X', oggi + 1); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · un regalo non si scrive direttamente dall''app\n';
  msg := '';
  begin update public.gifts set stato = 'usato'; get diagnostics n = row_count; if n > 0 then msg := 'scritto'; end if; exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · e non si cambia direttamente\n';
  msg := '';
  begin delete from public.gifts; get diagnostics n = row_count; if n > 0 then msg := 'scritto'; end if; exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · e non si cancella direttamente\n';

  -- ================= IL BIGLIETTO DAL SITO =================
  execute 'reset role';
  execute 'set local role anon';
  j := public.regalo_del_codice(lower(replace(c2, '-', ' ')));
  esiti := esiti || case when (j ->> 'ok')::boolean and j ->> 'tipo' = 'evento' and j #>> '{evento,titolo}' = 'Approfondimento prova' and j ->> 'stato' = 'attivo' and j ->> 'per' = 'Giulia' then 'OK' else 'DA SISTEMARE' end || E' · dal sito si apre il biglietto anche con il codice scritto a modo (minuscole e spazi)\n';
  esiti := esiti || case when not (j ? 'id') and not (j ? 'person_id') and not (j ? 'creato_da') and not (j ? 'event_id') then 'OK' else 'DA SISTEMARE' end || E' · il biglietto non rivela identificativi né dati interni\n';
  j := public.regalo_del_codice('TRI-ZZZ-ZZZ');
  esiti := esiti || case when not (j ->> 'ok')::boolean and j ->> 'motivo' = 'non_trovato' then 'OK' else 'DA SISTEMARE' end || E' · un codice che non esiste è "non trovato"\n';
  msg := '';
  begin perform count(*) from public.gifts; exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · dal sito non si legge la tabella dei regali\n';
  msg := '';
  begin perform public.crea_regalo('tribu', 'lezioni', 1, null, null, null, 'Prova', null); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · dal sito non si dà un regalo\n';
  msg := '';
  begin perform public.usa_regalo(c1); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · dal sito non si usa un regalo\n';
  msg := '';
  begin perform public.annulla_regalo(c1); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · dal sito non si annulla un regalo\n';

  -- limite per indirizzo: 40 aperture all'ora
  perform set_config('request.headers', '{"x-real-ip": "203.0.113.7"}', true);
  j := null;
  for i in 1..41 loop
    j := public.regalo_del_codice(c1);
  end loop;
  esiti := esiti || case when not (j ->> 'ok')::boolean and j ->> 'motivo' = 'troppi' then 'OK' else 'DA SISTEMARE' end || E' · dallo stesso indirizzo passano 40 aperture all''ora, la 41ª no\n';
  perform set_config('request.headers', '{"x-real-ip": "203.0.113.8"}', true);
  j := public.regalo_del_codice(c1);
  esiti := esiti || case when (j ->> 'ok')::boolean then 'OK' else 'DA SISTEMARE' end || E' · un altro indirizzo passa (le persone vere non restano fuori)\n';
  perform set_config('request.headers', '', true);
  execute 'reset role';
  select count(*) into n from public.regali_tentativi where impronta like '%203.0.113%';
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · dell''indirizzo non resta traccia (solo un''impronta)\n';

  -- ================= USARE IL REGALO IN STUDIO =================
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  j := public.usa_regalo(c1);
  execute 'reset role';
  select count(*) into n from public.credit_ledger where person_id = p_tr and delta = 2 and motivo like 'Regalo:%';
  execute 'set local role authenticated';
  esiti := esiti || case when (j ->> 'ok')::boolean and n = 1 then 'OK' else 'DA SISTEMARE' end || E' · usare le lezioni le mette nei crediti della persona\n';
  j := public.usa_regalo(c1);
  execute 'reset role';
  select count(*) into n from public.credit_ledger where person_id = p_tr;
  execute 'set local role authenticated';
  esiti := esiti || case when not (j ->> 'ok')::boolean and j ->> 'motivo' = 'usato' and n = 1 then 'OK' else 'DA SISTEMARE' end || E' · lo stesso regalo non si usa due volte (e i crediti non raddoppiano)\n';

  c3 := public.crea_regalo('tribu', 'lezioni', 1, null, p_tr, null, 'Yoga Tribù', 'Buon compleanno!', true);
  j := public.usa_regalo(c3);
  execute 'reset role';
  select count(*) into n from public.credit_ledger where person_id = p_tr;
  execute 'set local role authenticated';
  esiti := esiti || case when (j ->> 'ok')::boolean and n = 1 then 'OK' else 'DA SISTEMARE' end || E' · se la lezione era già nei crediti (compleanno automatico) non se ne aggiunge un''altra\n';

  c4 := public.crea_regalo('tribu', 'lezioni', 1, null, null, 'Marco', 'Glenda', null);
  j := public.usa_regalo(c4);
  esiti := esiti || case when not (j ->> 'ok')::boolean and j ->> 'motivo' = 'serve_persona' then 'OK' else 'DA SISTEMARE' end || E' · se il regalo non ha una persona, usarlo la chiede\n';
  j := public.usa_regalo(c4, p_pz);
  esiti := esiti || case when not (j ->> 'ok')::boolean and j ->> 'motivo' = 'persona' then 'OK' else 'DA SISTEMARE' end || E' · e dev''essere di questo studio\n';
  j := public.usa_regalo(c4, p_il);
  execute 'reset role';
  select count(*) into n from public.credit_ledger where person_id = p_il;
  execute 'set local role authenticated';
  esiti := esiti || case when (j ->> 'ok')::boolean and n = 0 then 'OK' else 'DA SISTEMARE' end || E' · a chi ha i crediti illimitati non si aggiungono crediti, il regalo si segna usato\n';

  j := public.usa_regalo(c2);
  esiti := esiti || case when not (j ->> 'ok')::boolean and j ->> 'motivo' = 'serve_persona' then 'OK' else 'DA SISTEMARE' end || E' · un posto a un evento chiede la persona\n';
  j := public.usa_regalo(c2, p_tr);
  select count(*) into n from public.event_registrations where event_id = e_ok and person_id = p_tr and stato = 'confermata';
  esiti := esiti || case when (j ->> 'ok')::boolean and n = 1 then 'OK' else 'DA SISTEMARE' end || E' · usare un posto a un evento iscrive la persona\n';
  c5 := public.crea_regalo('tribu', 'evento', 0, e_ok, p_tr, null, 'Glenda', null);
  j := public.usa_regalo(c5);
  select count(*) into n from public.gifts where codice = c5 and stato = 'attivo';
  esiti := esiti || case when not (j ->> 'ok')::boolean and j ->> 'motivo' = 'gia_iscritta' and n = 1 then 'OK' else 'DA SISTEMARE' end || E' · se la persona è già iscritta il regalo resta valido\n';
  c6 := public.crea_regalo('tribu', 'evento', 0, e_pieno, p_tr, null, 'Glenda', null);
  j := public.usa_regalo(c6);
  select count(*) into n from public.gifts where codice = c6 and stato = 'attivo';
  select count(*) into i from public.event_registrations where event_id = e_pieno;
  esiti := esiti || case when not (j ->> 'ok')::boolean and j ->> 'motivo' = 'completa' and n = 1 and i = 0 then 'OK' else 'DA SISTEMARE' end || E' · a evento pieno il regalo resta valido e nessuno viene iscritto\n';

  c7 := public.crea_regalo('tribu', 'lezioni', 1, null, p_tr, null, 'Glenda', null);
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_pz, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  j := public.usa_regalo(c7);
  esiti := esiti || case when not (j ->> 'ok')::boolean and j ->> 'motivo' = 'non_trovato' then 'OK' else 'DA SISTEMARE' end || E' · il Pozzo non usa i regali di Tribù (per lui "non esistono")\n';

  -- ================= ANNULLARE E SCADERE =================
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  j := public.annulla_regalo(c7);
  esiti := esiti || case when not (j ->> 'ok')::boolean and j ->> 'motivo' = 'non_trovato' then 'OK' else 'DA SISTEMARE' end || E' · un insegnante non annulla i regali\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  j := public.annulla_regalo(c7);
  select count(*) into n from public.gifts where codice = c7 and stato = 'annullato';
  esiti := esiti || case when (j ->> 'ok')::boolean and n = 1 then 'OK' else 'DA SISTEMARE' end || E' · un responsabile annulla un regalo non ancora usato\n';
  j := public.usa_regalo(c7);
  esiti := esiti || case when not (j ->> 'ok')::boolean and j ->> 'motivo' = 'annullato' then 'OK' else 'DA SISTEMARE' end || E' · un regalo annullato non si usa\n';
  j := public.annulla_regalo(c1);
  esiti := esiti || case when not (j ->> 'ok')::boolean and j ->> 'motivo' = 'usato' then 'OK' else 'DA SISTEMARE' end || E' · un regalo già usato non si annulla\n';

  c8 := public.crea_regalo('tribu', 'lezioni', 1, null, p_tr, null, 'Glenda', null);
  execute 'reset role';
  update public.gifts set scade_il = oggi - 1 where codice = c8;
  execute 'set local role anon';
  j := public.regalo_del_codice(c8);
  esiti := esiti || case when j ->> 'stato' = 'scaduto' then 'OK' else 'DA SISTEMARE' end || E' · un regalo scaduto lo dice il biglietto\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  j := public.usa_regalo(c8);
  esiti := esiti || case when not (j ->> 'ok')::boolean and j ->> 'motivo' = 'scaduto' then 'OK' else 'DA SISTEMARE' end || E' · e non si usa\n';

  -- ================= CHI PUÒ CHIAMARE COSA =================
  execute 'reset role';
  esiti := esiti || case when has_function_privilege('anon', 'public.regalo_del_codice(text)', 'execute') and has_function_privilege('authenticated', 'public.regalo_del_codice(text)', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · la pagina pubblica del biglietto la possono chiamare tutti\n';
  esiti := esiti || case when not has_function_privilege('anon', 'public.crea_regalo(text, text, integer, uuid, uuid, text, text, text, boolean)', 'execute')
    and not has_function_privilege('anon', 'public.usa_regalo(text, uuid)', 'execute') and not has_function_privilege('anon', 'public.annulla_regalo(text)', 'execute')
    and has_function_privilege('authenticated', 'public.crea_regalo(text, text, integer, uuid, uuid, text, text, text, boolean)', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · dare, usare e annullare un regalo solo da chi è entrato\n';
  esiti := esiti || case when not has_function_privilege('authenticated', 'public.regalo_codice_normale(text)', 'execute') and not has_function_privilege('anon', 'public.regalo_codice_normale(text)', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · la funzione di appoggio non è chiamabile dall''app\n';
  esiti := esiti || case when public.regalo_codice_normale('tri k7m-4qx') = 'TRI-K7M-4QX' then 'OK' else 'DA SISTEMARE' end || E' · il codice scritto a modo diventa quello vero\n';
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and p.proname in ('crea_regalo', 'regalo_del_codice', 'usa_regalo', 'annulla_regalo') and p.prosecdef and coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=%';
  esiti := esiti || case when n = 4 then 'OK' else 'DA SISTEMARE' end || E' · tutte e 4 le funzioni che toccano i regali sono "security definer" con search_path vuoto\n';

  raise exception E'CONTROLLO DEI REGALI CON CODICE (non resta nulla nel database)\n%', esiti;
end
$$;
