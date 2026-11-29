-- L'assistente: registro delle azioni e proposte, uso delle bozze e dei messaggi, limiti di costo (migrazione 0021).
-- Si incolla nell'SQL Editor di Supabase e si preme Run. Si può rilanciare senza danni. Poi si incolla 2s-controllo-assistente.sql.

--
-- Cosa si aggiunge:
-- 1. assistant_proposals: le proposte dell'assistente ("Cosa promuovere questa settimana" e simili). Le vedono e le decidono solo i responsabili
--    (Andrea, Glenda). Nascono "in attesa" e si confermano o si scartano: la tabella è anche il registro (chi, quando, cosa). Non si cancella niente.
-- 2. assistant_usage: ogni bozza o messaggio mandato al servizio esterno (chi, studio, giorno, parole in entrata e in uscita), per i limiti e per il costo vero.
-- 3. ass_riserva / ass_chiudi_uso / ass_rilascia / ass_limiti_oggi: limiti al giorno. Bozze: 5 a persona, 10 a studio. Messaggi (per creare un evento): 10 a persona, 20 a studio.
--    Si cambiano in studio_settings, chiave 'assistente_limiti', valore {"bozza": {"persona": 5, "studio": 10}, "messaggio": {"persona": 10, "studio": 20}}.
-- I report (occupazione, posti liberi, interessati, eventi, cosa promuovere) li calcola l'app con i numeri che già legge: nessuna funzione qui.

-- La data di oggi in Italia (il database lavora in UTC).
create or replace function public.ass_oggi() returns date
language sql stable set search_path = ''
as $$ select (now() at time zone 'Europe/Rome')::date $$;

-- ---- Proposte e registro ----

create table if not exists public.assistant_proposals (
  id uuid primary key default gen_random_uuid(),
  studio_id text not null references public.studios (id),
  user_id uuid not null default auth.uid() references auth.users (id),       -- la persona che stava parlando con l'assistente
  tipo text not null default 'suggerimento' check (tipo in ('suggerimento', 'evento', 'foto', 'bozza')), -- suggerimento: nato dai numeri; gli altri: azioni fatte con l'assistente (evento creato, foto scelta, bozza scritta)
  titolo text not null check (length(trim(titolo)) between 1 and 120),
  testo text not null check (length(trim(testo)) between 1 and 600),
  perche text check (perche is null or length(perche) <= 300),               -- da quali numeri arriva
  stato text not null default 'attesa' check (stato in ('attesa', 'confermata', 'scartata')),
  creato_il timestamptz not null default now(),
  deciso_da uuid references auth.users (id),
  deciso_il timestamptz,
  check ((stato = 'attesa') = (deciso_da is null))
);
create index if not exists assistant_proposals_studio_idx on public.assistant_proposals (studio_id, stato, creato_il desc);

create table if not exists public.assistant_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id),
  studio_id text not null references public.studios (id),
  giorno date not null default public.ass_oggi(),
  tipo text not null check (tipo in ('bozza', 'messaggio')),
  token_in int not null default 0,
  token_out int not null default 0,
  creato_il timestamptz not null default now()
);
create index if not exists assistant_usage_giorno_idx on public.assistant_usage (studio_id, giorno, user_id);

alter table public.assistant_proposals enable row level security;
alter table public.assistant_usage enable row level security;

-- Proposte e registro delle azioni: le vedono e le decidono solo i responsabili dello studio (Andrea, Glenda). Nascono sempre "in attesa".
drop policy if exists proposals_lettura on public.assistant_proposals;
create policy proposals_lettura on public.assistant_proposals for select to authenticated using (public.e_responsabile(studio_id));
drop policy if exists proposals_inserimento on public.assistant_proposals;
create policy proposals_inserimento on public.assistant_proposals for insert to authenticated
  with check (public.e_responsabile(studio_id) and user_id = auth.uid() and stato = 'attesa' and deciso_da is null);
drop policy if exists proposals_decisione on public.assistant_proposals;
create policy proposals_decisione on public.assistant_proposals for update to authenticated
  using (public.e_responsabile(studio_id) and stato = 'attesa')
  with check (public.e_responsabile(studio_id) and stato in ('confermata', 'scartata') and deciso_da = auth.uid());
-- Dell'aggiornamento si possono cambiare solo stato e chi ha deciso: il testo di una proposta non si riscrive.
revoke update on public.assistant_proposals from authenticated;
grant update (stato, deciso_da) on public.assistant_proposals to authenticated;
revoke delete on public.assistant_proposals from authenticated;

create or replace function public.ass_proposta_decisa() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.deciso_il := now();
  return new;
