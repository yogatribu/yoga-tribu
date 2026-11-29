-- Controllo di ruoli, permessi, foto, modulo del sito e assistente (dopo 1t-ruoli-permessi-foto-limiti.sql).
-- Si incolla nell'SQL Editor e si preme Run. Finisce SEMPRE con un messaggio rosso: è voluto, serve a non lasciare nulla nel database.
-- Il messaggio elenca i controlli: ogni riga deve cominciare con OK. Se una riga dice DA SISTEMARE, mandami il messaggio intero.

do $$
declare
  esiti text := '';
  u_ges uuid := gen_random_uuid();   -- titolare di Tribù
  u_adm uuid := gen_random_uuid();   -- responsabile di Tribù
  u_ins uuid := gen_random_uuid();   -- insegnante senza permessi in più
  u_sara uuid := gen_random_uuid();  -- insegnante dei percorsi
  u_pz uuid := gen_random_uuid();    -- responsabile del Pozzo
  u_x uuid := gen_random_uuid();     -- persona senza nessun ruolo
  v_resp uuid;                       -- teachers: riga "Responsabile"
  v_norm uuid;                       -- teachers: riga normale
  ev_norm uuid;
  ev_per uuid;
  pers uuid;
  pers2 uuid;
  pers3 uuid;
  reg uuid;
  uso uuid;
  msg text;
  n int;
  r text;
