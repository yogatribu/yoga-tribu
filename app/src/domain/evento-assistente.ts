// Dal messaggio di Andrea o Glenda all'evento: il modello capisce le parole e restituisce dati grezzi, il CODICE valida, risolve le date e decide cosa chiedere.
// Funzioni pure. Date "AAAA-MM-GG", fuso dello studio (Europe/Rome). Il modello non decide mai: ogni cosa che cambia qualcosa passa dalla Conferma.
import { LUOGHI } from '../config/luoghi.ts';
import { aggiungiGiorni, giornoDellaSettimana } from './date.ts';
import { TIPI_EVENTO, type TipoEvento } from './eventi.ts';

export type DataParlata = { anno?: number | null; mese?: number | null; giorno?: number | null; giornoSettimana?: string | null; relativa?: string | null };
/** Quello che il modello (o il ripiego a codice) ricava dal messaggio, ancora da controllare. */
export type DatiParlati = {
  tipo?: string | null; titolo?: string | null; data?: DataParlata | null; fine?: DataParlata | null; ora?: string | null; luogo?: string | null;
  prezzoEuro?: number | null; prezzoIscritti?: number | null; insegnanti?: string[] | null; posti?: number | null; ancheAltroStudio?: boolean | null;
};

/** Quello che si sa dell'evento finora. Solo dati controllati. */
export type BozzaEvento = {
  tipo?: TipoEvento; titolo?: string; da?: string; a?: string; ora?: string; luogo?: string; prezzoEuro?: number; prezzoIscritti?: number;
  insegnanti: string[]; posti?: number; anche?: boolean;
};
export const BOZZA_VUOTA: BozzaEvento = { insegnanti: [] };

export const NOME_TIPO_PARLATO: Record<TipoEvento, string> = { workshop: 'Approfondimento', seminario: 'Seminario', incontro: 'Incontro', ritiro: 'Ritiro' };
/** I posti di partenza quando non vengono detti: si cambiano nel Programma. */
export const POSTI_DI_PARTENZA: Record<TipoEvento, number> = { workshop: 15, seminario: 20, incontro: 30, ritiro: 20 };
const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const senzaAccenti = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const doppia = (n: number) => String(n).padStart(2, '0');

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/;
const TELEFONO = /\d[\d ]{7,}\d/;
export const FRASE_DATI_PERSONALI = "Nel messaggio c'è un numero di telefono o un'email. Scrivi solo i dati dell'evento: niente nomi di allievi né telefoni.";
export const MAX_MESSAGGIO = 400;

/** Il messaggio scritto o dettato: breve e senza telefoni né email (arriva a un servizio esterno). */
export function controllaMessaggio(t: string): { ok: true; testo: string } | { ok: false; motivo: string } {
  const testo = t.replace(/\s+/g, ' ').trim();
  if (testo.length < 3) return { ok: false, motivo: 'Scrivi qualcosa in più, per esempio: "approfondimento domenica 22 novembre alle 9".' };
  if (testo.length > MAX_MESSAGGIO) return { ok: false, motivo: 'Il messaggio è troppo lungo: scrivi solo i dati dell\'evento.' };
  if (EMAIL.test(testo) || TELEFONO.test(testo)) return { ok: false, motivo: FRASE_DATI_PERSONALI };
  return { ok: true, testo };
}

// ---- Date ----

export type EsitoData = { ok: true; data: string } | { ok: false; motivo: 'passata' | 'incoerente' | 'non_valida' | 'mancante' };
const valida = (a: number, m: number, g: number): string | null => {
  const d = new Date(Date.UTC(a, m - 1, g, 12));
  return d.getUTCFullYear() === a && d.getUTCMonth() === m - 1 && d.getUTCDate() === g ? `${a}-${doppia(m)}-${doppia(g)}` : null;
};
const indiceGiorno = (nome: string | null | undefined): number => (nome ? GIORNI.findIndex((g) => senzaAccenti(g) === senzaAccenti(nome.trim())) : -1);

