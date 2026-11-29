-- Controllo di "contatto e cronologia insieme" (dopo 1w-aggiorna-contatto.sql).
-- Si incolla nell'SQL Editor e si preme Run. Finisce SEMPRE con un messaggio rosso: è voluto, serve a non lasciare nulla nel database.
-- Il messaggio elenca i controlli: ogni riga deve cominciare con OK. Se una riga dice DA SISTEMARE, mandami il messaggio intero.

do $$
declare
  esiti text := '';
  u_ins uuid := gen_random_uuid();     -- insegnante di Tribù
  u_pz uuid := gen_random_uuid();      -- responsabile del Pozzo
  l1 uuid;
  msg text;
  n int;
begin
  insert into auth.users (id, email) values (u_ins, 'ins@prova.invalid'), (u_pz, 'pz@prova.invalid');
  insert into public.memberships (user_id, studio_id, ruolo) values (u_ins, 'tribu', 'insegnante'), (u_pz, 'pozzo', 'amministrazione');
  insert into public.leads (studio_id, nome, creato_da) values ('tribu', 'Prova Contatto', u_ins) returning id into l1;

  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.aggiorna_contatto(l1, '{"fase": "prova_fissata", "prova_il": "2026-12-10", "prova_ora": "19:15", "prova_tipo": "Flessibilità", "ha_avuto_prova": true, "richiamo_il": null}'::jsonb, 'cambio_fase', 'Prova fissata');
  select count(*) into n from public.leads where id = l1 and fase = 'prova_fissata' and prova_il = '2026-12-10' and prova_ora = '19:15' and ha_avuto_prova and richiamo_il is null;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · il contatto cambia come richiesto\n';
  select count(*) into n from public.lead_events where lead_id = l1 and tipo = 'cambio_fase' and testo = 'Prova fissata' and autore = u_ins;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · e nello stesso momento si scrive la cronologia, a nome di chi ha fatto il cambio\n';

  -- I campi non nominati restano com'erano
  perform public.aggiorna_contatto(l1, '{"assenze": 2}'::jsonb);
  select count(*) into n from public.leads where id = l1 and assenze = 2 and fase = 'prova_fissata' and prova_ora = '19:15';
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · i campi non nominati restano com''erano\n';
  select count(*) into n from public.lead_events where lead_id = l1;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · senza tipo non si scrive nessuna riga di cronologia\n';

  -- Tutto o niente: un valore sbagliato annulla anche la cronologia
  msg := '';
  begin perform public.aggiorna_contatto(l1, '{"fase": "inventata"}'::jsonb, 'cambio_fase', 'Non deve restare'); exception when others then msg := sqlstate; end;
  select count(*) into n from public.lead_events where lead_id = l1 and testo = 'Non deve restare';
  esiti := esiti || case when msg <> '' and n = 0 then 'OK' else 'DA SISTEMARE' end || E' · se qualcosa non va non resta né il cambio né la cronologia\n';

  -- Non si cambia ciò che non è nell'elenco (per esempio lo studio del contatto)
  perform public.aggiorna_contatto(l1, '{"studio_id": "pozzo", "nome": "Cambiato"}'::jsonb);
  select count(*) into n from public.leads where id = l1 and studio_id = 'tribu' and nome = 'Prova Contatto';
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · lo studio e il nome del contatto non si cambiano da qui\n';

  -- Valgono le regole di sempre: un altro studio non tocca il contatto
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_pz, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := '';
  begin perform public.aggiorna_contatto(l1, '{"fase": "iscritto"}'::jsonb, 'cambio_fase', 'Dal Pozzo'); exception when others then msg := sqlerrm; end;
  execute 'reset role';
  select count(*) into n from public.leads where id = l1 and fase = 'prova_fissata';
  esiti := esiti || case when msg = 'non_trovato' and n = 1 then 'OK' else 'DA SISTEMARE' end || E' · il Pozzo non tocca i contatti di Tribù\n';
  msg := '';
  execute 'set local role anon';
  begin perform public.aggiorna_contatto(l1, '{"fase": "iscritto"}'::jsonb); exception when others then msg := sqlerrm; end;
  execute 'reset role';
  esiti := esiti || case when msg <> '' then 'OK' else 'DA SISTEMARE' end || E' · senza accesso non si fa niente\n';
  esiti := esiti || case when not has_function_privilege('anon', 'public.aggiorna_contatto(uuid,jsonb,text,text)', 'execute')
    and has_function_privilege('authenticated', 'public.aggiorna_contatto(uuid,jsonb,text,text)', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · chi non è entrato (anon) non può usarla\n';

  raise exception E'CONTROLLO DI CONTATTO E CRONOLOGIA INSIEME (non resta nulla nel database)\n%', esiti;
end
$$;
