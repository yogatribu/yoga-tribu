import { supabase } from '@/services/supabase';
import type { StudioId } from '@/config/tema';
import { dateIncontri, orarioPercorso, PASSI, type Evento, type Iscrizione, type Passo, type TipoEvento } from '@/domain/eventi';
import { pulisciContenuto, slugDaTitolo, slugValido, type ContenutoEvento } from '@/domain/contenuto-evento';
import { messaggioErroreDb } from '@/domain/esiti';

// Accesso ai dati di eventi condivisi, percorsi e iscrizioni. Le regole di sicurezza sono nel database:
// ogni studio vede le iscrizioni delle proprie persone e, dell'altro, solo il numero dei posti presi.

export type Esito = { ok: true } | { ok: false; motivo: string };
export type NuovoEvento = {
  tipo: TipoEvento; titolo: string; descrizione: string; da: string; a: string; ora: string; luogo: string; prezzoEuro: number;
  posti: number; insegnanti: string[];
  /** Le date, se l'evento ne ha più di una (seminari, incontri in giorni diversi). Per i ritiri valgono `da` e `a`. */
  date?: string[];
  /** Pubblicato anche nell'altro studio (app e sito). Senza, l'evento resta solo nello studio che lo crea. */
  anche?: boolean;
  /** Senza prezzo detto: "su richiesta". */
  suRichiesta?: boolean;
  /** Quota per chi è già iscritto (si legge nella pagina dell'evento). */
  prezzoIscritti?: number;
};

/** Tutti i dati di un evento, come li modifica l'editor: quelli di base e il contenuto della pagina del sito. */
export type DatiEvento = {
  tipo: TipoEvento; titolo: string; descrizione: string; da: string; a: string; date: string[]; ora: string; orario: string; luogo: string;
  prezzoEuro: number | null; suRichiesta: boolean; posti: number; insegnanti: string[]; slug: string; anche: boolean; contenuto: ContenutoEvento;
};

const ERRORE = 'Non sono riuscito a salvare. Controlla la connessione e riprova.';

function db() {
  if (!supabase) throw new Error('Supabase non collegato');
  return supabase;
}

type Riga = {
  id: string; tipo: Evento['tipo']; titolo: string; descrizione: string | null; da: string; a: string | null; date_incontri: string[] | null;
  ora: string | null; orario: string | null; luogo: string; prezzo_cent: number | null; su_richiesta: boolean; posti: number;
  iscritti_fissi: number; lista_fissa: number; studio_origine: string; solo_studio: string | null; insegnanti: string[]; passo: Passo | null; chiuso: boolean;
  slug: string | null; contenuto: ContenutoEvento | null;
};

const daRiga = (r: Riga): Evento => ({
  id: r.id, tipo: r.tipo, titolo: r.titolo, descrizione: r.descrizione, da: r.da, a: r.a, dateIncontri: r.date_incontri, ora: r.ora, orario: r.orario,
  luogo: r.luogo, prezzoCent: r.prezzo_cent, suRichiesta: r.su_richiesta, posti: r.posti, iscrittiFissi: r.iscritti_fissi, listaFissa: r.lista_fissa,
  studioOrigine: r.studio_origine, soloStudio: r.solo_studio, insegnanti: r.insegnanti ?? [], passo: r.passo, chiuso: r.chiuso, slug: r.slug, contenuto: r.contenuto ?? {},
});

export async function elencaEventi(): Promise<Evento[] | null> {
  const { data, error } = await db().from('events').select('*').order('da');
  if (error || !data) return null;
  return (data as Riga[]).map(daRiga);
}

/** Le iscrizioni delle persone di questo studio. */
export async function elencaIscrizioni(studio: StudioId): Promise<Iscrizione[] | null> {
  const { data, error } = await db().from('event_registrations').select('id, event_id, person_id, nome, stato, messaggio, studio_id').eq('studio_id', studio);
  if (error || !data) return null;
  return data.map((r) => ({ id: r.id, eventoId: r.event_id, personId: r.person_id, nome: r.nome, stato: r.stato, messaggio: r.messaggio, studioId: r.studio_id }));
}

