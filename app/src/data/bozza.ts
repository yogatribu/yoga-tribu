import { supabase } from '@/services/supabase';
import type { StudioId } from '@/config/tema';
import { FRASE_NON_RISPONDE, type RichiestaBozza, type RispostaBozza } from '@/domain/bozza';
import type { BozzaEvento, DatiParlati } from '@/domain/evento-assistente';
import { registraDecisione } from '@/data/assistente';

// La bozza con l'assistente: la richiesta va alla funzione "assistente" di Supabase con il login della persona (la chiave del servizio sta solo là).
// Se qualcosa va storto la risposta è sempre una frase chiara: la bozza standard del Planner resta quella buona.
export async function chiediBozza(richiesta: RichiestaBozza): Promise<RispostaBozza> {
  try {
    if (!supabase) return { ok: false, codice: 'non_risponde', messaggio: FRASE_NON_RISPONDE };
    const { data, error } = await supabase.functions.invoke('assistente', { body: { ...richiesta, modo: 'bozza' } });
    if (error || !data || typeof data !== 'object' || typeof (data as { ok?: unknown }).ok !== 'boolean') return { ok: false, codice: 'non_risponde', messaggio: FRASE_NON_RISPONDE };
    const r = data as RispostaBozza;
    // Ogni bozza scritta resta nel registro delle azioni (chi, quando, cosa); se non si riesce a scrivere il registro la bozza arriva lo stesso.
    if (r.ok && 'testo' in r) void registraDecisione(richiesta.studio as StudioId, { tipo: 'bozza', titolo: `Bozza scritta: ${richiesta.titolo}`, testo: `Didascalia per ${richiesta.formato} (${richiesta.fase}). Da rileggere prima di usarla.`, perche: '' }, true).catch(() => undefined);
    return r;
  } catch {
    return { ok: false, codice: 'non_risponde', messaggio: FRASE_NON_RISPONDE };
  }
}

export type RispostaEvento = { ok: true; dati: DatiParlati } | { ok: false; codice: string; messaggio: string };
const FRASE_A_MANO = "L'assistente adesso non risponde. Questa volta compila tu i campi.";

/** Manda il messaggio (scritto o dettato con la tastiera del telefono) all'assistente, che ne ricava dati grezzi. Il codice li controlla dopo. */
export async function capisciEvento(studio: StudioId, messaggio: string, attuale: BozzaEvento): Promise<RispostaEvento> {
  try {
    if (!supabase) return { ok: false, codice: 'non_risponde', messaggio: FRASE_A_MANO };
    const { data, error } = await supabase.functions.invoke('assistente', { body: { modo: 'evento', studio, messaggio, attuale } });
    if (error || !data || typeof data !== 'object' || typeof (data as { ok?: unknown }).ok !== 'boolean') return { ok: false, codice: 'non_risponde', messaggio: FRASE_A_MANO };
    const r = data as { ok: boolean; dati?: DatiParlati; codice?: string; messaggio?: string };
    return r.ok && r.dati ? { ok: true, dati: r.dati } : { ok: false, codice: r.codice ?? 'non_risponde', messaggio: r.messaggio ?? FRASE_A_MANO };
  } catch {
    return { ok: false, codice: 'non_risponde', messaggio: FRASE_A_MANO };
  }
}
