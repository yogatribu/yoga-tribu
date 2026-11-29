import { supabase } from '@/services/supabase';
import type { StudioId } from '@/config/tema';
import { databaseDaAggiornare, messaggioDaAggiornare } from '@/domain/esiti';
import { frasePerErrore, MAX_MESSAGGIO, type Regalo, type RegaloPubblico, type TipoRegalo } from '@/domain/regali';

// Regali con codice. Le regole di sicurezza e l'uso del regalo sono nel database (migrazione 0026, file da incollare 1x-regali.sql).
// Dare e usare un regalo sono funzioni del database: crediti o iscrizione e "usato" avvengono insieme, oppure niente.

export const FILE_REGALI = '1x-regali.sql';
export type Esito = { ok: true } | { ok: false; motivo: string };
export type EsitoCrea = { ok: true; codice: string } | { ok: false; motivo: string };
export type EsitoPubblico = { ok: true; regalo: RegaloPubblico } | { ok: false; motivo: 'non_trovato' | 'troppi' | 'errore' };
export type DatiNuovoRegalo = {
  tipo: TipoRegalo;
  crediti: number;
  eventoId: string | null;
  personaId: string | null;
  per: string;
  da: string;
  messaggio: string;
  giaAccreditato?: boolean;
};

function db() {
  if (!supabase) throw new Error('Supabase non collegato');
  return supabase;
}

const ERRORE = 'Non sono riuscito a completare. Controlla la connessione e riprova.';
const FRASI_CREA: Record<string, string> = {
  non_permesso: 'Con questo accesso non puoi dare un regalo.',
  evento: 'Scegli un evento che deve ancora arrivare, di questo studio (i percorsi di Sara non si regalano).',
  persona: 'Questa persona non è di questo studio.',
  crediti: `Le lezioni vanno da 1 a 20.`,
  da: 'Scrivi chi regala.',
  tipo: 'Scegli cosa regalare.',
  codice: 'Non sono riuscito a creare il codice. Riprova.',
};

type RigaRegalo = {
  id: string; studio_id: StudioId; codice: string; tipo: TipoRegalo; titolo: string; crediti: number; event_id: string | null; person_id: string | null;
  da_nome: string; per_nome: string | null; messaggio: string | null; gia_accreditato: boolean; stato: Regalo['stato']; scade_il: string; creato_il: string; usato_il: string | null;
};

const comeRegalo = (r: RigaRegalo): Regalo => ({
  id: r.id, studio: r.studio_id, codice: r.codice, tipo: r.tipo, titolo: r.titolo, crediti: r.crediti, eventoId: r.event_id, personaId: r.person_id,
  da: r.da_nome, per: r.per_nome, messaggio: r.messaggio, giaAccreditato: r.gia_accreditato, stato: r.stato, scadeIl: r.scade_il, creatoIl: r.creato_il, usatoIl: r.usato_il,
});

/** I regali dello studio, i più recenti per primi. Null se non si riesce a leggerli (o se il database non ha ancora la tabella). */
export async function elencaRegali(studio: StudioId): Promise<Regalo[] | null> {
  const { data, error } = await db().from('gifts').select('*').eq('studio_id', studio).order('creato_il', { ascending: false }).limit(300);
  if (error || !data) return null;
  return (data as RigaRegalo[]).map(comeRegalo);
}

export async function creaRegalo(studio: StudioId, d: DatiNuovoRegalo): Promise<EsitoCrea> {
  const { data, error } = await db().rpc('crea_regalo', {
    p_studio: studio, p_tipo: d.tipo, p_crediti: d.tipo === 'lezioni' ? d.crediti : 0, p_evento: d.tipo === 'evento' ? d.eventoId : null,
    p_persona: d.personaId, p_per_nome: d.per.trim() || null, p_da_nome: d.da.trim(), p_messaggio: d.messaggio.trim().slice(0, MAX_MESSAGGIO) || null,
    p_gia_accreditato: Boolean(d.giaAccreditato),
  });
  if (error) {
    if (databaseDaAggiornare(error)) return { ok: false, motivo: messaggioDaAggiornare(FILE_REGALI) };
    return { ok: false, motivo: FRASI_CREA[error.message ?? ''] ?? ERRORE };
  }
  return typeof data === 'string' ? { ok: true, codice: data } : { ok: false, motivo: ERRORE };
}

/** Usare il regalo in studio: crediti o iscrizione e "usato" insieme. Se la persona non è sul regalo si indica qui. */
export async function usaRegalo(codice: string, personaId: string | null = null): Promise<Esito> {
  const { data, error } = await db().rpc('usa_regalo', { p_codice: codice, p_persona: personaId });
  if (error) return { ok: false, motivo: databaseDaAggiornare(error) ? messaggioDaAggiornare(FILE_REGALI) : ERRORE };
  const r = data as { ok?: boolean; motivo?: string } | null;
  return r?.ok ? { ok: true } : { ok: false, motivo: frasePerErrore(r?.motivo, ERRORE) };
}

export async function annullaRegalo(codice: string): Promise<Esito> {
  const { data, error } = await db().rpc('annulla_regalo', { p_codice: codice });
  if (error) return { ok: false, motivo: databaseDaAggiornare(error) ? messaggioDaAggiornare(FILE_REGALI) : ERRORE };
  const r = data as { ok?: boolean; motivo?: string } | null;
  return r?.ok ? { ok: true } : { ok: false, motivo: frasePerErrore(r?.motivo, ERRORE) };
}

type RispostaPubblica = {
  ok: boolean; motivo?: string; studio?: StudioId; tipo?: TipoRegalo; titolo?: string; crediti?: number; da?: string; per?: string | null; messaggio?: string | null;
  stato?: RegaloPubblico['stato']; scade_il?: string; evento?: { tipo: string; titolo: string; da: string; a: string | null; luogo: string; foto: string | null } | null;
};

/** Il biglietto aperto dal sito, senza account: solo ciò che serve a disegnarlo. Con un limite di aperture per indirizzo. */
export async function regaloDelCodice(codice: string): Promise<EsitoPubblico> {
  const { data, error } = await db().rpc('regalo_del_codice', { p_codice: codice });
  if (error || !data) return { ok: false, motivo: 'errore' };
  const r = data as RispostaPubblica;
  if (!r.ok) return { ok: false, motivo: r.motivo === 'troppi' ? 'troppi' : 'non_trovato' };
  return {
    ok: true,
    regalo: {
      studio: r.studio ?? 'tribu', tipo: r.tipo ?? 'lezioni', titolo: r.titolo ?? '', crediti: r.crediti ?? 0, da: r.da ?? '', per: r.per ?? null, messaggio: r.messaggio ?? null,
      stato: r.stato ?? 'attivo', scadeIl: r.scade_il ?? '', evento: r.evento ?? null,
    },
  };
}
