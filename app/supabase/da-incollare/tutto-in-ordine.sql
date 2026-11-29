-- TUTTO IN ORDINE: 1m, 1n, 1p, 1q, 1r. Si incolla nell'SQL Editor di Supabase e si preme Run una volta sola.
-- Si può rilanciare senza danni: quello che c'è già non si duplica. (1k e le altre migrazioni vecchie sono già state eseguite: qui non servono.)
-- Dopo, si incollano uno alla volta i controlli: 2m, 2n, 2p, 2r e per ultimo 3-controllo-sicurezza.


-- ============================================================
-- 1m-contatto-dal-sito.sql
-- ============================================================

-- Contatto dal sito (migrazione 0017). Si incolla nell'SQL Editor di Supabase e si preme Run. Si può rilanciare senza danni.

--
-- Il sito è pubblico, quindi chiunque può chiamare questa funzione: per questo fa solo una cosa (aggiungere un contatto o una nota),
-- controlla tutto quello che riceve e non restituisce mai dati. Nessuna tabella viene aperta a chi non è entrato.
-- Controlli: campo trappola per i robot, lunghezze e formati, massimo 20 messaggi nuovi all'ora per studio,
-- e chi scrive due volte non crea un doppione ma aggiunge una nota al contatto che c'è già.

create or replace function public.contatto_dal_sito(
  p_studio text,
  p_nome text,
  p_telefono text,
  p_email text,
  p_cerca text,
  p_messaggio text,
  p_trappola text default ''
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_nome text := left(trim(coalesce(p_nome, '')), 80);
  v_tel text := regexp_replace(coalesce(p_telefono, ''), '[^0-9+]', '', 'g');
  v_cifre text := regexp_replace(coalesce(p_telefono, ''), '[^0-9]', '', 'g');
  v_email text := lower(left(trim(coalesce(p_email, '')), 120));
  v_cerca text := nullif(left(trim(coalesce(p_cerca, '')), 60), '');
  v_msg text := nullif(left(trim(coalesce(p_messaggio, '')), 1000), '');
  v_nota text;
  v_oggi date := (now() at time zone 'Europe/Rome')::date;
  v_id uuid;
begin
  -- Un robot compila anche il campo nascosto: finge che sia andata bene e non salva nulla.
  if trim(coalesce(p_trappola, '')) <> '' then return 'ok'; end if;

  if p_studio not in ('tribu', 'pozzo') then return 'errore'; end if;
  if length(v_nome) < 2 then return 'nome'; end if;
  if v_tel <> '' and (length(v_cifre) < 6 or length(v_cifre) > 15) then return 'telefono'; end if;
  if v_email <> '' and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then return 'email'; end if;
  if v_tel = '' and v_email = '' then return 'recapito'; end if;

  v_nota := nullif(concat_ws(E'\n', v_msg, case when v_email <> '' then 'Email: ' || v_email end), '');

  -- Ha già scritto? Si riconosce dal telefono (ultime 9 cifre) o dall'email.
  select l.id into v_id from public.leads l
  where l.studio_id = p_studio
    and (
      (v_cifre <> '' and length(v_cifre) >= 6 and right(regexp_replace(coalesce(l.telefono, ''), '[^0-9]', '', 'g'), 9) = right(v_cifre, 9))
      or (v_email <> '' and position(v_email in lower(coalesce(l.nota, ''))) > 0)
    )
  order by l.creato_il desc limit 1;

  if v_id is not null then
    -- Stesso contatto che riscrive entro 10 minuti: non si aggiunge altro (evita raffiche).
    if exists (select 1 from public.lead_events e where e.lead_id = v_id and e.tipo = 'nota' and e.testo like 'Ha riscritto dal sito%' and e.creato_il > now() - interval '10 minutes') then
      return 'ok';
    end if;
    insert into public.lead_events (lead_id, studio_id, tipo, testo)
    values (v_id, p_studio, 'nota', 'Ha riscritto dal sito' || coalesce(': ' || v_msg, '.'));
    -- Se l'avevamo chiuso torna tra gli interessati, e in ogni caso c'è da rispondere oggi.
    update public.leads set
      fase = case when fase = 'non_prosegue' then 'interessato'::public.fase_contatto else fase end,
      motivo_chiusura = case when fase = 'non_prosegue' then null else motivo_chiusura end,
      richiamo_il = case when fase = 'iscritto' then richiamo_il else v_oggi end
    where id = v_id;
    return 'ok';
  end if;

  if (select count(*) from public.leads where studio_id = p_studio and fonte = 'Sito' and creato_il > now() - interval '1 hour') >= 20 then
    return 'troppi';
  end if;

  insert into public.leads (studio_id, nome, telefono, fonte, cerca, nota, richiamo_il)
  values (p_studio, v_nome, nullif(v_tel, ''), 'Sito', v_cerca, v_nota, v_oggi)
  returning id into v_id;

  insert into public.lead_events (lead_id, studio_id, tipo, testo)
  values (v_id, p_studio, 'nota', 'Primo contatto dal sito');

  return 'ok';
end
$$;

-- Unica funzione aperta a chi non è entrato (apposta): il modulo del sito.
revoke execute on function public.contatto_dal_sito(text, text, text, text, text, text, text) from public, authenticated;
grant execute on function public.contatto_dal_sito(text, text, text, text, text, text, text) to anon;


-- ============================================================
-- 1n-eventi-sul-sito.sql
-- ============================================================

-- Eventi sul sito (migrazione 0018). Si incolla nell'SQL Editor di Supabase e si preme Run. Si può rilanciare senza danni.

-- Si incolla nell'SQL Editor di Supabase DOPO la migrazione 0017.
--
-- Il sito è pubblico, quindi questa funzione è di sola lettura e restituisce solo ciò che si può mostrare a tutti:
-- titolo, date, luogo, prezzo, insegnanti e quanti posti restano. Mai nomi, telefoni, note né iscritti.
-- Un evento compare sul sito di uno studio se non è riservato all'altro (solo_studio vuoto = pubblicato in entrambi,
-- oppure solo_studio = quello studio). I percorsi di Sara non escono mai. Gli eventi passati spariscono da soli.

