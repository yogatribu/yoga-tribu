import { supabase } from '@/services/supabase';
import type { StudioId } from '@/config/tema';
import { databaseDaAggiornare, messaggioErroreDb } from '@/domain/esiti';
import type { Acquisto, Persona, VoceRegistro } from '@/domain/persone';
import type { MotivoMessaggio } from '@/domain/messaggi';
import { leggiPagine, tutteLeRighe } from './paginato';

// Accesso ai dati di persone, pacchetti, acquisti e crediti. Le regole di sicurezza sono nel database.

export type Esito = { ok: true } | { ok: false; motivo: string };
export type Pacchetto = { id: string; nome: string; prezzoCent: number; crediti: number; validitaGiorni: number | null };
export type Nota = { id: string; tipo: 'nota' | 'salute'; testo: string; creatoIl: string };
export type Scheda = { persona: Persona; saldo: number; daIncassareCent: number };
export type DettaglioPersona = { acquisti: Acquisto[]; registro: VoceRegistro[]; note: Nota[] };
export type NuovaPersona = {
  nome: string; cognome: string; telefono: string; email: string; dataNascita: string; fonte: string;
  informativaPresa: boolean; consensoNovita: boolean;
  /** La vera data di iscrizione (per esempio di chi arriva da Bookyway): senza, vale il giorno di oggi. Serve all'anniversario. */
  iscrittoIl?: string;
};

const ERRORE = 'Non sono riuscito a salvare. Controlla la connessione e riprova.';

function db() {
  if (!supabase) throw new Error('Supabase non collegato');
  return supabase;
}

async function utenteId(): Promise<string | null> {
  const { data } = await db().auth.getUser();
  return data.user?.id ?? null;
}

type RigaPersona = {
  id: string; nome: string; cognome: string | null; telefono: string | null; email: string | null; data_nascita: string | null;
  fonte: string | null; tag: string[]; crediti_illimitati: boolean; consenso_novita: boolean;
  consenso_foto: 'si' | 'no' | 'da_chiedere'; informativa_presa: boolean; iscritto_il: string;
};

function daRiga(r: RigaPersona): Persona {
  return {
    id: r.id, nome: r.nome, cognome: r.cognome, telefono: r.telefono, email: r.email, dataNascita: r.data_nascita,
    fonte: r.fonte, tag: r.tag ?? [], creditiIllimitati: r.crediti_illimitati, consensoNovita: r.consenso_novita,
    consensoFoto: r.consenso_foto, informativaPresa: r.informativa_presa, iscrittoIl: r.iscritto_il,
  };
}

type RigaTotale = { person_id: string; saldo: number; da_incassare_cent: number };

export async function elencaPersone(studio: StudioId): Promise<Scheda[] | null> {
  const [p, t] = await Promise.all([
    tutteLeRighe<RigaPersona>((da, a) => db().from('people').select('*').eq('studio_id', studio).eq('attivo', true).order('nome').order('id').range(da, a) as unknown as PromiseLike<{ data: RigaPersona[] | null; error: unknown }>),
    tutteLeRighe<RigaTotale>((da, a) => db().from('person_totals').select('person_id, saldo, da_incassare_cent').eq('studio_id', studio).order('person_id').range(da, a) as unknown as PromiseLike<{ data: RigaTotale[] | null; error: unknown }>),
  ]);
  if (!p || !t) return null;
  const totali = new Map(t.map((r) => [r.person_id, r]));
  return p.map((r) => ({
    persona: daRiga(r),
    saldo: Number(totali.get(r.id)?.saldo ?? 0),
    daIncassareCent: Number(totali.get(r.id)?.da_incassare_cent ?? 0),
  }));
}

type RigaAcquisto = { id: string; person_id: string; nome: string; crediti: number; prezzo_cent: number; scade_il: string | null; incassato: boolean; creato_il: string; annullato_il?: string | null };

type Ordinabile = { order: (colonna: string) => { range: (da: number, a: number) => PromiseLike<{ data: RigaAcquisto[] | null; error: unknown }> } };

