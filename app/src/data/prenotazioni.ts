import { supabase } from '@/services/supabase';
import type { StudioId } from '@/config/tema';
import { messaggioErroreDb } from '@/domain/esiti';
import type { Prenotazione } from '@/domain/prenotazioni';
import type { Modello } from '@/domain/programma';
import { tutteLeRighe } from './paginato';

// Accesso ai dati delle prenotazioni. Prenotare, disdire e restituire un credito sono funzioni del database (migrazione 0023):
// fanno tutto in un passo, contano i posti, controllano che lo stato sia ancora quello atteso e scrivono il registro dei crediti
// nella stessa operazione. Qui si chiamano soltanto: nessun credito si muove più dal telefono.

export type Esito = { ok: true } | { ok: false; motivo: string };
export type PersonaCrediti = { id: string; nome: string; creditiIllimitati: boolean; saldo: number };

const ERRORE = 'Non sono riuscito a salvare. Controlla la connessione e riprova.';

function db() {
  if (!supabase) throw new Error('Supabase non collegato');
  return supabase;
}

type Riga = { id: string; template_id: string; data: string; person_id: string; stato: Prenotazione['stato']; disdetta_il: string | null; minuti_prima: number | null; creato_il: string };
const daRiga = (r: Riga): Prenotazione & { creato: string } => ({
  id: r.id, modelloId: r.template_id, data: r.data, personId: r.person_id, stato: r.stato, disdettaIl: r.disdetta_il, minutiPrima: r.minuti_prima, creato: r.creato_il,
});

/** Tutte le prenotazioni del periodo, anche oltre le 1000 righe (si leggono a pagine). */
export async function elencaPrenotazioni(studio: StudioId, da: string, a: string): Promise<(Prenotazione & { creato: string })[] | null> {
  const righe = await tutteLeRighe<Riga>((dal, al) =>
    db().from('bookings').select('id, template_id, data, person_id, stato, disdetta_il, minuti_prima, creato_il')
      .eq('studio_id', studio).gte('data', da).lte('data', a).order('id').range(dal, al) as unknown as PromiseLike<{ data: Riga[] | null; error: unknown }>);
  return righe ? righe.map(daRiga) : null;
}

/** Prenota una persona a una lezione. Il database controlla crediti, posti, doppioni, lezione iniziata o ferma, e toglie il credito (se non è illimitata). */
export async function prenota(studio: StudioId, m: Modello, data: string, p: Pick<PersonaCrediti, 'id'>): Promise<Esito> {
  const { error } = await db().rpc('prenota_lezione', { p_studio: studio, p_template: m.id, p_data: data, p_persona: p.id, p_lista: false });
  return error ? { ok: false, motivo: messaggioErroreDb(error, ERRORE) } : { ok: true };
}

/** A lezione piena: la persona entra in lista d'attesa, senza pagare. */
export async function mettiInLista(studio: StudioId, m: Modello, data: string, personId: string): Promise<Esito> {
  const { error } = await db().rpc('prenota_lezione', { p_studio: studio, p_template: m.id, p_data: data, p_persona: personId, p_lista: true });
  return error ? { ok: false, motivo: messaggioErroreDb(error, ERRORE) } : { ok: true };
}

/**
 * Disdice una prenotazione. Oltre 2 ore prima (ora di Roma) il credito torna; dopo no, e finisce in "Disdette last minute".
 * Se si libera un posto entra il primo in lista che ha ancora un credito: lo sceglie il database, non il telefono.
 * Se la prenotazione era già stata disdetta (secondo tocco, seconda scheda) non succede niente e il credito non torna due volte.
 */
export async function disdici(studio: StudioId, b: Prenotazione, m: Modello): Promise<{ ok: true; tardiva: boolean; entrata: string | null } | { ok: false; motivo: string }> {
  void studio; void m;
  const { data, error } = await db().rpc('disdici_prenotazione', { p_prenotazione: b.id });
  if (error) return { ok: false, motivo: messaggioErroreDb(error, ERRORE) };
  const r = (data ?? {}) as { tardiva?: boolean; entrata?: string | null };
  return { ok: true, tardiva: Boolean(r.tardiva), entrata: r.entrata ?? null };
}

/** Lo studio restituisce il credito di una disdetta tardiva, se l'imprevisto è vero. Una volta sola. */
export async function restituisciCredito(studio: StudioId, b: Prenotazione): Promise<Esito> {
  void studio;
  const { error } = await db().rpc('restituisci_credito', { p_prenotazione: b.id });
  return error ? { ok: false, motivo: messaggioErroreDb(error, ERRORE) } : { ok: true };
}
