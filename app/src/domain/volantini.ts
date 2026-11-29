// Generatore dei volantini: riempie i template di contenuti/template con i testi e la foto scelti.
// Funzioni pure, portate dal prototipo (ctCostruisci, ctMeta, ctDaEvento, ctCarHtml). I template si passano da fuori.
// Regole: sezione "Contenuti" di .claude/skills/app-fatta-bene/riferimenti/design-e-componenti.md e contenuti/DESIGN-SYSTEM.md.
import type { Evento } from './eventi.ts';

export type Templates = Record<string, string>;
export type Formato = 'post' | 'storia' | 'a4';
export type Dati = Record<string, string | number | undefined>;

export const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

export const TIPI: readonly (readonly [string, string])[] = [
  ['approfondimento', 'Approfondimento'], ['lezione-speciale', 'Lezione speciale'], ['conferenza', 'Conferenza'], ['incontro', 'Incontro'], ['seminario', 'Seminario'],
  ['ritiro', 'Ritiro'], ['salute-femminile', 'Salute Femminile'], ['corso', 'Corso'], ['carosello', 'Carosello di foto'], ['avviso-a4', 'Avviso A4 da stampare'],
  ['richiamo', 'Promemoria'], ['posti', 'Ultimi posti'], ['completo', 'Al completo'], ['grazie', "Dopo l'evento"], ['oggi', 'Storia dal vivo'], ['teaser', 'Teaser'], ['evidenza', 'Copertina in evidenza'],
];
/** I modelli che non sono un tipo di evento: servono ai passi del planner (richiami, ultimi posti, grazie...). */
export const TIPI_DI_PASSO: readonly string[] = ['richiamo', 'posti', 'completo', 'grazie', 'oggi', 'teaser', 'evidenza'];
export const DIMENSIONI: Record<Formato, [number, number]> = { post: [1080, 1350], storia: [1080, 1920], a4: [1240, 1754] };
export const NOME_FORMATO: Record<Formato, string> = { post: 'Post 4:5', storia: 'Storia 9:16', a4: 'Foglio A4' };
const MIN_TITOLO: Record<Formato, number> = { post: 60, storia: 76, a4: 52 };

// Luminosità: da 0 (foto chiara) a 100 (foto scura). Il centro è il valore di prima ("media"). Coppie [velo, fine del gradiente].
type Scala = { min: [number, number]; media: [number, number]; max: [number, number] };
export const LUM: Scala = { min: [0, .94], media: [.24, .96], max: [.55, .98] };
const LUM_CAROSELLO: Scala = { min: [0, .84], media: [.14, .90], max: [.40, .95] };
const LUM_CAROSELLO_CTA: Scala = { min: [0, .86], media: [.16, .92], max: [.42, .96] };
const PRESET: Record<string, number> = { chiara: 20, media: 50, scura: 75 };

export function lumN(v: unknown): number {
  if (typeof v === 'number') return Math.max(0, Math.min(100, v));
  return typeof v === 'string' && v in PRESET ? PRESET[v] : 50;
}

export function lum(v: unknown, t: Scala): [string, string] {
  const s = lumN(v);
  const [a, b, u] = s < 50 ? [t.min, t.media, s / 50] as const : [t.media, t.max, (s - 50) / 50] as const;
  return [0, 1].map((i) => (a[i] + (b[i] - a[i]) * u).toFixed(3)) as [string, string];
}

const SISTEMA = ['VELO', 'GRAD_FINE', 'FOTO'];

export const TELEFONI: readonly (readonly [string, string])[] = [
  ['328 767 5966', 'Yoga Tribù'], ['347 109 8694', 'Salute Femminile (Sara)'], ['320 615 4453', 'Seminari con Ekta Ghale'], ['348 392 0767', "Pozzo dell'Eternità"],
];
export const INDIRIZZI: Record<'tribu' | 'pozzo', string> = {
  tribu: 'Studio Yoga Tribù · Via Giuseppe Mazzini 1, San Giuseppe di Cassola (VI)',
  pozzo: "Studio Pozzo dell'Eternità · Via Pontile 10, Colico (LC)",
};

