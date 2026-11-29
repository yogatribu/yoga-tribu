-- Controllo dell'assistente (dopo 1s-assistente.sql e 1t-ruoli-permessi-foto-limiti.sql).
-- Si incolla nell'SQL Editor e si preme Run. Finisce SEMPRE con un messaggio rosso: è voluto, serve a non lasciare nulla nel database.
-- Il messaggio elenca i controlli: ogni riga deve cominciare con OK. Se una riga dice DA SISTEMARE, mandami il messaggio intero.
-- Crea insegnanti, responsabili e proposte finte, prova cosa può fare ognuno, i limiti di bozze al giorno e il registro, poi annulla tutto.

do $$
declare
  esiti text := '';
  t_azione text;
  u_a uuid := gen_random_uuid();     -- insegnante A
  u_b uuid := gen_random_uuid();     -- insegnante B
  u_adm uuid := gen_random_uuid();   -- responsabile di Yoga Tribù
  u_pz uuid := gen_random_uuid();    -- responsabile del Pozzo
  u_x uuid := gen_random_uuid();     -- una persona senza nessun ruolo
  r jsonb;
  n int;
  msg text;
  ids uuid[] := '{}';
  prop uuid;
begin
  insert into auth.users (id, email) values (u_a, 'a@prova.invalid'), (u_b, 'b@prova.invalid'), (u_adm, 'adm@prova.invalid'), (u_pz, 'pz@prova.invalid'), (u_x, 'x@prova.invalid');
  insert into public.memberships (user_id, studio_id, ruolo) values (u_adm, 'tribu', 'amministrazione'), (u_pz, 'pozzo', 'amministrazione');
  insert into public.teachers (studio_id, nome, email) values ('tribu', 'Prova A', 'a@prova.invalid'), ('tribu', 'Prova B', 'b@prova.invalid');
  -- I limiti veri dello studio (se Andrea li ha cambiati) non devono falsare la prova: alla fine tutto viene annullato.
  delete from public.studio_settings where chiave = 'assistente_limiti';

  -- LIMITI: 5 bozze al giorno a persona, 10 per studio (valori di partenza)
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  r := public.ass_limiti_oggi('tribu');
  esiti := esiti || case when (r ->> 'persona_max')::int = 5 and (r ->> 'studio_max')::int = 10 and (r ->> 'persona_usate')::int = 0 then 'OK' else 'DA SISTEMARE' end || E' · di partenza sono 5 bozze a persona e 10 per studio al giorno\n';
  for i in 1..5 loop ids := ids || public.ass_riserva('tribu', 'bozza'); end loop;
  msg := '';
  begin perform public.ass_riserva('tribu', 'bozza'); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'limite_persona' then 'OK' else 'DA SISTEMARE' end || E' · finite le bozze della persona, l''app dice "limite_persona"\n';
  perform public.ass_chiudi_uso(ids[1], 1200, 300);
  perform public.ass_rilascia(ids[1]);
  execute 'reset role';
  select count(*) into n from public.assistant_usage where id = ids[1];
  execute 'set local role authenticated';
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · una bozza già arrivata al servizio non si restituisce\n';
  perform public.ass_rilascia(ids[2]);
  execute 'reset role';
  select count(*) into n from public.assistant_usage where id = ids[2];
  execute 'set local role authenticated';
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · una bozza non partita (errore nostro) si restituisce\n';
  perform public.ass_riserva('tribu', 'bozza');
  n := (public.ass_limiti_oggi('tribu') ->> 'studio_usate')::int;
  esiti := esiti || case when n = 5 then 'OK' else 'DA SISTEMARE' end || E' · il responsabile vede i conti dello studio\n';
  msg := '';
  begin perform public.ass_riserva('tribu', 'domanda'); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'tipo_non_valido' then 'OK' else 'DA SISTEMARE' end || E' · si possono prenotare solo bozze\n';
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub', u_a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  for i in 1..5 loop perform public.ass_riserva('tribu', 'bozza'); end loop;
  n := (public.ass_limiti_oggi('tribu') ->> 'persona_usate')::int;
  esiti := esiti || case when n = 5 then 'OK' else 'DA SISTEMARE' end || E' · un insegnante vede solo i propri conti\n';
  msg := '';
  begin insert into public.assistant_usage (studio_id, tipo) values ('tribu', 'bozza'); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · gli usi non si scrivono a mano (nemmeno per azzerare i limiti)\n';
  msg := '';
  begin delete from public.assistant_usage; exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · gli usi non si cancellano\n';
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub', u_b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin perform public.ass_riserva('tribu', 'bozza'); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'limite_studio' then 'OK' else 'DA SISTEMARE' end || E' · finite le bozze dello studio, l''app dice "limite_studio"\n';
  execute 'reset role';

  -- MESSAGGI per creare un evento: 10 a persona, 20 a studio, contati a parte dalle bozze
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  for i in 1..10 loop perform public.ass_riserva('tribu', 'messaggio'); end loop;
  msg := '';
  begin perform public.ass_riserva('tribu', 'messaggio'); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'limite_persona' then 'OK' else 'DA SISTEMARE' end || E' · finiti i messaggi della persona, l''app dice "limite_persona"\n';
  r := public.ass_limiti_oggi('tribu', 'bozza');
  esiti := esiti || case when (r ->> 'persona_usate')::int = 5 then 'OK' else 'DA SISTEMARE' end || E' · i messaggi non consumano le bozze\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  for i in 1..10 loop perform public.ass_riserva('tribu', 'messaggio'); end loop;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin perform public.ass_riserva('tribu', 'messaggio'); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'limite_studio' then 'OK' else 'DA SISTEMARE' end || E' · finiti i messaggi dello studio, l''app dice "limite_studio"\n';
  execute 'reset role';

  -- CHI NON È DI NESSUNO STUDIO, E IL POZZO
  perform set_config('request.jwt.claims', json_build_object('sub', u_x, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin perform public.ass_riserva('tribu', 'bozza'); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_autorizzato' then 'OK' else 'DA SISTEMARE' end || E' · chi non ha un ruolo non può chiedere bozze\n';
  msg := '';
  begin perform public.ass_limiti_oggi('tribu'); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_autorizzato' then 'OK' else 'DA SISTEMARE' end || E' · chi non ha un ruolo non vede i limiti\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_pz, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin perform public.ass_riserva('tribu', 'bozza'); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_autorizzato' then 'OK' else 'DA SISTEMARE' end || E' · il Pozzo non può usare le bozze a nome di Yoga Tribù\n';
  r := public.ass_limiti_oggi('pozzo');
  esiti := esiti || case when (r ->> 'studio_usate')::int = 0 then 'OK' else 'DA SISTEMARE' end || E' · i conti del Pozzo sono separati da quelli di Tribù\n';
  msg := '';
  begin select count(*) into n from public.assistant_usage; exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · nessuno legge gli usi dall''app, nemmeno il Pozzo quelli di Tribù\n';
  execute 'reset role';

  -- LIMITI CAMBIATI DALL'IMPOSTAZIONE
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.studio_settings (studio_id, chiave, valore) values ('tribu', 'assistente_limiti', '{"bozza": {"persona": 2, "studio": 3}}');
  r := public.ass_limiti_oggi('tribu');
  esiti := esiti || case when (r ->> 'persona_max')::int = 2 and (r ->> 'studio_max')::int = 3 then 'OK' else 'DA SISTEMARE' end || E' · i limiti delle bozze si cambiano in studio_settings\n';
  r := public.ass_limiti_oggi('tribu', 'messaggio');
  esiti := esiti || case when (r ->> 'persona_max')::int = 10 and (r ->> 'studio_max')::int = 20 then 'OK' else 'DA SISTEMARE' end || E' · quelli dei messaggi restano 10 a persona e 20 a studio\n';
  execute 'reset role';

  -- PROPOSTE: nascono in attesa, le decide un responsabile, il testo non si riscrive, il registro non si cancella
  perform set_config('request.jwt.claims', json_build_object('sub', u_a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin insert into public.assistant_proposals (studio_id, titolo, testo) values ('tribu', 'Prova', 'Prova'); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · un insegnante non può creare proposte\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.assistant_proposals (studio_id, titolo, testo, perche) values ('tribu', 'Far conoscere Iyengar', 'Un carosello su cos''è Iyengar.', 'Iyengar: 50% negli ultimi 28 giorni') returning id into prop;
  msg := '';
  begin insert into public.assistant_proposals (studio_id, titolo, testo, stato, deciso_da) values ('tribu', 'Già decisa', 'Prova', 'confermata', u_adm); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · una proposta non può nascere già confermata\n';
  msg := '';
  begin insert into public.assistant_proposals (studio_id, titolo, testo, user_id) values ('tribu', 'A nome di un altro', 'Prova', u_a); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · non si propone a nome di un altro\n';
  msg := '';
  begin update public.assistant_proposals set testo = 'Riscritta' where id = prop; exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · il testo di una proposta non si riscrive\n';
  msg := '';
  begin update public.assistant_proposals set stato = 'confermata', deciso_da = u_a where id = prop; exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · non si decide a nome di un altro\n';
  update public.assistant_proposals set stato = 'confermata', deciso_da = u_adm where id = prop;
  select count(*) into n from public.assistant_proposals where id = prop and stato = 'confermata' and deciso_da = u_adm and deciso_il is not null;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · confermare registra chi e quando\n';
  update public.assistant_proposals set stato = 'scartata', deciso_da = u_adm where id = prop;
  get diagnostics n = row_count;
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · una proposta già decisa non si cambia\n';
  msg := '';
  begin delete from public.assistant_proposals where id = prop; exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · il registro delle proposte non si cancella\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.assistant_proposals;
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · un insegnante non vede le proposte\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_pz, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.assistant_proposals;
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · il Pozzo non vede le proposte di Tribù\n';
  msg := '';
  begin insert into public.assistant_proposals (studio_id, titolo, testo) values ('tribu', 'Dal Pozzo', 'Prova'); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · il Pozzo non può proporre per Tribù\n';
  execute 'reset role';

  -- REGISTRO DELLE AZIONI: evento creato, foto scelta, bozza scritta
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  for t_azione in select unnest(array['evento', 'foto', 'bozza']) loop
    insert into public.assistant_proposals (studio_id, tipo, titolo, testo) values ('tribu', t_azione, 'Azione ' || t_azione, 'Prova') returning id into prop;
    update public.assistant_proposals set stato = 'confermata', deciso_da = u_adm where id = prop;
  end loop;
  select count(*) into n from public.assistant_proposals where tipo in ('evento', 'foto', 'bozza') and stato = 'confermata' and deciso_il is not null;
  esiti := esiti || case when n = 3 then 'OK' else 'DA SISTEMARE' end || E' · evento creato, foto scelta e bozza scritta restano nel registro con chi e quando\n';
  msg := '';
  begin insert into public.assistant_proposals (studio_id, tipo, titolo, testo) values ('tribu', 'pubblicato', 'Prova', 'Prova'); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '23514' then 'OK' else 'DA SISTEMARE' end || E' · nel registro entrano solo i tipi previsti\n';
  execute 'reset role';

  -- CHI NON È ENTRATO
  esiti := esiti || case when not has_function_privilege('anon', 'public.ass_riserva(text,text)', 'execute')
    and not has_function_privilege('anon', 'public.ass_limiti_oggi(text,text)', 'execute')
    and not has_function_privilege('anon', 'public.ass_chiudi_uso(uuid,int,int)', 'execute')
    and has_function_privilege('authenticated', 'public.ass_riserva(text,text)', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · chi non è entrato (anon) non può usare nessuna funzione dell''assistente\n';
  select count(*) into n from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon' and table_name like 'assistant_%';
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · nessuna tabella dell''assistente è aperta a chi non è entrato\n';
  select count(*) into n from pg_tables where schemaname = 'public' and tablename like 'assistant_%' and rowsecurity;
  esiti := esiti || case when n = 2 then 'OK' else 'DA SISTEMARE' end || E' · le due tabelle dell''assistente hanno la sicurezza per riga accesa\n';

  raise exception E'CONTROLLO DELL''ASSISTENTE (non resta nulla nel database)\n%', esiti;
end
$$;
