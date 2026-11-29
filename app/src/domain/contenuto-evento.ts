// Il contenuto della pagina di un evento (quello che il sito mostra: testi, programma, cosa è incluso, foto, ospite).
// Stesse chiavi nel database (events.contenuto, jsonb) e nelle pagine dei siti. Tutto è facoltativo: una pagina mostra solo ciò che c'è.
// Funzioni pure: niente rete, niente database.

export type AttivitaGiorno = { ora: string; cosa: string };
export type GiornoProgramma = { giorno: string; attivita: AttivitaGiorno[] };

export type FotoEvento = {
  /** Copertina in cima alla pagina e nell'elenco. */
  hero?: string;
  heroAlt?: string;
  /** Foto accanto al testo, e seconda foto accanto al titolo (seminari). */
  principale?: string;
  secondaria?: string;
  /** Foto dopo il programma (fino a 4) e dopo il testo sulla struttura. */
  dopoProgramma?: string[];
  dopoStruttura?: string;
  dopoStrutturaAlt?: string;
};

export type ContenutoEvento = {
  occhiello?: string;
  titoloSezione?: string;
  /** I paragrafi del testo principale. */
  paragrafi?: string[];
  /** Chi guida l'evento da fuori (seminari, incontri) e la sua biografia. */
  ospite?: string;
  bioOspite?: string[];
  /** Ritiri: il programma giorno per giorno. */
  programma?: GiornoProgramma[];
  /** Seminari: i giorni con l'orario. */
  giorni?: { giorno: string; orario: string }[];
  /** Workshop: la scaletta con le durate. */
  scaletta?: { durata: string; cosa: string }[];
  scalettaIntro?: string;
  incluso?: string[];
  escluso?: string[];
  perChi?: string[];
  portare?: string[];
  /** Formule di prezzo ("Solo yoga", 350) e quota per chi è già iscritto allo studio. */
  prezzi?: { label: string; prezzo: number }[];
  prezzoIscritti?: number;
  struttura?: { titolo?: string; testo?: string; linkUrl?: string; linkLabel?: string };
  nota?: string;
  telefono?: string;
  /** Messaggio WhatsApp già scritto per chi vuole iscriversi. */
  waTesto?: string;
  prenotazioneObbligatoria?: boolean;
  foto?: FotoEvento;
};

const testo = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const righe = (v: unknown): string[] => (Array.isArray(v) ? v.map(testo).filter(Boolean) : []);

/** Toglie tutto ciò che è vuoto, così il database tiene solo quello che la pagina mostra davvero. */
export function pulisciContenuto(c: ContenutoEvento): ContenutoEvento {
  const o: ContenutoEvento = {};
  for (const k of ['occhiello', 'titoloSezione', 'ospite', 'scalettaIntro', 'nota', 'telefono', 'waTesto'] as const) {
    const t = testo(c[k]);
    if (t) o[k] = t;
  }
  for (const k of ['paragrafi', 'bioOspite', 'incluso', 'escluso', 'perChi', 'portare'] as const) {
    const l = righe(c[k]);
    if (l.length) o[k] = l;
  }
  const programma = (c.programma ?? [])
    .map((g) => ({ giorno: testo(g.giorno), attivita: (g.attivita ?? []).map((a) => ({ ora: testo(a.ora), cosa: testo(a.cosa) })).filter((a) => a.cosa) }))
    .filter((g) => g.giorno && g.attivita.length);
  if (programma.length) o.programma = programma;
  const giorni = (c.giorni ?? []).map((g) => ({ giorno: testo(g.giorno), orario: testo(g.orario) })).filter((g) => g.giorno);
  if (giorni.length) o.giorni = giorni;
  const scaletta = (c.scaletta ?? []).map((s) => ({ durata: testo(s.durata), cosa: testo(s.cosa) })).filter((s) => s.cosa);
  if (scaletta.length) o.scaletta = scaletta;
  const prezzi = (c.prezzi ?? []).map((p) => ({ label: testo(p.label), prezzo: Number(p.prezzo) })).filter((p) => p.label && Number.isFinite(p.prezzo) && p.prezzo >= 0);
  if (prezzi.length) o.prezzi = prezzi;
  if (typeof c.prezzoIscritti === 'number' && Number.isFinite(c.prezzoIscritti) && c.prezzoIscritti >= 0) o.prezzoIscritti = c.prezzoIscritti;
  if (c.prenotazioneObbligatoria === true) o.prenotazioneObbligatoria = true;
  const s = c.struttura;
  if (s) {
    const st = { titolo: testo(s.titolo), testo: testo(s.testo), linkUrl: linkSicuro(s.linkUrl), linkLabel: testo(s.linkLabel) };
    if (st.titolo || st.testo) o.struttura = Object.fromEntries(Object.entries(st).filter(([, v]) => v)) as ContenutoEvento['struttura'];
  }
  const f = c.foto;
  if (f) {
    const foto: FotoEvento = {};
    for (const k of ['hero', 'heroAlt', 'principale', 'secondaria', 'dopoStruttura', 'dopoStrutturaAlt'] as const) {
      const t = testo(f[k]);
      // I percorsi delle foto (non i testi alternativi) passano solo se sono del sito o dell'archivio dell'app.
      if (t && (k.endsWith('Alt') || fotoAmmessa(t))) foto[k] = t;
    }
    const dopo = righe(f.dopoProgramma).filter((x) => fotoAmmessa(x));
    if (dopo.length) foto.dopoProgramma = dopo.slice(0, 4);
    if (Object.keys(foto).length) o.foto = foto;
  }
  return o;
}