/** Posti presi in tutto, anche dall'altro studio: solo il numero. */
export async function postiPresi(eventoId: string): Promise<number | null> {
  const { data, error } = await db().rpc('posti_occupati', { p_evento: eventoId });
  return error || data === null ? null : Number(data);
}

async function utenteId(): Promise<string | null> {
  const { data } = await db().auth.getUser();
  return data.user?.id ?? null;
}

/** Il database non ha ancora le colonne delle pagine degli eventi (migrazione 0019): finché non si incolla 1p-contenuto-eventi.sql gli eventi si creano senza pagina. */
const colonnaMancante = (code: string | undefined) => code === '42703' || code === 'PGRST204';
const MOTIVO_DB_VECCHIO = "Il database non è ancora pronto per le pagine degli eventi. Incolla in Supabase il file 1p-contenuto-eventi.sql e riprova.";

export async function creaEvento(studio: StudioId, n: NuovoEvento): Promise<Esito> {
  const autore = await utenteId();
  if (!autore) return { ok: false, motivo: ERRORE };
  const multiple = n.tipo !== 'ritiro' && (n.date?.length ?? 0) > 1;
  const riga = {
    tipo: n.tipo, titolo: n.titolo.trim(), descrizione: n.descrizione.trim() || null, da: n.da,
    a: n.tipo === 'ritiro' ? n.a : multiple && n.date ? n.date[n.date.length - 1] : null, date_incontri: multiple ? n.date : null,
    ora: n.tipo === 'ritiro' ? null : n.ora || null, luogo: n.luogo, prezzo_cent: n.suRichiesta ? null : Math.round(n.prezzoEuro * 100), su_richiesta: Boolean(n.suRichiesta), posti: n.posti,
    studio_origine: studio, solo_studio: n.anche ? null : studio, insegnanti: n.insegnanti, creato_da: autore,
  };
  let { error } = await db().from('events').insert({ ...riga, slug: slugDaTitolo(n.titolo, n.da), contenuto: n.prezzoIscritti !== undefined ? { prezzoIscritti: n.prezzoIscritti } : {} });
  if (error && colonnaMancante(error.code)) ({ error } = await db().from('events').insert(riga));
  return error ? { ok: false, motivo: error.code === '23505' ? MOTIVO_SLUG : ERRORE } : { ok: true };
}

const MOTIVO_SLUG = "Esiste già un evento con questo titolo e questa data. Cambia il titolo o l'indirizzo della pagina.";

/** Salva tutte le modifiche di un evento (dati di base, visibilità e contenuto della pagina). Lo può fare chi è responsabile dello studio che l'ha creato. */
export async function salvaEvento(id: string, studioOrigine: StudioId, d: DatiEvento): Promise<Esito> {
  if (d.titolo.trim() === '') return { ok: false, motivo: 'Scrivi il titolo.' };
  if (!d.da) return { ok: false, motivo: 'Scegli la data.' };
  if (!Number.isInteger(d.posti) || d.posti < 1) return { ok: false, motivo: 'I posti devono essere almeno 1.' };
  const slug = d.slug.trim();
  if (slug !== '' && !slugValido(slug)) return { ok: false, motivo: "L'indirizzo della pagina può avere solo lettere minuscole, numeri e trattini." };
  const multiple = d.tipo !== 'ritiro' && d.date.length > 1;
  const { error } = await db().from('events').update({
    tipo: d.tipo, titolo: d.titolo.trim(), descrizione: d.descrizione.trim() || null, da: d.da,
    a: d.tipo === 'ritiro' ? d.a || null : multiple ? d.date[d.date.length - 1] : null, date_incontri: multiple ? d.date : null,
    ora: d.ora.trim() || null, orario: d.orario.trim() || null, luogo: d.luogo.trim() || 'Da definire',
    prezzo_cent: d.prezzoEuro === null ? null : Math.round(d.prezzoEuro * 100), su_richiesta: d.suRichiesta, posti: d.posti,
    insegnanti: d.insegnanti, slug: slug || null, solo_studio: d.anche ? null : studioOrigine, contenuto: pulisciContenuto(d.contenuto),
  }).eq('id', id);
  return error ? { ok: false, motivo: error.code === '23505' ? MOTIVO_SLUG : colonnaMancante(error.code) ? MOTIVO_DB_VECCHIO : ERRORE } : { ok: true };
}