/**
 * Risolve "domenica 22", "il 15", "22 novembre", "domani" con la data di oggi. Rifiuta le date passate, impossibili o che non tornano con il giorno
 * della settimana. Senza il mese sceglie la prima data utile (il riepilogo dice sempre la data intera e chiede conferma).
 */
export function risolviData(d: DataParlata | null | undefined, oggi: string): EsitoData {
  if (!d) return { ok: false, motivo: 'mancante' };
  const limite = aggiungiGiorni(oggi, 730);
  const [ao, mo] = [Number(oggi.slice(0, 4)), Number(oggi.slice(5, 7))];
  const gs = indiceGiorno(d.giornoSettimana);
  if (d.giornoSettimana && gs < 0) return { ok: false, motivo: 'non_valida' };
  const fine = (data: string): EsitoData => (data < oggi ? { ok: false, motivo: 'passata' } : data > limite ? { ok: false, motivo: 'non_valida' } : { ok: true, data });
  if (d.relativa) {
    const r = senzaAccenti(d.relativa);
    const n = r === 'oggi' ? 0 : r === 'domani' ? 1 : r === 'dopodomani' ? 2 : null;
    return n === null ? { ok: false, motivo: 'non_valida' } : fine(aggiungiGiorni(oggi, n));
  }
  const g = d.giorno == null ? null : Number(d.giorno);
  if (g !== null && (!Number.isInteger(g) || g < 1 || g > 31)) return { ok: false, motivo: 'non_valida' };
  if (g === null) {
    if (gs < 0) return { ok: false, motivo: 'mancante' };
    // solo il giorno della settimana: la prossima volta
    const mancano = ((gs - giornoDellaSettimana(oggi) + 6) % 7) + 1;
    return fine(aggiungiGiorni(oggi, mancano));
  }
  if (d.mese != null) {
    const m = Number(d.mese);
    if (!Number.isInteger(m) || m < 1 || m > 12) return { ok: false, motivo: 'non_valida' };
    const anno = d.anno != null ? Number(d.anno) : ao;
    const data = valida(anno, m, g);
    if (!data) return { ok: false, motivo: 'non_valida' };
    if (gs >= 0 && giornoDellaSettimana(data) !== gs) return { ok: false, motivo: 'incoerente' };
    return fine(data);
  }
  // giorno senza mese: la prima data utile, con il giorno della settimana se detto
  let incoerente = false;
  for (let i = 0; i < (gs >= 0 ? 3 : 14); i++) { // con il giorno della settimana si cerca solo nei prossimi tre mesi: oltre, probabilmente c'è un errore
    const m0 = mo - 1 + i;
    const data = valida(ao + Math.floor(m0 / 12), (m0 % 12) + 1, g);
    if (!data || data < oggi) continue;
    if (gs >= 0 && giornoDellaSettimana(data) !== gs) { incoerente = true; continue; }
    return fine(data);
  }
  return { ok: false, motivo: incoerente ? 'incoerente' : 'non_valida' };
}

export function dataLunga(iso: string, oggi?: string): string {
  const [a, m, g] = iso.split('-').map(Number);
  return `${GIORNI[giornoDellaSettimana(iso)]} ${g} ${MESI[m - 1]}${oggi && String(a) !== oggi.slice(0, 4) ? ` ${a}` : ''}`;
}

const MOTIVI_DATA = {
  passata: 'Quella data è già passata: che giorno è?',
  incoerente: 'Il giorno e la data non tornano (per esempio "domenica 22" quando il 22 non è domenica). Che giorno è?',
  non_valida: 'Non ho capito la data. Che giorno è?',
  mancante: 'Che giorno è?',
} as const;

// ---- Unire quello che si sa con il nuovo messaggio ----

const nomeOk = (n: string) => /^[\p{L}'’ .-]{2,30}$/u.test(n.trim());
const testoOk = (t: unknown, max: number): string | null => (typeof t === 'string' && t.trim().length > 0 && t.trim().length <= max && !EMAIL.test(t) && !TELEFONO.test(t) ? t.replace(/\s+/g, ' ').trim() : null);
const numeroOk = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(',', '.')) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 100) / 100 : null;
};

