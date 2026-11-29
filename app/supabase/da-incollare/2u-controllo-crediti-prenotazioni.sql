-- Controllo di prenotazioni, crediti, vendite, lezioni ferme e iscrizioni agli eventi (dopo 1u-crediti-prenotazioni.sql).
-- Si incolla nell'SQL Editor e si preme Run. Finisce SEMPRE con un messaggio rosso: è voluto, serve a non lasciare nulla nel database.
-- Il messaggio elenca i controlli: ogni riga deve cominciare con OK. Se una riga dice DA SISTEMARE, mandami il messaggio intero.
-- Prova ogni funzione come la userebbe l'app: prenotare, disdire due volte, restituire due volte, vendere con lo stesso tocco due volte,
-- fermare una lezione. Poi annulla tutto.

do $$
declare
  esiti text := '';
  u_adm uuid := gen_random_uuid();     -- responsabile di Tribù
  u_ins uuid := gen_random_uuid();     -- insegnante di Tribù (con una lezione sua)
  u_pz uuid := gen_random_uuid();      -- responsabile del Pozzo
  u_x uuid := gen_random_uuid();       -- persona senza nessun ruolo
  p1 uuid; p2 uuid; p3 uuid; p4 uuid; p5 uuid; pi uuid; pp uuid;
  t1 uuid; t_tardi uuid; t_inizio uuid; t_ferma uuid; t_pozzo uuid; t_vecchia uuid; t_vuota uuid;
  d_fut date := current_date + 10;
  d_fut2 date := current_date + 20;
  d_ieri date;
  ora_roma timestamp := (now() at time zone 'Europe/Rome') + interval '1 hour';
  ora_roma_prima timestamp := (now() at time zone 'Europe/Rome') - interval '1 hour';
  b1 uuid; b2 uuid; b3 uuid; b4 uuid; bt uuid; bi uuid;
  r jsonb;
  v uuid; v2 uuid; v3 uuid;
  pk uuid; pk_pozzo uuid;
  ev uuid; reg1 uuid; reg2 uuid; reg3 uuid;
  msg text;
  n int;
  s int;