type Info = [label: string, segnaposto: string, tipo: 'riga' | 'area2' | 'area3'];
const INFO: Record<string, Info> = {
  TITOLO: ['Titolo', 'Ritrovare spazio\ncon le torsioni.', 'area2'], CHI: ['Insegnante', 'con Glenda e Mattia', 'riga'], TESTO: ['Descrizione', 'Una mattinata dedicata alle torsioni...', 'area3'],
  DATA: ['Data', '18 ottobre', 'riga'], ORARIO: ['Orario', '9:00 – 11:30', 'riga'], QUOTA: ['Quota', '10€', 'riga'], OCCHIELLO: ['Sopra il titolo', 'Costiera Amalfitana', 'riga'],
  QUANDO: ['Quanto manca', 'Fra 3 giorni', 'riga'], POSTI: ['Posti liberi', '4', 'riga'], POSTI_TESTO: ['Sotto il numero', 'posti ancora liberi', 'riga'], PROSSIMO: ['Il prossimo appuntamento', '22 novembre', 'riga'],
  DATE: ['Date', '5-9 giugno', 'riga'], PERIODO: ['Periodo', '28-30 agosto 2026', 'riga'], SOTTOTITOLO: ['Sottotitolo', 'In vigore da settembre 2026', 'riga'],
  PARAGRAFO: ['Testo introduttivo', 'Testo di apertura del foglio', 'area3'], SEZIONE: ['Titolo della sezione', 'Quote', 'riga'], GIORNO: ['Giorno', 'Venerdì 28', 'riga'],
  MOMENTO: ['Momento', 'sera', 'riga'], SESS_ORARIO: ['Orario', '18:00 - 20:00', 'riga'], TITOLO_RIGA: ['Titolo', 'Lezione singola', 'riga'], DETTAGLIO: ['Dettaglio', 'Senza abbonamento', 'riga'], PREZZO: ['Prezzo', '15€', 'riga'],
};

export type Campo = { slot: string; label: string; ph: string; tipo: 'riga' | 'area2' | 'area3' };
export type GruppoCampi = { gruppo: string; campi: Campo[] };

export const esc = (t: unknown): string => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unesc = (t: string): string => t.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const segni = (s: string): string[] => [...new Set([...s.matchAll(/\{\{([A-Z0-9_]+)\}\}/g)].map((m) => m[1]))];
const campo = (slot: string, chiave: string): Campo => { const [label, ph, tipo] = INFO[chiave] ?? [chiave, '', 'riga']; return { slot, label, ph, tipo }; };

function descrittori(lista: string[]): (Campo | GruppoCampi)[] {
  const out: (Campo | GruppoCampi)[] = [];
  const visti = new Set<string>();
  for (const sl of lista) {
    if (SISTEMA.includes(sl)) continue;
    let m: RegExpMatchArray | null;
    if ((m = sl.match(/^(GIORNO|MOMENTO|ORARIO)_(\d+)$/))) {
      const n = m[2];
      if (visti.has(`s${n}`)) continue;
      visti.add(`s${n}`);
      out.push({ gruppo: `Sessione ${n}`, campi: [campo(`GIORNO_${n}`, 'GIORNO'), campo(`MOMENTO_${n}`, 'MOMENTO'), campo(`ORARIO_${n}`, 'SESS_ORARIO')] });
    } else if ((m = sl.match(/^RIGA_(\d+)_(TITOLO|DETTAGLIO|PREZZO)$/))) {
      const n = m[1];
      if (visti.has(`r${n}`)) continue;
      visti.add(`r${n}`);
      out.push({ gruppo: `Riga ${n}`, campi: [campo(`RIGA_${n}_TITOLO`, 'TITOLO_RIGA'), campo(`RIGA_${n}_DETTAGLIO`, 'DETTAGLIO'), campo(`RIGA_${n}_PREZZO`, 'PREZZO')] });
    } else if ((m = sl.match(/^PUNTO_(\d+)$/))) out.push({ slot: sl, label: `Punto ${m[1]}`, ph: 'Frase breve', tipo: 'riga' });
    else if ((m = sl.match(/^DATA_(\d+)$/))) out.push({ slot: sl, label: `Data ${m[1]}`, ph: '5 settembre', tipo: 'riga' });
    else out.push(campo(sl, sl));
  }
  return out;
}

export const tpl = (t: Templates, tipo: string, fmt: string): string | undefined => (tipo === 'avviso-a4' ? t['a4-avviso'] : t[`${fmt}-${tipo}`]);
export const eSociale = (tipo: string): boolean => tipo !== 'avviso-a4' && tipo !== 'carosello';