begin
  insert into auth.users (id, email) values
    (u_ges, 'ges@prova.invalid'), (u_adm, 'adm@prova.invalid'), (u_ins, 'ins@prova.invalid'),
    (u_sara, 'sara@prova.invalid'), (u_pz, 'pz@prova.invalid'), (u_x, 'x@prova.invalid');
  insert into public.memberships (user_id, studio_id, ruolo) values
    (u_ges, 'tribu', 'gestione'), (u_adm, 'tribu', 'amministrazione'), (u_ins, 'tribu', 'insegnante'),
    (u_sara, 'tribu', 'insegnante'), (u_pz, 'pozzo', 'amministrazione');
  insert into public.teachers (studio_id, nome, email, responsabile) values ('tribu', 'Prova Resp', 'resp@prova.invalid', true) returning id into v_resp;
  insert into public.teachers (studio_id, nome, email, responsabile) values ('tribu', 'Prova Norm', 'norm@prova.invalid', false) returning id into v_norm;
  insert into public.teachers (studio_id, nome, email, fa_percorsi) values ('tribu', 'Prova Sara', 'sara@prova.invalid', true);
  update public.teachers set user_id = u_sara where nome = 'Prova Sara' and studio_id = 'tribu';
  insert into public.people (studio_id, nome, creato_da) values ('tribu', 'Prova Persona', u_adm) returning id into pers;
  insert into public.people (studio_id, nome, creato_da) values ('tribu', 'Prova Allievo Dell''Insegnante', u_ins) returning id into pers2;
  insert into public.people (studio_id, nome, creato_da) values ('tribu', 'Prova Allieva Di Sara', u_sara) returning id into pers3;

  -- ================= RUOLI (problema 1) =================
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin insert into public.memberships (user_id, studio_id, ruolo) values (u_x, 'tribu', 'amministrazione'); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · un responsabile non può dare un ruolo a un account scrivendo nei ruoli\n';
  msg := '';
  begin update public.memberships set ruolo = 'insegnante' where user_id = u_ges and studio_id = 'tribu'; exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · un responsabile non può togliere il ruolo al titolare\n';
  select count(*) into n from public.memberships where user_id = u_adm and studio_id = 'tribu';
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · ognuno continua a leggere il proprio ruolo\n';
  msg := '';
  begin update public.teachers set email = 'altra@prova.invalid' where id = v_resp; exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg like 'Solo il titolare%' then 'OK' else 'DA SISTEMARE' end || E' · un responsabile non può cambiare l''email di chi è responsabile\n';
  msg := '';
  begin update public.teachers set attivo = false where id = v_resp; exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg like 'Solo il titolare%' then 'OK' else 'DA SISTEMARE' end || E' · un responsabile non può togliere dall''elenco chi è responsabile\n';
  msg := '';
  begin update public.teachers set email = 'norm2@prova.invalid' where id = v_norm; exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = '' then 'OK' else 'DA SISTEMARE' end || E' · un responsabile cambia ancora l''email di un insegnante normale\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_ges, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin update public.teachers set email = 'resp2@prova.invalid' where id = v_resp; exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = '' then 'OK' else 'DA SISTEMARE' end || E' · il titolare cambia ancora i responsabili\n';
  execute 'reset role';
  select ruolo::text into r from public.memberships where user_id = u_ges and studio_id = 'tribu';
  esiti := esiti || case when r = 'gestione' then 'OK' else 'DA SISTEMARE' end || E' · il titolare è ancora titolare\n';
  insert into auth.users (id, email) values (gen_random_uuid(), 'norm2@prova.invalid');
  select count(*) into n from public.memberships m join auth.users a on a.id = m.user_id where a.email = 'norm2@prova.invalid' and m.ruolo = 'insegnante';
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · chi entra riceve ancora il ruolo dall''elenco degli insegnanti\n';

  -- ================= PERMESSI (problema 10) =================
  -- Percorsi
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin
    insert into public.events (tipo, titolo, da, luogo, posti, studio_origine, solo_studio, passo, creato_da)
    values ('percorso', 'Percorso dell''insegnante', current_date + 10, 'Studio', 10, 'tribu', 'tribu', 'gravidanza', u_ins);
  exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · un insegnante qualunque non crea percorsi\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_sara, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin
    insert into public.events (tipo, titolo, da, luogo, posti, studio_origine, solo_studio, passo, creato_da)
    values ('percorso', 'Percorso di Sara', current_date + 10, 'Studio', 10, 'tribu', 'tribu', 'gravidanza', u_sara) returning id into ev_per;
  exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = '' then 'OK' else 'DA SISTEMARE' end || E' · l''insegnante dei percorsi crea un percorso\n';
  msg := '';
  begin
    insert into public.events (tipo, titolo, da, luogo, posti, studio_origine, solo_studio, passo, creato_da)
    values ('percorso', 'Percorso aperto a tutti', current_date + 10, 'Studio', 10, 'tribu', null, 'gravidanza', u_sara);
  exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · un percorso non si può rendere visibile anche all''altro studio\n';
  msg := '';
  begin update public.events set solo_studio = null where id = ev_per; exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · nemmeno modificando un percorso già creato\n';
  msg := '';
  begin
    insert into public.events (tipo, titolo, da, luogo, posti, studio_origine, solo_studio, creato_da)
    values ('workshop', 'Evento di Sara', current_date + 10, 'Studio', 10, 'tribu', 'tribu', u_sara);
  exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · l''insegnante dei percorsi non crea eventi normali\n';
  insert into public.event_registrations (event_id, studio_id, person_id, nome, creato_da) values (ev_per, 'tribu', pers3, 'Prova Allieva Di Sara', u_sara) returning id into reg;
  select count(*) into n from public.event_registrations where event_id = ev_per;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · l''insegnante dei percorsi iscrive e vede le iscrizioni ai suoi percorsi\n';
  execute 'reset role';
  -- Un percorso con iscritti: un insegnante qualunque non lo cancella e non tocca le iscrizioni
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  delete from public.events where id = ev_per;
  get diagnostics n = row_count;
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · un insegnante qualunque non cancella un percorso con le sue iscrizioni\n';
  update public.event_registrations set stato = 'lista' where id = reg;
  get diagnostics n = row_count;
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · e non cambia le iscrizioni ai percorsi\n';
  execute 'reset role';
  select count(*) into n from public.events where id = ev_per;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · il percorso è ancora lì\n';

  -- Iscrizioni agli eventi normali: le cancella solo un responsabile
  insert into public.events (tipo, titolo, da, luogo, posti, studio_origine, solo_studio, creato_da)
  values ('workshop', 'Evento normale di prova', current_date + 20, 'Studio', 10, 'tribu', 'tribu', u_adm) returning id into ev_norm;
  insert into public.event_registrations (event_id, studio_id, person_id, nome, creato_da) values (ev_norm, 'tribu', pers, 'Prova Persona', u_adm) returning id into reg;
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  delete from public.event_registrations where id = reg;
  get diagnostics n = row_count;
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · un insegnante non cancella le iscrizioni agli eventi\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  delete from public.event_registrations where id = reg;
  get diagnostics n = row_count;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · un responsabile le cancella\n';
  execute 'reset role';

  -- Crediti illimitati
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin update public.people set crediti_illimitati = true where id = pers2; exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg like 'Solo un responsabile%' then 'OK' else 'DA SISTEMARE' end || E' · un insegnante non accende i crediti illimitati\n';
  msg := '';
  begin update public.people set cognome = 'Rossi' where id = pers2; exception when others then msg := sqlerrm; end;
  select count(*) into n from public.people where id = pers2 and cognome = 'Rossi';
  esiti := esiti || case when msg = '' and n = 1 then 'OK' else 'DA SISTEMARE' end || E' · le altre modifiche a un suo allievo funzionano ancora\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin update public.people set crediti_illimitati = true where id = pers; exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = '' then 'OK' else 'DA SISTEMARE' end || E' · un responsabile li accende\n';
  execute 'reset role';

  -- Planner
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin insert into public.content_posts (studio_id, riga_id) values ('tribu', 'prova~1'); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · un insegnante non scrive nel planner\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin insert into public.content_posts (studio_id, riga_id) values ('tribu', 'prova~1'); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = '' then 'OK' else 'DA SISTEMARE' end || E' · un responsabile sì\n';
  execute 'reset role';

  -- ================= FOTO (problema 12) =================
  -- Le regole dell'archivio si leggono dall'elenco delle regole (Supabase non lascia scrivere a mano nell'archivio).
  select count(*) into n from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'eventi_foto_%'
    and coalesce(qual, '') || coalesce(with_check, '') like '%foldername%';
  esiti := esiti || case when n = 4 then 'OK' else 'DA SISTEMARE' end || E' · le regole delle foto guardano la cartella dello studio (lettura, caricamento, modifica, cancellazione)\n';
  select count(*) into n from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'eventi_foto_lettura' and cmd = 'SELECT' and roles::text not like '%anon%' and roles::text not like '%public%';
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · i responsabili leggono la cartella del proprio studio (serve a cancellare davvero)\n';
  select count(*) into n from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'eventi_foto_%' and (roles::text like '%anon%' or roles::text like '%public%');
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · nessuna regola delle foto è aperta a chi non è entrato\n';

  -- ================= MODULO DEL SITO (problema 11) =================
  perform set_config('request.headers', '{"cf-connecting-ip":"203.0.113.7"}', true);
  n := 0;
  for i in 1..5 loop
    r := public.contatto_dal_sito('tribu', 'Prova Limite ' || i, '+39 000 000 10' || lpad(i::text, 2, '0'), '', '', '', '');
    if r = 'ok' then n := n + 1; end if;
  end loop;
  esiti := esiti || case when n = 5 then 'OK' else 'DA SISTEMARE' end || E' · dallo stesso indirizzo passano 5 messaggi all''ora\n';
  r := public.contatto_dal_sito('tribu', 'Prova Limite 6', '+39 000 000 1006', '', '', '', '');
  esiti := esiti || case when r = 'troppi' then 'OK' else 'DA SISTEMARE' end || E' · il sesto dallo stesso indirizzo no\n';
  perform set_config('request.headers', '{"cf-connecting-ip":"203.0.113.8"}', true);
  r := public.contatto_dal_sito('tribu', 'Prova Altra Persona', '+39 000 000 2001', '', '', '', '');
  esiti := esiti || case when r = 'ok' then 'OK' else 'DA SISTEMARE' end || E' · un altro indirizzo passa (le persone vere non restano fuori)\n';
  select count(*) into n from public.contatti_sito_tentativi where impronta like '%203.0.113%';
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · dell''indirizzo si conserva solo un''impronta, mai l''indirizzo\n';
  perform set_config('request.headers', '', true);
  r := public.contatto_dal_sito('tribu', 'Prova Senza Indirizzo', '+39 000 000 3001', '', '', '', '');
  esiti := esiti || case when r = 'ok' then 'OK' else 'DA SISTEMARE' end || E' · senza indirizzo il modulo funziona comunque\n';
  esiti := esiti || case when has_function_privilege('anon', 'public.contatto_dal_sito(text,text,text,text,text,text,text)', 'execute')
    and not has_function_privilege('authenticated', 'public.contatto_dal_sito(text,text,text,text,text,text,text)', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · il sito (anon) usa il modulo, chi è entrato no\n';
  select count(*) into n from information_schema.role_table_grants where table_schema = 'public' and table_name = 'contatti_sito_tentativi' and grantee in ('anon', 'authenticated');
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · la tabella dei tentativi non è aperta a nessuno\n';

  -- ================= ASSISTENTE (problema 21) =================
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  uso := public.ass_riserva('tribu', 'bozza');
  msg := '';
  begin select count(*) into n from public.assistant_usage; exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · nessuno legge gli usi dall''app (l''identificativo di un uso in corso resta segreto)\n';
  perform public.ass_chiudi_uso(uso, 1000, 200);
  perform public.ass_chiudi_uso(uso, 0, 0);
  perform public.ass_rilascia(uso);
  execute 'reset role';
  select count(*) into n from public.assistant_usage where id = uso and token_in = 1000 and token_out = 200 and chiuso;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · un uso chiuso non si azzera e non si restituisce più\n';
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  uso := public.ass_riserva('tribu', 'bozza');
  perform public.ass_rilascia(uso);
  execute 'reset role';
  select count(*) into n from public.assistant_usage where id = uso;
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · un uso aperto (chiamata mai partita) si restituisce ancora\n';

  -- ================= CHI NON È ENTRATO =================
  esiti := esiti || case when not has_function_privilege('anon', 'public.puo_percorsi(text)', 'execute')
    and has_function_privilege('authenticated', 'public.puo_percorsi(text)', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · la funzione dei percorsi non è chiamabile da chi non è entrato\n';
  esiti := esiti || case when not has_function_privilege('authenticated', 'public.solo_responsabile_cambia_illimitati()', 'execute')
    and not has_function_privilege('anon', 'public.solo_responsabile_cambia_illimitati()', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · il controllo dei crediti illimitati scatta da solo, nessuno lo chiama\n';

  raise exception E'CONTROLLO DI RUOLI, PERMESSI, FOTO, MODULO DEL SITO E ASSISTENTE (non resta nulla nel database)\n%', esiti;
end
$$;