begin
  insert into auth.users (id, email) values (u_adm, 'adm@prova.invalid'), (u_ins, 'ins@prova.invalid'), (u_pz, 'pz@prova.invalid'), (u_x, 'x@prova.invalid');
  insert into public.memberships (user_id, studio_id, ruolo) values (u_adm, 'tribu', 'amministrazione'), (u_ins, 'tribu', 'insegnante'), (u_pz, 'pozzo', 'amministrazione');
  insert into public.teachers (studio_id, nome, email) values ('tribu', 'Prova Ins', 'ins@prova.invalid');

  -- Lezioni di prova (posti: 2)
  insert into public.lesson_templates (studio_id, giorno, ora, stile, tipo, insegnante, posti) values ('tribu', extract(dow from d_fut)::int, '10:00', 'iyengar', 'Prova', 'Altro', 2) returning id into t1;
  insert into public.lesson_templates (studio_id, giorno, ora, stile, tipo, insegnante, posti) values ('tribu', extract(dow from ora_roma::date)::int, to_char(ora_roma, 'HH24:MI'), 'iyengar', 'Tra un''ora', 'Altro', 5) returning id into t_tardi;
  insert into public.lesson_templates (studio_id, giorno, ora, stile, tipo, insegnante, posti) values ('tribu', extract(dow from ora_roma_prima::date)::int, to_char(ora_roma_prima, 'HH24:MI'), 'iyengar', 'Un''ora fa', 'Altro', 5) returning id into t_inizio;
  insert into public.lesson_templates (studio_id, giorno, ora, stile, tipo, insegnante, posti) values ('tribu', extract(dow from d_fut2)::int, '18:00', 'iyengar', 'Da fermare', 'Prova Ins', 5) returning id into t_ferma;
  insert into public.lesson_templates (studio_id, giorno, ora, stile, tipo, insegnante, posti) values ('pozzo', extract(dow from d_fut)::int, '10:00', 'livello-1', 'Pozzo', 'Altro', 5) returning id into t_pozzo;
  insert into public.lesson_templates (studio_id, giorno, ora, stile, tipo, insegnante, posti) values ('tribu', extract(dow from d_fut2)::int, '19:00', 'iyengar', 'Vuota', 'Altro', 5) returning id into t_vuota;

  insert into public.people (studio_id, nome, cognome) values ('tribu', 'Prova', 'Uno') returning id into p1;
  insert into public.people (studio_id, nome, cognome) values ('tribu', 'Prova', 'Due') returning id into p2;
  insert into public.people (studio_id, nome, cognome) values ('tribu', 'Prova', 'Tre') returning id into p3;
  insert into public.people (studio_id, nome, cognome) values ('tribu', 'Prova', 'Senza crediti') returning id into p4;
  insert into public.people (studio_id, nome, cognome) values ('tribu', 'Prova', 'Cinque') returning id into p5;
  insert into public.people (studio_id, nome, cognome, crediti_illimitati) values ('tribu', 'Prova', 'Illimitata', true) returning id into pi;
  insert into public.people (studio_id, nome, cognome) values ('pozzo', 'Prova', 'Pozzo') returning id into pp;
  insert into public.credit_ledger (studio_id, person_id, delta, motivo) values ('tribu', p1, 5, 'Prova'), ('tribu', p2, 5, 'Prova'), ('tribu', p3, 1, 'Prova'), ('tribu', pi, 0 + 1, 'Prova');
  select id into pk from public.packages where studio_id = 'tribu' and crediti = 10 order by ordine limit 1;
  select id into pk_pozzo from public.packages where studio_id = 'pozzo' order by ordine limit 1;

  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  -- ================= PRENOTARE =================
  b1 := public.prenota_lezione('tribu', t1, d_fut, p1);
  select (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p1) into s;
  esiti := esiti || case when s = 4 and (select stato from public.bookings where id = b1) = 'prenotata' then 'OK' else 'DA SISTEMARE' end || E' · prenotare toglie un credito e dà il posto, in un passo\n';
  msg := ''; begin perform public.prenota_lezione('tribu', t1, d_fut, p1); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'gia_prenotata' and (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p1) = 4 then 'OK' else 'DA SISTEMARE' end || E' · la stessa persona non si prenota due volte (e non paga due volte)\n';
  msg := ''; begin perform public.prenota_lezione('tribu', t1, d_fut, p4); exception when others then msg := sqlerrm; end;
  select count(*) into n from public.bookings where person_id = p4;
  esiti := esiti || case when msg = 'senza_crediti' and n = 0 then 'OK' else 'DA SISTEMARE' end || E' · senza crediti non si prenota, e non resta nessuna prenotazione a metà\n';
  b2 := public.prenota_lezione('tribu', t1, d_fut, p2);
  msg := ''; begin perform public.prenota_lezione('tribu', t1, d_fut, p3); exception when others then msg := sqlerrm; end;
  select count(*) into n from public.bookings where template_id = t1 and data = d_fut and stato = 'prenotata';
  esiti := esiti || case when msg = 'completa' and n = 2 and (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p3) = 1 then 'OK' else 'DA SISTEMARE' end || E' · l''ultimo posto non si vende due volte: a lezione piena la prenotazione è rifiutata e il credito resta\n';
  b4 := public.prenota_lezione('tribu', t1, d_fut, p4, true);
  b3 := public.prenota_lezione('tribu', t1, d_fut, p3, true);
  execute 'reset role';
  update public.bookings set creato_il = now() - interval '1 hour' where id = b4;   -- la persona senza crediti è in lista da prima
  execute 'set local role authenticated';
  esiti := esiti || case when (select stato from public.bookings where id = b3) = 'lista' and (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p3) = 1 then 'OK' else 'DA SISTEMARE' end || E' · a lezione piena si entra in lista senza pagare\n';
  msg := ''; begin perform public.prenota_lezione('tribu', t_vuota, d_fut2, p3, true); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'posti_liberi' then 'OK' else 'DA SISTEMARE' end || E' · con posti liberi non si entra in lista\n';
  msg := ''; begin perform public.prenota_lezione('tribu', t1, d_fut + 1, p3); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_trovato' then 'OK' else 'DA SISTEMARE' end || E' · il giorno deve essere quello della lezione\n';
  msg := ''; begin perform public.prenota_lezione('tribu', t_inizio, ora_roma_prima::date, p3); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'lezione_iniziata' then 'OK' else 'DA SISTEMARE' end || E' · una lezione già iniziata (ora di Roma) non si prenota\n';
  msg := ''; begin perform public.prenota_lezione('tribu', t1, d_fut, pp); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_trovato' then 'OK' else 'DA SISTEMARE' end || E' · non si prenota una persona dell''altro studio\n';
  msg := ''; begin perform public.prenota_lezione('tribu', t_pozzo, d_fut, p3); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_trovato' then 'OK' else 'DA SISTEMARE' end || E' · non si prenota una lezione dell''altro studio\n';

  -- ================= DISDIRE =================
  r := public.disdici_prenotazione(b1);
  esiti := esiti || case when (r ->> 'tardiva')::boolean = false and (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p1) = 5 and (select stato from public.bookings where id = b1) = 'annullata' then 'OK' else 'DA SISTEMARE' end || E' · disdetta in tempo: il credito torna\n';
  esiti := esiti || case when (r ->> 'entrata') = 'Prova Tre' and (select stato from public.bookings where id = b3) = 'prenotata' and (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p3) = 0
    and (select stato from public.bookings where id = b4) = 'lista' then 'OK' else 'DA SISTEMARE' end || E' · entra dalla lista il primo che ha un credito (chi non ne ha resta in lista) e paga il suo credito\n';
  msg := ''; begin perform public.disdici_prenotazione(b1); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_piu_prenotata' and (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p1) = 5 and (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p3) = 0 then 'OK' else 'DA SISTEMARE' end || E' · la stessa disdetta fatta due volte non restituisce il credito due volte\n';
  select count(*) into n from public.credit_ledger where person_id = p1 and motivo like 'Disdetta in tempo%';
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · nel registro c''è una sola riga di disdetta\n';

  -- Disdetta tardiva (lezione tra un''ora) e restituzione
  bt := public.prenota_lezione('tribu', t_tardi, ora_roma::date, p1);
  r := public.disdici_prenotazione(bt);
  esiti := esiti || case when (r ->> 'tardiva')::boolean and (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p1) = 4 and (select stato from public.bookings where id = bt) = 'tardiva' then 'OK' else 'DA SISTEMARE' end || E' · disdetta con meno di 2 ore: il credito non torna\n';
  perform public.restituisci_credito(bt);
  esiti := esiti || case when (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p1) = 5 and (select stato from public.bookings where id = bt) = 'restituita' then 'OK' else 'DA SISTEMARE' end || E' · lo studio restituisce il credito\n';
  msg := ''; begin perform public.restituisci_credito(bt); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_tardiva' and (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p1) = 5 then 'OK' else 'DA SISTEMARE' end || E' · e lo restituisce una volta sola\n';
  msg := ''; begin perform public.restituisci_credito(b1); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_tardiva' then 'OK' else 'DA SISTEMARE' end || E' · una disdetta in tempo non si restituisce (il credito è già tornato)\n';

  -- Crediti illimitati: nessun credito mosso
  bi := public.prenota_lezione('tribu', t_tardi, ora_roma::date, pi);
  perform public.disdici_prenotazione(bi);
  perform public.restituisci_credito(bi);
  select count(*) into n from public.credit_ledger where person_id = pi and delta <> 1;
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · con i crediti illimitati prenotare, disdire e restituire non muovono crediti\n';

  -- ================= CHI PUÒ =================
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := ''; begin perform public.prenota_lezione('tribu', t1, d_fut, p3); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_autorizzato' then 'OK' else 'DA SISTEMARE' end || E' · un insegnante non prenota (muove crediti)\n';
  msg := ''; begin perform public.vendi_pacchetto('tribu', p1, pk, null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_autorizzato' then 'OK' else 'DA SISTEMARE' end || E' · un insegnante non vende\n';
  msg := ''; begin perform public.disdici_prenotazione(b3); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_autorizzato' then 'OK' else 'DA SISTEMARE' end || E' · un insegnante non disdice\n';
  msg := ''; begin insert into public.bookings (studio_id, template_id, data, person_id, creato_da) values ('tribu', t1, d_fut, p4, u_ins); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · le prenotazioni non si scrivono più direttamente dall''app\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_pz, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := ''; begin perform public.disdici_prenotazione(b3); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_autorizzato' then 'OK' else 'DA SISTEMARE' end || E' · il Pozzo non tocca le prenotazioni di Tribù\n';
  msg := ''; begin perform public.vendi_pacchetto('tribu', p1, pk, null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_autorizzato' then 'OK' else 'DA SISTEMARE' end || E' · e non vende a Tribù\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_x, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := ''; begin perform public.prenota_lezione('tribu', t1, d_fut, p3); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_autorizzato' then 'OK' else 'DA SISTEMARE' end || E' · chi non ha nessun ruolo non fa niente\n';
  execute 'reset role';

  -- ================= VENDERE, INCASSARE, ANNULLARE =================
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  v := public.vendi_pacchetto('tribu', p5, pk, '11111111-1111-1111-1111-111111111111');
  v2 := public.vendi_pacchetto('tribu', p5, pk, '11111111-1111-1111-1111-111111111111');
  select count(*) into n from public.purchases where person_id = p5;
  esiti := esiti || case when v = v2 and n = 1 and (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p5) = 10 then 'OK' else 'DA SISTEMARE' end || E' · lo stesso tocco su "Vendi" due volte vende una volta sola e dà i crediti una volta sola\n';
  select count(*) into n from public.purchases a where a.id = v and a.nome = '10 lezioni' and a.crediti = 10 and a.prezzo_cent = 15000 and a.scade_il = (now() at time zone 'Europe/Rome')::date + 90 and not a.incassato and a.creato_da = u_adm;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · nome, crediti, prezzo e scadenza li decide il database dal pacchetto, non il telefono\n';
  select t.da_incassare_cent into n from public.person_totals t where t.person_id = p5;
  esiti := esiti || case when n = 15000 then 'OK' else 'DA SISTEMARE' end || E' · la vendita è "da incassare"\n';
  msg := ''; begin perform public.vendi_pacchetto('tribu', p5, pk_pozzo, null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_trovato' then 'OK' else 'DA SISTEMARE' end || E' · non si vende un pacchetto dell''altro studio\n';
  msg := ''; begin perform public.vendi_pacchetto('tribu', p1, pk, '11111111-1111-1111-1111-111111111111'); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_valido' then 'OK' else 'DA SISTEMARE' end || E' · una chiave già usata per un''altra persona è rifiutata\n';
  perform public.segna_incassato(v);
  perform public.segna_incassato(v);
  select t.da_incassare_cent into n from public.person_totals t where t.person_id = p5;
  esiti := esiti || case when n = 0 and (select incassato_da from public.purchases where id = v) = u_adm then 'OK' else 'DA SISTEMARE' end || E' · incassare registra chi, e un secondo tocco non cambia niente\n';
  msg := ''; begin perform public.annulla_vendita(v); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'incassato' then 'OK' else 'DA SISTEMARE' end || E' · una vendita incassata non si annulla prima di annullare l''incasso\n';
  perform public.annulla_incasso(v);
  select t.da_incassare_cent into n from public.person_totals t where t.person_id = p5;
  esiti := esiti || case when n = 15000 and (select incasso_annullato_da from public.purchases where id = v) = u_adm and (select incasso_annullato_il from public.purchases where id = v) is not null then 'OK' else 'DA SISTEMARE' end || E' · l''incasso si annulla (con chi e quando) e torna da incassare\n';
  msg := ''; begin perform public.annulla_incasso(v); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_incassato' then 'OK' else 'DA SISTEMARE' end || E' · e non si annulla due volte\n';
  -- crediti già usati: l'annullamento si ferma
  insert into public.credit_ledger (studio_id, person_id, delta, motivo, creato_da) values ('tribu', p5, -9, 'Prova uso', u_adm);
  msg := ''; begin perform public.annulla_vendita(v); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'crediti_gia_usati' and (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p5) = 1 then 'OK' else 'DA SISTEMARE' end || E' · se i crediti sono già stati usati l''annullamento si ferma (si corregge a mano)\n';
  insert into public.credit_ledger (studio_id, person_id, delta, motivo, creato_da) values ('tribu', p5, 9, 'Prova rimessi', u_adm);
  perform public.annulla_vendita(v);
  select t.da_incassare_cent into n from public.person_totals t where t.person_id = p5;
  esiti := esiti || case when (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p5) = 0 and n = 0 and (select annullato_da from public.purchases where id = v) = u_adm
    and exists (select 1 from public.credit_ledger where purchase_id = v and delta = -10) then 'OK' else 'DA SISTEMARE' end || E' · annullare una vendita toglie i crediti dal registro, con una riga che dice perché, e non è più da incassare\n';
  msg := ''; begin perform public.annulla_vendita(v); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'gia_annullata' then 'OK' else 'DA SISTEMARE' end || E' · e non si annulla due volte\n';
  msg := ''; begin perform public.segna_incassato(v); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'annullata' then 'OK' else 'DA SISTEMARE' end || E' · una vendita annullata non si incassa (niente incassi falsi)\n';
  msg := ''; begin update public.purchases set incassato = true where id = v; exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '42501' then 'OK' else 'DA SISTEMARE' end || E' · gli acquisti non si scrivono più direttamente dall''app\n';
  execute 'reset role';

  -- ================= LEZIONI FERME =================
  -- Una lezione di Prova Ins con cinque persone: due prenotate, una in lista, una con disdetta tardiva, una con crediti illimitati
  insert into public.credit_ledger (studio_id, person_id, delta, motivo) values ('tribu', p1, 0 + 3, 'Prova per lezione ferma');
  insert into public.bookings (studio_id, template_id, data, person_id, stato) values
    ('tribu', t_ferma, d_fut2, p1, 'prenotata'), ('tribu', t_ferma, d_fut2, p2, 'prenotata'), ('tribu', t_ferma, d_fut2, p3, 'lista'),
    ('tribu', t_ferma, d_fut2, p4, 'tardiva'), ('tribu', t_ferma, d_fut2, pi, 'prenotata');
  select sum((select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = x))::int into s from unnest(array[p1, p2, p3, p4, pi]) x;
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := ''; begin perform public.restituisci_crediti_lezione('tribu', t_ferma, d_fut2); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_autorizzato' then 'OK' else 'DA SISTEMARE' end || E' · l''insegnante non restituisce crediti a mano\n';
  r := public.ferma_lezioni('tribu', 'Prova Ins', d_fut2, d_fut2, 'Sono malata');
  execute 'reset role';
  esiti := esiti || case when (r ->> 'fermate')::int = 1 and (r ->> 'annullate')::int = 5 and (r ->> 'crediti')::int = 3 then 'OK' else 'DA SISTEMARE' end || E' · l''insegnante ferma la sua lezione: 5 prenotazioni annullate, 3 crediti restituiti (non agli illimitati né a chi era in lista)\n';
  select sum((select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = x))::int into n from unnest(array[p1, p2, p3, p4, pi]) x;
  esiti := esiti || case when n = s + 3 then 'OK' else 'DA SISTEMARE' end || E' · i crediti sono tornati davvero nel registro\n';
  select count(*) into n from public.bookings where template_id = t_ferma and stato in ('annullata', 'restituita');
  esiti := esiti || case when n = 5 and not exists (select 1 from public.bookings where template_id = t_ferma and stato in ('prenotata', 'lista', 'tardiva')) then 'OK' else 'DA SISTEMARE' end || E' · nessuna prenotazione resta viva su una lezione ferma\n';
  select count(*) into n from public.lesson_blocks where template_id = t_ferma and data = d_fut2 and motivo = 'Sono malata' and creato_da = u_ins;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · il blocco è registrato con il motivo\n';
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  r := public.ferma_lezioni('tribu', 'Prova Ins', d_fut2, d_fut2, 'Sono malata');
  execute 'reset role';
  select sum((select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = x))::int into n from unnest(array[p1, p2, p3, p4, pi]) x;
  esiti := esiti || case when (r ->> 'fermate')::int = 0 and n = s + 3 then 'OK' else 'DA SISTEMARE' end || E' · fermarla una seconda volta non restituisce niente un''altra volta\n';
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := ''; begin perform public.prenota_lezione('tribu', t_ferma, d_fut2, p1); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'lezione_ferma' then 'OK' else 'DA SISTEMARE' end || E' · su una lezione ferma non si prenota\n';
  r := public.ferma_lezioni('tribu', 'Altro', d_fut, d_fut, null);
  esiti := esiti || case when (r ->> 'fermate')::int >= 1 then 'OK' else 'DA SISTEMARE' end || E' · un responsabile ferma le lezioni di tutti\n';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u_ins, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  r := public.ferma_lezioni('tribu', 'Altro', d_fut2 + 7, d_fut2 + 7, null);
  esiti := esiti || case when (r ->> 'trovate')::int = 0 and (r ->> 'fermate')::int = 0 then 'OK' else 'DA SISTEMARE' end || E' · un insegnante non ferma le lezioni degli altri\n';
  msg := ''; begin perform public.ferma_lezioni('tribu', 'tutti', d_fut, d_fut + 500, null); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'periodo_non_valido' then 'OK' else 'DA SISTEMARE' end || E' · un periodo troppo lungo è rifiutato\n';
  execute 'reset role';

  -- Lezione già ferma (fermata prima della migrazione) con una prenotazione rimasta: la pagina Emergenza la sistema
  d_ieri := (now() at time zone 'Europe/Rome')::date - 1;
  insert into public.lesson_templates (studio_id, giorno, ora, stile, tipo, insegnante, posti) values ('tribu', extract(dow from d_fut)::int, '21:00', 'iyengar', 'Ferma da prima', 'Altro', 5) returning id into t_vecchia;
  insert into public.lesson_blocks (gruppo_id, template_id, studio_id, data, scope, da, a, motivo) values (gen_random_uuid(), t_vecchia, 'tribu', d_fut, 'tutti', d_fut, d_fut, 'Chiusi');
  insert into public.bookings (studio_id, template_id, data, person_id, stato) values ('tribu', t_vecchia, d_fut, p2, 'prenotata');
  s := (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p2);
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  r := public.restituisci_crediti_lezione('tribu', t_vecchia, d_fut);
  execute 'reset role';
  esiti := esiti || case when (r ->> 'annullate')::int = 1 and (r ->> 'crediti')::int = 1 and (select coalesce(sum(delta), 0)::int from public.credit_ledger where person_id = p2) = s + 1 then 'OK' else 'DA SISTEMARE' end || E' · un responsabile restituisce da Emergenza i crediti di una lezione già ferma\n';
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  msg := ''; begin perform public.restituisci_crediti_lezione('tribu', t_vuota, d_fut2); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'non_ferma' then 'OK' else 'DA SISTEMARE' end || E' · e solo di una lezione davvero ferma\n';
  execute 'reset role';
  -- Lezioni passate: si ferma il giorno ma non si toccano le prenotazioni di lezioni già fatte
  insert into public.lesson_templates (studio_id, giorno, ora, stile, tipo, insegnante, posti) values ('tribu', extract(dow from d_ieri)::int, '07:00', 'iyengar', 'Di ieri', 'Altro', 5) returning id into t_vuota;
  insert into public.bookings (studio_id, template_id, data, person_id, stato) values ('tribu', t_vuota, d_ieri, p2, 'prenotata');
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  r := public.ferma_lezioni('tribu', 'Altro', d_ieri, d_ieri, null);
  execute 'reset role';
  esiti := esiti || case when (r ->> 'annullate')::int = 0 and (select stato from public.bookings where template_id = t_vuota) = 'prenotata' then 'OK' else 'DA SISTEMARE' end || E' · una lezione già passata non cambia le prenotazioni fatte (restano lezioni fatte)\n';

  -- ================= ISCRIZIONI AGLI EVENTI =================
  insert into public.events (tipo, titolo, da, luogo, posti, iscritti_fissi, studio_origine, solo_studio, creato_da)
  values ('workshop', 'Evento di prova', d_fut, 'Studio', 3, 1, 'tribu', 'tribu', u_adm) returning id into ev;
  perform set_config('request.jwt.claims', json_build_object('sub', u_adm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.event_registrations (event_id, studio_id, person_id, nome, stato, creato_da) values (ev, 'tribu', p1, 'Prova Uno', 'confermata', u_adm) returning id into reg1;
  insert into public.event_registrations (event_id, studio_id, person_id, nome, stato, creato_da) values (ev, 'tribu', p2, 'Prova Due', 'confermata', u_adm) returning id into reg2;
  msg := ''; begin insert into public.event_registrations (event_id, studio_id, person_id, nome, stato, creato_da) values (ev, 'tribu', p3, 'Prova Tre', 'confermata', u_adm); exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'completa' then 'OK' else 'DA SISTEMARE' end || E' · il database non fa iscrivere oltre i posti (1 fisso + 2 iscritti su 3)\n';
  msg := ''; begin insert into public.event_registrations (event_id, studio_id, person_id, nome, stato, creato_da) values (ev, 'tribu', p1, 'Prova Uno', 'lista', u_adm); exception when others then msg := sqlstate; end;
  esiti := esiti || case when msg = '23505' then 'OK' else 'DA SISTEMARE' end || E' · la stessa persona non si iscrive due volte allo stesso evento\n';
  insert into public.event_registrations (event_id, studio_id, person_id, nome, stato, creato_da) values (ev, 'tribu', p3, 'Prova Tre', 'lista', u_adm) returning id into reg3;
  esiti := esiti || case when (select stato from public.event_registrations where id = reg3) = 'lista' then 'OK' else 'DA SISTEMARE' end || E' · a evento pieno si entra in lista\n';
  msg := ''; begin update public.event_registrations set stato = 'confermata' where id = reg3; exception when others then msg := sqlerrm; end;
  esiti := esiti || case when msg = 'completa' then 'OK' else 'DA SISTEMARE' end || E' · dalla lista non si passa a confermata se non c''è posto\n';
  delete from public.event_registrations where id = reg2;
  update public.event_registrations set stato = 'confermata' where id = reg3;
  esiti := esiti || case when (select stato from public.event_registrations where id = reg3) = 'confermata' then 'OK' else 'DA SISTEMARE' end || E' · liberato un posto, la prima in lista può entrare\n';
  update public.event_registrations set messaggio = 'proposto' where id = reg1;
  esiti := esiti || case when (select messaggio from public.event_registrations where id = reg1) = 'proposto' then 'OK' else 'DA SISTEMARE' end || E' · il messaggio "proposto" si segna ancora\n';
  execute 'reset role';
  esiti := esiti || case when exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'event_registrations_attiva_idx') then 'OK' else 'DA SISTEMARE (ci sono iscrizioni doppie da togliere: l''indice non è stato creato)' end || E' · c''è il vincolo che impedisce le iscrizioni doppie\n';

  -- ================= CHI NON È ENTRATO =================
  esiti := esiti || case when not has_function_privilege('anon', 'public.prenota_lezione(text,uuid,date,uuid,boolean)', 'execute')
    and not has_function_privilege('anon', 'public.disdici_prenotazione(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.restituisci_credito(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.vendi_pacchetto(text,uuid,uuid,uuid)', 'execute')
    and not has_function_privilege('anon', 'public.segna_incassato(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.annulla_incasso(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.annulla_vendita(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.ferma_lezioni(text,text,date,date,text)', 'execute')
    and not has_function_privilege('anon', 'public.restituisci_crediti_lezione(text,uuid,date)', 'execute')
    and has_function_privilege('authenticated', 'public.prenota_lezione(text,uuid,date,uuid,boolean)', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · chi non è entrato (anon) non può usare nessuna delle funzioni nuove\n';
  esiti := esiti || case when not has_function_privilege('authenticated', 'public.annulla_prenotazioni_lezione(uuid,date)', 'execute')
    and not has_function_privilege('authenticated', 'public.saldo_persona(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'public.ora_lezione(date,text)', 'execute')
    and not has_function_privilege('authenticated', 'public.iscrizioni_controllo_posti()', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · le funzioni di appoggio non sono chiamabili dall''app\n';
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
  where s.nspname = 'public' and p.proname in ('prenota_lezione', 'disdici_prenotazione', 'restituisci_credito', 'vendi_pacchetto', 'segna_incassato', 'annulla_incasso', 'annulla_vendita', 'ferma_lezioni',
    'restituisci_crediti_lezione', 'annulla_prenotazioni_lezione', 'iscrizioni_controllo_posti') and p.prosecdef and coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=%';
  esiti := esiti || case when n = 11 then 'OK' else 'DA SISTEMARE' end || E' · tutte e 11 le funzioni sono "security definer" con search_path vuoto\n';

  raise exception E'CONTROLLO DI PRENOTAZIONI, CREDITI, VENDITE, LEZIONI FERME ED EVENTI (non resta nulla nel database)\n%', esiti;
end
$$;
