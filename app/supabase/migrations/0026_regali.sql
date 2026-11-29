-- Regali con codice: lezioni o un posto a un evento, dati dallo studio (compleanni, ringraziamenti) e mostrati con un biglietto.
-- Si incolla nell'SQL Editor di Supabase DOPO la migrazione 0025. Si può rilanciare senza danni.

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