/** Gli acquisti con la colonna "annullato_il" (migrazione 0023); se il database è ancora vecchio si leggono senza, e nessuna vendita risulta annullata. */
async function leggiAcquisti(costruisci: (colonne: string) => Ordinabile): Promise<RigaAcquisto[] | null> {
  const r = await leggiPagine<RigaAcquisto>((da, a) => costruisci(`${COLONNE_ACQUISTO}, annullato_il`).order('id').range(da, a));
  if (r.righe) return r.righe;
  if (!databaseDaAggiornare(r.errore as { code?: string })) return null;
  return (await leggiPagine<RigaAcquisto>((da, a) => costruisci(COLONNE_ACQUISTO).order('id').range(da, a))).righe ?? null;
}

const COLONNE_ACQUISTO = 'id, person_id, nome, crediti, prezzo_cent, scade_il, incassato, creato_il';
const daAcquisto = (r: RigaAcquisto): Acquisto => ({
  id: r.id, nome: r.nome, crediti: r.crediti, prezzoCent: r.prezzo_cent, scadeIl: r.scade_il, incassato: r.incassato, creatoIl: r.creato_il, annullato: Boolean(r.annullato_il),
});

export async function elencaAcquistiERegistro(studio: StudioId): Promise<{ acquisti: Map<string, Acquisto[]>; registro: Map<string, VoceRegistro[]> } | null> {
  const [a, l] = await Promise.all([
    leggiAcquisti((c) => db().from('purchases').select(c).eq('studio_id', studio) as unknown as Ordinabile),
    tutteLeRighe<{ person_id: string; purchase_id: string | null; delta: number }>((da, al) => db().from('credit_ledger').select('person_id, purchase_id, delta').eq('studio_id', studio).order('id').range(da, al) as unknown as PromiseLike<{ data: { person_id: string; purchase_id: string | null; delta: number }[] | null; error: unknown }>),
  ]);
  if (!a || !l) return null;
  const acquisti = new Map<string, Acquisto[]>();
  for (const r of a) {
    const lista = acquisti.get(r.person_id) ?? [];
    lista.push(daAcquisto(r));
    acquisti.set(r.person_id, lista);
  }
  const registro = new Map<string, VoceRegistro[]>();
  for (const r of l) {
    const lista = registro.get(r.person_id) ?? [];
    lista.push({ acquistoId: r.purchase_id, delta: r.delta });
    registro.set(r.person_id, lista);
  }
  return { acquisti, registro };
}

export async function dettaglioPersona(studio: StudioId, id: string): Promise<DettaglioPersona | null> {
  const [a, l, n] = await Promise.all([
    leggiAcquisti((c) => db().from('purchases').select(c).eq('person_id', id) as unknown as Ordinabile),
    tutteLeRighe<{ purchase_id: string | null; delta: number }>((da, al) => db().from('credit_ledger').select('purchase_id, delta').eq('person_id', id).order('id').range(da, al) as unknown as PromiseLike<{ data: { purchase_id: string | null; delta: number }[] | null; error: unknown }>),
    db().from('person_notes').select('id, tipo, testo, creato_il').eq('person_id', id).eq('studio_id', studio).order('creato_il', { ascending: false }),
  ]);
  if (!a || !l || n.error || !n.data) return null;
  return {
    acquisti: a.map(daAcquisto).sort((x, y) => (y.creatoIl ?? '').localeCompare(x.creatoIl ?? '')),
    registro: l.map((r) => ({ acquistoId: r.purchase_id, delta: r.delta })),
    note: n.data.map((r) => ({ id: r.id, tipo: r.tipo, testo: r.testo, creatoIl: r.creato_il })),
  };
}

export async function elencaPacchetti(studio: StudioId): Promise<Pacchetto[]> {
  const { data } = await db().from('packages').select('*').eq('studio_id', studio).eq('attivo', true).order('ordine');
  return (data ?? []).map((r) => ({ id: r.id, nome: r.nome, prezzoCent: r.prezzo_cent, crediti: r.crediti, validitaGiorni: r.validita_giorni }));
}

const vuoto = (t: string) => (t.trim() === '' ? null : t.trim());