create or replace function public.eventi_del_sito(p_studio text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(t.x order by t.x->>'da', t.x->>'ora'), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'id', e.id,
      'tipo', e.tipo,
      'titolo', e.titolo,
      'descrizione', e.descrizione,
      'da', e.da,
      'a', e.a,
      'date', e.date_incontri,
      'ora', e.ora,
      'luogo', e.luogo,
      'prezzo_cent', e.prezzo_cent,
      'su_richiesta', e.su_richiesta,
      'insegnanti', e.insegnanti,
      'studio', e.studio_origine,
      'liberi', greatest(0, e.posti - e.iscritti_fissi - (
        select count(*)::integer from public.event_registrations r
        where r.event_id = e.id and r.stato in ('in_attesa', 'confermata')
      )),
      'chiuso', e.chiuso
    ) as x
    from public.events e
    where p_studio in ('tribu', 'pozzo')
      and e.tipo <> 'percorso'
      and (e.solo_studio is null or e.solo_studio = p_studio)
      and coalesce(e.a, e.da) >= (now() at time zone 'Europe/Rome')::date
    order by e.da
    limit 60
  ) t
$$;

-- Aperta a chi non è entrato (apposta): serve al sito. Sola lettura.
revoke execute on function public.eventi_del_sito(text) from public, authenticated;
grant execute on function public.eventi_del_sito(text) to anon;


-- ============================================================
-- 1p-contenuto-eventi.sql
-- ============================================================

-- Contenuto degli eventi e foto (migrazione 0019). Si incolla nell'SQL Editor di Supabase e si preme Run. Si può rilanciare senza danni.