export type Meta = { formati: Formato[]; campi: (Campo | GruppoCampi)[]; etichetta: string; cta: string; luogo: string; telefono: string; firma: string };

/** Cosa c'è da compilare in un tipo di volantino, e quali sono le parti fisse (quelle già scritte nel template). */
export function meta(t: Templates, tipo: string): Meta {
  const formati: Formato[] = tipo === 'avviso-a4' ? ['a4'] : (['post', 'storia'] as Formato[]).filter((f) => tpl(t, tipo, f));
  const s = tpl(t, tipo, formati[0] ?? 'post') ?? '';
  const prendi = (rx: RegExp) => { const m = s.match(rx); return m ? unesc(m[1]) : ''; };
  return {
    formati: formati.length ? formati : ['post'], campi: descrittori(segni(s)),
    etichetta: prendi(/<div class="(?:etichetta|kicker)">([^<]*)<\/div>/), cta: prendi(/<span class="cta">([^<]*)<\/span>/), luogo: prendi(/<div class="addr">([^<]*)<\/div>/),
    telefono: prendi(/&nbsp;·&nbsp; ([^<]*)<\/div>/), firma: prendi(/<div class="firma">([^<]*)<\/div>/),
  };
}

function inHtml(slot: string, v: string): string {
  const x = esc(v).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  return slot === 'TITOLO' ? x.trim().replace(/\s*\n\s*/g, '<br>') : x.replace(/\s*\n\s*/g, ' ');
}

/**
 * Riduce il titolo finché il testo entra nel volantino, poi dice com'è andata (OK oppure OVERFLOW).
 * Lo esegue l'app sul documento dell'anteprima: dentro il volantino non c'è nessuno script (l'anteprima è in un riquadro protetto che non esegue codice).
 */
export function adattaTitolo(doc: Document, min: number): 'OK' | 'OVERFLOW' {
  const vista = doc.defaultView;
  const wrap = doc.querySelector('.wrap') as HTMLElement | null, h1 = doc.querySelector('h1') as HTMLElement | null;
  const top = doc.querySelector('.top') as HTMLElement | null, bottom = doc.querySelector('.bottom') as HTMLElement | null;
  if (!vista || !wrap || !h1) return 'OK';
  const social = Boolean(bottom && top);
  const troppo = () => {
    const gap = social && bottom && top ? bottom.getBoundingClientRect().top - top.getBoundingClientRect().bottom : 999;
    return wrap.scrollHeight > wrap.clientHeight + 1 || gap < 40;
  };
  const dimensione = () => parseFloat(vista.getComputedStyle(h1).fontSize);
  const righe = () => h1.getBoundingClientRect().height / (dimensione() * 1.03) > 3.2;
  let fs = dimensione();
  if (social) while ((troppo() || righe()) && fs > min) { fs -= 2; h1.style.fontSize = `${fs}px`; }
  const esito = troppo() ? 'OVERFLOW' : 'OK';
  doc.documentElement.setAttribute('data-esito', esito);
  return esito;
}

export class ErroreVolantino extends Error {}

