-- Controllo di sicurezza prima del lancio. Solo lettura: non cambia nulla.
-- Si incolla nell'SQL Editor di Supabase e si preme Run: dà una tabella con una riga per controllo.
-- "OK" va bene; "DA SISTEMARE" va guardato (la colonna dettaglio dice cosa).

select controllo, esito, dettaglio from (
  select 1 as n, 'Tabelle senza regole di accesso' as controllo,
    case when count(*) = 0 then 'OK' else 'DA SISTEMARE' end as esito, coalesce(string_agg(c.relname, ', '), 'Tutte le tabelle hanno le regole') as dettaglio
  from pg_class c join pg_namespace s on s.oid = c.relnamespace
  where s.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity

  union all
  select 2, 'Tabelle leggibili da chi non è entrato (anon)',
    case when count(*) = 0 then 'OK' else 'DA SISTEMARE' end, coalesce(string_agg(distinct table_name, ', '), 'Nessuna')
  from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon'

  union all
  select 3, 'Funzioni chiamabili da chi non è entrato (anon)',
    case when count(*) = 0 then 'OK' else 'DA SISTEMARE' end, coalesce(string_agg(p.proname, ', '), 'Nessuna')
  from pg_proc p join pg_namespace s on s.oid = p.pronamespace
  where s.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
    and p.proname not in ('contatto_dal_sito', 'eventi_del_sito', 'evento_del_sito', 'regalo_del_codice')   -- apposta aperte: modulo di contatto (0017), eventi sul sito (0018 e 0019, sola lettura) e biglietto del regalo (0026, con limite per indirizzo)

  union all
  select 4, 'Regole aperte a chi non è entrato',
    case when count(*) = 0 then 'OK' else 'DA SISTEMARE' end, coalesce(string_agg(tablename || '.' || policyname, ', '), 'Nessuna')
  from pg_policies where schemaname = 'public' and (roles::text like '%anon%' or roles::text like '%public%')

  union all
  select 5, 'Funzioni del database chiamabili dall''app che non dovrebbero esserlo',
    case when count(*) = 0 then 'OK' else 'DA SISTEMARE' end, coalesce(string_agg(p.proname, ', '), 'Nessuna')
  from pg_proc p join pg_namespace s on s.oid = p.pronamespace
  where s.nspname = 'public' and p.proname in ('assegna_accessi', 'regali_automatici', 'controlla_nuovo_utente', 'dopo_creazione_utente', 'nuovo_profilo', 'aggiorna_accessi_insegnante', 'solo_titolare_cambia_responsabili', 'solo_responsabile_cambia_illimitati', 'iscrizioni_controllo_posti', 'annulla_prenotazioni_lezione', 'ora_lezione', 'nome_lezione', 'saldo_persona', 'festeggia_oggi')
    and has_function_privilege('authenticated', p.oid, 'execute')

  union all
  select 6, 'Account con indirizzo finto (.invalid)',
    case when count(*) = 0 then 'OK' else 'DA SISTEMARE' end, coalesce(string_agg(email, ', '), 'Nessuno')
  from auth.users where lower(email) like '%.invalid'

  union all
  select 7, 'Account che non sono insegnanti né accessi extra',
    case when count(*) = 0 then 'OK' else 'DA SISTEMARE' end, coalesce(string_agg(u.email, ', '), 'Nessuno')
  from auth.users u
  where not exists (select 1 from public.teachers t where t.attivo and lower(trim(t.email)) = lower(u.email))
    and not exists (select 1 from public.accessi_extra x where x.email = lower(u.email))

  union all
  select 8, 'Insegnanti attivi senza email (non potranno entrare)',
    case when count(*) = 0 then 'OK' else 'DA SISTEMARE' end, coalesce(string_agg(studio_id || ': ' || nome, ', '), 'Nessuno')
  from public.teachers where attivo and (email is null or trim(email) = '')

  union all
  select 9, 'Chi può vedere tutto (titolare e responsabili)',
    'DA GUARDARE', coalesce(string_agg(coalesce(u.email, m.user_id::text) || ' (' || m.studio_id || ', ' || m.ruolo || ')', '; '), 'Nessuno')
  from public.memberships m left join auth.users u on u.id = m.user_id where m.ruolo in ('amministrazione', 'gestione')

  union all
  select 10, 'Impostazione: nuovi account solo per chi è in elenco',
    case when (select count(*) from pg_trigger where tgname = 'prima_della_creazione_utente' and not tgisinternal) = 1 then 'OK' else 'DA SISTEMARE' end,
    'Il controllo sull''email è attivo sul database'

  union all
  select 11, 'Estensione per il regalo automatico (pg_cron)',
    case when exists (select 1 from pg_extension where extname = 'pg_cron') then 'OK' else 'DA SISTEMARE' end,
    'Serve solo se vuoi il regalo automatico di compleanni e anniversari'

  union all
  select 12, 'Ruoli scrivibili dall''app (non devono esserlo: li assegnano solo i trigger)',
    case when not has_table_privilege('authenticated', 'public.memberships', 'insert') and not has_table_privilege('authenticated', 'public.memberships', 'update')
      and not has_table_privilege('authenticated', 'public.memberships', 'delete')
      and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'memberships' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) = 0
      then 'OK' else 'DA SISTEMARE' end,
    'Serve il file 1t-ruoli-permessi-foto-limiti.sql'

  union all
  select 13, 'Foto degli eventi: regole per cartella di studio',
    case when (select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'eventi_foto_%'
      and coalesce(qual, '') || coalesce(with_check, '') like '%foldername%') = 4 then 'OK' else 'DA SISTEMARE' end,
    'Lettura, caricamento, modifica e cancellazione guardano la cartella dello studio (1t-ruoli-permessi-foto-limiti.sql)'

  union all
  select 14, 'Usi dell''assistente leggibili dall''app (non devono esserlo)',
    case when not has_table_privilege('authenticated', 'public.assistant_usage', 'select') then 'OK' else 'DA SISTEMARE' end,
    'Serve il file 1t-ruoli-permessi-foto-limiti.sql'

  union all
  select 15, 'Prenotazioni e acquisti scrivibili direttamente dall''app (non devono esserlo: si usano le funzioni)',
    case when not has_table_privilege('authenticated', 'public.bookings', 'insert') and not has_table_privilege('authenticated', 'public.bookings', 'update')
      and not has_table_privilege('authenticated', 'public.purchases', 'insert') and not has_table_privilege('authenticated', 'public.purchases', 'update')
      then 'OK' else 'DA SISTEMARE' end,
    'Serve il file 1u-crediti-prenotazioni.sql'

  union all
  select 16, 'Iscrizioni doppie agli eventi (il vincolo che le impedisce)',
    case when exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'event_registrations_attiva_idx') then 'OK' else 'DA SISTEMARE' end,
    'Se manca, ci sono persone iscritte due volte allo stesso evento: vanno tolte, poi si rilancia 1u-crediti-prenotazioni.sql'

  union all
  select 17, 'Persone iscritte due volte allo stesso evento',
    case when count(*) = 0 then 'OK' else 'DA SISTEMARE' end, coalesce(string_agg(x.event_id::text || ' / ' || x.person_id::text, '; '), 'Nessuna')
  from (select event_id, person_id from public.event_registrations where person_id is not null and stato in ('in_attesa', 'confermata', 'lista') group by event_id, person_id having count(*) > 1) x
) x order by n;
