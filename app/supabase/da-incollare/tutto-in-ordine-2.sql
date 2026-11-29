-- TUTTO IN ORDINE 2: 1t, 1u, 1v, 1w, 1x, 1y. Si incolla nell'SQL Editor di Supabase e si preme Run una volta sola.
-- Si può rilanciare senza danni: quello che c'è già non si duplica. Prima di questo file servono già incollati tutto-in-ordine.sql e quello che c'era prima.
-- Dopo, si incollano uno alla volta i controlli: 2t, 2u, 2v, 2w, 2x, 2y e per ultimo 3-controllo-sicurezza.


-- ============================================================
-- 1t-ruoli-permessi-foto-limiti.sql
-- ============================================================

-- Ruoli, permessi, foto per studio, modulo del sito e assistente (migrazione 0022). Si incolla nell'SQL Editor di Supabase e si preme Run. Si può rilanciare senza danni.
-- Poi si incolla 2t-controllo-ruoli-permessi.sql.
--
-- Cosa cambia:
-- 1. (problema 1) I ruoli non si scrivono più dall'app: li assegnano solo i trigger (dall'elenco degli insegnanti e da accessi_extra).
--    Un responsabile che non è il titolare non può nemmeno cambiare l'email o l'attivo di una riga "Responsabile".
-- 2. (problema 10) Percorsi solo ai responsabili e a chi ha fa_percorsi; il percorso resta sempre dello studio che lo crea;
--    iscrizioni agli eventi cancellabili solo dai responsabili; crediti illimitati solo dai responsabili; planner scritto solo dai responsabili.
-- 3. (problema 12) Foto degli eventi: ogni responsabile tocca solo la cartella del proprio studio, e può leggerla (serve a cancellarla davvero).
-- 4. (problema 11) Modulo di contatto del sito: limite per indirizzo (5 all'ora, 15 al giorno), limite per studio solo come freno di emergenza.
-- 5. (problema 21) Assistente: un uso chiuso non si riapre, e nessuno legge gli identificativi degli usi in corso.

-- ======================================================================
-- 1. Ruoli: nessuna scrittura diretta su memberships
-- ======================================================================

drop policy if exists memberships_responsabile_inserimento on public.memberships;
drop policy if exists memberships_responsabile_modifica on public.memberships;
revoke insert, update, delete on public.memberships from authenticated;

-- Solo il titolare accende o spegne "Responsabile", e solo lui cambia email o "attivo" di chi lo è.
-- Dal SQL Editor (nessun utente collegato) si può sempre.
create or replace function public.solo_titolare_cambia_responsabili() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return new; end if;
  if public.ruolo_in(new.studio_id) is distinct from 'gestione' then
    if (tg_op = 'INSERT' and new.responsabile)
       or (tg_op = 'UPDATE' and (
         new.responsabile is distinct from old.responsabile
         or (old.responsabile and (
           lower(trim(coalesce(new.email, ''))) is distinct from lower(trim(coalesce(old.email, '')))
           or new.attivo is distinct from old.attivo
           or new.studio_id is distinct from old.studio_id
         ))
       )) then
      raise exception 'Solo il titolare può cambiare i responsabili';
    end if;
  end if;
  return new;
end
$$;
revoke execute on function public.solo_titolare_cambia_responsabili() from public, anon, authenticated;

-- ======================================================================
-- 2. Permessi fini
-- ======================================================================

-- Chi può gestire i percorsi di uno studio: i responsabili e l'insegnante segnata con fa_percorsi (oggi Sara).
create or replace function public.puo_percorsi(p_studio text) returns boolean
language sql stable security definer set search_path = ''
as $$ select public.e_responsabile(p_studio) or public.e_insegnante_percorsi(p_studio) $$;
revoke execute on function public.puo_percorsi(text) from public, anon;
grant execute on function public.puo_percorsi(text) to authenticated;

-- Eventi: li crea e li modifica chi è responsabile dello studio di origine; i percorsi anche chi ha fa_percorsi.
-- Un percorso resta sempre solo dello studio che lo crea (mai visibile all'altro studio).
drop policy if exists events_inserimento on public.events;
create policy events_inserimento on public.events for insert to authenticated with check (
  creato_da = auth.uid()
  and (public.e_responsabile(studio_origine) or (tipo = 'percorso' and public.e_insegnante_percorsi(studio_origine)))
  and (solo_studio is null or solo_studio = studio_origine)
  and (tipo <> 'percorso' or solo_studio = studio_origine)
);
drop policy if exists events_modifica on public.events;
create policy events_modifica on public.events for update to authenticated
  using (public.e_responsabile(studio_origine) or (tipo = 'percorso' and public.e_insegnante_percorsi(studio_origine)))
  with check (
    (public.e_responsabile(studio_origine) or (tipo = 'percorso' and public.e_insegnante_percorsi(studio_origine)))
    and (solo_studio is null or solo_studio = studio_origine)
    and (tipo <> 'percorso' or solo_studio = studio_origine)
  );
drop policy if exists events_eliminazione on public.events;
create policy events_eliminazione on public.events for delete to authenticated
  using (public.e_responsabile(studio_origine) or (tipo = 'percorso' and public.e_insegnante_percorsi(studio_origine)));

-- Iscrizioni: agli eventi normali le inserisce e le cambia lo staff, le cancellano solo i responsabili.
-- Ai percorsi (dati legati alla gravidanza) lavora solo chi gestisce i percorsi.
drop policy if exists registrations_inserimento on public.event_registrations;
create policy registrations_inserimento on public.event_registrations for insert to authenticated with check (
  public.e_staff(studio_id) and creato_da = auth.uid()
  and exists (select 1 from public.events e where e.id = event_id
              and ((e.solo_studio is null) or (e.solo_studio = event_registrations.studio_id)))
  and (person_id is null or exists (select 1 from public.people p where p.id = person_id and p.studio_id = event_registrations.studio_id))
  and (not public.evento_e_percorso(event_id) or public.puo_percorsi(studio_id))
);
drop policy if exists registrations_modifica on public.event_registrations;
create policy registrations_modifica on public.event_registrations for update to authenticated
  using (public.e_staff(studio_id) and (not public.evento_e_percorso(event_id) or public.puo_percorsi(studio_id)))
  with check (public.e_staff(studio_id) and (not public.evento_e_percorso(event_id) or public.puo_percorsi(studio_id)));
drop policy if exists registrations_eliminazione on public.event_registrations;
create policy registrations_eliminazione on public.event_registrations for delete to authenticated
  using (public.e_responsabile(studio_id) or (public.evento_e_percorso(event_id) and public.puo_percorsi(studio_id)));

-- Crediti illimitati: li accende o spegne solo un responsabile (lo schermo lo nasconde già, qui lo impone il database).
create or replace function public.solo_responsabile_cambia_illimitati() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return new; end if;
  if (tg_op = 'INSERT' and new.crediti_illimitati)
     or (tg_op = 'UPDATE' and new.crediti_illimitati is distinct from old.crediti_illimitati) then
    if not public.e_responsabile(new.studio_id) then
      raise exception 'Solo un responsabile può cambiare i crediti illimitati';
    end if;
  end if;
  return new;
end
$$;
revoke execute on function public.solo_responsabile_cambia_illimitati() from public, anon, authenticated;
drop trigger if exists persone_solo_responsabile_illimitati on public.people;
create trigger persone_solo_responsabile_illimitati before insert or update on public.people
for each row execute function public.solo_responsabile_cambia_illimitati();

-- Planner dei contenuti: lo usano solo i responsabili (la schermata è già solo loro). Lo staff lo può ancora leggere.
drop policy if exists posts_inserimento on public.content_posts;
create policy posts_inserimento on public.content_posts for insert to authenticated with check (public.e_responsabile(studio_id));
drop policy if exists posts_modifica on public.content_posts;
create policy posts_modifica on public.content_posts for update to authenticated
  using (public.e_responsabile(studio_id)) with check (public.e_responsabile(studio_id));

-- ======================================================================
-- 3. Foto degli eventi: una cartella per studio
-- ======================================================================
-- Le foto stanno in "<studio>/<nome>.webp". Un responsabile tocca solo la cartella del proprio studio.
-- La lettura per i responsabili serve a cancellare davvero: senza, il file resterebbe e la foto pubblica al suo indirizzo.

drop policy if exists eventi_foto_inserimento on storage.objects;
drop policy if exists eventi_foto_modifica on storage.objects;
drop policy if exists eventi_foto_eliminazione on storage.objects;
drop policy if exists eventi_foto_lettura on storage.objects;

create policy eventi_foto_lettura on storage.objects for select to authenticated
  using (bucket_id = 'eventi' and (storage.foldername(name))[1] in ('tribu', 'pozzo') and public.e_responsabile((storage.foldername(name))[1]));
create policy eventi_foto_inserimento on storage.objects for insert to authenticated
  with check (bucket_id = 'eventi' and (storage.foldername(name))[1] in ('tribu', 'pozzo') and public.e_responsabile((storage.foldername(name))[1]));
create policy eventi_foto_modifica on storage.objects for update to authenticated
  using (bucket_id = 'eventi' and (storage.foldername(name))[1] in ('tribu', 'pozzo') and public.e_responsabile((storage.foldername(name))[1]))
  with check (bucket_id = 'eventi' and (storage.foldername(name))[1] in ('tribu', 'pozzo') and public.e_responsabile((storage.foldername(name))[1]));
create policy eventi_foto_eliminazione on storage.objects for delete to authenticated
  using (bucket_id = 'eventi' and (storage.foldername(name))[1] in ('tribu', 'pozzo') and public.e_responsabile((storage.foldername(name))[1]));

-- ======================================================================
-- 4. Modulo di contatto del sito: limite per indirizzo
-- ======================================================================
-- Si conserva solo un'impronta dell'indirizzo (non l'indirizzo), cambia ogni giorno e si cancella dopo due giorni.
-- L'indirizzo lo dà il servizio che sta davanti al database (intestazione cf-connecting-ip, poi x-real-ip, poi x-forwarded-for).
-- Senza indirizzo (per esempio dal SQL Editor) il limite per indirizzo non si applica.

create table if not exists public.contatti_sito_tentativi (
  id bigint generated always as identity primary key,
  impronta text not null,
  creato_il timestamptz not null default now()
);
create index if not exists contatti_sito_tentativi_idx on public.contatti_sito_tentativi (impronta, creato_il);
alter table public.contatti_sito_tentativi enable row level security;
revoke all on public.contatti_sito_tentativi from anon, authenticated;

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
  v_ip text;
  v_imp text;
begin
  -- Un robot compila anche il campo nascosto: finge che sia andata bene e non salva nulla.
  if trim(coalesce(p_trappola, '')) <> '' then return 'ok'; end if;

  if p_studio not in ('tribu', 'pozzo') then return 'errore'; end if;
  if length(v_nome) < 2 then return 'nome'; end if;
  if v_tel <> '' and (length(v_cifre) < 6 or length(v_cifre) > 15) then return 'telefono'; end if;
  if v_email <> '' and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then return 'email'; end if;
  if v_tel = '' and v_email = '' then return 'recapito'; end if;

  -- Limite per indirizzo: 5 invii all'ora e 15 al giorno.
  begin
    v_ip := coalesce(
      nullif(trim(current_setting('request.headers', true)::json ->> 'cf-connecting-ip'), ''),
      nullif(trim(current_setting('request.headers', true)::json ->> 'x-real-ip'), ''),
      nullif(trim(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1)), '')
    );
  exception when others then
    v_ip := null;
  end;
  if v_ip is not null then
    v_imp := encode(sha256(convert_to(v_ip || '|' || v_oggi::text, 'UTF8')), 'hex');
    delete from public.contatti_sito_tentativi where creato_il < now() - interval '2 days';
    if (select count(*) from public.contatti_sito_tentativi where impronta = v_imp and creato_il > now() - interval '1 hour') >= 5
       or (select count(*) from public.contatti_sito_tentativi where impronta = v_imp and creato_il > now() - interval '1 day') >= 15 then
      return 'troppi';
    end if;
    insert into public.contatti_sito_tentativi (impronta) values (v_imp);
  end if;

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
    -- Stesso contatto che riscrive entro un'ora: non si aggiunge altro (evita raffiche).
    if exists (select 1 from public.lead_events e where e.lead_id = v_id and e.tipo = 'nota' and e.testo like 'Ha riscritto dal sito%' and e.creato_il > now() - interval '1 hour') then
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

  -- Freno di emergenza per studio (se qualcuno aggira il limite per indirizzo): 60 contatti nuovi all'ora.
  if (select count(*) from public.leads where studio_id = p_studio and fonte = 'Sito' and creato_il > now() - interval '1 hour') >= 60 then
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

revoke execute on function public.contatto_dal_sito(text, text, text, text, text, text, text) from public, authenticated;
grant execute on function public.contatto_dal_sito(text, text, text, text, text, text, text) to anon;

-- ======================================================================
-- 5. Assistente: i limiti non si aggirano
-- ======================================================================

alter table public.assistant_usage add column if not exists chiuso boolean not null default false;

-- Nessuno legge gli usi dall'app: l'identificativo di un uso in corso lo conosce solo la funzione che l'ha prenotato.
-- I numeri del giorno restano disponibili con ass_limiti_oggi; il registro completo si guarda dal pannello di Supabase.
drop policy if exists usage_lettura on public.assistant_usage;
revoke select on public.assistant_usage from authenticated;

-- Un uso si chiude una volta sola: dopo, i numeri non si cambiano più.
create or replace function public.ass_chiudi_uso(p_id uuid, p_in int, p_out int) returns void
language sql security definer set search_path = ''
as $$
  update public.assistant_usage set token_in = greatest(coalesce(p_in, 0), 0), token_out = greatest(coalesce(p_out, 0), 0), chiuso = true
  where id = p_id and user_id = auth.uid() and not chiuso
$$;

-- Si restituisce solo un uso ancora aperto (la chiamata al servizio non è mai partita).
create or replace function public.ass_rilascia(p_id uuid) returns void
language sql security definer set search_path = ''
as $$
  delete from public.assistant_usage where id = p_id and user_id = auth.uid() and not chiuso and token_in = 0 and token_out = 0
$$;

revoke execute on function public.ass_chiudi_uso(uuid, int, int), public.ass_rilascia(uuid) from public, anon;
grant execute on function public.ass_chiudi_uso(uuid, int, int), public.ass_rilascia(uuid) to authenticated;


-- ============================================================
-- 1u-crediti-prenotazioni.sql
-- ============================================================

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


-- ============================================================
-- 1v-regali-anni-non-bisestili.sql
-- ============================================================

-- Regali automatici negli anni non bisestili (migrazione 0024). Si incolla nell'SQL Editor di Supabase e si preme Run. Si può rilanciare senza danni.
-- Poi si incolla 2v-controllo-regali-bisestili.sql.
--
-- Problema 27 del controllo completo. Come prima: un omaggio per ricorrenza e per anno, niente a chi ha i crediti illimitati.
-- La funzione accetta ora una data di prova (p_oggi): la pianificazione del database la chiama senza e vale la data di oggi a Roma.

create or replace function public.festeggia_oggi(p_giorno date, p_oggi date) returns boolean
language sql immutable set search_path = ''
as $$
  select p_giorno is not null and (
    to_char(p_giorno, 'MM-DD') = to_char(p_oggi, 'MM-DD')
    or (
      to_char(p_giorno, 'MM-DD') = '02-29' and to_char(p_oggi, 'MM-DD') = '02-28'
      and not (extract(year from p_oggi)::int % 4 = 0 and (extract(year from p_oggi)::int % 100 <> 0 or extract(year from p_oggi)::int % 400 = 0))
    )
  )
$$;
revoke execute on function public.festeggia_oggi(date, date) from public, anon, authenticated;

drop function if exists public.regali_automatici();

create or replace function public.regali_automatici(p_oggi date default null) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  oggi date := coalesce(p_oggi, (now() at time zone 'Europe/Rome')::date);
  anno text := to_char(coalesce(p_oggi, (now() at time zone 'Europe/Rome')::date), 'YYYY');
  fatti integer := 0;
  n integer;
begin
  insert into public.credit_ledger (studio_id, person_id, delta, motivo)
  select p.studio_id, p.id, 1, 'Omaggio compleanno ' || anno
  from public.people p
  join public.studio_settings s on s.studio_id = p.studio_id and s.chiave = 'regalo_compleanni' and s.valore = 'true'::jsonb
  where p.attivo and not p.crediti_illimitati and p.data_nascita is not null
    and public.festeggia_oggi(p.data_nascita, oggi)
    and not exists (select 1 from public.credit_ledger l where l.person_id = p.id and l.motivo = 'Omaggio compleanno ' || anno);
  get diagnostics n = row_count;
  fatti := fatti + n;

  insert into public.credit_ledger (studio_id, person_id, delta, motivo)
  select p.studio_id, p.id, 1, 'Omaggio anniversario ' || anno
  from public.people p
  join public.studio_settings s on s.studio_id = p.studio_id and s.chiave = 'regalo_anniversari' and s.valore = 'true'::jsonb
  where p.attivo and not p.crediti_illimitati
    and p.iscritto_il <= oggi - interval '1 year'
    and public.festeggia_oggi(p.iscritto_il, oggi)
    and not exists (select 1 from public.credit_ledger l where l.person_id = p.id and l.motivo = 'Omaggio anniversario ' || anno);
  get diagnostics n = row_count;
  return fatti + n;
end
$$;

-- Lo lancia solo la pianificazione del database, non l'app.
revoke execute on function public.regali_automatici(date) from public, anon, authenticated;

-- La pianificazione chiama la funzione per nome: continua a funzionare (stessa riga, senza data).


-- ============================================================
-- 1w-aggiorna-contatto.sql
-- ============================================================

-- Contatto e cronologia aggiornati insieme (migrazione 0025). Si incolla nell'SQL Editor di Supabase e si preme Run. Si può rilanciare senza danni.
-- Poi si incolla 2w-controllo-aggiorna-contatto.sql.
--
-- Prima l'app aggiornava il contatto e poi scriveva la cronologia con due richieste: se la seconda falliva restava un cambio di fase senza traccia
-- e l'app diceva "fatto". Ora una funzione sola fa le due cose insieme, o nessuna.
-- La funzione lavora con i permessi di chi la chiama ("security invoker"): valgono le stesse regole di sempre sui contatti e sulla cronologia
-- (lo staff dello studio aggiorna i contatti e aggiunge righe alla cronologia, mai modifica né cancella). Cambia solo i campi elencati qui sotto.

create or replace function public.aggiorna_contatto(p_id uuid, p_cambi jsonb, p_tipo text default null, p_testo text default null) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  l public.leads;
begin
  if auth.uid() is null then raise exception 'non_autorizzato'; end if;
  update public.leads set
    fase = case when p_cambi ? 'fase' then (p_cambi ->> 'fase')::public.fase_contatto else fase end,
    richiamo_il = case when p_cambi ? 'richiamo_il' then (p_cambi ->> 'richiamo_il')::date else richiamo_il end,
    motivo_chiusura = case when p_cambi ? 'motivo_chiusura' then (p_cambi ->> 'motivo_chiusura')::public.motivo_chiusura else motivo_chiusura end,
    prova_il = case when p_cambi ? 'prova_il' then (p_cambi ->> 'prova_il')::date else prova_il end,
    prova_ora = case when p_cambi ? 'prova_ora' then p_cambi ->> 'prova_ora' else prova_ora end,
    prova_tipo = case when p_cambi ? 'prova_tipo' then p_cambi ->> 'prova_tipo' else prova_tipo end,
    assenze = case when p_cambi ? 'assenze' then (p_cambi ->> 'assenze')::int else assenze end,
    avvisato_il = case when p_cambi ? 'avvisato_il' then (p_cambi ->> 'avvisato_il')::date else avvisato_il end,
    ha_avuto_prova = case when p_cambi ? 'ha_avuto_prova' then (p_cambi ->> 'ha_avuto_prova')::boolean else ha_avuto_prova end,
    persona_id = case when p_cambi ? 'persona_id' then (p_cambi ->> 'persona_id')::uuid else persona_id end
  where id = p_id
  returning * into l;
  if not found then raise exception 'non_trovato'; end if;
  if p_tipo is not null then
    insert into public.lead_events (lead_id, studio_id, tipo, testo, autore) values (l.id, l.studio_id, p_tipo, p_testo, auth.uid());
  end if;
end
$$;

revoke execute on function public.aggiorna_contatto(uuid, jsonb, text, text) from public, anon;
grant execute on function public.aggiorna_contatto(uuid, jsonb, text, text) to authenticated;


-- ============================================================
-- 1x-regali.sql
-- ============================================================

-- Regali con codice e biglietti (migrazione 0026). Si incolla nell'SQL Editor di Supabase e si preme Run. Si può rilanciare senza danni.
-- Poi si incolla 2x-controllo-regali.sql.

-- ======================================================================
-- 1. Le tabelle
-- ======================================================================
-- Un regalo ha un codice come TRI-K7M-4QX (senza 0, O, 1, I, L: si legge bene a voce). Lo studio lo dà a una persona; chi lo riceve
-- apre il biglietto dal link o dice il codice in studio. Nessun pagamento qui: i regali venduti agli allievi verranno con l'app per gli allievi.

create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  studio_id text not null references public.studios (id),
  codice text not null unique check (codice ~ '^[A-Z]{3}-[A-HJKMNP-Z2-9]{3}-[A-HJKMNP-Z2-9]{3}$'),
  tipo text not null check (tipo in ('lezioni', 'evento')),
  titolo text not null check (length(trim(titolo)) between 1 and 120),
  crediti integer not null default 0 check (crediti between 0 and 20),
  event_id uuid references public.events (id) on delete set null,
  person_id uuid references public.people (id) on delete set null,
  da_nome text not null check (length(trim(da_nome)) between 1 and 40),
  per_nome text check (per_nome is null or length(per_nome) <= 40),
  messaggio text check (messaggio is null or length(messaggio) <= 140),
  gia_accreditato boolean not null default false,   -- le lezioni sono già nei crediti (regalo automatico di compleanno): il biglietto le comunica soltanto
  stato text not null default 'attivo' check (stato in ('attivo', 'usato', 'annullato')),
  scade_il date not null,
  creato_da uuid references auth.users (id),
  creato_il timestamptz not null default now(),
  usato_il timestamptz,
  usato_da uuid references auth.users (id),
  check ((tipo = 'lezioni' and crediti >= 1) or (tipo = 'evento' and crediti = 0))
);
create index if not exists gifts_studio_idx on public.gifts (studio_id, stato, creato_il desc);
create index if not exists gifts_persona_idx on public.gifts (person_id);

-- Si legge solo dallo studio. Si scrive solo con le funzioni qui sotto.
alter table public.gifts enable row level security;
revoke all on public.gifts from anon, authenticated;
grant select on public.gifts to authenticated;
drop policy if exists gifts_lettura on public.gifts;
create policy gifts_lettura on public.gifts for select to authenticated using (public.e_staff(studio_id));

-- Ogni apertura del biglietto dal sito lascia un'impronta (non l'indirizzo) per limitare i tentativi, come per il modulo di contatto.
create table if not exists public.regali_tentativi (
  id bigint generated always as identity primary key,
  impronta text not null,
  creato_il timestamptz not null default now()
);
create index if not exists regali_tentativi_idx on public.regali_tentativi (impronta, creato_il);
alter table public.regali_tentativi enable row level security;
revoke all on public.regali_tentativi from anon, authenticated;