/** Pubblica l'evento anche nell'altro studio (`anche` vero) o lo riporta solo nel proprio. Lo può fare chi è responsabile dello studio che l'ha creato. */
export async function impostaCondivisione(id: string, studioOrigine: StudioId, anche: boolean): Promise<Esito> {
  const { error } = await db().from('events').update({ solo_studio: anche ? null : studioOrigine }).eq('id', id);
  return error ? { ok: false, motivo: ERRORE } : { ok: true };
}

export async function creaPercorso(studio: StudioId, passo: Passo, primo: string, incontri: number, posti: number, luogo: string): Promise<Esito> {
  const autore = await utenteId();
  if (!autore) return { ok: false, motivo: ERRORE };
  const date = dateIncontri(primo, incontri);
  const p = PASSI[passo];
  const { error } = await db().from('events').insert({
    tipo: 'percorso', passo, titolo: p.nome, descrizione: p.descrizione, da: date[0], a: date[date.length - 1], date_incontri: date, ora: p.ora,
    orario: orarioPercorso(primo, p.ora, incontri), luogo, su_richiesta: true, posti, studio_origine: studio, solo_studio: studio,
    insegnanti: ['Sara Zampierin'], creato_da: autore,
  });
  return error ? { ok: false, motivo: ERRORE } : { ok: true };
}

export async function eliminaEvento(id: string): Promise<Esito> {
  const { error } = await db().from('events').delete().eq('id', id);
  return error ? { ok: false, motivo: ERRORE } : { ok: true };
}

export async function impostaChiuso(id: string, chiuso: boolean): Promise<Esito> {
  const { error } = await db().from('events').update({ chiuso }).eq('id', id);
  return error ? { ok: false, motivo: ERRORE } : { ok: true };
}

export async function iscriviPersona(studio: StudioId, eventoId: string, persona: { id: string; nome: string }, stato: Iscrizione['stato']): Promise<Esito> {
  const autore = await utenteId();
  if (!autore) return { ok: false, motivo: ERRORE };
  const { error } = await db().from('event_registrations').insert({ event_id: eventoId, studio_id: studio, person_id: persona.id, nome: persona.nome, stato, creato_da: autore });
  // Il database conta i posti (migrazione 0023): se qualcun altro ha preso l'ultimo, dice "completa"; una persona non si iscrive due volte.
  return error ? { ok: false, motivo: messaggioErroreDb(error, ERRORE, '1u-crediti-prenotazioni.sql') } : { ok: true };
}

export async function cambiaStatoIscrizione(id: string, stato: Iscrizione['stato']): Promise<Esito> {
  const { error } = await db().from('event_registrations').update({ stato }).eq('id', id);
  return error ? { ok: false, motivo: messaggioErroreDb(error, ERRORE, '1u-crediti-prenotazioni.sql') } : { ok: true };
}

export async function segnaMessaggio(id: string, messaggio: 'proposto' | 'rimandato'): Promise<Esito> {
  const { error } = await db().from('event_registrations').update({ messaggio }).eq('id', id);
  return error ? { ok: false, motivo: ERRORE } : { ok: true };
}

export async function togliIscrizione(id: string): Promise<Esito> {
  const { error } = await db().from('event_registrations').delete().eq('id', id);
  return error ? { ok: false, motivo: ERRORE } : { ok: true };
}