export async function creaPersona(studio: StudioId, p: NuovaPersona): Promise<{ ok: true; id: string } | { ok: false; motivo: string }> {
  const autore = await utenteId();
  if (!autore) return { ok: false, motivo: ERRORE };
  const { data, error } = await db().from('people').insert({
    studio_id: studio, nome: p.nome.trim(), cognome: vuoto(p.cognome), telefono: vuoto(p.telefono), email: vuoto(p.email),
    data_nascita: vuoto(p.dataNascita), fonte: vuoto(p.fonte), informativa_presa: p.informativaPresa, consenso_novita: p.consensoNovita,
    ...(p.iscrittoIl ? { iscritto_il: p.iscrittoIl } : {}), creato_da: autore,
  }).select('id').single();
  return error || !data ? { ok: false, motivo: ERRORE } : { ok: true, id: data.id };
}

export async function aggiornaPersona(id: string, campi: Partial<{ nome: string; cognome: string; telefono: string; email: string; dataNascita: string; fonte: string; tag: string[]; informativaPresa: boolean; creditiIllimitati: boolean; consensoNovita: boolean; consensoFoto: 'si' | 'no' | 'da_chiedere' }>): Promise<Esito> {
  const r: Record<string, unknown> = {};
  if (campi.nome !== undefined && campi.nome.trim() !== '') r.nome = campi.nome.trim();
  if (campi.cognome !== undefined) r.cognome = vuoto(campi.cognome);
  if (campi.informativaPresa !== undefined) r.informativa_presa = campi.informativaPresa;
  if (campi.telefono !== undefined) r.telefono = vuoto(campi.telefono);
  if (campi.email !== undefined) r.email = vuoto(campi.email);
  if (campi.dataNascita !== undefined) r.data_nascita = vuoto(campi.dataNascita);
  if (campi.fonte !== undefined) r.fonte = vuoto(campi.fonte);
  if (campi.tag !== undefined) r.tag = campi.tag;
  if (campi.creditiIllimitati !== undefined) r.crediti_illimitati = campi.creditiIllimitati;
  if (campi.consensoNovita !== undefined) r.consenso_novita = campi.consensoNovita;
  if (campi.consensoFoto !== undefined) r.consenso_foto = campi.consensoFoto;
  const { error } = await db().from('people').update(r).eq('id', id);
  return error ? { ok: false, motivo: ERRORE } : { ok: true };
}

export async function aggiungiNota(studio: StudioId, personaId: string, tipo: 'nota' | 'salute', testo: string): Promise<Esito> {
  if (testo.trim() === '') return { ok: false, motivo: 'Scrivi qualcosa nella nota.' };
  const autore = await utenteId();
  if (!autore) return { ok: false, motivo: ERRORE };
  const { error } = await db().from('person_notes').insert({ person_id: personaId, studio_id: studio, tipo, testo: testo.trim(), autore });
  return error ? { ok: false, motivo: ERRORE } : { ok: true };
}

/**
 * Vende un pacchetto in studio: nasce "da incassare" e i crediti entrano subito nel registro, in un passo solo (funzione del database).
 * Nome, crediti, prezzo e scadenza li prende il database dal pacchetto. La chiave fa sì che lo stesso tocco ripetuto (doppio tocco,
 * nuovo invio dopo un errore di rete) non venda due volte: chi chiama tiene la stessa chiave finché la vendita non è andata a buon fine.
 */
export async function vendiPacchetto(studio: StudioId, personaId: string, pk: Pacchetto, chiave: string = crypto.randomUUID()): Promise<Esito> {
  const { error } = await db().rpc('vendi_pacchetto', { p_studio: studio, p_persona: personaId, p_pacchetto: pk.id, p_chiave: chiave });
  return error ? { ok: false, motivo: messaggioErroreDb(error, ERRORE) } : { ok: true };
}

/** Come vendiPacchetto, e dice quale acquisto è nato (serve a segnarlo subito incassato quando si crea una persona). */
export async function vendiEIncassa(studio: StudioId, personaId: string, pk: Pacchetto, incassato: boolean, chiave: string = crypto.randomUUID()): Promise<Esito> {
  const { data, error } = await db().rpc('vendi_pacchetto', { p_studio: studio, p_persona: personaId, p_pacchetto: pk.id, p_chiave: chiave });
  if (error || typeof data !== 'string') return { ok: false, motivo: messaggioErroreDb(error, ERRORE) };
  return incassato ? segnaIncassato(data) : { ok: true };
}

export async function segnaIncassato(acquistoId: string): Promise<Esito> {
  const { error } = await db().rpc('segna_incassato', { p_acquisto: acquistoId });
  return error ? { ok: false, motivo: messaggioErroreDb(error, ERRORE) } : { ok: true };
}

