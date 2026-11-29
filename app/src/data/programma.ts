import { supabase } from '@/services/supabase';
import type { StudioId } from '@/config/tema';
import { messaggioErroreDb } from '@/domain/esiti';
import type { Blocco, GruppoBlocco, Modello, NuovaLezione } from '@/domain/programma';

// Accesso ai dati del Programma. Le regole di sicurezza sono nel database: qui solo lettura e scrittura.

export type Esito = { ok: true } | { ok: false; motivo: string };

const ERRORE = 'Non sono riuscito a salvare. Controlla la connessione e riprova.';

function db() {
  if (!supabase) throw new Error('Supabase non collegato');
  return supabase;
}

export async function elencaModelli(studio: StudioId): Promise<Modello[] | null> {
  const { data, error } = await db().from('lesson_templates').select('*').eq('studio_id', studio).eq('attivo', true);
  if (error || !data) return null;
  return data.map((r) => ({
    id: r.id, giorno: r.giorno, ora: r.ora, stile: r.stile, tipo: r.tipo, insegnante: r.insegnante,
    durataMin: r.durata_min, posti: r.posti, attivo: r.attivo, aggiuntoAMano: r.aggiunto_a_mano,
  }));
}

/** Le lezioni ferme in un periodo, una riga per lezione e giorno. */
export async function elencaBlocchi(studio: StudioId, da: string, a: string): Promise<Blocco[] | null> {
  const { data, error } = await db().from('lesson_blocks').select('template_id, data, motivo').eq('studio_id', studio).gte('data', da).lte('data', a);
  if (error || !data) return null;
  return data.map((r) => ({ modelloId: r.template_id, data: r.data, motivo: r.motivo }));
}

/** I blocchi che finiscono oggi o dopo, uno per ogni "Blocca" fatto. */
export async function elencaGruppiBlocco(studio: StudioId, daOggi: string): Promise<GruppoBlocco[] | null> {
  const { data, error } = await db()
    .from('lesson_blocks')
    .select('gruppo_id, scope, da, a, motivo')
    .eq('studio_id', studio)
    .gte('a', daOggi);
  if (error || !data) return null;
  const gruppi = new Map<string, GruppoBlocco>();
  for (const r of data) {
    const g = gruppi.get(r.gruppo_id);
    if (g) g.lezioni += 1;
    else gruppi.set(r.gruppo_id, { gruppoId: r.gruppo_id, scope: r.scope, da: r.da, a: r.a, motivo: r.motivo, lezioni: 1 });
  }
  return [...gruppi.values()].sort((x, y) => x.da.localeCompare(y.da));
}

export type EsitoFermate = { ok: true; fermate: number; annullate: number; crediti: number } | { ok: false; motivo: string };

/**
 * Ferma tutte le lezioni del periodo (di tutti o di un insegnante). Lo fa il database in un passo solo: per le lezioni non ancora passate
 * annulla le prenotazioni e restituisce i crediti (anche se a fermare è l'insegnante, che da solo non potrebbe toccare i crediti).
 * Dice quante lezioni ha fermato, quante prenotazioni ha annullato e quanti crediti ha restituito.
 */
export async function bloccaPeriodo(studio: StudioId, scope: string, da: string, a: string, motivo: string): Promise<EsitoFermate> {
  const { data, error } = await db().rpc('ferma_lezioni', { p_studio: studio, p_scope: scope, p_da: da, p_a: a, p_motivo: motivo.trim() });
  if (error) return { ok: false, motivo: messaggioErroreDb(error, ERRORE) };
  const r = (data ?? {}) as { trovate?: number; fermate?: number; annullate?: number; crediti?: number };
  if (!r.trovate) return { ok: false, motivo: 'Nel periodo scelto non ci sono lezioni da bloccare.' };
  return { ok: true, fermate: r.fermate ?? 0, annullate: r.annullate ?? 0, crediti: r.crediti ?? 0 };
}

/** Per una lezione già ferma (anche fermata prima di questa funzione): annulla le prenotazioni rimaste e restituisce i crediti. Solo i responsabili. */
export async function restituisciCreditiLezione(studio: StudioId, modelloId: string, data: string): Promise<{ ok: true; annullate: number; crediti: number } | { ok: false; motivo: string }> {
  const { data: r, error } = await db().rpc('restituisci_crediti_lezione', { p_studio: studio, p_template: modelloId, p_data: data });
  if (error) return { ok: false, motivo: messaggioErroreDb(error, ERRORE) };
  const x = (r ?? {}) as { annullate?: number; crediti?: number };
  return { ok: true, annullate: x.annullate ?? 0, crediti: x.crediti ?? 0 };
}

export async function riattivaGruppo(gruppoId: string): Promise<Esito> {
  const { error } = await db().from('lesson_blocks').delete().eq('gruppo_id', gruppoId);
  return error ? { ok: false, motivo: ERRORE } : { ok: true };
}

export async function aggiungiModello(studio: StudioId, l: NuovaLezione & { durataMin: number | null }): Promise<Esito> {
  const { error } = await db().from('lesson_templates').insert({
    studio_id: studio, giorno: l.giorno, ora: l.ora, stile: l.stile, tipo: l.tipo.trim(), insegnante: l.insegnante.trim(),
    durata_min: l.durataMin, posti: l.posti, aggiunto_a_mano: true,
  });
  return error ? { ok: false, motivo: ERRORE } : { ok: true };
}

export async function togliModello(id: string): Promise<Esito> {
  const { error } = await db().from('lesson_templates').update({ attivo: false }).eq('id', id);
  return error ? { ok: false, motivo: ERRORE } : { ok: true };
}
