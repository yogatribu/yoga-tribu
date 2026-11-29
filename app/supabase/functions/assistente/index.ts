// Funzione "assistente" di Supabase (Edge Function). Un solo file, da incollare in Supabase: Edge Functions, "Via editor", nome esatto "assistente".
// Fa due cose, sempre e solo per chi gestisce lo studio (Andrea, Glenda), chiamando Mistral (società europea). È l'UNICO punto in cui qualcosa esce dall'app:
// 1. modo "bozza": scrive la didascalia di un contenuto. Arrivano solo informazioni pubbliche dell'evento (titolo, data, luogo, scopo del post, prezzo solo
//    nei post per iscriversi) e al massimo tre numeri.
// 2. modo "evento": capisce un messaggio scritto o dettato ("nuovo approfondimento domenica 22 novembre alle 9...") e restituisce dati grezzi. Il CODICE dell'app
//    li controlla, risolve le date e chiede conferma prima di creare qualsiasi cosa. Il messaggio non può contenere telefoni né email.
// Mai nomi di allievi, telefoni, email, note, salute, tag, foto. Il risultato resta una proposta: la rilegge e la usa una persona.
// Segreto necessario (Supabase, Edge Functions, Secrets): MISTRAL_API_KEY. Mai nel codice, mai in chat.
// SUPABASE_URL e SUPABASE_ANON_KEY le mette Supabase da sola. Docs: app/docs/assistente.md. Si prova senza rete con app/tests/domain/assistente-funzione.test.ts.

/** Il modello di Mistral: un solo posto. "mistral-small-latest" è il nome che Mistral tiene sul suo modello piccolo (la pagina dei modelli non dice a quale versione punta oggi; la versione fissa più recente elencata è "mistral-small-2603", Mistral Small 4). Per bloccare una versione basta scrivere qui l'id fisso. */
export const MODELLO_BOZZE = 'mistral-small-latest';
export const ENDPOINT_MISTRAL = 'https://api.mistral.ai/v1/chat/completions';
export const MAX_USCITA = 700;

export const NOMI_STUDI: Record<string, string> = { tribu: 'Yoga Tribù', pozzo: "Pozzo dell'Eternità" };
const FORMATI = ['carosello', 'post', 'storie'] as const;
const FASI = ['annuncio', 'promemoria', 'countdown', 'giorno', 'recap', 'rubrica', 'completo'] as const;
const TIPI_ESCLUSI = ['salute', 'percorso']; // Salute femminile e Percorsi: la bozza è sempre quella standard, rileggendola con attenzione
const STANDARD = 'Questa volta la bozza è quella standard.';

export type Richiesta = {
  studio: string;
  formato: string;
  fase: string;
  tipo: string;
  titolo: string;
  data?: string | null;
  fine?: string | null;
  luogo?: string | null;
  obiettivo: string;
  conversione: boolean;
  prezzoEuro?: number | null;
  giorniAllEvento?: number | null;
  contesto?: { pratica?: string; occupazione?: number; postiLiberi?: number } | null;
};

export type RichiestaPulita = {
  studio: string; formato: string; fase: string; tipo: string; titolo: string; obiettivo: string; conversione: boolean;
  data: string | null; fine: string | null; luogo: string | null; prezzoEuro: number | null; giorniAllEvento: number | null;
  contesto: { pratica?: string; occupazione?: number; postiLiberi?: number };
};

export type CodiceErrore = 'non_autorizzato' | 'non_capito' | 'dati_personali' | 'richiesta_non_valida' | 'non_ammessa' | 'limite_persona' | 'limite_studio' | 'non_risponde' | 'servizio_pieno' | 'bozza_scartata';
export type Estratto = Record<string, unknown>;
export type Risposta = { ok: true; testo: string } | { ok: true; dati: Estratto } | { ok: false; codice: CodiceErrore; messaggio: string };