/** Il volantino finito (html) e gli avvisi da mostrare. In anteprima i campi mancanti hanno un valore di prova; esportando mancano = errore. */
export function costruisci(t: Templates, tipo: string, fmt: Formato, d: Dati, anteprima: boolean): { html: string; avvisi: string[]; minTitolo: number } {
  const avvisi: string[] = [];
  const social = tipo !== 'avviso-a4';
  const m = meta(t, tipo);
  let s = tpl(t, tipo, fmt);
  if (!s) throw new ErroreVolantino('Template mancante.');
  const vals: Record<string, string> = {};
  for (const [k, v] of Object.entries(d)) if (typeof v === 'string') vals[k] = v.trim().replace(/—/g, '–');
  if (Object.values(d).some((v) => typeof v === 'string' && v.includes('—'))) avvisi.push('Ho sostituito il trattino lungo con un trattino corto.');
  if (!vals.TITOLO) { if (anteprima) vals.TITOLO = 'Titolo del volantino'; else throw new ErroreVolantino('Manca il titolo.'); }
  if (social) {
    const foto = vals.FOTO || (anteprima ? '/images/studio.webp' : '');
    if (!foto) throw new ErroreVolantino('Scegli una foto.');
    const [velo, fine] = lum(d.LUMINOSITA, LUM);
    const x = parseInt(String(d.FOTO_X ?? 50), 10), y = parseInt(String(d.FOTO_Y ?? 40), 10);
    s = s.replace(/object-position:[^;}]*/, `object-position:${x}% ${y}%`).replace(/\{\{VELO\}\}/g, velo).replace(/\{\{GRAD_FINE\}\}/g, fine).replace('{{FOTO}}', () => foto);
  }
  const sost = (vecchio: string, nuovo: string | undefined, prima: string, dopo: string) => {
    if (nuovo && nuovo !== vecchio) s = (s as string).replace(prima + esc(vecchio) + dopo, () => prima + esc(nuovo) + dopo);
  };
  sost(m.etichetta, vals.ETICHETTA, `<div class="${social ? 'etichetta' : 'kicker'}">`, '</div>');
  sost(m.cta, vals.CTA, '<span class="cta">', '</span>');
  sost(m.luogo, vals.LUOGO, '<div class="addr">', '</div>');
  sost(m.telefono, vals.TELEFONO, '&nbsp;·&nbsp; ', '</div>');
  sost(m.firma, vals.FIRMA, '<div class="firma">', '</div>');
  for (let n = 1; n < 10; n++) if (!vals[`MOMENTO_${n}`]) s = s.replace(` · {{MOMENTO_${n}}}`, '');
  // le righe che hanno solo segni vuoti spariscono dal volantino
  s = s.split('\n').filter((riga) => {
    const usati = [...riga.matchAll(/\{\{([A-Z0-9_]+)\}\}/g)].map((x) => x[1]).filter((x) => !SISTEMA.includes(x));
    return !(usati.length && usati.every((x) => !vals[x]));
  }).join('\n');
  for (const k of segni(s)) s = s.split(`{{${k}}}`).join(inHtml(k, vals[k] ?? ''));
  s = s.replace(/<ul>\s*<\/ul>/g, '').replace(/<div class="(?:dates|meta)">\s*<\/div>/g, '').replace(/<div class="sched">\s*<\/div>/g, '');
  if (/\{\{[A-Z0-9_]+\}\}/.test(s)) throw new ErroreVolantino('Restano dei campi non compilati nel template.');
  return { html: s, avvisi, minTitolo: MIN_TITOLO[fmt] };
}