/** "Colico" e "Cassola" diventano il luogo scritto come nel Programma; il resto resta com'è. */
export function normalizzaLuogo(t: string): string {
  const x = senzaAccenti(t);
  if (/\bcolico\b|pozzo/.test(x)) return LUOGHI.pozzo;
  if (/\bcassola\b|tribu/.test(x)) return LUOGHI.tribu;
  return t;
}

function oraOk(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const m = v.trim().match(/^(\d{1,2})(?:[:.h](\d{2}))?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const mm = m[2] ? Number(m[2]) : 0;
  return h <= 23 && mm <= 59 ? `${h}:${doppia(mm)}` : null;
}

/** Unisce i dati nuovi a quelli già noti: i nuovi vincono. Ritorna la bozza aggiornata e, se qualcosa non va, la frase da dire. */
export function unisci(prima: BozzaEvento, nuovi: DatiParlati, oggi: string): { bozza: BozzaEvento; problemi: string[] } {
  const b: BozzaEvento = { ...prima, insegnanti: [...prima.insegnanti] };
  const problemi: string[] = [];
  if (nuovi.tipo != null) {
    const t = senzaAccenti(String(nuovi.tipo));
    const tipo = /approfondiment|workshop/.test(t) ? 'workshop' : TIPI_EVENTO.find((x) => x === t);
    if (tipo) b.tipo = tipo;
  }
  const titolo = testoOk(nuovi.titolo, 120);
  if (titolo) b.titolo = titolo;
  if (nuovi.data) {
    const r = risolviData(nuovi.data, oggi);
    if (r.ok) b.da = r.data;
    else { problemi.push(MOTIVI_DATA[r.motivo]); if (r.motivo !== 'mancante') delete b.da; }
  }
  if (nuovi.fine) {
    const r = risolviData(nuovi.fine, oggi);
    if (r.ok) b.a = r.data;
    else if (r.motivo !== 'mancante') problemi.push('Non ho capito quando finisce. Che giorno finisce?');
  }
  const ora = oraOk(nuovi.ora);
  if (ora) b.ora = ora;
  const luogo = testoOk(nuovi.luogo, 120);
  if (luogo) { b.luogo = normalizzaLuogo(luogo); }
  const prezzo = numeroOk(nuovi.prezzoEuro, 0, 5000);
  if (prezzo !== null) b.prezzoEuro = prezzo;
  const iscritti = numeroOk(nuovi.prezzoIscritti, 0, 5000);
  if (iscritti !== null) b.prezzoIscritti = iscritti;
  const posti = numeroOk(nuovi.posti, 1, 300);
  if (posti !== null && Number.isInteger(posti)) b.posti = posti;
  if (Array.isArray(nuovi.insegnanti)) {
    const nomi = nuovi.insegnanti.filter((n): n is string => typeof n === 'string' && nomeOk(n)).map((n) => n.trim()).slice(0, 4);
    if (nomi.length) b.insegnanti = [...new Set(nomi)];
  }
  if (nuovi.ancheAltroStudio === true) b.anche = true;
  if (b.da && b.a && b.a < b.da) { delete b.a; problemi.push('La data in cui finisce viene prima di quella di inizio. Che giorno finisce?'); }
  if (b.tipo !== 'ritiro') delete b.a;
  return { bozza: b, problemi };
}

/** UNA domanda breve alla volta, nell'ordine; null quando c'è tutto. Titolo, luogo, prezzo e posti hanno un valore di partenza e non si chiedono. */
export function prossimaDomanda(b: BozzaEvento): string | null {
  if (!b.tipo) return 'Che cosa è: un approfondimento, un seminario, un incontro o un ritiro?';
  if (!b.da) return 'Che giorno è?';
  if (b.tipo !== 'ritiro' && !b.ora) return 'A che ora comincia?';
  if (b.tipo === 'ritiro' && !b.a) return 'Che giorno finisce?';
  return null;
}

export const titoloDi = (b: BozzaEvento): string => b.titolo ?? (b.tipo ? NOME_TIPO_PARLATO[b.tipo] : '');
const euro = (n: number) => `${String(n).replace('.', ',')} euro`;

/** "Ho capito: Approfondimento, domenica 22 novembre, 9:00, Colico, 40 euro (30 per chi è iscritto), con Glenda e Mattia. Giusto?" */
export function riepilogo(b: BozzaEvento, studio: 'tribu' | 'pozzo', oggi: string): string {
  const luogo = b.luogo ?? LUOGHI[studio];
  const pezzi = [
    titoloDi(b),
    b.da ? (b.tipo === 'ritiro' && b.a ? `dal ${dataLunga(b.da, oggi)} al ${dataLunga(b.a, oggi)}` : dataLunga(b.da, oggi)) : '',
    b.tipo !== 'ritiro' && b.ora ? b.ora : '',
    luogo.includes('·') ? luogo.split('·').pop()!.trim().replace(/\s*\(.*\)$/, '').replace(/^San Giuseppe di /, '') : luogo,
    b.prezzoEuro !== undefined ? `${b.prezzoEuro === 0 ? 'gratuito' : euro(b.prezzoEuro)}${b.prezzoIscritti !== undefined ? ` (${euro(b.prezzoIscritti).replace(' euro', '')} per chi è iscritto)` : ''}` : 'prezzo su richiesta',
    b.insegnanti.length ? `con ${b.insegnanti.join(' e ')}` : '',
  ].filter(Boolean);
  const extra = [b.posti === undefined && b.tipo ? `${POSTI_DI_PARTENZA[b.tipo]} posti (li cambi nel Programma)` : b.posti ? `${b.posti} posti` : '', b.anche ? "anche nell'altro studio" : ''].filter(Boolean);
  return `Ho capito: ${pezzi.join(', ')}${extra.length ? `. ${extra.join(', ')}` : ''}. Giusto?`;
}

/** I dati per creare l'evento come fa il Programma. Prezzo e posti solo se detti: altrimenti "su richiesta" e i posti di partenza. */
export function datiNuovoEvento(b: BozzaEvento, studio: 'tribu' | 'pozzo') {
  if (!b.tipo || !b.da) throw new Error('Mancano il tipo o la data');
  return {
    tipo: b.tipo, titolo: titoloDi(b), descrizione: '', da: b.da, a: b.tipo === 'ritiro' ? (b.a ?? b.da) : '', ora: b.tipo === 'ritiro' ? '' : (b.ora ?? ''),
    luogo: b.luogo ?? LUOGHI[studio], prezzoEuro: b.prezzoEuro ?? 0, suRichiesta: b.prezzoEuro === undefined, prezzoIscritti: b.prezzoIscritti,
    posti: b.posti ?? POSTI_DI_PARTENZA[b.tipo], insegnanti: b.insegnanti, anche: b.anche === true,
  };
}

// ---- Ripiego a codice: capire le parole più semplici senza il modello ----

const RE_MESI = MESI.join('|');
const RE_GIORNI = GIORNI.map(senzaAccenti).join('|');

/** Quando il modello non risponde: ricava a codice ciò che si capisce con certezza (data, ora, prezzo, posti, luogo, tipo) e il resto lo compila chi scrive. */
export function estraiACodice(messaggio: string): DatiParlati {
  const originale = messaggio.replace(/\s+/g, ' ').trim();
  const t = senzaAccenti(originale);
  const out: DatiParlati = {};
  if (/approfondiment|workshop/.test(t)) out.tipo = 'workshop';
  else if (/seminari/.test(t)) out.tipo = 'seminario';
  else if (/ritiro/.test(t)) out.tipo = 'ritiro';
  else if (/incontro|conferenza|serata/.test(t)) out.tipo = 'incontro';
  const data: DataParlata = {};
  const gm = t.match(new RegExp(`\\b(\\d{1,2})\\s*(${RE_MESI.normalize('NFD').replace(/[̀-ͯ]/g, '')})\\b`));
  if (gm) { data.giorno = Number(gm[1]); data.mese = MESI.findIndex((x) => senzaAccenti(x) === gm[2]) + 1; }
  else { const g = t.match(/\bil\s+(\d{1,2})\b/); if (g) data.giorno = Number(g[1]); }
  const gs = t.match(new RegExp(`\\b(${RE_GIORNI})\\b`));
  if (gs) data.giornoSettimana = gs[1];
  const rel = t.match(/\b(oggi|domani|dopodomani)\b/);
  if (rel) data.relativa = rel[1];
  if (data.giorno || data.giornoSettimana || data.relativa) out.data = data;
  const ora = t.match(/\b(?:alle|ore|dalle)\s*(\d{1,2})(?:[:.h](\d{2}))?/);
  if (ora) out.ora = `${ora[1]}:${ora[2] ?? '00'}`;
  const isc = t.match(/(\d+(?:[.,]\d+)?)\s*(?:€|euro)?\s*per\s+(?:chi\s+e\s+|gli\s+|i\s+)?iscritt/);
  if (isc) out.prezzoIscritti = Number(isc[1].replace(',', '.'));
  const prezzi = [...t.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:€|euro)/g)].map((m) => Number(m[1].replace(',', '.')));
  const principale = prezzi.find((p) => p !== out.prezzoIscritti) ?? (isc ? undefined : prezzi[0]);
  if (principale !== undefined) out.prezzoEuro = principale;
  const posti = t.match(/(\d+)\s*posti/);
  if (posti) out.posti = Number(posti[1]);
  if (/\bcolico\b/.test(t)) out.luogo = 'Colico';
  else if (/\bcassola\b/.test(t)) out.luogo = 'Cassola';
  const con = originale.match(/\bcon\s+((?:[A-ZÀ-Ý][\p{L}'’-]+)(?:\s*(?:,|e|ed)\s*[A-ZÀ-Ý][\p{L}'’-]+)*)/u);
  if (con) out.insegnanti = con[1].split(/\s*(?:,|\be\b|\bed\b)\s*/).map((n) => n.trim()).filter(Boolean);
  if (/anche\s+(?:al|nell'|all')\s*(?:altro studio|pozzo|tribu)/.test(t)) out.ancheAltroStudio = true;
  return out;
}