const A_MANO = 'Questa volta compila tu i campi.';
export const FRASI: Record<CodiceErrore, string> = {
  non_capito: `Non sono riuscito a capire il messaggio. ${A_MANO}`,
  dati_personali: "Nel messaggio c'è un numero di telefono o un'email. Scrivi solo i dati dell'evento: niente nomi di allievi né telefoni.",
  non_autorizzato: `Con questo accesso non puoi chiedere una bozza all'assistente. ${STANDARD}`,
  richiesta_non_valida: `Mancano informazioni per scrivere la bozza. ${STANDARD}`,
  non_ammessa: `Per Salute femminile e Percorsi la bozza è sempre quella standard: rileggila con attenzione. ${STANDARD}`,
  limite_persona: `Per oggi hai finito le bozze con l'assistente. ${STANDARD}`,
  limite_studio: `Lo studio ha finito le bozze con l'assistente per oggi. ${STANDARD}`,
  non_risponde: `L'assistente adesso non risponde. ${STANDARD}`,
  servizio_pieno: `L'assistente ha finito le bozze gratuite per ora. ${STANDARD}`,
  bozza_scartata: `La bozza dell'assistente non rispettava le regole e l'ho scartata. ${STANDARD}`,
};

// ---- Pezzi senza rete, provati dai test ----

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/;
// Un telefono è una fila di almeno 9 cifre, anche con spazi, punti, trattini o parentesi in mezzo. Le date (2026-11-28, 22/11/2026) si tolgono prima: non sono telefoni.
const DATE_SCRITTE = /\b(?:20\d\d-\d\d-\d\d|(?:0?[1-9]|[12]\d|3[01])[./-](?:0?[1-9]|1[0-2])[./-](?:20)?\d\d)\b/g;
const TELEFONO = /(?:\+|00)?\d(?:[ .\-()]{0,2}\d){8,}/;
export const contieneTelefono = (t: string): boolean => TELEFONO.test(t.replace(DATE_SCRITTE, ' '));
const contieneDatiPersonali = (t: string) => EMAIL.test(t) || contieneTelefono(t);
const pulisci = (t: unknown, max: number): string | null => (typeof t === 'string' ? t.replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : null);
const dataValida = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T12:00:00Z`).toISOString().slice(0, 10) === s;
const numeroEntro = (v: unknown, min: number, max: number): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v.replace(',', '.')) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 100) / 100 : undefined;
};
const numero = (v: unknown, min: number, max: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : undefined);

const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
export function dataScritta(iso: string): string {
  const [a, m, g] = iso.split('-').map(Number);
  return `${GIORNI[new Date(Date.UTC(a, m - 1, g, 12)).getUTCDay()]} ${g} ${MESI[m - 1]} ${a}`;
}

/** Controlla e ripulisce la richiesta. Tiene solo i campi attesi: tutto il resto non passa. */
export function controllaRichiesta(r: unknown): { ok: true; r: RichiestaPulita } | { ok: false; codice: 'richiesta_non_valida' | 'non_ammessa' } {
  const no = { ok: false, codice: 'richiesta_non_valida' } as const;
  if (!r || typeof r !== 'object') return no;
  const x = r as Record<string, unknown>;
  if (x.studio !== 'tribu' && x.studio !== 'pozzo') return no;
  if (!FORMATI.includes(x.formato as never) || !FASI.includes(x.fase as never)) return no;
  const tipo = pulisci(x.tipo, 30);
  const titolo = pulisci(x.titolo, 120);
  const obiettivo = pulisci(x.obiettivo, 220);
  if (!tipo || !titolo || !obiettivo) return no;
  if (TIPI_ESCLUSI.includes(tipo)) return { ok: false, codice: 'non_ammessa' };
  const luogo = x.luogo == null ? null : pulisci(x.luogo, 160);
  if ([titolo, obiettivo, luogo ?? ''].some(contieneDatiPersonali)) return no;
  if (x.data != null && !dataValida(x.data)) return no;
  if (x.fine != null && !dataValida(x.fine)) return no;
  const conversione = x.conversione === true;
  const c = x.contesto && typeof x.contesto === 'object' ? (x.contesto as Record<string, unknown>) : {};
  const pratica = pulisci(c.pratica, 40);
  if (pratica && contieneDatiPersonali(pratica)) return no;
  return {
    ok: true,
    r: {
      studio: x.studio, formato: x.formato as string, fase: x.fase as string, tipo, titolo, obiettivo, conversione,
      data: (x.data as string | null | undefined) ?? null, fine: (x.fine as string | null | undefined) ?? null, luogo: luogo ?? null,
      // il prezzo viaggia solo nei contenuti per iscriversi
      prezzoEuro: conversione ? (numero(x.prezzoEuro, 1, 10000) ?? null) : null,
      giorniAllEvento: numero(x.giorniAllEvento, -400, 800) ?? null,
      contesto: { ...(pratica ? { pratica } : {}), ...(numero(c.occupazione, 0, 100) !== undefined ? { occupazione: numero(c.occupazione, 0, 100) } : {}), ...(numero(c.postiLiberi, 0, 500) !== undefined ? { postiLiberi: numero(c.postiLiberi, 0, 500) } : {}) },
    },
  };
}

/** Le istruzioni fisse. Nessun dato di persone. */
export function costruisciIstruzioni(studio: string): string {
  const nome = NOMI_STUDI[studio] ?? studio;
  const righe = [
    `Scrivi la bozza di un testo per Instagram di ${nome}, uno studio di yoga. Ti do solo i fatti: usa soltanto quelli.`,
    'Regole:',
    '1. Italiano semplice, caldo e concreto. Frasi corte. Niente slogan, niente esclamazioni a raffica, niente gergo.',
    '2. Non inventare date, orari, luoghi, prezzi, nomi, numeri o benefici. Se un fatto non c\'è, non ne parli. Niente promesse di salute o di risultati.',
    '3. Non nominare nessuna persona. Se serve parlare di persone, usa formule neutre ("chi pratica", "chi viene").',
    '4. Il prezzo lo scrivi solo se te lo do io, ed è la cifra esatta. Se non te lo do, non parlare di soldi.',
    '5. Mai Reel. Mai confronti con altre pratiche, altri insegnanti o altri studi, né frasi che li mettano in cattiva luce.',
    '6. Niente trattini lunghi: usa il punto o la virgola. Niente elenchi con trattini o puntini, niente grassetto, niente titoli.',
    '7. Niente hashtag, niente numeri di telefono, niente email, niente link: li aggiunge chi pubblica.',
    '8. Rispondi solo con il testo della bozza, senza premessa, senza spiegazioni, senza virgolette.',
  ];
  if (studio === 'pozzo') righe.push("9. Non nominare mai Yoga Tribù e non fare mai confronti con altri studi.");
  return righe.join('\n');
}

const PER_FORMATO: Record<string, string> = {
  post: 'Scrivi la didascalia di un post 4:5: da 3 a 6 frasi, circa 400 caratteri.',
  carosello: 'Scrivi la didascalia di un carosello: da 3 a 6 frasi, circa 450 caratteri, con un invito a scorrere le immagini.',
  storie: 'Scrivi il testo breve di una storia: al massimo 3 righe corte, circa 150 caratteri.',
};
const PER_FASE: Record<string, string> = { annuncio: 'annunciare', promemoria: 'ricordare', countdown: 'avvisare che mancano pochi posti o pochi giorni', giorno: 'raccontare che oggi si fa', recap: 'raccontare com\'è andata', rubrica: 'accompagnare una rubrica', completo: 'dire che siamo al completo' };

/** I fatti da mandare, scritti come testo. È tutto ciò che parte oltre alle istruzioni. */
export function costruisciFatti(r: RichiestaPulita): string {
  const quando = r.data ? (r.fine && r.fine !== r.data ? `dal ${dataScritta(r.data)} al ${dataScritta(r.fine)}` : dataScritta(r.data)) : null;
  const righe = [
    PER_FORMATO[r.formato],
    `Scopo del testo: ${PER_FASE[r.fase]}. ${r.obiettivo}.`,
    `Tipo di appuntamento: ${r.tipo}.`,
    `Titolo: ${r.titolo}.`,
  ];
  if (quando) righe.push(`Quando: ${quando}.`);
  if (r.giorniAllEvento != null && r.giorniAllEvento > 0) righe.push(`Mancano ${r.giorniAllEvento} giorni.`);
  if (r.luogo) righe.push(`Dove: ${r.luogo}.`);
  if (r.conversione && r.prezzoEuro) righe.push(`Quota: ${r.prezzoEuro} euro. Questo testo serve a iscriversi, quindi la quota si può scrivere.`);
  else righe.push('Non scrivere nessun prezzo.');
  const c = r.contesto ?? {};
  if (c.pratica) righe.push(`Pratica di cui si parla: ${c.pratica}.`);
  if (c.occupazione !== undefined) righe.push(`Occupazione recente: ${c.occupazione}%.`);
  if (c.postiLiberi !== undefined) righe.push(`Posti liberi nelle prossime due settimane: ${c.postiLiberi}.`);
  return righe.join('\n');
}

/** Pulisce il testo del modello e lo scarta se rompe una regola. */
export function controllaUscita(grezzo: string, r: { studio: string; conversione: boolean; prezzoEuro?: number | null }): { ok: true; testo: string } | { ok: false; motivo: string } {
  let t = grezzo.replace(/```[a-z]*/gi, '').replace(/\*\*|__/g, '').replace(/^#{1,6}\s*/gm, '').replace(/^\s*[-*•]\s+/gm, '').replace(/\s*[—–]\s*/g, ', ').trim();
  if (/^["«“].*["»”]$/s.test(t)) t = t.slice(1, -1).trim();
  if (t.length < 30) return { ok: false, motivo: 'troppo corta' };
  if (t.length > 1500) return { ok: false, motivo: 'troppo lunga' };
  if (/\breels?\b/i.test(t)) return { ok: false, motivo: 'parla di Reel' };
  if (contieneDatiPersonali(t)) return { ok: false, motivo: 'contiene un telefono o un\'email' };
  if (/https?:\/\/|www\./i.test(t)) return { ok: false, motivo: 'contiene un link' };
  if (/#\w/.test(t)) return { ok: false, motivo: 'contiene hashtag' };
  if (/gravidanz|incinta|post[- ]?parto|neonatal|pavimento pelvico/i.test(t)) return { ok: false, motivo: 'parla di gravidanza' };
  if (r.studio === 'pozzo' && /yoga\s*trib/i.test(t)) return { ok: false, motivo: 'nomina Yoga Tribù' };
  const prezzi = [...t.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:€|euro)|(?:€)\s*(\d+(?:[.,]\d+)?)/gi)].map((m) => Number((m[1] ?? m[2]).replace(',', '.')));
  if (/€|\beuro\b/i.test(t) && (!r.conversione || !r.prezzoEuro || prezzi.some((p) => p !== r.prezzoEuro))) return { ok: false, motivo: 'scrive un prezzo non previsto' };
  return { ok: true, testo: t };
}