export function slug(t: string | undefined): string {
  return (t ?? '').replace(/<[^>]+>/g, ' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'volantino';
}

// ---- Dagli eventi dell'app ai campi del volantino ----

const TIPO_DA_EVENTO: Record<string, string> = { workshop: 'approfondimento', incontro: 'incontro', seminario: 'seminario', ritiro: 'ritiro', percorso: 'salute-femminile' };
const KICKER_DA_EVENTO: Record<string, string> = { workshop: 'Approfondimento', incontro: 'Incontro', seminario: 'Seminario', ritiro: 'Ritiro', percorso: 'Salute femminile' };

const dataDi = (iso: string) => { const [a, m, g] = iso.split('-').map(Number); return { a, m: m - 1, g }; };

function periodo(e: Pick<Evento, 'da' | 'a'>): string {
  const a = dataDi(e.da);
  if (!e.a || e.a === e.da) return `${a.g} ${MESI[a.m]}`;
  const b = dataDi(e.a);
  return a.m === b.m ? `${a.g}-${b.g} ${MESI[b.m]}` : `${a.g} ${MESI[a.m]} - ${b.g} ${MESI[b.m]}`;
}

/** Le date per la copertina di un carosello, con l'anno: "29 maggio - 3 giugno 2027" oppure "10-14 maggio 2027". */
export function quandoCarosello(da: string, a: string | null): string {
  const x = dataDi(da);
  if (!a || a === da) return `${x.g} ${MESI[x.m]} ${x.a}`;
  const y = dataDi(a);
  return x.m === y.m ? `${x.g}-${y.g} ${MESI[y.m]} ${y.a}` : `${x.g} ${MESI[x.m]} - ${y.g} ${MESI[y.m]} ${y.a}`;
}

/** Tipo di volantino e campi precompilati da un evento. La foto, luminosità e inquadratura si tengono quelle già scelte. */
export function daEvento(e: Evento, attuali: Dati): { tipo: string; d: Dati } {
  const dt = dataDi(e.da);
  const ora = (e.ora ?? '').match(/(\d{1,2}):(\d{2})/);
  const prezzo = e.prezzoCent && !e.suRichiesta ? `${e.prezzoCent / 100}€` : '';
  const d: Dati = {
    LUMINOSITA: attuali.LUMINOSITA, FOTO_X: attuali.FOTO_X, FOTO_Y: attuali.FOTO_Y,
    TITOLO: e.titolo, CHI: e.insegnanti.length ? `con ${e.insegnanti.join(' e ')}` : '', TESTO: e.descrizione ?? '', QUOTA: prezzo,
    DATA: `${dt.g} ${MESI[dt.m]}`, ORARIO: ora ? `${ora[1]}:${ora[2]}` : '', PERIODO: periodo(e) + (e.tipo === 'seminario' ? ` ${dt.a}` : ''), DATE: periodo(e), OCCHIELLO: e.luogo.split(' · ').pop() ?? '',
    FOTO: e.tipo === 'ritiro' && /Marocco/.test(e.titolo) ? '/images/marocco/hero_marocco.webp' : e.tipo === 'seminario' ? '/images/seminari/rachele-di-fino-hero.webp' : '/images/studio.webp',
  };
  if (/Pozzo/.test(e.luogo)) d.LUOGO = INDIRIZZI.pozzo;
  return { tipo: TIPO_DA_EVENTO[e.tipo] ?? 'approfondimento', d };
}

// ---- Carosello di recap ----

export type PersonaCarosello = { foto: string; nome: string };
/** `persone`: due card affiancate e un po' oblique (per esempio i due insegnanti) sopra la foto della slide. */
export type SlideCarosello = { foto: string; x: number; y: number; occhiello?: string; titolo?: string; testo?: string; persone?: PersonaCarosello[] };
export type Carosello = {
  kicker: string; titolo: string; sub: string; lum: number; sel: number; luogo: 'tribu' | 'pozzo';
  /** Copertina: la riga sopra il titolo (per esempio il posto) e quella sotto (le date). */
  sopra?: string; quando?: string;
  slides: SlideCarosello[]; cta: { on: boolean; occhiello?: string; titolo: string; testo: string; bottone: string; foto: string; x: number; y: number };
};
export type SlideFinale = SlideCarosello & { tipo: 'cover' | 'interna' | 'cta' };
export const MAX_SLIDE = 10;

export function nuovoCarosello(luogo: 'tribu' | 'pozzo'): Carosello {
  return {
    kicker: 'Approfondimento', titolo: 'Allineare\nla colonna.', sub: 'Una mattinata con Glenda e Mattia', lum: 50, sel: 0, luogo,
    slides: [{ foto: '/images/studio.webp', x: 50, y: 40 }, { foto: '/images/tappetino.webp', x: 50, y: 50, titolo: '', testo: '' }, { foto: '/images/props.webp', x: 50, y: 50, titolo: '', testo: '' }],
    cta: { on: false, titolo: 'La prossima volta\nci sei anche tu?', testo: 'Scrivici e ti raccontiamo quando sarà\nil prossimo appuntamento.', bottone: 'Scrivici su WhatsApp', foto: '/images/studio.webp', x: 50, y: 42 },
  };
}

export function slideCarosello(k: Carosello): SlideFinale[] {
  const out: SlideFinale[] = k.slides.map((sl, i) => ({ tipo: i === 0 ? 'cover' : 'interna', ...sl }));
  if (k.cta.on) out.push({ tipo: 'cta', foto: k.cta.foto, x: k.cta.x, y: k.cta.y });
  return out;
}

/** Copertina e luogo del carosello presi da un evento. */
export function caroselloDaEvento(k: Carosello, evento: Evento): Carosello {
  return { ...k, kicker: KICKER_DA_EVENTO[evento.tipo] ?? 'Evento', titolo: evento.titolo, sub: evento.insegnanti.length ? `Con ${evento.insegnanti.join(' e ')}` : '', luogo: /Pozzo/.test(evento.luogo) ? 'pozzo' : 'tribu' };
}

/**
 * Il testo di una slide interna. Righe normali: paragrafo. Righe che cominciano con "- ": elenco con i pallini.
 * Righe con "Sabato | 9:00 – 12:00": programma, con l'orario a destra. **Così** è grassetto.
 */
export function corpoTesto(testo: string): string {
  const righe = testo.split('\n').map((x) => x.trim()).filter(Boolean);
  if (!righe.length) return '';
  const inl = (x: string) => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const blocchi: { t: 'p' | 'ul' | 'rr'; r: string[] }[] = [];
  for (const x of righe) {
    const t = x.startsWith('- ') ? 'ul' : x.includes(' | ') ? 'rr' : 'p';
    const ultimo = blocchi[blocchi.length - 1];
    if (ultimo && ultimo.t === t) ultimo.r.push(x); else blocchi.push({ t, r: [x] });
  }
  return blocchi.map((b) => {
    if (b.t === 'ul') return `<ul class="punti">${b.r.map((x) => `<li>${inl(x.slice(2))}</li>`).join('')}</ul>`;
    if (b.t === 'rr') return `<div class="righe">${b.r.map((x) => { const [g, ...o] = x.split(' | '); return `<div class="riga"><span class="g">${inl(g)}</span><span class="o">${inl(o.join(' | '))}</span></div>`; }).join('')}</div>`;
    return `<p class="testo">${b.r.map(inl).join('<br>')}</p>`;
  }).join('');
}

/** Le due card delle persone (insegnanti): foto con il nome sotto, un po' oblique. */
export function personeHtml(persone?: PersonaCarosello[]): string {
  const [a, b] = (persone ?? []).filter((x) => x.foto).slice(0, 2);
  if (!a) return '';
  const card = (x: PersonaCarosello, c: string) => `<div class="p ${c}"><img src="${esc(x.foto)}"><span>${esc(x.nome.trim())}</span></div>`;
  return `<div class="persone">${card(a, 'a')}${b ? card(b, 'b') : ''}</div>`;
}

/** Gli insegnanti che hanno una foto tra le foto del sito. */
export const FOTO_INSEGNANTI: Record<string, string> = { Glenda: '/images/insegnanti/glenda.webp', Mattia: '/images/insegnanti/mattia.webp', Sara: '/images/insegnanti/sara.webp', Giorgia: '/images/insegnanti/giorgia.webp', Daniela: '/images/insegnanti/daniela.webp', Victor: '/images/insegnanti/victor.webp' };
/** Da "Glenda e Mattia" le due card con foto e nome. Se non ce ne sono almeno due con la foto, niente. */
export function personeDaInsegnanti(con: string | null | undefined): PersonaCarosello[] {
  const nomi = (con ?? '').split(/\s*(?:,| e )\s*/).map((x) => x.trim()).filter((x) => FOTO_INSEGNANTI[x]);
  return nomi.length >= 2 ? nomi.slice(0, 2).map((nome) => ({ foto: FOTO_INSEGNANTI[nome], nome })) : [];
}

export function caroselloHtml(t: Templates, k: Carosello, i: number): string {
  const sl = slideCarosello(k)[i];
  if (!sl) throw new ErroreVolantino('Aggiungi almeno una foto.');
  const logo = '<img src="/logo/logo-completo-bianco.svg">';
  const br = (x: string) => esc(x.trim()).replace(/\s*\n\s*/g, '<br>');
  const [velo, fine] = lum(k.lum, sl.tipo === 'cta' ? LUM_CAROSELLO_CTA : LUM_CAROSELLO);
  const titolo = (sl.titolo ?? '').trim(), testo = (sl.testo ?? '').trim();
  const corpo = sl.tipo === 'cover'
    ? `<div class="cover"><div class="marchio">${logo}<div class="kicker">${esc(k.kicker.trim())}</div></div><div class="centro">${(k.sopra ?? '').trim() ? `<div class="luogo">${esc((k.sopra ?? '').trim())}</div>` : ''}<h1>${br(k.titolo || 'Titolo')}</h1>${k.sub.trim() ? `<div class="sub">${esc(k.sub.trim())}</div>` : ''}${(k.quando ?? '').trim() ? `<div class="quando">${esc((k.quando ?? '').trim())}</div>` : ''}</div></div>`
    : sl.tipo === 'interna'
      ? `<div class="top">${logo}</div>${personeHtml(sl.persone)}${titolo || testo || (sl.occhiello ?? '').trim() ? `<div class="bottom">${(sl.occhiello ?? '').trim() ? `<div class="occhiello">${esc((sl.occhiello ?? '').trim())}</div>` : ''}${titolo ? `<h1>${br(titolo)}</h1>` : ''}${corpoTesto(testo)}</div>` : ''}`
      : `<div class="top">${logo}</div><div class="bottom">${(k.cta.occhiello ?? '').trim() ? `<div class="occhiello">${esc((k.cta.occhiello ?? '').trim())}</div>` : ''}<h1>${br(k.cta.titolo)}</h1>${k.cta.testo.trim() ? `<p class="testo">${br(k.cta.testo)}</p>` : ''}<div><span class="cta">${esc(k.cta.bottone.trim())}</span></div><div class="addr">${esc(INDIRIZZI[k.luogo])}</div><div class="site">YOGATRIBU.IT &nbsp;·&nbsp; 328 767 5966</div></div>`;
  const base = t['carosello-recap'];
  if (!base) throw new ErroreVolantino('Template mancante.');
  return base.replace('{{OBJPOS}}', `${sl.x}% ${sl.y}%`).replace('{{VELO}}', velo).replace('{{GRAD_FINE}}', fine).replace('{{FOTO}}', () => sl.foto).replace('{{CORPO}}', () => corpo);
}

/** Il nome di una slide nei pulsanti: Copertina, numero, Chiusura. */
export const nomeSlide = (x: SlideFinale, i: number): string => (x.tipo === 'cover' ? 'Copertina' : x.tipo === 'cta' ? 'Chiusura' : String(i + 1));


// ---- Modelli di carosello per i passi del planner ----
// Ogni slide ha la stessa forma dei caroselli fatti a mano (per esempio quello del Marocco): una riga piccola sopra ("Il luogo"),
// un titolo che dice una cosa sola e un paragrafo che spiega. Titoli e righe sono già impostati, i paragrafi si scrivono a mano
// (o si prendono dal sito) perché sono la parte che rende il carosello bello.

export type ModelloCarosello = 'annuncio' | 'ritiro-posto' | 'ritiro-giornate' | 'ritiro-gruppo' | 'tema' | 'passo-passo' | 'recap';
export type DatiCarosello = { titolo: string; luogo?: string | null; con?: string | null; date?: string | null; quando?: string | null; kicker: string; persone?: PersonaCarosello[] };
type SlideModello = { occhiello: string; titolo: string; testo: string; persone?: PersonaCarosello[] };
type Schema = {
  sub: (d: DatiCarosello) => string; slide: (d: DatiCarosello) => SlideModello[]; chiusura?: SlideModello;
  /** La copertina dice di cosa parla questo carosello ("Una giornata tipo."), con il titolo dell'evento sotto. Senza, la copertina porta il titolo dell'evento. */
  copertina?: (d: DatiCarosello) => { titolo: string; sub: string };
};
const PRENOTA: SlideModello = { occhiello: 'Prenota', titolo: 'Ti aspettiamo.', testo: 'Scrivici per tutte le informazioni e per prenotare il tuo posto.' };
const vuota = (n: number): SlideModello[] => Array.from({ length: n }, () => ({ occhiello: '', titolo: '', testo: '' }));
const SCHEMI: Record<ModelloCarosello, Schema> = {
  annuncio: {
    sub: (d) => (d.con ? `con ${d.con}` : ''),
    slide: () => [{ occhiello: 'Il luogo', titolo: 'Dove andiamo.', testo: '' }, { occhiello: 'La pratica', titolo: 'Si pratica insieme.', testo: '' }, { occhiello: 'Il soggiorno', titolo: 'Dove si dorme e si mangia.', testo: '' }],
    chiusura: PRENOTA,
  },
  'ritiro-posto': {
    sub: (d) => (d.con ? `con ${d.con}` : ''), copertina: (d) => ({ titolo: 'Il posto.', sub: d.titolo }),
    slide: () => [{ occhiello: 'Il luogo', titolo: 'Il posto.', testo: '' }, { occhiello: 'Il soggiorno', titolo: 'Dove si dorme e si mangia.', testo: '' }, { occhiello: 'La pratica', titolo: 'Dove si pratica.', testo: '' }],
    chiusura: PRENOTA,
  },
  'ritiro-giornate': {
    sub: (d) => (d.con ? `con ${d.con}` : ''), copertina: (d) => ({ titolo: 'Una giornata\ntipo.', sub: d.titolo }),
    // un momento della giornata per ogni slide, dalla colazione alla cena
    slide: () => [
      { occhiello: 'Al mattino', titolo: 'La colazione.', testo: '' }, { occhiello: 'La pratica', titolo: 'Si pratica la mattina.', testo: '' }, { occhiello: 'A metà giornata', titolo: 'Il brunch.', testo: '' },
      { occhiello: 'Il pomeriggio', titolo: 'Tempo libero.', testo: '' }, { occhiello: 'La sera', titolo: 'La cena.', testo: '' },
    ],
    chiusura: PRENOTA,
  },
  'ritiro-gruppo': {
    sub: (d) => (d.con ? `con ${d.con}` : ''), copertina: (d) => ({ titolo: 'Con chi\nsi parte.', sub: d.titolo }),
    slide: (d) => [{ occhiello: 'Chi guida la pratica', titolo: d.con ? `${d.con}.` : 'Gli insegnanti.', testo: '', ...(d.persone?.length ? { persone: d.persone } : {}) }, { occhiello: 'Il gruppo', titolo: 'Si parte insieme.', testo: '' }],
    chiusura: PRENOTA,
  },
  tema: { sub: () => '', slide: () => vuota(3) },
  'passo-passo': {
    sub: () => 'Come funziona e cosa aspettarsi',
    slide: () => [{ occhiello: 'Prima di entrare', titolo: 'Come si arriva.', testo: '' }, { occhiello: 'La lezione', titolo: 'Cosa succede.', testo: '' }, { occhiello: 'Dopo', titolo: 'Come si sta.', testo: '' }],
    chiusura: { occhiello: 'La prima volta', titolo: 'Vieni a provare?', testo: 'Scrivici e ti diciamo come iniziare.' },
  },
  recap: { sub: (d) => (d.con ? `con ${d.con}` : ''), slide: () => vuota(3) },
};

/** Un carosello già impostato per un passo del planner: copertina con luogo, titolo, insegnanti e date, e le slide con le righe e i titoli giusti. Le foto e i paragrafi si completano a mano. */
export function caroselloModello(modello: ModelloCarosello, d: DatiCarosello, luogo: 'tribu' | 'pozzo', base: Carosello, pool: readonly string[] = []): Carosello {
  const m = SCHEMI[modello];
  const foto0 = base.slides[0]?.foto ?? '/images/studio.webp';
  const chiusura = m.chiusura;
  // Una foto diversa per ogni slide, se ce ne sono abbastanza: copertina, slide interne, chiusura (mai due foto uguali in un carosello).
  const fotoDi = (i: number) => pool[i] ?? foto0;
  return {
    ...base, kicker: d.kicker, ...(m.copertina ? m.copertina(d) : { titolo: d.titolo, sub: m.sub(d) }), luogo, sel: 0, sopra: d.luogo ?? '', quando: d.quando ?? d.date ?? '',
    slides: [{ foto: fotoDi(0), x: 50, y: 40 }, ...m.slide(d).map((s, i) => ({ foto: fotoDi(i + 1), x: 50, y: 50, occhiello: s.occhiello, titolo: s.titolo, testo: s.testo, ...(s.persone ? { persone: s.persone } : {}) }))],
    cta: { ...base.cta, foto: fotoDi(m.slide(d).length + 1), on: Boolean(chiusura), ...(chiusura ? { occhiello: chiusura.occhiello, titolo: chiusura.titolo, testo: chiusura.testo } : {}) },
  };
}

/**
 * Regola: mai due foto uguali in un carosello (copertina e chiusura comprese).
 * Dà le foto ripetute con i numeri delle slide dove compaiono (la prima slide è la 1).
 */
export function fotoRipetute(k: Carosello): { foto: string; slide: number[] }[] {
  const viste = new Map<string, number[]>();
  slideCarosello(k).forEach((x, i) => viste.set(x.foto, [...(viste.get(x.foto) ?? []), i + 1]));
  return [...viste].filter(([, n]) => n.length > 1).map(([foto, slide]) => ({ foto, slide }));
}

/** Le foto del sito che parlano di un evento (stessa cartella del luogo: marocco, pantelleria, costiera amalfitana), in ordine. */
export function fotoPerEvento(titolo: string, luogo: string | null | undefined, foto: readonly string[]): string[] {
  const t = `${titolo} ${luogo ?? ''}`.toLowerCase();
  const cartella = /marocco|marrakech|marrakesh/.test(t) ? 'marocco' : /pantelleria/.test(t) ? 'pantelleria' : /costiera|amalfi|positano/.test(t) ? 'costiera_amalfitana' : '';
  return cartella ? foto.filter((f) => f.includes(`/${cartella}/`) && !/-thumb\./.test(f)).sort((a, b) => Number(/hero/.test(b)) - Number(/hero/.test(a))) : [];
}
