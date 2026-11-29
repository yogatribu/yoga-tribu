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