// ---- Accesso al database e a Mistral, separati per poterli provare ----

export type Archivio = {
  ruoloIn(studio: string): Promise<string | null>;
  riserva(studio: string, tipo: 'bozza' | 'messaggio'): Promise<{ id: string } | { errore: string }>;
  chiudi(id: string, tokenIn: number, tokenOut: number): Promise<void>;
  rilascia(id: string): Promise<void>;
};
export type ChiamaMistral = (corpo: Record<string, unknown>) => Promise<{ testo: string; tokenIn: number; tokenOut: number }>;
export class ErroreMistral extends Error {
  stato: number;
  constructor(stato: number) {
    super(`mistral ${stato}`);
    this.stato = stato;
  }
}

export async function gestisciBozza(richiesta: unknown, archivio: Archivio, mistral: ChiamaMistral): Promise<Risposta> {
  const no = (codice: CodiceErrore): Risposta => ({ ok: false, codice, messaggio: FRASI[codice] });
  const c = controllaRichiesta(richiesta);
  if (!c.ok) return no(c.codice);
  const r = c.r;
  const ruolo = await archivio.ruoloIn(r.studio);
  // Contenuti è dei responsabili (Andrea, Glenda): la bozza anche.
  if (ruolo !== 'amministrazione' && ruolo !== 'gestione') return no('non_autorizzato');
  const uso = await archivio.riserva(r.studio, 'bozza');
  if ('errore' in uso) {
    if (uso.errore.includes('limite_persona')) return no('limite_persona');
    if (uso.errore.includes('limite_studio')) return no('limite_studio');
    if (uso.errore.includes('non_autorizzato')) return no('non_autorizzato');
    return no('non_risponde');
  }
  let uscita: { testo: string; tokenIn: number; tokenOut: number };
  try {
    uscita = await mistral({
      model: MODELLO_BOZZE,
      max_tokens: MAX_USCITA,
      temperature: 0.5,
      messages: [{ role: 'system', content: costruisciIstruzioni(r.studio) }, { role: 'user', content: costruisciFatti(r) }],
    });
  } catch (e) {
    // Solo il tipo di errore nei registri, mai le informazioni dell'evento né il testo.
    const stato = e instanceof ErroreMistral ? e.stato : 0;
    console.error('bozza: errore con Mistral', e instanceof Error ? e.name : 'sconosciuto', stato || '');
    await archivio.rilascia(uso.id);
    return no(stato === 429 ? 'servizio_pieno' : 'non_risponde');
  }
  await archivio.chiudi(uso.id, uscita.tokenIn, uscita.tokenOut);
  const verificata = controllaUscita(uscita.testo, r);
  if (!verificata.ok) {
    console.error('bozza: scartata,', verificata.motivo);
    return no('bozza_scartata');
  }
  return { ok: true, testo: verificata.testo };
}


