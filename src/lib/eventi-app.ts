// Gli eventi pubblicati nell'app dello studio (Supabase): tipi, formati e chiamate in sola lettura, usati dall'elenco e dalla pagina di un evento.
// Lo stesso file sta nel sito di Yoga Tribù e in quello del Pozzo.

export type FotoEvento = { hero?: string; heroAlt?: string; principale?: string; secondaria?: string; dopoProgramma?: string[]; dopoStruttura?: string; dopoStrutturaAlt?: string };
export type ContenutoEvento = {
  occhiello?: string; titoloSezione?: string; paragrafi?: string[]; ospite?: string; bioOspite?: string[];
  programma?: { giorno: string; attivita: { ora: string; cosa: string }[] }[]; giorni?: { giorno: string; orario: string }[];
  scaletta?: { durata: string; cosa: string }[]; scalettaIntro?: string; incluso?: string[]; escluso?: string[]; perChi?: string[]; portare?: string[];
  prezzi?: { label: string; prezzo: number }[]; prezzoIscritti?: number; struttura?: { titolo?: string; testo?: string; linkUrl?: string; linkLabel?: string };
  nota?: string; telefono?: string; waTesto?: string; prenotazioneObbligatoria?: boolean; foto?: FotoEvento;
};
export type EventoSito = {
  id: string; slug: string | null; tipo: string; titolo: string; descrizione: string | null; da: string; a: string | null; date: string[] | null; ora: string | null; orario: string | null;
  luogo: string; prezzo_cent: number | null; su_richiesta: boolean; insegnanti: string[]; studio: string; liberi: number; chiuso: boolean;
  foto?: string | null; foto_alt?: string | null; con_pagina?: boolean; contenuto?: ContenutoEvento; passato?: boolean;
};

export const TIPO: Record<string, string> = { workshop: 'Workshop', seminario: 'Seminario', incontro: 'Incontro', ritiro: 'Ritiro' };
export const STUDIO: Record<string, string> = { tribu: 'Yoga Tribù', pozzo: "Pozzo dell'Eternità" };
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const parti = (s: string) => { const [a, m, g] = s.split('-').map(Number); return { a, m: m - 1, g }; };

/** "12 dicembre 2026", "dal 12 al 14 dicembre 2026", "12, 19 e 26 dicembre 2026" (più date). */
export function quando(e: Pick<EventoSito, 'da' | 'a' | 'date'>): string {
  const p = parti(e.da);
  if (e.date && e.date.length > 1) {
    const l = e.date.map(parti);
    if (l.every((x) => x.m === l[0].m && x.a === l[0].a)) {
      const giorni = l.map((x) => String(x.g));
      const testo = giorni.length > 2 ? `${giorni.slice(0, -1).join(', ')} e ${giorni[giorni.length - 1]}` : giorni.join(' e ');
      return `${testo} ${MESI[l[0].m]} ${l[0].a}`;
    }
    return `${l.map((x) => `${x.g} ${MESI[x.m]}`).join(', ')} ${l[l.length - 1].a}`;
  }
  if (e.a && e.a !== e.da) {
    const q = parti(e.a);
    return p.m === q.m && p.a === q.a ? `dal ${p.g} al ${q.g} ${MESI[q.m]} ${q.a}` : `dal ${p.g} ${MESI[p.m]} al ${q.g} ${MESI[q.m]} ${q.a}`;
  }
  return `${p.g} ${MESI[p.m]} ${p.a}`;
}

const MESI_BREVI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
/** Il blocco della data in un elenco: il giorno di inizio e il mese abbreviato. */
export const dataBlocco = (da: string) => { const p = parti(da); return { giorno: p.g, mese: MESI_BREVI[p.m] }; };

export const euro = (n: number) => `€${Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')}`;

export function prezzoTesto(e: Pick<EventoSito, 'prezzo_cent' | 'su_richiesta'>): string | null {
  if (e.su_richiesta) return 'Su richiesta';
  if (e.prezzo_cent === null) return null;
  return e.prezzo_cent === 0 ? 'Gratuito' : euro(e.prezzo_cent / 100);
}

export function stato(e: Pick<EventoSito, 'chiuso' | 'liberi'>): { testo: string; esaurito: boolean } | null {
  if (e.chiuso || e.liberi <= 0) return { testo: 'Al completo', esaurito: true };
  if (e.liberi <= 3) return { testo: `Ultimi ${e.liberi} posti`, esaurito: false };
  return null;
}

/** Un link in una pagina del sito: solo https://, mai javascript:, data: o http:. Se non va bene restituisce "" e il pulsante non compare. */
export function linkSicuro(url: string | undefined | null): string {
  const t = (url ?? '').trim();
  if (!/^https:\/\//i.test(t) || /\s/.test(t)) return '';
  try {
    const u = new URL(t);
    return u.protocol === 'https:' && u.hostname.includes('.') && !u.username && !u.password ? t : '';
  } catch {
    return '';
  }
}

const ARCHIVIO_APP = /^[a-z]+\/[0-9a-f-]{8,}\.(webp|jpe?g|png)$/i;
const ARCHIVIO_APP_PUBBLICO = /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/eventi\/[\w./-]+$/i;

/** Una foto è ammessa solo se sta sul sito (percorso che comincia con "/") o nell'archivio delle foto dell'app. Immagini di altri siti non passano. */
export function fotoAmmessa(percorso: string | undefined | null): boolean {
  const t = (percorso ?? '').trim();
  if (!t || /\s/.test(t) || t.includes('..')) return false;
  if (t.startsWith('/')) return !t.startsWith('//') && !t.includes('\\') && !t.includes(':');
  return ARCHIVIO_APP.test(t) || ARCHIVIO_APP_PUBBLICO.test(t);
}

/** Foto del sito (percorso che comincia con "/") o foto nell'archivio dell'app. Restituisce null se la foto non è ammessa. */
export function urlFoto(percorso: string, urlProgetto: string): string | null {
  if (!fotoAmmessa(percorso)) return null;
  if (percorso.startsWith('/') || /^https:\/\//.test(percorso)) return percorso;
  return `${urlProgetto.replace(/\/$/, '')}/storage/v1/object/public/eventi/${percorso}`;
}

/** Un solo indirizzo: la parte dopo il punto centrale del luogo ("San Giuseppe di Cassola"). */
export const luogoBreve = (luogo: string) => luogo.split(' · ').pop() ?? luogo;

export function el(tag: string, classe: string, testo?: string): HTMLElement {
  const x = document.createElement(tag);
  x.className = classe;
  if (testo !== undefined) x.textContent = testo;
  return x;
}

export type Collegamento = { url: string; chiave: string };

/** Chiama una funzione di sola lettura del database. Se qualcosa non va restituisce null e il sito resta com'è. */
export async function chiama<T>(c: Collegamento, funzione: string, corpo: Record<string, unknown>): Promise<T | null> {
  try {
    const r = await fetch(`${c.url}/rest/v1/rpc/${funzione}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: c.chiave, Authorization: `Bearer ${c.chiave}` },
      body: JSON.stringify(corpo),
    });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Titolo della scheda del browser: il nome dello studio si aggiunge solo se il titolo non lo contiene già. */
export const titoloPagina = (titolo: string, nomeStudio: string) => (titolo.includes(nomeStudio) ? titolo : `${titolo} · ${nomeStudio}`);
