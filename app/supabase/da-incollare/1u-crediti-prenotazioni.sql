-- Prenotazioni, crediti, vendite, lezioni ferme e iscrizioni agli eventi in un passo solo (migrazione 0023). Si incolla nell'SQL Editor di Supabase e si preme Run. Si può rilanciare senza danni.
-- Poi si incolla 2u-controllo-crediti-prenotazioni.sql.
--
-- Prenotare, disdire, vendere un pacchetto e restituire un credito non sono più due scritture fatte dal telefono:
-- sono funzioni del database che fanno tutto insieme (o niente), contano i posti bloccando la lezione, cambiano lo stato
-- solo se è ancora quello atteso (una disdetta fatta due volte non restituisce il credito due volte) e scrivono il registro dei crediti
-- nella stessa operazione. Ogni funzione controlla chi chiama e lo studio. Chi non è entrato (anon) non le può chiamare.
--
-- 1. (problema 2) prenota_lezione, disdici_prenotazione, restituisci_credito, vendi_pacchetto (con chiave: un doppio tocco non vende due volte).
--    Le tabelle bookings e purchases non si scrivono più direttamente dall'app.
-- 2. (problema 2) Iscrizioni agli eventi: i posti si contano nel database (evento bloccato mentre si conta) e la stessa persona
--    non si iscrive due volte.
-- 3. (problema 3) ferma_lezioni e restituisci_crediti_lezione: una lezione ferma annulla le prenotazioni e restituisce i crediti
--    (anche se a fermarla è l'insegnante), in un passo.
-- 4. (problema 9) segna_incassato, annulla_incasso, annulla_vendita: ogni incasso e ogni vendita si possono annullare, con chi e quando.

-- ======================================================================
-- Colonne nuove (acquisti)
-- ======================================================================

alter table public.purchases add column if not exists chiave uuid;                       -- una per ogni "Vendi" toccato: lo stesso tocco due volte vende una volta sola
alter table public.purchases add column if not exists incassato_da uuid references auth.users (id);
alter table public.purchases add column if not exists incasso_annullato_il timestamptz;
alter table public.purchases add column if not exists incasso_annullato_da uuid references auth.users (id);
alter table public.purchases add column if not exists annullato_il timestamptz;          -- vendita annullata: i crediti sono stati tolti dal registro
alter table public.purchases add column if not exists annullato_da uuid references auth.users (id);
create unique index if not exists purchases_chiave_idx on public.purchases (chiave) where chiave is not null;

-- Da incassare: una vendita annullata non è più da incassare.
create or replace view public.person_totals with (security_invoker = true) as
select
  p.id as person_id,
  p.studio_id,
  coalesce((select sum(l.delta) from public.credit_ledger l where l.person_id = p.id), 0)::integer as saldo,
  coalesce((select sum(a.prezzo_cent) from public.purchases a where a.person_id = p.id and not a.incassato and a.annullato_il is null), 0)::integer as da_incassare_cent
from public.people p;

-- ======================================================================
-- Aiuti interni (non chiamabili dall'app)
-- ======================================================================

-- L'ora d'inizio di una lezione è sempre quella di Roma, qualunque sia il fuso di chi guarda.
create or replace function public.ora_lezione(p_data date, p_ora text) returns timestamptz
language sql stable set search_path = ''
as $$ select (p_data + p_ora::time) at time zone 'Europe/Rome' $$;

create or replace function public.nome_lezione(p_tipo text, p_ora text, p_data date) returns text
language sql immutable set search_path = ''
as $$ select p_tipo || ' ' || to_char(p_data, 'DD/MM') || ' ' || p_ora $$;

create or replace function public.saldo_persona(p_persona uuid) returns integer
language sql stable set search_path = ''
as $$ select coalesce(sum(delta), 0)::integer from public.credit_ledger where person_id = p_persona $$;

revoke execute on function public.ora_lezione(date, text), public.nome_lezione(text, text, date), public.saldo_persona(uuid) from public, anon, authenticated;

-- ======================================================================
-- Prenotare
-- ======================================================================
-- Ordine dei blocchi, sempre lo stesso in tutte le funzioni (evita i blocchi incrociati): prima la lezione, poi la persona, poi la prenotazione.
-- Errori: ogni errore è una parola sola (completa, senza_crediti, gia_prenotata...) che l'app trasforma in una frase.

create or replace function public.prenota_lezione(p_studio text, p_template uuid, p_data date, p_persona uuid, p_lista boolean default false) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  t public.lesson_templates;
  p public.people;
  occupati integer;
  v_id uuid;
begin
  if auth.uid() is null or not public.e_responsabile(p_studio) then raise exception 'non_autorizzato'; end if;
  select * into t from public.lesson_templates where id = p_template and studio_id = p_studio and attivo for update;
  if not found or p_data is null or extract(dow from p_data)::int <> t.giorno then raise exception 'non_trovato'; end if;
  select * into p from public.people where id = p_persona and studio_id = p_studio and attivo for update;
  if not found then raise exception 'non_trovato'; end if;

  if exists (select 1 from public.lesson_blocks b where b.template_id = t.id and b.data = p_data) then raise exception 'lezione_ferma'; end if;
  if public.ora_lezione(p_data, t.ora) <= now() then raise exception 'lezione_iniziata'; end if;
  if exists (select 1 from public.bookings b where b.template_id = t.id and b.data = p_data and b.person_id = p.id and b.stato in ('prenotata', 'lista')) then
    raise exception 'gia_prenotata';
  end if;

  select count(*)::integer into occupati from public.bookings b where b.template_id = t.id and b.data = p_data and b.stato = 'prenotata';

  if p_lista then
    -- In lista si entra solo se la lezione è piena: altrimenti la persona resterebbe in attesa con posti liberi.
    if occupati < t.posti then raise exception 'posti_liberi'; end if;
    insert into public.bookings (studio_id, template_id, data, person_id, stato, creato_da)
    values (p_studio, t.id, p_data, p.id, 'lista', auth.uid()) returning id into v_id;
    return v_id;
  end if;

  if occupati >= t.posti then raise exception 'completa'; end if;
  if not p.crediti_illimitati and public.saldo_persona(p.id) <= 0 then raise exception 'senza_crediti'; end if;

  insert into public.bookings (studio_id, template_id, data, person_id, stato, creato_da)
  values (p_studio, t.id, p_data, p.id, 'prenotata', auth.uid()) returning id into v_id;
  if not p.crediti_illimitati then
    insert into public.credit_ledger (studio_id, person_id, delta, motivo, creato_da)
    values (p_studio, p.id, -1, 'Prenotata ' || public.nome_lezione(t.tipo, t.ora, p_data), auth.uid());
  end if;
  return v_id;
end
$$;

-- ======================================================================
-- Disdire (e far entrare il primo della lista)
-- ======================================================================
-- Più di 2 ore prima della lezione (ora di Roma) il credito torna; dopo no, e lo studio può restituirlo (restituisci_credito).
-- Restituisce { tardiva: vero/falso, entrata: nome di chi è entrato dalla lista, oppure vuoto }.

create or replace function public.disdici_prenotazione(p_prenotazione uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  b public.bookings;
  t public.lesson_templates;
  p public.people;
  c record;
  pc public.people;
  minuti integer;
  in_tempo boolean;
  occupati integer;
  entrata text := null;
begin
  select * into b from public.bookings where id = p_prenotazione;
  if not found then raise exception 'non_trovato'; end if;
  if auth.uid() is null or not public.e_responsabile(b.studio_id) then raise exception 'non_autorizzato'; end if;

  select * into t from public.lesson_templates where id = b.template_id for update;
  select * into p from public.people where id = b.person_id for update;
  -- Si rilegge la prenotazione da bloccata: se nel frattempo è già stata disdetta (secondo tocco, seconda scheda) non si fa niente.
  select * into b from public.bookings where id = p_prenotazione for update;
  if b.stato <> 'prenotata' then raise exception 'non_piu_prenotata'; end if;

  minuti := round(extract(epoch from (public.ora_lezione(b.data, t.ora) - now())) / 60)::integer;
  in_tempo := minuti > 120;

  update public.bookings set stato = case when in_tempo then 'annullata' else 'tardiva' end, disdetta_il = now(), minuti_prima = minuti where id = b.id;
  if in_tempo and not p.crediti_illimitati then
    insert into public.credit_ledger (studio_id, person_id, delta, motivo, creato_da)
    values (b.studio_id, p.id, 1, 'Disdetta in tempo ' || public.nome_lezione(t.tipo, t.ora, b.data), auth.uid());
  end if;

  -- Si è liberato un posto: entra il primo in lista (il più vecchio) che ha ancora un credito o i crediti illimitati.
  select count(*)::integer into occupati from public.bookings x where x.template_id = t.id and x.data = b.data and x.stato = 'prenotata';
  if occupati < t.posti then
    for c in select x.id, x.person_id from public.bookings x
             where x.template_id = t.id and x.data = b.data and x.stato = 'lista' order by x.creato_il, x.id for update loop
      select * into pc from public.people where id = c.person_id for update;
      if pc.crediti_illimitati or public.saldo_persona(pc.id) > 0 then
        update public.bookings set stato = 'prenotata' where id = c.id;
        if not pc.crediti_illimitati then
          insert into public.credit_ledger (studio_id, person_id, delta, motivo, creato_da)
          values (b.studio_id, pc.id, -1, 'Prenotata dalla lista d''attesa ' || public.nome_lezione(t.tipo, t.ora, b.data), auth.uid());
        end if;
        entrata := trim(pc.nome || ' ' || coalesce(pc.cognome, ''));
        exit;
      end if;
    end loop;
  end if;

  return jsonb_build_object('tardiva', not in_tempo, 'entrata', entrata);
end
$$;

-- Lo studio restituisce il credito di una disdetta tardiva (l'imprevisto è vero). Una volta sola.
create or replace function public.restituisci_credito(p_prenotazione uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  b public.bookings;
  t public.lesson_templates;
  p public.people;
begin
  select * into b from public.bookings where id = p_prenotazione;
  if not found then raise exception 'non_trovato'; end if;
  if auth.uid() is null or not public.e_responsabile(b.studio_id) then raise exception 'non_autorizzato'; end if;
  select * into t from public.lesson_templates where id = b.template_id for update;
  select * into p from public.people where id = b.person_id for update;
  select * into b from public.bookings where id = p_prenotazione for update;
  if b.stato <> 'tardiva' then raise exception 'non_tardiva'; end if;
  update public.bookings set stato = 'restituita' where id = b.id;
  -- Chi ha i crediti illimitati non ha pagato nessun credito prenotando: non c'è niente da restituire.
  if not p.crediti_illimitati then
    insert into public.credit_ledger (studio_id, person_id, delta, motivo, creato_da)
    values (b.studio_id, p.id, 1, 'Credito restituito dallo studio ' || public.nome_lezione(t.tipo, t.ora, b.data), auth.uid());
  end if;
end
$$;

-- ======================================================================
-- Vendere un pacchetto, incassare, annullare
-- ======================================================================
-- Nome, crediti e prezzo li prende il database dal pacchetto: il telefono manda solo quale pacchetto e una chiave.

create or replace function public.vendi_pacchetto(p_studio text, p_persona uuid, p_pacchetto uuid, p_chiave uuid default null) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  pk public.packages;
  p public.people;
  v_id uuid;
  v_esistente public.purchases;
begin
  if auth.uid() is null or not public.e_responsabile(p_studio) then raise exception 'non_autorizzato'; end if;
  select * into p from public.people where id = p_persona and studio_id = p_studio for update;
  if not found then raise exception 'non_trovato'; end if;
  -- Stessa chiave già usata (secondo tocco, richiesta ripetuta dopo un errore di rete): si restituisce la vendita già fatta.
  if p_chiave is not null then
    select * into v_esistente from public.purchases where chiave = p_chiave;
    if found then
      if v_esistente.person_id <> p.id or v_esistente.studio_id <> p_studio then raise exception 'non_valido'; end if;
      return v_esistente.id;
    end if;
  end if;
  select * into pk from public.packages where id = p_pacchetto and studio_id = p_studio and attivo;
  if not found then raise exception 'non_trovato'; end if;

  insert into public.purchases (studio_id, person_id, package_id, nome, crediti, prezzo_cent, scade_il, chiave, creato_da)
  values (
    p_studio, p.id, pk.id, pk.nome, pk.crediti, pk.prezzo_cent,
    case when pk.validita_giorni is null then null else (now() at time zone 'Europe/Rome')::date + pk.validita_giorni end,
    p_chiave, auth.uid()
  ) returning id into v_id;
  insert into public.credit_ledger (studio_id, person_id, purchase_id, delta, motivo, creato_da)
  values (p_studio, p.id, v_id, pk.crediti, 'Acquisto ' || pk.nome, auth.uid());
  return v_id;
end
$$;

create or replace function public.segna_incassato(p_acquisto uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a public.purchases;
begin
  select * into a from public.purchases where id = p_acquisto for update;
  if not found then raise exception 'non_trovato'; end if;
  if auth.uid() is null or not public.e_responsabile(a.studio_id) then raise exception 'non_autorizzato'; end if;
  if a.annullato_il is not null then raise exception 'annullata'; end if;
  if a.incassato then return; end if;                                    -- secondo tocco: già fatto, niente da aggiungere
  update public.purchases set incassato = true, incassato_il = now(), incassato_da = auth.uid(),
    incasso_annullato_il = null, incasso_annullato_da = null where id = a.id;
end
$$;

create or replace function public.annulla_incasso(p_acquisto uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a public.purchases;
begin
  select * into a from public.purchases where id = p_acquisto for update;
  if not found then raise exception 'non_trovato'; end if;
  if auth.uid() is null or not public.e_responsabile(a.studio_id) then raise exception 'non_autorizzato'; end if;
  if not a.incassato then raise exception 'non_incassato'; end if;
  update public.purchases set incassato = false, incassato_il = null, incassato_da = null,
    incasso_annullato_il = now(), incasso_annullato_da = auth.uid() where id = a.id;
end
$$;

-- Annulla una vendita (non ancora incassata): i crediti vengono tolti dal registro con una riga che dice perché.
-- Se la persona li ha già usati in parte, l'annullamento si ferma: si corregge a mano con un motivo.
create or replace function public.annulla_vendita(p_acquisto uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a public.purchases;
  p public.people;
begin
  select * into a from public.purchases where id = p_acquisto;
  if not found then raise exception 'non_trovato'; end if;
  if auth.uid() is null or not public.e_responsabile(a.studio_id) then raise exception 'non_autorizzato'; end if;
  select * into p from public.people where id = a.person_id for update;
  select * into a from public.purchases where id = p_acquisto for update;
  if a.annullato_il is not null then raise exception 'gia_annullata'; end if;
  if a.incassato then raise exception 'incassato'; end if;
  if not p.crediti_illimitati and public.saldo_persona(p.id) < a.crediti then raise exception 'crediti_gia_usati'; end if;
  update public.purchases set annullato_il = now(), annullato_da = auth.uid() where id = a.id;
  insert into public.credit_ledger (studio_id, person_id, purchase_id, delta, motivo, creato_da)
  values (a.studio_id, a.person_id, a.id, -a.crediti, 'Vendita annullata: ' || a.nome, auth.uid());
end
$$;

-- ======================================================================
-- Lezioni ferme: prenotazioni annullate e crediti restituiti
-- ======================================================================

-- Per una lezione e un giorno: le prenotazioni diventano "annullata" e il credito torna a tutti (anche a chi aveva disdetto tardi).
-- Interna: la usano ferma_lezioni e restituisci_crediti_lezione, che controllano chi chiama. Restituisce { annullate, crediti }.
create or replace function public.annulla_prenotazioni_lezione(p_template uuid, p_data date) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  t public.lesson_templates;
  b record;
  p public.people;
  annullate integer := 0;
  crediti integer := 0;
begin
  select * into t from public.lesson_templates where id = p_template for update;
  if not found then return jsonb_build_object('annullate', 0, 'crediti', 0); end if;
  for b in select x.id, x.person_id, x.stato, x.studio_id from public.bookings x
           where x.template_id = t.id and x.data = p_data and x.stato in ('prenotata', 'lista', 'tardiva') order by x.id for update loop
    select * into p from public.people where id = b.person_id for update;
    if b.stato = 'lista' then
      update public.bookings set stato = 'annullata', disdetta_il = now() where id = b.id;
    else
      update public.bookings set stato = case when b.stato = 'tardiva' then 'restituita' else 'annullata' end, disdetta_il = coalesce(disdetta_il, now()) where id = b.id;
      if not p.crediti_illimitati then
        insert into public.credit_ledger (studio_id, person_id, delta, motivo, creato_da)
        values (b.studio_id, p.id, 1, 'Lezione annullata dallo studio ' || public.nome_lezione(t.tipo, t.ora, p_data), auth.uid());
        crediti := crediti + 1;
      end if;
    end if;
    annullate := annullate + 1;
  end loop;
  return jsonb_build_object('annullate', annullate, 'crediti', crediti);
end
$$;

revoke execute on function public.annulla_prenotazioni_lezione(uuid, date) from public, anon, authenticated;

-- Ferma le lezioni di un periodo (di tutti o di un insegnante) e restituisce i crediti delle lezioni non ancora passate.
-- Può farlo un responsabile (tutte) o chi insegna (solo le sue). Le lezioni già ferme restano come sono.
-- Restituisce { trovate, fermate, annullate, crediti }.
create or replace function public.ferma_lezioni(p_studio text, p_scope text, p_da date, p_a date, p_motivo text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  gruppo uuid := gen_random_uuid();
  oggi date := (now() at time zone 'Europe/Rome')::date;
  t public.lesson_templates;
  d date;
  trovate integer := 0;
  fermate integer := 0;
  annullate integer := 0;
  crediti integer := 0;
  r jsonb;
  inserita integer;
begin
  if auth.uid() is null or not public.e_staff(p_studio) then raise exception 'non_autorizzato'; end if;
  if p_da is null or p_a is null or p_a < p_da or p_a - p_da > 400 then raise exception 'periodo_non_valido'; end if;
  for t in select * from public.lesson_templates x where x.studio_id = p_studio and x.attivo order by x.id loop
    if p_scope <> 'tutti' and position(lower(p_scope) in lower(t.insegnante)) = 0 then continue; end if;
    if not (public.e_responsabile(p_studio) or public.e_mia_lezione(t.id)) then continue; end if;
    for d in select g::date from generate_series(p_da, p_a, interval '1 day') g loop
      if extract(dow from d)::int <> t.giorno then continue; end if;
      trovate := trovate + 1;
      insert into public.lesson_blocks (gruppo_id, template_id, studio_id, data, scope, da, a, motivo, creato_da)
      values (gruppo, t.id, p_studio, d, p_scope, p_da, p_a, nullif(trim(coalesce(p_motivo, '')), ''), auth.uid())
      on conflict (template_id, data) do nothing;
      get diagnostics inserita = row_count;
      if inserita = 1 then
        fermate := fermate + 1;
        if d >= oggi then
          r := public.annulla_prenotazioni_lezione(t.id, d);
          annullate := annullate + (r ->> 'annullate')::integer;
          crediti := crediti + (r ->> 'crediti')::integer;
        end if;
      end if;
    end loop;
  end loop;
  return jsonb_build_object('trovate', trovate, 'fermate', fermate, 'annullate', annullate, 'crediti', crediti);
end
$$;

-- Lezione già ferma con prenotazioni rimaste (fermata prima di questa migrazione): un responsabile restituisce i crediti da qui (pagina Emergenza).
create or replace function public.restituisci_crediti_lezione(p_studio text, p_template uuid, p_data date) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.e_responsabile(p_studio) then raise exception 'non_autorizzato'; end if;
  if not exists (select 1 from public.lesson_templates t where t.id = p_template and t.studio_id = p_studio) then raise exception 'non_trovato'; end if;
  if not exists (select 1 from public.lesson_blocks b where b.template_id = p_template and b.data = p_data) then raise exception 'non_ferma'; end if;
  return public.annulla_prenotazioni_lezione(p_template, p_data);
end
$$;

-- ======================================================================
-- Funzioni chiuse a chi non è entrato; aperte a chi è entrato (ognuna controlla ruolo e studio)
-- ======================================================================

revoke execute on function
  public.prenota_lezione(text, uuid, date, uuid, boolean), public.disdici_prenotazione(uuid), public.restituisci_credito(uuid),
  public.vendi_pacchetto(text, uuid, uuid, uuid), public.segna_incassato(uuid), public.annulla_incasso(uuid), public.annulla_vendita(uuid),
  public.ferma_lezioni(text, text, date, date, text), public.restituisci_crediti_lezione(text, uuid, date)
from public, anon;
grant execute on function
  public.prenota_lezione(text, uuid, date, uuid, boolean), public.disdici_prenotazione(uuid), public.restituisci_credito(uuid),
  public.vendi_pacchetto(text, uuid, uuid, uuid), public.segna_incassato(uuid), public.annulla_incasso(uuid), public.annulla_vendita(uuid),
  public.ferma_lezioni(text, text, date, date, text), public.restituisci_crediti_lezione(text, uuid, date)
to authenticated;

-- Prenotazioni e acquisti si scrivono solo con le funzioni qui sopra. Le letture restano com'erano.
drop policy if exists bookings_inserimento on public.bookings;
drop policy if exists bookings_modifica on public.bookings;
drop policy if exists purchases_inserimento on public.purchases;
drop policy if exists purchases_modifica on public.purchases;
revoke insert, update, delete on public.bookings, public.purchases from authenticated;

-- ======================================================================
-- Iscrizioni agli eventi: posti contati dal database, una sola iscrizione per persona
-- ======================================================================

create or replace function public.iscrizioni_controllo_posti() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  e public.events;
  occupati integer;
begin
  if new.stato not in ('in_attesa', 'confermata') then return new; end if;
  if tg_op = 'UPDATE' and old.stato in ('in_attesa', 'confermata') then return new; end if;   -- il posto ce l'aveva già
  select * into e from public.events where id = new.event_id for update;                       -- l'evento resta bloccato mentre si conta
  if not found then return new; end if;
  select e.iscritti_fissi + count(*)::integer into occupati from public.event_registrations r
  where r.event_id = new.event_id and r.stato in ('in_attesa', 'confermata') and r.id is distinct from new.id;
  if occupati >= e.posti then raise exception 'completa'; end if;
  return new;
end
$$;
revoke execute on function public.iscrizioni_controllo_posti() from public, anon, authenticated;
drop trigger if exists iscrizioni_posti on public.event_registrations;
create trigger iscrizioni_posti before insert or update of stato on public.event_registrations
for each row execute function public.iscrizioni_controllo_posti();

-- Una persona ha una sola iscrizione attiva (in attesa, confermata o in lista) per evento.
-- Se ci sono già iscrizioni doppie l'indice non si crea: la migrazione lo dice e va avanti, il controllo 2u le elenca.
do $$
begin
  create unique index if not exists event_registrations_attiva_idx on public.event_registrations (event_id, person_id)
    where person_id is not null and stato in ('in_attesa', 'confermata', 'lista');
exception when unique_violation then
  raise notice 'Ci sono persone iscritte due volte allo stesso evento: l''indice non è stato creato. Toglile (il controllo 2u le elenca) e rilancia questo file.';
end
$$;