// ---- Modo "evento": capire un messaggio ----

const FRASI_EVENTO: Record<string, string> = {
  non_autorizzato: `Con questo accesso non puoi creare eventi con l'assistente. ${A_MANO}`,
  limite_persona: `Per oggi hai finito i messaggi all'assistente. ${A_MANO}`,
  limite_studio: `Lo studio ha finito i messaggi all'assistente per oggi. ${A_MANO}`,
  non_risponde: `L'assistente adesso non risponde. ${A_MANO}`,
  servizio_pieno: `L'assistente ha finito i messaggi gratuiti per ora. ${A_MANO}`,
  non_capito: FRASI.non_capito,
  dati_personali: FRASI.dati_personali,
  richiesta_non_valida: `Scrivi un messaggio con i dati dell'evento, per esempio: "approfondimento domenica 22 novembre alle 9". ${A_MANO}`,
};
export const MAX_MESSAGGIO = 400;

/** Il messaggio: da 3 a 400 caratteri, senza telefoni né email. */
export function controllaMessaggio(t: unknown): { ok: true; testo: string } | { ok: false; codice: 'richiesta_non_valida' | 'dati_personali' } {
  if (typeof t !== 'string') return { ok: false, codice: 'richiesta_non_valida' };
  const testo = t.replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (testo.length < 3 || testo.length > MAX_MESSAGGIO) return { ok: false, codice: 'richiesta_non_valida' };
  if (contieneDatiPersonali(testo)) return { ok: false, codice: 'dati_personali' };
  return { ok: true, testo };
}