-- Si incolla nell'SQL Editor di Supabase DOPO la migrazione 0018.
--
-- Cosa si aggiunge:
-- 1. slug: l'indirizzo della pagina dell'evento (per esempio "ritiro-in-marocco-2027"), unico.
-- 2. contenuto: i testi e le foto della pagina, in un solo campo strutturato (vedi app/src/domain/contenuto-evento.ts per l'elenco dei campi).
-- 3. un archivio pubblico "eventi" per le foto: le vede chiunque (servono al sito), le caricano e le tolgono solo i responsabili.
-- 4. due funzioni di sola lettura per il sito: l'elenco (con foto e indirizzo della pagina) e la pagina di un evento.
--    Come per la 0018 non escono mai nomi, telefoni degli allievi, note né iscritti.

alter table public.events add column if not exists slug text;
alter table public.events add column if not exists contenuto jsonb not null default '{}'::jsonb;

alter table public.events drop constraint if exists events_slug_formato;
alter table public.events add constraint events_slug_formato check (slug is null or (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 90));
alter table public.events drop constraint if exists events_slug_key;
alter table public.events add constraint events_slug_key unique (slug);
alter table public.events drop constraint if exists events_contenuto_ok;
alter table public.events add constraint events_contenuto_ok check (jsonb_typeof(contenuto) = 'object' and pg_column_size(contenuto) <= 60000);

-- Archivio delle foto. Pubblico in lettura (le foto stanno sul sito); solo immagini, al massimo 4 MB ciascuna.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('eventi', 'eventi', true, 4194304, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists eventi_foto_inserimento on storage.objects;
drop policy if exists eventi_foto_modifica on storage.objects;
drop policy if exists eventi_foto_eliminazione on storage.objects;
create policy eventi_foto_inserimento on storage.objects for insert to authenticated
  with check (bucket_id = 'eventi' and (public.e_responsabile('tribu') or public.e_responsabile('pozzo')));
create policy eventi_foto_modifica on storage.objects for update to authenticated
  using (bucket_id = 'eventi' and (public.e_responsabile('tribu') or public.e_responsabile('pozzo')))
  with check (bucket_id = 'eventi' and (public.e_responsabile('tribu') or public.e_responsabile('pozzo')));
create policy eventi_foto_eliminazione on storage.objects for delete to authenticated
  using (bucket_id = 'eventi' and (public.e_responsabile('tribu') or public.e_responsabile('pozzo')));

-- Elenco per il sito (sostituisce quello della 0018: in più indirizzo della pagina, orario scritto e foto di copertina).
create or replace function public.eventi_del_sito(p_studio text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(t.x order by t.x->>'da', t.x->>'ora'), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'id', e.id,
      'slug', e.slug,
      'tipo', e.tipo,
      'titolo', e.titolo,
      'descrizione', e.descrizione,
      'da', e.da,
      'a', e.a,
      'date', e.date_incontri,
      'ora', e.ora,
      'orario', e.orario,
      'luogo', e.luogo,
      'prezzo_cent', e.prezzo_cent,
      'su_richiesta', e.su_richiesta,
      'insegnanti', e.insegnanti,
      'studio', e.studio_origine,
      'foto', e.contenuto #>> '{foto,hero}',
      'foto_alt', e.contenuto #>> '{foto,heroAlt}',
      'con_pagina', e.slug is not null and e.contenuto <> '{}'::jsonb,
      'liberi', greatest(0, e.posti - e.iscritti_fissi - (
        select count(*)::integer from public.event_registrations r
        where r.event_id = e.id and r.stato in ('in_attesa', 'confermata')
      )),
      'chiuso', e.chiuso
    ) as x
    from public.events e
    where p_studio in ('tribu', 'pozzo')
      and e.tipo <> 'percorso'
      and (e.solo_studio is null or e.solo_studio = p_studio)
      and coalesce(e.a, e.da) >= (now() at time zone 'Europe/Rome')::date
    order by e.da
    limit 60
  ) t
$$;

-- La pagina di un evento: tutti i campi pubblici più il contenuto. Chi chiede un evento riservato all'altro studio riceve niente.
create or replace function public.evento_del_sito(p_studio text, p_slug text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', e.id,
    'slug', e.slug,
    'tipo', e.tipo,
    'titolo', e.titolo,
    'descrizione', e.descrizione,
    'da', e.da,
    'a', e.a,
    'date', e.date_incontri,
    'ora', e.ora,
    'orario', e.orario,
    'luogo', e.luogo,
    'prezzo_cent', e.prezzo_cent,
    'su_richiesta', e.su_richiesta,
    'insegnanti', e.insegnanti,
    'studio', e.studio_origine,
    'contenuto', e.contenuto,
    'liberi', greatest(0, e.posti - e.iscritti_fissi - (
      select count(*)::integer from public.event_registrations r
      where r.event_id = e.id and r.stato in ('in_attesa', 'confermata')
    )),
    'chiuso', e.chiuso,
    'passato', coalesce(e.a, e.da) < (now() at time zone 'Europe/Rome')::date
  )
  from public.events e
  where p_studio in ('tribu', 'pozzo')
    and e.tipo <> 'percorso'
    and e.slug = p_slug
    and (e.solo_studio is null or e.solo_studio = p_studio)
$$;

revoke execute on function public.eventi_del_sito(text) from public, authenticated;
grant execute on function public.eventi_del_sito(text) to anon;
revoke execute on function public.evento_del_sito(text, text) from public, authenticated;
grant execute on function public.evento_del_sito(text, text) to anon;


-- ============================================================
-- 1q-eventi-confermati.sql
-- ============================================================

-- Gli eventi già confermati (da oggi in avanti) dei due siti, nell'app.
-- Si incolla nell'SQL Editor di Supabase DOPO 1p-contenuto-eventi.sql. Si può rilanciare: un evento già presente (stesso indirizzo) non viene toccato né duplicato.
--
-- Presi dai file dei siti il 2026-11-06: titolo, date, luogo, prezzo, insegnanti, testi, programma e foto. Le foto restano quelle dei siti (percorsi che cominciano con "/").
-- DA CONTROLLARE NELL'APP (Programma, Aggiungi, Modifica): i POSTI. Nei siti non sono scritti per questi eventi, quindi qui ci sono numeri provvisori:
--   approfondimenti 15, seminario 20, incontro 30. Il Marocco ha i 20 posti dichiarati sul sito.
-- Non importati: gli eventi già passati e il ritiro di Pantelleria (non confermato). Estate in Villa 2027 non ha ancora una data ufficiale.
-- Condivisi con l'altro studio: Marocco e i due approfondimenti (come nei siti). Seminario e incontro sono solo di Yoga Tribù.

insert into public.events (slug, tipo, titolo, descrizione, da, a, date_incontri, ora, orario, luogo, prezzo_cent, posti, iscritti_fissi, studio_origine, solo_studio, insegnanti, contenuto)
values
  ('marocco-2027', 'ritiro', 'Ritiro Iyengar a Marrakech', 'Un centro Iyengar immerso nel verde a mezz''ora da Marrakech. Pratiche mattutine, pomeriggi liberi per esplorare il Marocco.', '2027-05-29', '2027-06-03', null, null, null, 'Bab Zouina, Marrakech (Marocco)', 35000, 20, 0, 'tribu', null, array['Glenda', 'Mattia']::text[], '{"paragrafi":["Bab Zouina è un centro interamente dedicato all''Iyengar Yoga, a circa 30 minuti da Marrakech. Due sale pratica completamente attrezzate, giardini, piscina, hammam, cucina vegetariana e vegana di qualità.","Sei giorni di pratica con Glenda e Mattia. Le mattinate sono dedicate alla pratica. I pomeriggi sono liberi tra Marrakech, il deserto e l''hammam. Tutto a portata di mano, tutto prenotabile tramite Bab Zouina. Aperto a tutti i livelli."],"programma":[{"giorno":"Sabato 29 maggio","attivita":[{"ora":"pomeriggio","cosa":"Arrivo in struttura"},{"ora":"20:00","cosa":"Cena"}]},{"giorno":"Domenica 30 - Mercoledì 2 giugno","attivita":[{"ora":"7:30","cosa":"Breakfast"},{"ora":"8:30","cosa":"Pratica yoga (3 ore)"},{"ora":"12:00","cosa":"Brunch"},{"ora":"pomeriggio","cosa":"Libero tra escursioni, hammam e riposo"},{"ora":"20:00","cosa":"Cena"}]},{"giorno":"Giovedì 3 giugno","attivita":[{"ora":"7:30","cosa":"Breakfast"},{"ora":"8:30","cosa":"Pratica yoga (3 ore)"},{"ora":"12:00","cosa":"Brunch"},{"ora":"14:00","cosa":"Partenza"}]}],"incluso":["Pratiche yoga, 6 mattine con Glenda e Mattia"],"escluso":["Alloggio e vitto da prenotare direttamente con Bab Zouina (marhaba@babzouina.com)","Voli da acquistare autonomamente","Trasferimento aeroporto disponibile su richiesta tramite Bab Zouina"],"waTesto":"Ciao! Sono interessato al ritiro Iyengar a Marrakech (29 maggio-3 giugno 2027). Vorrei avere più informazioni.","struttura":{"titolo":"Bab Zouina, centro Iyengar a Marrakech","testo":"Bab Zouina si trova a circa 30 minuti da Marrakech, immerso nel verde. Il centro offre due sale pratica completamente attrezzate per l''Iyengar Yoga, giardini, piscina, hammam e cucina vegetariana e vegana. Per prenotare l''alloggio: marhaba@babzouina.com. Camere singole e condivise disponibili, prezzi comprendono vitto completo. Il centro offre anche il trasferimento dall''aeroporto di Marrakech.","linkUrl":"https://bab-zouina.com","linkLabel":"Scopri Bab Zouina"},"foto":{"hero":"/images/marocco/hero_marocco.webp","heroAlt":"Atlante, Valle dell''Ourika · Marrakech","principale":"/images/marocco/casa_marocco.webp","dopoProgramma":["/images/marocco/bolster.webp","/images/marocco/poszione_marocco.webp"],"dopoStruttura":"/images/marocco/cibo.webp"}}'::jsonb),
  ('approfondimento-15-novembre-2026', 'workshop', 'Approfondimento · Studio Yoga Tribù', 'Mattinata di approfondimento della pratica, Studio Yoga Tribù.', '2026-11-15', null, null, '9:00', '9:00 - 11:30', 'Studio Yoga Tribù · Via Mazzini 1, San Giuseppe di Cassola (VI)', 4000, 15, 0, 'tribu', null, array['Glenda', 'Mattia']::text[], '{"titoloSezione":"Di cosa si tratta.","paragrafi":["Una mattinata dedicata ad approfondire la pratica, con più tempo del solito per entrare nel dettaglio delle posizioni e delle tecniche.","Dalle 9:00 alle 11:30, allo Studio Yoga Tribù a San Giuseppe di Cassola (VI)."],"nota":"Il tema di questo approfondimento viene definito nei giorni precedenti e comunicato prima dell''iscrizione.","prezzoIscritti":30}'::jsonb),
  ('approfondimento-22-novembre-2026', 'workshop', 'Approfondimento · Studio Pozzo dell''Eternità', 'Mattinata di approfondimento della pratica, Studio Pozzo dell''Eternità.', '2026-11-22', null, null, '9:00', '9:00 - 11:30', 'Studio Pozzo dell''Eternità · Via Pontile 10, Colico (LC)', 4000, 15, 0, 'pozzo', null, array['Glenda', 'Mattia']::text[], '{"titoloSezione":"Di cosa si tratta.","paragrafi":["Una mattinata dedicata ad approfondire la pratica, con più tempo del solito per entrare nel dettaglio delle posizioni e delle tecniche.","Dalle 9:00 alle 11:30, a Colico."],"nota":"Il tema di questo approfondimento viene definito nei giorni precedenti e comunicato prima dell''iscrizione.","prezzoIscritti":30}'::jsonb),
  ('rachele-di-fino-novembre-2026', 'seminario', 'Seminario intensivo Iyengar · General Class', 'Un fine settimana di pratica Iyengar general class con Rachele Di Fino.', '2026-11-28', '2026-11-29', array['2026-11-28', '2026-11-29']::date[], null, null, 'Studio Yoga Tribù · Via Mazzini 1, San Giuseppe di Cassola (VI)', 9000, 20, 0, 'tribu', 'tribu', '{}'::text[], '{"occhiello":"Il seminario","titoloSezione":"Un fine settimana di pratica completa.","paragrafi":["La general class è la lezione Iyengar nella sua forma più completa: non un tema ristretto, ma l''intero arco della pratica in una sola sequenza. In piedi, torsioni, piegamenti, inversioni e chiusura, ogni famiglia di posizioni al suo posto, nell''ordine che le fa lavorare insieme.","Tre ore consecutive cambiano il modo di praticare. Nella lezione settimanale il tempo obbliga a scegliere; qui c''è spazio per costruire la posizione per gradi, correggere, rifarla, e sentire la differenza. È il formato in cui l''allineamento smette di essere una parola e diventa qualcosa che si riconosce dall''interno.","Nel metodo con cui Rachele insegna i supporti hanno un ruolo centrale: corde alla parete, sedie, bolster e mattoncini non sono un ripiego per chi non arriva, ma lo strumento che permette a ogni corpo di entrare nella posizione e restarci abbastanza da capirla. Lo studio di Yoga Tribù è attrezzato con la parete di corde.","Le due mezze giornate sono pensate come un percorso unico: il sabato pomeriggio prepara il lavoro, la domenica mattina lo riprende su un corpo già aperto."],"ospite":"Rachele Di Fino","bioOspite":["Rachele Di Fino insegna yoga da vent''anni ed è insegnante e direttrice di Kosmo Yoga, studio Iyengar di Barcellona.","È arrivata allo yoga passando per la filosofia occidentale. La svolta è stato l''incontro con il metodo Iyengar e con il suo maestro Carlos Uanini, un insegnamento che lei stessa racconta come ciò che le ha cambiato la vita.","Nel suo studio la pratica è dichiaratamente ispirata all''insegnamento di B.K.S. Iyengar, con lezioni pensate per adattarsi a tutti i livelli e un uso esteso dei supporti."],"giorni":[{"giorno":"Sabato 28 · pomeriggio","orario":"15:00 - 18:00"},{"giorno":"Domenica 29 · mattina","orario":"9:00 - 12:00"}],"perChi":["Chi pratica Iyengar e vuole una sessione lunga, senza la fretta dell''ora settimanale","Chi pratica altri stili ed è curioso del lavoro sull''allineamento","Chi vuole rivedere le basi con più tempo e più attenzione","Chi ha limitazioni o rigidità: il lavoro con i supporti serve esattamente a questo"],"portare":["Abbigliamento comodo che lasci vedere le articolazioni","Il proprio tappetino, se si preferisce","I supporti (mattoncini, cinghie, coperte, corde) sono disponibili in sala"],"nota":"Il seminario si compone di due sessioni. È consigliato partecipare a entrambe: la domenica riprende e sviluppa il lavoro del sabato.","telefono":"328 7675966","foto":{"hero":"/images/seminari/rachele-di-fino-pratica.webp","secondaria":"/images/seminari/rachele-di-fino-hero.webp"}}'::jsonb),
  ('pomeriggio-induismo-2026', 'incontro', 'Un pomeriggio sull''induismo', 'Un pomeriggio per avvicinarsi all''induismo com''è vissuto ogni giorno in India, tra miti, pratiche e oggetti al centro della cosmologia indù. Con Victor, antropologo e praticante di yoga.', '2026-11-15', null, null, '16:00', null, 'Studio Yoga Tribù · Via Mazzini 1, San Giuseppe di Cassola (VI)', 1000, 30, 0, 'tribu', 'tribu', '{}'::text[], '{"occhiello":"Incontro","paragrafi":["L''induismo è conosciuto per gli dèi dalle molte braccia, i templi colorati e la vita rituale effervescente. L''incenso, i mantra, lo yoga e altre pratiche indù sono ormai conosciuti in tutto il mondo. Ma cos''è l''induismo visto da vicino? Come si convive con tanti dèi e rituali, e com''è la vita quotidiana di un indù? E lo yoga, dove si inserisce in tutto questo?","Un incontro per avvicinarsi all''induismo così com''è vissuto ogni giorno in India. Victor, antropologo e praticante di yoga, ci guida nella vita quotidiana dell''induismo a partire dalla sua esperienza a Varanasi, nel nord dell''India, tra i miti, le pratiche e gli oggetti al centro della cosmologia indù.","Non serve sapere niente prima. Si chiacchiera, si fanno domande, e alla fine si torna su una domanda semplice: cos''è, in fondo, una religione?"],"ospite":"Victor","telefono":"328 7675966"}'::jsonb)
on conflict (slug) do nothing;


-- ============================================================
-- 1r-approfondimenti-non-settimanali.sql
-- ============================================================

-- Approfondimenti non più lezione settimanale (migrazione 0020). Si incolla nell'SQL Editor di Supabase e si preme Run. Si può rilanciare senza danni.

--
-- La lezione fissa "Approfondimenti" della domenica alle 9:00 (stile "workshop") non si cancella, perché eventuali prenotazioni
-- la richiamano: si spegne, e sparisce dalle lezioni della settimana, dalla Home e dal Programma. Gli approfondimenti restano
-- come eventi (Programma, Aggiungi) e compaiono nel calendario degli eventi.

update public.lesson_templates set attivo = false where stile = 'workshop' and attivo;

