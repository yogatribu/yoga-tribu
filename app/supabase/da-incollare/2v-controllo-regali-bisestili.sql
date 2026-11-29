-- Controllo dei regali automatici negli anni non bisestili (dopo 1v-regali-anni-non-bisestili.sql).
-- Si incolla nell'SQL Editor e si preme Run. Finisce SEMPRE con un messaggio rosso: è voluto, serve a non lasciare nulla nel database.
-- Il messaggio elenca i controlli: ogni riga deve cominciare con OK. Se una riga dice DA SISTEMARE, mandami il messaggio intero.

do $$
declare
  esiti text := '';
  nata uuid;
  iscritta uuid;
  normale uuid;
  n integer;
  tot integer;
begin
  esiti := esiti || case when public.festeggia_oggi('2000-02-29', '2027-02-28') then 'OK' else 'DA SISTEMARE' end || E' · nata il 29 febbraio: negli anni non bisestili festeggia il 28\n';
  esiti := esiti || case when not public.festeggia_oggi('2000-02-29', '2028-02-28') then 'OK' else 'DA SISTEMARE' end || E' · e negli anni bisestili il 28 non festeggia\n';
  esiti := esiti || case when public.festeggia_oggi('2000-02-29', '2028-02-29') then 'OK' else 'DA SISTEMARE' end || E' · negli anni bisestili festeggia il 29\n';
  esiti := esiti || case when not public.festeggia_oggi('2000-02-29', '2027-03-01') and public.festeggia_oggi('2000-02-29', '2100-02-28') then 'OK' else 'DA SISTEMARE' end || E' · il 1 marzo no, e il 2100 non è bisestile (si festeggia il 28)\n';
  esiti := esiti || case when public.festeggia_oggi('2001-05-14', '2027-05-14') and not public.festeggia_oggi('2001-05-14', '2027-05-15') then 'OK' else 'DA SISTEMARE' end || E' · le altre date restano esatte\n';
  esiti := esiti || case when not public.festeggia_oggi(null, '2027-05-14') then 'OK' else 'DA SISTEMARE' end || E' · senza data non si festeggia\n';

  insert into public.studio_settings (studio_id, chiave, valore) values ('tribu', 'regalo_compleanni', 'true'::jsonb), ('tribu', 'regalo_anniversari', 'true'::jsonb)
    on conflict (studio_id, chiave) do update set valore = 'true'::jsonb;
  insert into public.people (studio_id, nome, data_nascita, iscritto_il) values ('tribu', 'Prova Bisestile', '2000-02-29', '2020-03-05') returning id into nata;
  insert into public.people (studio_id, nome, data_nascita, iscritto_il) values ('tribu', 'Prova Iscritta Bisestile', '1990-07-01', '2020-02-29') returning id into iscritta;
  insert into public.people (studio_id, nome, data_nascita, iscritto_il) values ('tribu', 'Prova Normale', '1990-03-10', '2021-03-10') returning id into normale;

  tot := public.regali_automatici('2027-02-28');
  select count(*) into n from public.credit_ledger where person_id = nata and motivo = 'Omaggio compleanno 2027' and delta = 1;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · il regalo di compleanno arriva il 28 febbraio 2027 a chi è nata il 29\n';
  select count(*) into n from public.credit_ledger where person_id = iscritta and motivo = 'Omaggio anniversario 2027' and delta = 1;
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · e quello di anniversario a chi si è iscritta il 29 febbraio\n';
  esiti := esiti || case when tot = 2 then 'OK' else 'DA SISTEMARE' end || E' · e a nessun altro\n';
  tot := public.regali_automatici('2027-02-28');
  esiti := esiti || case when tot = 0 then 'OK' else 'DA SISTEMARE' end || E' · rilanciato lo stesso giorno non regala di nuovo\n';
  tot := public.regali_automatici('2027-03-10');
  select count(*) into n from public.credit_ledger where person_id = normale and motivo = 'Omaggio compleanno 2027';
  esiti := esiti || case when n = 1 and tot = 2 then 'OK' else 'DA SISTEMARE' end || E' · gli altri giorni funzionano come prima (compleanno e anniversario il 10 marzo)\n';
  tot := public.regali_automatici('2028-02-28');
  esiti := esiti || case when tot = 0 then 'OK' else 'DA SISTEMARE' end || E' · nel 2028 (bisestile) il 28 febbraio non regala a chi è nata il 29\n';
  tot := public.regali_automatici('2028-02-29');
  select count(*) into n from public.credit_ledger where person_id = nata and motivo = 'Omaggio compleanno 2028';
  esiti := esiti || case when n = 1 then 'OK' else 'DA SISTEMARE' end || E' · e lo riceve il 29\n';

  esiti := esiti || case when not has_function_privilege('anon', 'public.regali_automatici(date)', 'execute')
    and not has_function_privilege('authenticated', 'public.regali_automatici(date)', 'execute')
    and not has_function_privilege('authenticated', 'public.festeggia_oggi(date,date)', 'execute') then 'OK' else 'DA SISTEMARE' end || E' · le funzioni dei regali le lancia solo il database\n';

  raise exception E'CONTROLLO DEI REGALI NEGLI ANNI NON BISESTILI (non resta nulla nel database)\n%', esiti;
end
$$;