/** La data di oggi in Italia, per dire al modello che giorno è. */
export function oggiRoma(adesso: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(adesso);
}

/** I dati già noti dell'evento che si rimandano al modello: solo campi attesi, ripuliti. */
export function pulisciAttuale(a: unknown): Estratto {
  if (!a || typeof a !== 'object') return {};
  const x = a as Record<string, unknown>;
  const out: Estratto = {};
  for (const k of ['tipo', 'titolo', 'da', 'a', 'ora', 'luogo']) { const v = pulisci(x[k], 120); if (v && !contieneDatiPersonali(v)) out[k] = v; }
  for (const k of ['prezzoEuro', 'prezzoIscritti']) { const v = numeroEntro(x[k], 0, 5000); if (v !== undefined) out[k] = v; }
  { const v = numeroEntro(x.posti, 1, 300); if (v !== undefined) out.posti = v; }
  if (Array.isArray(x.insegnanti)) out.insegnanti = x.insegnanti.map((n) => pulisci(n, 30)).filter((n): n is string => Boolean(n)).slice(0, 4);
  return out;
}

export function istruzioniEvento(studio: string, oggi: string): string {
  return [
    `Sei l'assistente di ${NOMI_STUDI[studio] ?? studio}, uno studio di yoga. Leggi il messaggio di chi gestisce lo studio e ricava i dati di un evento.`,
    `Oggi è ${dataScritta(oggi)} (${oggi}). Ti do anche i dati già noti: aggiornali solo con quello che dice il messaggio, non ripeterli.`,
    'Rispondi SOLO con un oggetto JSON con questi campi (usa null per quello che non è detto, mai inventare):',
    '{"tipo": "workshop" (anche per "approfondimento") | "seminario" | "incontro" | "ritiro" | null,',
    ' "titolo": testo breve se il messaggio dà un titolo o un tema, altrimenti null,',
    ' "data": {"giorno": numero|null, "mese": numero 1-12|null, "anno": numero|null, "giornoSettimana": "lunedì"..."domenica"|null, "relativa": "oggi"|"domani"|"dopodomani"|null},',
    ' "fine": come data, solo per i ritiri o eventi di più giorni, altrimenti null,',
    ' "ora": "H:MM" a 24 ore se detta, altrimenti null,',
    ' "luogo": testo come detto (per esempio "Colico") solo se detto, altrimenti null,',
    ' "prezzoEuro": numero solo se detto, "prezzoIscritti": numero solo se detto un prezzo per chi è già iscritto,',
    ' "insegnanti": [nomi di persone che tengono l\'evento, se detti],',
    ' "posti": numero solo se detto, "ancheAltroStudio": true solo se il messaggio dice di pubblicarlo anche nell\'altro studio, altrimenti null}',
    'Non calcolare le date: scrivi i numeri come sono detti ("domenica 22" diventa giorno 22 e giornoSettimana "domenica"). Niente testo fuori dal JSON.',
  ].join('\n');
}