/** Un incasso segnato per errore si toglie: la vendita torna "da incassare" e il database ricorda chi e quando. */
export async function annullaIncasso(acquistoId: string): Promise<Esito> {
  const { error } = await db().rpc('annulla_incasso', { p_acquisto: acquistoId });
  return error ? { ok: false, motivo: messaggioErroreDb(error, ERRORE) } : { ok: true };
}

/** Una vendita sbagliata (non ancora incassata) si annulla: i crediti escono dal registro con una riga che dice perché. */
export async function annullaVendita(acquistoId: string): Promise<Esito> {
  const { error } = await db().rpc('annulla_vendita', { p_acquisto: acquistoId });
  return error ? { ok: false, motivo: messaggioErroreDb(error, ERRORE) } : { ok: true };
}

/** Aggiunge o toglie crediti a mano, sempre con un motivo scritto nel registro. */
export async function correggiCrediti(studio: StudioId, personaId: string, delta: number, motivo: string): Promise<Esito> {
  if (delta === 0) return { ok: false, motivo: 'Scrivi quanti crediti aggiungere o togliere.' };
  if (motivo.trim() === '') return { ok: false, motivo: 'Scrivi il motivo.' };
  const autore = await utenteId();
  if (!autore) return { ok: false, motivo: ERRORE };
  const { error } = await db().from('credit_ledger').insert({
    studio_id: studio, person_id: personaId, delta, motivo: motivo.trim(), creato_da: autore,
  });
  return error ? { ok: false, motivo: ERRORE } : { ok: true };
}

/** Giorni per cui un motivo, già gestito, non si ripropone nell'elenco "Da contattare". */
export const GIORNI_SILENZIO = 7;

export async function richiamiRecenti(studio: StudioId): Promise<Set<string>> {
  const da = new Date(Date.now() - GIORNI_SILENZIO * 86_400_000).toISOString();
  const { data } = await db().from('contact_log').select('person_id, motivo').eq('studio_id', studio).gte('creato_il', da);
  return new Set((data ?? []).map((r) => `${r.motivo}|${r.person_id}`));
}

export async function segnaContattato(studio: StudioId, personaId: string, motivo: MotivoMessaggio): Promise<Esito> {
  const autore = await utenteId();
  if (!autore) return { ok: false, motivo: ERRORE };
  const { error } = await db().from('contact_log').insert({ studio_id: studio, person_id: personaId, motivo, creato_da: autore });
  return error ? { ok: false, motivo: ERRORE } : { ok: true };
}

/** Un omaggio per ricorrenza e per anno: si controlla nel registro prima di aggiungerne un altro. */
export async function regaloGiaFatto(personaId: string, motivo: string): Promise<boolean> {
  const { data } = await db().from('credit_ledger').select('id').eq('person_id', personaId).eq('motivo', motivo).limit(1);
  return (data ?? []).length > 0;
}

/** Gli omaggi già dati (a mano o dal regalo automatico), come "motivo|persona". Serve a non offrire due volte lo stesso regalo. */
export async function regaliFatti(studio: StudioId): Promise<Set<string>> {
  const righe = await tutteLeRighe<{ person_id: string; motivo: string }>((da, a) => db().from('credit_ledger').select('person_id, motivo').eq('studio_id', studio).like('motivo', 'Omaggio %').order('id').range(da, a) as unknown as PromiseLike<{ data: { person_id: string; motivo: string }[] | null; error: unknown }>);
  return new Set((righe ?? []).map((r) => `${r.motivo}|${r.person_id}`));
}

export async function regalaLezione(studio: StudioId, personaId: string, motivo: string): Promise<Esito> {
  if (await regaloGiaFatto(personaId, motivo)) return { ok: false, motivo: 'Questa lezione è già stata regalata.' };
  return correggiCrediti(studio, personaId, 1, motivo);
}

/** Le persone iscritte a un percorso di salute femminile: sono di Sara, i messaggi per loro li manda lei (migrazione 0015). */
export async function personeDiSara(studio: StudioId): Promise<Set<string>> {
  const { data } = await db().rpc('persone_di_sara', { p_studio: studio });
  return new Set((data ?? []) as string[]);
}
