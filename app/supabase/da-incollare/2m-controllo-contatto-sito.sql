-- Controllo del modulo di contatto del sito (dopo 1m-contatto-dal-sito.sql).
-- Si incolla nell'SQL Editor e si preme Run. Finisce SEMPRE con un messaggio rosso: è voluto, serve a non lasciare nulla nel database.
-- Il messaggio elenca i controlli: ogni riga deve cominciare con OK.

do $$
declare
  r text; n int; e int; esiti text := '';
  nota text;
begin
  r := public.contatto_dal_sito('tribu', 'Prova Controllo Robot', '+39 000 000 0001', '', '', 'x', 'http://spam');
  select count(*) into n from public.leads where nome = 'Prova Controllo Robot';
  esiti := esiti || case when r = 'ok' and n = 0 then 'OK' else 'DA SISTEMARE' end || E' · un robot (campo nascosto compilato) non salva nulla\n';

  r := public.contatto_dal_sito('tribu', 'A', '+39 000 000 0001', '', '', '', '');
  esiti := esiti || case when r = 'nome' then 'OK' else 'DA SISTEMARE' end || E' · nome troppo corto rifiutato\n';

  r := public.contatto_dal_sito('tribu', 'Prova Controllo', '', '', '', '', '');
  esiti := esiti || case when r = 'recapito' then 'OK' else 'DA SISTEMARE' end || E' · senza telefono né email rifiutato\n';

  r := public.contatto_dal_sito('tribu', 'Prova Controllo', '123', '', '', '', '');
  esiti := esiti || case when r = 'telefono' then 'OK' else 'DA SISTEMARE' end || E' · telefono sbagliato rifiutato\n';

  r := public.contatto_dal_sito('tribu', 'Prova Controllo', '', 'non-una-email', '', '', '');
  esiti := esiti || case when r = 'email' then 'OK' else 'DA SISTEMARE' end || E' · email sbagliata rifiutata\n';

  r := public.contatto_dal_sito('altro', 'Prova Controllo', '+39 000 000 0001', '', '', '', '');
  esiti := esiti || case when r = 'errore' then 'OK' else 'DA SISTEMARE' end || E' · studio sconosciuto rifiutato\n';

  r := public.contatto_dal_sito('tribu', 'Prova Controllo Sito', '+39 000 000 0001', 'prova-controllo@sito.invalid', 'Iyengar Yoga', 'Vorrei provare una lezione', '');
  select count(*), max(l.nota) into n, nota from public.leads l where l.nome = 'Prova Controllo Sito' and l.fonte = 'Sito' and l.richiamo_il is not null;
  esiti := esiti || case when r = 'ok' and n = 1 and nota like '%Vorrei provare%' and nota like '%prova-controllo@sito.invalid%' then 'OK' else 'DA SISTEMARE' end || E' · un contatto vero compare in Interessati (fonte Sito, da richiamare oggi)\n';

  r := public.contatto_dal_sito('tribu', 'Prova Controllo Sito', '000 000 0001', '', '', 'Riscrivo', '');
  select count(*) into n from public.leads where nome = 'Prova Controllo Sito';
  select count(*) into e from public.lead_events ev join public.leads l on l.id = ev.lead_id where l.nome = 'Prova Controllo Sito' and ev.testo like 'Ha riscritto dal sito%';
  esiti := esiti || case when r = 'ok' and n = 1 and e = 1 then 'OK' else 'DA SISTEMARE' end || E' · chi riscrive non crea un doppione ma una nota\n';

  esiti := esiti || case when has_function_privilege('anon', 'public.contatto_dal_sito(text,text,text,text,text,text,text)', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · il sito (anon) può usare la funzione\n';
  esiti := esiti || case when not has_function_privilege('authenticated', 'public.contatto_dal_sito(text,text,text,text,text,text,text)', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · gli utenti entrati la usano solo dal sito, non da qui\n';

  select count(*) into n from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon';
  esiti := esiti || case when n = 0 then 'OK' else 'DA SISTEMARE' end || E' · nessuna tabella è aperta a chi non è entrato\n';

  raise exception E'CONTROLLO DEL MODULO DEL SITO (non resta nulla nel database)\n%', esiti;
end
$$;