/** Tiene solo i campi attesi, con tipi semplici: il controllo vero lo fa il codice dell'app. */
export function pulisciEstratto(o: unknown): Estratto | null {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const x = o as Record<string, unknown>;
  const out: Estratto = {};
  for (const k of ['tipo', 'titolo', 'luogo', 'ora']) { const v = pulisci(x[k], 120); if (v) out[k] = v; }
  for (const k of ['prezzoEuro', 'prezzoIscritti']) { const v = numeroEntro(x[k], 0, 5000); if (v !== undefined) out[k] = v; }
  { const v = numeroEntro(x.posti, 1, 300); if (v !== undefined) out.posti = v; }
  for (const k of ['data', 'fine']) {
    const d = x[k];
    if (!d || typeof d !== 'object') continue;
    const y = d as Record<string, unknown>;
    const r: Estratto = {};
    for (const [n, mn, mx] of [['giorno', 1, 31], ['mese', 1, 12], ['anno', 2000, 2100]] as const) { const v = numeroEntro(y[n], mn, mx); if (v !== undefined) r[n] = v; }
    for (const n of ['giornoSettimana', 'relativa']) { const v = pulisci(y[n], 20); if (v) r[n] = v; }
    if (Object.keys(r).length) out[k] = r;
  }
  if (Array.isArray(x.insegnanti)) { const n = x.insegnanti.map((v) => pulisci(v, 30)).filter((v): v is string => Boolean(v)).slice(0, 4); if (n.length) out.insegnanti = n; }
  if (x.ancheAltroStudio === true) out.ancheAltroStudio = true;
  return out;
}