end
$$;
drop trigger if exists proposta_decisa on public.assistant_proposals;
create trigger proposta_decisa before update on public.assistant_proposals for each row execute function public.ass_proposta_decisa();

-- Usi: ognuno vede i suoi, i responsabili quelli dello studio. Si scrive solo dalle funzioni qui sotto.
drop policy if exists usage_lettura on public.assistant_usage;
create policy usage_lettura on public.assistant_usage for select to authenticated using (user_id = auth.uid() or public.e_responsabile(studio_id));
revoke insert, update, delete on public.assistant_usage from authenticated;

revoke all on public.assistant_proposals, public.assistant_usage from anon;

-- ---- Limiti di costo ----

-- Prenota una bozza: se la persona o lo studio hanno finito quelle di oggi, dice quale limite è stato raggiunto.
create or replace function public.ass_riserva(p_studio text, p_tipo text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  lim jsonb;
  max_p int;
  max_s int;
  usi_p int;
  usi_s int;
  g date := public.ass_oggi();
  v_id uuid;
begin
  if auth.uid() is null or not public.e_staff(p_studio) then raise exception 'non_autorizzato'; end if;
  if p_tipo not in ('bozza', 'messaggio') then raise exception 'tipo_non_valido'; end if;
  perform pg_advisory_xact_lock(hashtext('assistente:' || p_studio));
  select valore into lim from public.studio_settings where studio_id = p_studio and chiave = 'assistente_limiti';
  max_p := coalesce((lim -> p_tipo ->> 'persona')::int, case p_tipo when 'messaggio' then 10 else 5 end);
  max_s := coalesce((lim -> p_tipo ->> 'studio')::int, case p_tipo when 'messaggio' then 20 else 10 end);
  select count(*) filter (where user_id = auth.uid()), count(*) into usi_p, usi_s
  from public.assistant_usage where studio_id = p_studio and giorno = g and tipo = p_tipo;
  if usi_p >= max_p then raise exception 'limite_persona'; end if;
  if usi_s >= max_s then raise exception 'limite_studio'; end if;
  insert into public.assistant_usage (user_id, studio_id, giorno, tipo) values (auth.uid(), p_studio, g, p_tipo) returning id into v_id;
  return v_id;
end
$$;

create or replace function public.ass_chiudi_uso(p_id uuid, p_in int, p_out int) returns void
language sql security definer set search_path = ''
as $$
  update public.assistant_usage set token_in = greatest(coalesce(p_in, 0), 0), token_out = greatest(coalesce(p_out, 0), 0)
  where id = p_id and user_id = auth.uid()
$$;

-- Se la chiamata non è arrivata al servizio (errore nostro), la bozza non si conta.
create or replace function public.ass_rilascia(p_id uuid) returns void
language sql security definer set search_path = ''
as $$
  delete from public.assistant_usage where id = p_id and user_id = auth.uid() and token_in = 0 and token_out = 0
$$;

create or replace function public.ass_limiti_oggi(p_studio text, p_tipo text default 'bozza') returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  lim jsonb;
  g date := public.ass_oggi();
begin
  if auth.uid() is null or not public.e_staff(p_studio) then raise exception 'non_autorizzato'; end if;
  if p_tipo not in ('bozza', 'messaggio') then raise exception 'tipo_non_valido'; end if;
  select valore into lim from public.studio_settings where studio_id = p_studio and chiave = 'assistente_limiti';
  return jsonb_build_object(
    'persona_usate', (select count(*) from public.assistant_usage where studio_id = p_studio and giorno = g and tipo = p_tipo and user_id = auth.uid()),
    'persona_max', coalesce((lim -> p_tipo ->> 'persona')::int, case p_tipo when 'messaggio' then 10 else 5 end),
    'studio_usate', (select count(*) from public.assistant_usage where studio_id = p_studio and giorno = g and tipo = p_tipo),
    'studio_max', coalesce((lim -> p_tipo ->> 'studio')::int, case p_tipo when 'messaggio' then 20 else 10 end)
  );
end
$$;

-- Chi non è entrato (anon) non chiama niente; chi è entrato può chiamare le funzioni, che controllano da sole ruolo e studio.
revoke execute on function public.ass_oggi(), public.ass_riserva(text, text), public.ass_chiudi_uso(uuid, int, int), public.ass_rilascia(uuid), public.ass_limiti_oggi(text, text)
from public, anon;
grant execute on function public.ass_oggi(), public.ass_riserva(text, text), public.ass_chiudi_uso(uuid, int, int), public.ass_rilascia(uuid), public.ass_limiti_oggi(text, text)
to authenticated;
-- Funzione del trigger: scatta da sola.
revoke execute on function public.ass_proposta_decisa() from public, anon, authenticated;