/** Indirizzo della pagina dal titolo e dalla data: "Ritiro in Marocco" + 2027-05-29 → "ritiro-in-marocco-2027-05-29". */
export function slugDaTitolo(titolo: string, data: string): string {
  const base = titolo
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const tutto = [base, data].filter(Boolean).join('-').replace(/-+/g, '-');
  return tutto.slice(0, 90).replace(/-+$/g, '');
}

export function slugValido(slug: string): boolean {
  return slug.length > 0 && slug.length <= 90 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);
}

/**
 * Un link che finisce sul sito pubblico: solo indirizzi che cominciano con https:// (mai javascript:, data:, http:), senza nome utente né password.
 * Restituisce l'indirizzo pulito, oppure "" se non va bene. La stessa regola è nei due siti (src/lib/eventi-app.ts).
 */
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

const ARCHIVIO_APP = /^[a-z]+\/[0-9a-f-]{8,}\.(webp|jpe?g|png)$/i;                          // "tribu/<codice>.webp": le foto caricate dall'app
const ARCHIVIO_APP_PUBBLICO = /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/eventi\/[\w./-]+$/i; // lo stesso archivio, con l'indirizzo intero

/**
 * Una foto è ammessa solo se sta sul sito (percorso che comincia con "/", mai "//" né "..") oppure nell'archivio delle foto dell'app.
 * Immagini prese da altri siti non passano: chi visita la pagina si collegherebbe a un sito che non è il nostro.
 */
export function fotoAmmessa(percorso: string | undefined | null): boolean {
  const t = (percorso ?? '').trim();
  if (!t || /\s/.test(t) || t.includes('..')) return false;
  if (t.startsWith('/')) return !t.startsWith('//') && !t.includes('\\') && !t.includes(':');
  return ARCHIVIO_APP.test(t) || ARCHIVIO_APP_PUBBLICO.test(t);
}

/** Una foto è sul sito (percorso che comincia con "/" o indirizzo completo) oppure nell'archivio delle foto dell'app (nome del file). */
export function fotoDelSito(percorso: string): boolean {
  return percorso.startsWith('/') || /^https?:\/\//.test(percorso);
}

/** L'indirizzo da cui si vede la foto, oppure null se la foto non è ammessa. */
export function urlFoto(percorso: string, urlProgetto: string): string | null {
  if (!fotoAmmessa(percorso)) return null;
  if (fotoDelSito(percorso)) return percorso;
  return `${urlProgetto.replace(/\/$/, '')}/storage/v1/object/public/eventi/${percorso}`;
}

/** Dimensioni di una foto ridotta per il web: il lato lungo non supera `max`, mai ingrandita. */
export function dimensioniRidotte(larghezza: number, altezza: number, max = 1800): { w: number; h: number } {
  const lato = Math.max(larghezza, altezza);
  if (lato <= max) return { w: larghezza, h: altezza };
  const f = max / lato;
  return { w: Math.round(larghezza * f), h: Math.round(altezza * f) };
}