/** Il modulo di ripiego: si compila a mano e passa dagli stessi controlli. */
export type ModuloEvento = { tipo: string; titolo: string; data: string; fine: string; ora: string; luogo: string; prezzo: string; posti: string; insegnanti: string };
export function daModulo(m: ModuloEvento, prima: BozzaEvento, oggi: string): { bozza: BozzaEvento; problemi: string[] } {
  const [a, mm, g] = m.data ? m.data.split('-').map(Number) : [];
  const [fa, fm, fg] = m.fine ? m.fine.split('-').map(Number) : [];
  return unisci({ insegnanti: [] }, {
    tipo: m.tipo || null, titolo: m.titolo || null, data: g ? { anno: a, mese: mm, giorno: g } : null, fine: fg ? { anno: fa, mese: fm, giorno: fg } : null, ora: m.ora || null, luogo: m.luogo || null,
    prezzoEuro: m.prezzo.trim() === '' ? null : Number(m.prezzo.replace(',', '.')), posti: m.posti.trim() === '' ? null : Number(m.posti),
    insegnanti: m.insegnanti.split(/\s*(?:,|\be\b)\s*/).map((n) => n.trim()).filter(Boolean), ancheAltroStudio: prima.anche ?? null,
  }, oggi);
}
export const moduloDa = (b: BozzaEvento): ModuloEvento => ({
  tipo: b.tipo ?? '', titolo: b.titolo ?? '', data: b.da ?? '', fine: b.a ?? '', ora: b.ora ? b.ora.padStart(5, '0') : '', luogo: b.luogo ?? '',
  prezzo: b.prezzoEuro !== undefined ? String(b.prezzoEuro) : '', posti: b.posti ? String(b.posti) : '', insegnanti: b.insegnanti.join(', '),
});