/** Il JSON dalla risposta del modello, anche se arriva dentro un blocco di codice. */
export function leggiJson(t: string): unknown {
  const pulito = t.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(pulito); } catch { /* si prova a ritagliare il primo oggetto */ }
  const a = pulito.indexOf('{');
  const b = pulito.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(pulito.slice(a, b + 1)); } catch { /* niente */ } }
  return null;
}

export async function gestisciEvento(richiesta: unknown, archivio: Archivio, mistral: ChiamaMistral, oggi: string = oggiRoma()): Promise<Risposta> {
  const no = (codice: CodiceErrore): Risposta => ({ ok: false, codice, messaggio: FRASI_EVENTO[codice] ?? FRASI.non_risponde });
  if (!richiesta || typeof richiesta !== 'object') return no('richiesta_non_valida');
  const x = richiesta as Record<string, unknown>;
  if (x.studio !== 'tribu' && x.studio !== 'pozzo') return no('richiesta_non_valida');
  const m = controllaMessaggio(x.messaggio);
  if (!m.ok) return no(m.codice);
  const ruolo = await archivio.ruoloIn(x.studio);
  // Gli eventi li creano solo i responsabili (regola già nel database).
  if (ruolo !== 'amministrazione' && ruolo !== 'gestione') return no('non_autorizzato');
  const uso = await archivio.riserva(x.studio, 'messaggio');
  if ('errore' in uso) {
    if (uso.errore.includes('limite_persona')) return no('limite_persona');
    if (uso.errore.includes('limite_studio')) return no('limite_studio');
    return no(uso.errore.includes('non_autorizzato') ? 'non_autorizzato' : 'non_risponde');
  }
  let uscita: { testo: string; tokenIn: number; tokenOut: number };
  try {
    uscita = await mistral({
      model: MODELLO_BOZZE, max_tokens: 400, temperature: 0, response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: istruzioniEvento(x.studio, oggi) },
        { role: 'user', content: `Dati già noti: ${JSON.stringify(pulisciAttuale(x.attuale))}\nMessaggio: ${m.testo}` },
      ],
    });
  } catch (e) {
    const stato = e instanceof ErroreMistral ? e.stato : 0;
    console.error('assistente: errore con Mistral (evento)', e instanceof Error ? e.name : 'sconosciuto', stato || '');
    await archivio.rilascia(uso.id);
    return no(stato === 429 ? 'servizio_pieno' : 'non_risponde');
  }
  await archivio.chiudi(uso.id, uscita.tokenIn, uscita.tokenOut);
  const dati = pulisciEstratto(leggiJson(uscita.testo));
  if (!dati) { console.error('assistente: risposta non leggibile (evento)'); return no('non_capito'); }
  return { ok: true, dati };
}

/** Smista la richiesta: "evento" capisce un messaggio, tutto il resto è una bozza. */
export async function gestisci(richiesta: unknown, archivio: Archivio, mistral: ChiamaMistral, oggi?: string): Promise<Risposta> {
  const modo = richiesta && typeof richiesta === 'object' ? (richiesta as Record<string, unknown>).modo : undefined;
  return modo === 'evento' ? gestisciEvento(richiesta, archivio, mistral, oggi) : gestisciBozza(richiesta, archivio, mistral);
}

// ---- Collegamento vero: Supabase con il login di chi chiede (mai la chiave di servizio) ----

