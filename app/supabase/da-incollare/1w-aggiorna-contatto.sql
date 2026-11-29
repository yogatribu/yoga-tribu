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