-- ======================================================================
-- 2. Il codice scritto come capita diventa quello vero
-- ======================================================================
create or replace function public.regalo_codice_normale(p_codice text) returns text
language sql immutable set search_path = ''
as $$
  select case when length(c) = 9 then substr(c, 1, 3) || '-' || substr(c, 4, 3) || '-' || substr(c, 7, 3) else c end
  from (select regexp_replace(upper(coalesce(p_codice, '')), '[^A-Z0-9]', '', 'g') as c) x
$$;

-- ======================================================================
-- 3. Dare un regalo (insegnanti e responsabili)
-- ======================================================================
-- Restituisce il codice. Per un evento serve un evento futuro, dello studio, che non sia un percorso. Per le lezioni da 1 a 20.
-- La persona è facoltativa: se c'è, dev'essere di questo studio. p_gia_accreditato = le lezioni sono già nei crediti (compleanno automatico).
create or replace function public.crea_regalo(
  p_studio text,
  p_tipo text,
  p_crediti integer,
  p_evento uuid,
  p_persona uuid,
  p_per_nome text,
  p_da_nome text,
  p_messaggio text,
  p_gia_accreditato boolean default false
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_oggi date := (now() at time zone 'Europe/Rome')::date;
  v_da text := left(trim(coalesce(p_da_nome, '')), 40);
  v_per text := nullif(left(trim(coalesce(p_per_nome, '')), 40), '');
  v_msg text := nullif(left(trim(coalesce(p_messaggio, '')), 140), '');
  v_titolo text;
  v_crediti integer := 0;
  v_ev public.events;
  v_p public.people;
  v_alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_codice text;
  v_bytes bytea;
  i integer;
  v_prove integer := 0;
begin
  if auth.uid() is null or p_studio not in ('tribu', 'pozzo') or not public.e_staff(p_studio) then raise exception 'non_permesso'; end if;
  if length(v_da) < 1 then raise exception 'da'; end if;
  if p_persona is not null then
    select * into v_p from public.people where id = p_persona and studio_id = p_studio;
    if not found then raise exception 'persona'; end if;
    if v_per is null then v_per := left(v_p.nome, 40); end if;
  end if;
  if p_tipo = 'lezioni' then
    if p_crediti is null or p_crediti < 1 or p_crediti > 20 then raise exception 'crediti'; end if;
    v_crediti := p_crediti;
    v_titolo := case when p_crediti = 1 then 'Una lezione' else p_crediti || ' lezioni' end;
  elsif p_tipo = 'evento' then
    select * into v_ev from public.events where id = p_evento;
    if not found or v_ev.tipo = 'percorso' or v_ev.da < v_oggi or (v_ev.solo_studio is not null and v_ev.solo_studio <> p_studio) then raise exception 'evento'; end if;
    v_titolo := left(v_ev.titolo, 120);
  else
    raise exception 'tipo';
  end if;

  loop
    v_bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    v_codice := case p_studio when 'tribu' then 'TRI' else 'POZ' end || '-';
    for i in 0..5 loop
      v_codice := v_codice || substr(v_alfabeto, (get_byte(v_bytes, i) % 31) + 1, 1);
      if i = 2 then v_codice := v_codice || '-'; end if;
    end loop;
    begin
      insert into public.gifts (studio_id, codice, tipo, titolo, crediti, event_id, person_id, da_nome, per_nome, messaggio, gia_accreditato, scade_il, creato_da)
      values (p_studio, v_codice, p_tipo, v_titolo, v_crediti, case when p_tipo = 'evento' then p_evento end, p_persona, v_da, v_per, v_msg,
              coalesce(p_gia_accreditato, false) and p_tipo = 'lezioni', v_oggi + interval '1 year', auth.uid());
      return v_codice;
    exception when unique_violation then
      v_prove := v_prove + 1;
      if v_prove > 8 then raise exception 'codice'; end if;
    end;
  end loop;
end
$$;

-- ======================================================================
-- 4. Aprire il biglietto dal sito (anche senza account)
-- ======================================================================
-- Dà solo quello che serve a disegnare il biglietto: nessun identificativo, nessun telefono. Per indirizzo: 40 aperture all'ora, 150 al giorno.
create or replace function public.regalo_del_codice(p_codice text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_cod text := public.regalo_codice_normale(p_codice);
  v_oggi date := (now() at time zone 'Europe/Rome')::date;
  v_ip text;
  v_imp text;
  g public.gifts;
  e public.events;
  v_ev jsonb := null;
begin
  begin
    v_ip := coalesce(
      nullif(trim(current_setting('request.headers', true)::json ->> 'cf-connecting-ip'), ''),
      nullif(trim(current_setting('request.headers', true)::json ->> 'x-real-ip'), ''),
      nullif(trim(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1)), '')
    );
  exception when others then
    v_ip := null;
  end;
  if v_ip is not null then
    v_imp := encode(sha256(convert_to(v_ip || '|' || v_oggi::text, 'UTF8')), 'hex');
    delete from public.regali_tentativi where creato_il < now() - interval '2 days';
    if (select count(*) from public.regali_tentativi where impronta = v_imp and creato_il > now() - interval '1 hour') >= 40
       or (select count(*) from public.regali_tentativi where impronta = v_imp and creato_il > now() - interval '1 day') >= 150 then
      return jsonb_build_object('ok', false, 'motivo', 'troppi');
    end if;
    insert into public.regali_tentativi (impronta) values (v_imp);
  end if;

  select * into g from public.gifts where codice = v_cod;
  if not found then return jsonb_build_object('ok', false, 'motivo', 'non_trovato'); end if;
  if g.event_id is not null then
    select * into e from public.events where id = g.event_id;
    if found then
      v_ev := jsonb_build_object('tipo', e.tipo, 'titolo', e.titolo, 'da', e.da, 'a', e.a, 'luogo', e.luogo, 'foto', e.contenuto -> 'foto' ->> 'hero');
    end if;
  end if;
  return jsonb_build_object(
    'ok', true, 'studio', g.studio_id, 'tipo', g.tipo, 'titolo', g.titolo, 'crediti', g.crediti, 'da', g.da_nome, 'per', g.per_nome,
    'messaggio', g.messaggio, 'stato', case when g.stato = 'attivo' and g.scade_il < v_oggi then 'scaduto' else g.stato end,
    'scade_il', g.scade_il, 'evento', v_ev
  );
end
$$;

-- ======================================================================
-- 5. Usare un regalo in studio (insegnanti e responsabili)
-- ======================================================================
-- Tutto in un passo: crediti o iscrizione e "usato" insieme, oppure niente. Un regalo non si usa due volte.
-- Se la persona non c'era sul regalo si indica qui (p_persona). Un evento al completo lascia il regalo valido.
create or replace function public.usa_regalo(p_codice text, p_persona uuid default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_oggi date := (now() at time zone 'Europe/Rome')::date;
  g public.gifts;
  p public.people;
  v_persona uuid;
begin
  if auth.uid() is null then raise exception 'non_permesso'; end if;
  select * into g from public.gifts where codice = public.regalo_codice_normale(p_codice) for update;
  if not found or not public.e_staff(g.studio_id) then return jsonb_build_object('ok', false, 'motivo', 'non_trovato'); end if;
  if g.stato <> 'attivo' then return jsonb_build_object('ok', false, 'motivo', g.stato); end if;
  if g.scade_il < v_oggi then return jsonb_build_object('ok', false, 'motivo', 'scaduto'); end if;

  v_persona := coalesce(g.person_id, p_persona);
  if v_persona is not null then
    select * into p from public.people where id = v_persona and studio_id = g.studio_id;
    if not found then return jsonb_build_object('ok', false, 'motivo', 'persona'); end if;
  end if;

  if g.tipo = 'lezioni' and not g.gia_accreditato then
    if v_persona is null then return jsonb_build_object('ok', false, 'motivo', 'serve_persona'); end if;
    if not p.crediti_illimitati then
      insert into public.credit_ledger (studio_id, person_id, delta, motivo, creato_da)
      values (g.studio_id, v_persona, g.crediti, left('Regalo: ' || g.titolo, 120), auth.uid());
    end if;
  elsif g.tipo = 'evento' then
    if g.event_id is null then return jsonb_build_object('ok', false, 'motivo', 'evento_tolto'); end if;
    if v_persona is null then return jsonb_build_object('ok', false, 'motivo', 'serve_persona'); end if;
    begin
      insert into public.event_registrations (event_id, studio_id, person_id, nome, stato, creato_da)
      values (g.event_id, g.studio_id, v_persona, left(trim(p.nome || ' ' || coalesce(p.cognome, '')), 120), 'confermata', auth.uid());
    exception when others then
      if sqlerrm = 'completa' then return jsonb_build_object('ok', false, 'motivo', 'completa'); end if;
      if sqlstate = '23505' then return jsonb_build_object('ok', false, 'motivo', 'gia_iscritta'); end if;
      raise;
    end;
  end if;

  update public.gifts set stato = 'usato', usato_il = now(), usato_da = auth.uid(), person_id = coalesce(person_id, v_persona) where id = g.id;
  return jsonb_build_object('ok', true, 'tipo', g.tipo, 'titolo', g.titolo);
end
$$;

-- ======================================================================
-- 6. Annullare un regalo non ancora usato (solo i responsabili)
-- ======================================================================
create or replace function public.annulla_regalo(p_codice text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  g public.gifts;
begin
  if auth.uid() is null then raise exception 'non_permesso'; end if;
  select * into g from public.gifts where codice = public.regalo_codice_normale(p_codice) for update;
  if not found or not public.e_responsabile(g.studio_id) then return jsonb_build_object('ok', false, 'motivo', 'non_trovato'); end if;
  if g.stato <> 'attivo' then return jsonb_build_object('ok', false, 'motivo', g.stato); end if;
  update public.gifts set stato = 'annullato' where id = g.id;
  return jsonb_build_object('ok', true);
end
$$;

-- ======================================================================
-- 7. Chi può chiamare cosa
-- ======================================================================
revoke execute on function
  public.regalo_codice_normale(text),
  public.crea_regalo(text, text, integer, uuid, uuid, text, text, text, boolean),
  public.regalo_del_codice(text),
  public.usa_regalo(text, uuid),
  public.annulla_regalo(text)
from public, anon, authenticated;
grant execute on function
  public.crea_regalo(text, text, integer, uuid, uuid, text, text, text, boolean),
  public.usa_regalo(text, uuid),
  public.annulla_regalo(text)
to authenticated;
grant execute on function public.regalo_del_codice(text) to anon, authenticated;   -- è la pagina pubblica del biglietto


-- ============================================================
-- 1y-regali-scadenza-eventi.sql
-- ============================================================

-- Scadenza dei regali: un anno per le lezioni, fino alla fine dell'evento per un posto (migrazione 0027). Si incolla nell'SQL Editor di Supabase e si preme Run. Si può rilanciare senza danni.
-- Poi si incolla 2y-controllo-regali-scadenza.sql.

-- Prima la scadenza era sempre di un anno: un evento tra più di un anno avrebbe avuto il regalo scaduto prima dell'evento.
create or replace function public.crea_regalo(
  p_studio text,
  p_tipo text,
  p_crediti integer,
  p_evento uuid,
  p_persona uuid,
  p_per_nome text,
  p_da_nome text,
  p_messaggio text,
  p_gia_accreditato boolean default false
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_oggi date := (now() at time zone 'Europe/Rome')::date;
  v_da text := left(trim(coalesce(p_da_nome, '')), 40);
  v_per text := nullif(left(trim(coalesce(p_per_nome, '')), 40), '');
  v_msg text := nullif(left(trim(coalesce(p_messaggio, '')), 140), '');
  v_titolo text;
  v_crediti integer := 0;
  v_ev public.events;
  v_p public.people;
  v_alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_codice text;
  v_bytes bytea;
  i integer;
  v_prove integer := 0;
  v_scade date := (now() at time zone 'Europe/Rome')::date + 1;
begin
  if auth.uid() is null or p_studio not in ('tribu', 'pozzo') or not public.e_staff(p_studio) then raise exception 'non_permesso'; end if;
  if length(v_da) < 1 then raise exception 'da'; end if;
  if p_persona is not null then
    select * into v_p from public.people where id = p_persona and studio_id = p_studio;
    if not found then raise exception 'persona'; end if;
    if v_per is null then v_per := left(v_p.nome, 40); end if;
  end if;
  if p_tipo = 'lezioni' then
    if p_crediti is null or p_crediti < 1 or p_crediti > 20 then raise exception 'crediti'; end if;
    v_crediti := p_crediti;
    v_scade := v_oggi + interval '1 year';
    v_titolo := case when p_crediti = 1 then 'Una lezione' else p_crediti || ' lezioni' end;
  elsif p_tipo = 'evento' then
    select * into v_ev from public.events where id = p_evento;
    if not found or v_ev.tipo = 'percorso' or v_ev.da < v_oggi or (v_ev.solo_studio is not null and v_ev.solo_studio <> p_studio) then raise exception 'evento'; end if;
    v_titolo := left(v_ev.titolo, 120);
    v_scade := coalesce(v_ev.a, v_ev.da);   -- il regalo vale per quell'evento: finisce quando finisce l'evento, non prima
  else
    raise exception 'tipo';
  end if;

  loop
    v_bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    v_codice := case p_studio when 'tribu' then 'TRI' else 'POZ' end || '-';
    for i in 0..5 loop
      v_codice := v_codice || substr(v_alfabeto, (get_byte(v_bytes, i) % 31) + 1, 1);
      if i = 2 then v_codice := v_codice || '-'; end if;
    end loop;
    begin
      insert into public.gifts (studio_id, codice, tipo, titolo, crediti, event_id, person_id, da_nome, per_nome, messaggio, gia_accreditato, scade_il, creato_da)
      values (p_studio, v_codice, p_tipo, v_titolo, v_crediti, case when p_tipo = 'evento' then p_evento end, p_persona, v_da, v_per, v_msg,
              coalesce(p_gia_accreditato, false) and p_tipo = 'lezioni', v_scade, auth.uid());
      return v_codice;
    exception when unique_violation then
      v_prove := v_prove + 1;
      if v_prove > 8 then raise exception 'codice'; end if;
    end;
  end loop;
end
$$;


-- I regali a eventi già dati: la scadenza diventa l'ultimo giorno dell'evento (se è già passato non si tocca).
update public.gifts g set scade_il = coalesce(e.a, e.da)
from public.events e
where g.event_id = e.id and g.tipo = 'evento' and g.stato = 'attivo' and coalesce(e.a, e.da) >= (now() at time zone 'Europe/Rome')::date;

revoke execute on function public.crea_regalo(text, text, integer, uuid, uuid, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.crea_regalo(text, text, integer, uuid, uuid, text, text, text, boolean) to authenticated;