type DbSupabase = {
  rpc(nome: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }>;
  // deno-lint-ignore no-explicit-any
  from(tabella: string): any;
};

export function archivioSupabase(db: DbSupabase, utenteId: string): Archivio {
  return {
    async ruoloIn(studio) {
      const { data } = await db.from('memberships').select('ruolo').eq('studio_id', studio).eq('user_id', utenteId).maybeSingle();
      return (data?.ruolo as string | undefined) ?? null;
    },
    async riserva(studio, tipo) {
      const { data, error } = await db.rpc('ass_riserva', { p_studio: studio, p_tipo: tipo });
      return error || typeof data !== 'string' ? { errore: error?.message ?? 'errore' } : { id: data };
    },
    async chiudi(id, tokenIn, tokenOut) { await db.rpc('ass_chiudi_uso', { p_id: id, p_in: tokenIn, p_out: tokenOut }); },
    async rilascia(id) { await db.rpc('ass_rilascia', { p_id: id }); },
  };
}

/** La chiamata vera a Mistral: HTTP semplice, nessuna libreria. Fino a 25 secondi di attesa. */
export function mistralVero(chiave: string, fetcher: typeof fetch = fetch): ChiamaMistral {
  return async (corpo) => {
    const risposta = await fetcher(ENDPOINT_MISTRAL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${chiave}` },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(25_000),
    });
    if (!risposta.ok) throw new ErroreMistral(risposta.status);
    const dati = (await risposta.json()) as { choices?: { message?: { content?: unknown } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
    const c = dati.choices?.[0]?.message?.content;
    const testo = typeof c === 'string' ? c : Array.isArray(c) ? c.map((p: { text?: string }) => (typeof p?.text === 'string' ? p.text : '')).join('') : '';
    return { testo, tokenIn: dati.usage?.prompt_tokens ?? 0, tokenOut: dati.usage?.completion_tokens ?? 0 };
  };
}

const INTESTAZIONI = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};
const rispondi = (corpo: unknown, stato = 200) => new Response(JSON.stringify(corpo), { status: stato, headers: INTESTAZIONI });

// Solo dentro Supabase (Deno): nei test questa parte non parte.
// deno-lint-ignore no-explicit-any
const D = (globalThis as any).Deno;
if (D && typeof D.serve === 'function') {
  D.serve(async (req: Request) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: INTESTAZIONI });
    if (req.method !== 'POST') return rispondi({ ok: false, codice: 'richiesta_non_valida', messaggio: FRASI.richiesta_non_valida }, 405);
    try {
      const auth = req.headers.get('Authorization') ?? '';
      const chiave = D.env.get('MISTRAL_API_KEY');
      if (!auth.startsWith('Bearer ') || !chiave) {
        console.error("bozza: manca l'accesso o il segreto MISTRAL_API_KEY");
        return rispondi({ ok: false, codice: 'non_risponde', messaggio: FRASI.non_risponde });
      }
      // @ts-ignore: l'indirizzo "npm:" lo capisce solo Supabase (Deno), non il controllo dei tipi dell'app
      const { createClient } = await import('npm:@supabase/supabase-js@2');
      // Il database si interroga con il login della persona: valgono le regole di accesso, non c'è nessuna chiave di servizio.
      const db = createClient(D.env.get('SUPABASE_URL'), D.env.get('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
      const { data: u } = await db.auth.getUser(auth.slice(7));
      if (!u.user) return rispondi({ ok: false, codice: 'non_autorizzato', messaggio: FRASI.non_autorizzato });
      const corpo = await req.json().catch(() => null);
      return rispondi(await gestisci(corpo, archivioSupabase(db as unknown as DbSupabase, u.user.id), mistralVero(chiave)));
    } catch (e) {
      console.error('bozza: errore', e instanceof Error ? e.name : 'sconosciuto');
      return rispondi({ ok: false, codice: 'non_risponde', messaggio: FRASI.non_risponde });
    }
  });
}
