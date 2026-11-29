// Planner dei contenuti: da ogni evento nascono i post da pubblicare, e il piano li mette nei giorni giusti.
// Port del prototipo (plRighe, plPiano, plDidascalia in src/pages/app-demo.astro). Funzioni pure; date "AAAA-MM-GG".
// Per ora non ci sono "Tema del mese" e "Cambio stagione": dipendono dal Ciclo, che non è ancora nell'app vera.

import { aggiungiGiorni, giornoDellaSettimana } from './date.ts';

export type TipoPlanner = 'ritiro' | 'seminario' | 'corso' | 'approfondimento' | 'salute' | 'percorso' | 'conferenza' | 'lezione' | 'incontro' | 'avviso' | 'serie';
export type FasePlanner = 'annuncio' | 'promemoria' | 'countdown' | 'giorno' | 'recap' | 'rubrica' | 'completo';
// Yoga Tribù e il Pozzo non fanno Reel: nel feed solo caroselli e post.
// "messaggio" è l'avviso alla Tribù (lo manda una persona dello studio), "evidenza" è togliere la storia di annuncio dalle storie in evidenza.
export type FormatoPlanner = 'carosello' | 'post' | 'storie' | 'a4' | 'messaggio' | 'evidenza';
export type StatoPost = 'proposto' | 'confermato' | 'creato' | 'pubblicato' | 'annullato';

/**
 * Un passo del piano di un evento. `o` sono i giorni rispetto alla data dell'evento (negativi prima, positivi dopo la fine).
 * `rif: 'scadenza'` conta dalla scadenza dell'iscrizione (o dell'early bird) invece che dalla data dell'evento: se la scadenza non c'è, il passo non c'è.
 * `pochi`: solo se i posti liberi sono al massimo il 30% (mai "ultimi posti" con i posti liberi).
 * `salta`: se il momento è già passato non si recupera (le tappe larghe dei ritiri).
 * `dopo`: [indice del passo, giorni] cioè non prima di quel passo (la Tribù prima, Instagram dopo).
 * `evid`: la storia di annuncio resta nelle storie in evidenza di quella raccolta.
 */
export type Passo = { f: FasePlanner; o: number; m: FormatoPlanner; t: string; d?: number; x?: boolean; rif?: 'scadenza'; pochi?: boolean; salta?: boolean; dopo?: [number, number]; evid?: boolean };
const P = (f: FasePlanner, o: number, m: FormatoPlanner, t: string, e: Partial<Passo> = {}): Passo => ({ f, o, m, t, ...e });
const TRIBU_ANNUNCIO = 'Avvisare la Tribù che si aprono le iscrizioni (e controllare che sito e app siano aggiornati)';
const TRIBU_SCADENZA = "Un solo promemoria gentile, solo a chi non si è iscritto, prima della scadenza";
const EVID = "Togliere dalle storie in evidenza la storia di annuncio: l'evento è passato";
const ANN_STORIA = "Storia di annuncio con tutte le informazioni: resta nelle storie in evidenza";

export const PL_TIPI: Record<Exclude<TipoPlanner, 'serie'>, { l: string; w: number; evid?: string; p: Passo[] }> = {
  ritiro: { l: 'Ritiro', w: 5, evid: 'Ritiri', p: [
    P('annuncio', -365, 'messaggio', TRIBU_ANNUNCIO),
    P('annuncio', -358, 'carosello', 'Far conoscere il ritiro: dove, quando, per chi', { dopo: [0, 7] }),
    P('annuncio', -357, 'storie', ANN_STORIA, { evid: true, dopo: [1, 0] }),
    P('annuncio', -270, 'carosello', 'Il posto: com\'è e come sono le giornate', { salta: true }),
    P('promemoria', -210, 'carosello', 'Le giornate tipo: pratica, orari e tempo libero', { salta: true }),
    P('promemoria', -150, 'carosello', 'Gli insegnanti e il gruppo che parte', { salta: true }),
    P('promemoria', -60, 'post', 'Convertire: quota, cosa è compreso e come iscriversi'),
    P('promemoria', -30, 'storie', 'Quanti posti restano', { pochi: true }),
    P('promemoria', -7, 'messaggio', TRIBU_SCADENZA, { rif: 'scadenza' }),
    P('promemoria', -3, 'storie', "Ricordare la scadenza dell'early bird", { rif: 'scadenza' }),
    P('countdown', -5, 'storie', 'Ultimi posti: tre storie, una al giorno', { d: 3, pochi: true }),
    P('giorno', 0, 'storie', 'Storie dal vivo il giorno della partenza'),
    P('annuncio', -56, 'a4', 'Foglio da esporre in studio', { x: true }),
    P('recap', 2, 'carosello', 'Racconto e foto del ritiro', { x: true }),
    P('recap', 1, 'evidenza', EVID),
  ] },
  seminario: { l: 'Seminario', w: 5, evid: 'Seminari', p: [
    P('annuncio', -70, 'messaggio', TRIBU_ANNUNCIO),
    P('annuncio', -63, 'carosello', 'Presentare il seminario: chi lo tiene, cosa si lavora, per chi è', { dopo: [0, 7] }),
    P('annuncio', -62, 'storie', ANN_STORIA, { evid: true, dopo: [1, 0] }),
    P('promemoria', -35, 'post', 'Un assaggio del lavoro del seminario', { x: true }),
    P('promemoria', -14, 'post', 'Convertire: iscriversi ora, quota e come fare'),
    P('promemoria', -7, 'messaggio', TRIBU_SCADENZA, { rif: 'scadenza' }),
    P('countdown', -5, 'storie', 'Ultimi posti: tre storie, una al giorno', { d: 3, pochi: true }),
    P('giorno', 0, 'storie', 'Storie dal seminario'),
    P('recap', 1, 'carosello', 'Racconto e foto del seminario', { x: true }),
    P('recap', 1, 'evidenza', EVID),
  ] },
  corso: { l: 'Corso', w: 4, evid: 'Corsi', p: [
    P('annuncio', -42, 'messaggio', TRIBU_ANNUNCIO),
    P('annuncio', -35, 'carosello', 'Presentare il nuovo corso: a chi serve, cosa si impara', { dopo: [0, 7] }),
    P('annuncio', -34, 'storie', ANN_STORIA, { evid: true, dopo: [1, 0] }),
    P('annuncio', -35, 'a4', 'Volantino da esporre in studio', { x: true }),
    P('promemoria', -14, 'post', 'Convertire: iscriversi ora, quota e come fare'),
    P('promemoria', -7, 'messaggio', TRIBU_SCADENZA, { rif: 'scadenza' }),
    P('countdown', -3, 'storie', 'Ultimi posti per le iscrizioni', { d: 3, pochi: true }),
    P('recap', 7, 'carosello', 'Le prime impressioni di chi ha iniziato', { x: true }),
    P('recap', 8, 'evidenza', EVID),
  ] },
  approfondimento: { l: 'Approfondimento', w: 3, evid: 'Approfondimenti', p: [
    P('annuncio', -21, 'messaggio', TRIBU_ANNUNCIO, { salta: true }),
    P('annuncio', -10, 'carosello', "Post sul tema dell'approfondimento, utile anche a chi non viene", { dopo: [0, 7] }),
    P('annuncio', -7, 'storie', ANN_STORIA, { evid: true }),
    P('promemoria', -3, 'storie', 'Ricordare data e posti', { x: true }),
    P('giorno', 0, 'storie', "Storie dall'approfondimento"),
    P('recap', 1, 'storie', "Com'è andata", { x: true }),
    P('recap', 1, 'evidenza', EVID),
  ] },
  salute: { l: 'Salute femminile', w: 3, evid: 'Salute femminile', p: [
    P('annuncio', -21, 'messaggio', TRIBU_ANNUNCIO, { salta: true }),
    P('annuncio', -14, 'carosello', 'Carosello educativo sul tema, con tono dedicato', { dopo: [0, 7] }),
    P('annuncio', -10, 'storie', ANN_STORIA, { evid: true }),
    P('promemoria', -3, 'storie', 'Ricordare data e come prenotare'),
    P('recap', 1, 'storie', 'Ringraziare chi è venuta', { x: true }),
    P('recap', 1, 'evidenza', EVID),
  ] },
  percorso: { l: 'Percorso con Sara', w: 4, evid: 'Salute femminile', p: [
    P('annuncio', -28, 'messaggio', TRIBU_ANNUNCIO, { salta: true }),
    P('annuncio', -21, 'carosello', 'Presentare il percorso: a chi serve e cosa si lavora', { dopo: [0, 7] }),
    P('annuncio', -14, 'storie', ANN_STORIA, { evid: true }),
    P('promemoria', -7, 'storie', 'Ricordare le date e come iscriversi'),
    P('countdown', -3, 'storie', 'Ultimi posti per iscriversi', { d: 3, pochi: true }),
    P('recap', 7, 'storie', 'Ringraziare chi ha iniziato', { x: true }),
    P('recap', 8, 'evidenza', EVID),
  ] },
  conferenza: { l: 'Conferenza', w: 2, evid: 'Conferenze', p: [
    P('annuncio', -21, 'messaggio', TRIBU_ANNUNCIO, { salta: true }),
    P('annuncio', -14, 'post', 'Post con titolo, relatore, data', { dopo: [0, 7] }),
    P('annuncio', -14, 'storie', ANN_STORIA, { evid: true }),
    P('promemoria', -3, 'storie', 'Ricordare data e luogo', { x: true }),
    P('giorno', 0, 'storie', 'Storie dalla conferenza'),
    P('recap', 1, 'storie', "Com'è andata", { x: true }),
    P('recap', 1, 'evidenza', EVID),
  ] },
  lezione: { l: 'Lezione speciale', w: 2, evid: 'Lezioni speciali', p: [
    P('annuncio', -10, 'messaggio', TRIBU_ANNUNCIO, { salta: true }),
    P('annuncio', -7, 'post', 'Post con cosa si fa, quando e chi la tiene', { dopo: [0, 7] }),
    P('annuncio', -7, 'storie', ANN_STORIA, { evid: true }),
    P('promemoria', -1, 'storie', 'Ricordare orario e posti'),
    P('giorno', 0, 'storie', 'Storie dalla lezione'),
    P('recap', 1, 'evidenza', EVID),
  ] },
  incontro: { l: 'Incontro', w: 1, evid: 'Incontri', p: [
    P('annuncio', -10, 'messaggio', TRIBU_ANNUNCIO, { salta: true }),
    P('annuncio', -7, 'storie', ANN_STORIA, { evid: true }),
    P('promemoria', -1, 'storie', 'Ricordare data e luogo', { x: true }),
    P('giorno', 0, 'storie', "Storie dall'incontro"),
    P('recap', 1, 'evidenza', EVID),
  ] },
  avviso: { l: 'Avviso', w: 1, p: [
    P('annuncio', -7, 'messaggio', "Avvisare la Tribù della chiusura programmata, in un messaggio solo", { x: true }),
    P('annuncio', -2, 'storie', 'Avvisare in anticipo, se è una chiusura programmata', { x: true }),
    P('giorno', 0, 'storie', "Dare l'avviso"),
    P('giorno', 0, 'post', "Post solo se l'avviso è rilevante per tutti", { x: true }),
  ] },
};

export const PL_FMT: Record<FormatoPlanner, string> = { carosello: 'Carosello', post: 'Post 4:5', storie: 'Storie', a4: 'Foglio A4', messaggio: 'Messaggio alla Tribù', evidenza: 'Storie in evidenza' };
export const PL_ORA: Record<FormatoPlanner, string> = { carosello: '19:00', post: '19:00', storie: '9:00', a4: 'da stampare', messaggio: '10:00', evidenza: 'da fare' };
export const PL_FASE: Record<FasePlanner, string> = { annuncio: 'Annuncio', promemoria: 'Promemoria', countdown: 'Ultimi giorni', giorno: 'Il giorno', recap: "Dopo l'evento", rubrica: 'Rubrica', completo: 'Al completo' };
export const PL_STATI: Record<StatoPost, [string, string]> = {
  proposto: ['Da confermare', '#7d5810'], confermato: ['Da preparare', '#9c9a66'], creato: ['Da pubblicare', '#7a6b5f'], pubblicato: ['Pubblicato', '#7a9d6e'], annullato: ['Non lo faccio', '#9b9b9b'],
};
export const PL_BLOCCATI: StatoPost[] = ['confermato', 'creato', 'pubblicato'];
const PL_FEED: FormatoPlanner[] = ['carosello', 'post'];

/** Un formato salvato quando c'erano i Reel diventa un post. */
export const formatoOggi = (f: string | null | undefined): FormatoPlanner | null => (f === 'reel' ? 'post' : ((f as FormatoPlanner | null | undefined) ?? null));

export type EventoPlanner = {
  id: string; tipo: TipoPlanner; titolo: string; data: string; fine: string | null; luogo: string | null; prezzoEuro: number; posti: number;
  con: string | null; orario: string | null; completo: boolean; extra: { scadenza?: string; pubblico?: string; link?: string };
  /** Posti ancora liberi, se si sa (posti totali meno posti presi). Serve a decidere se ha senso dire "ultimi posti". */
  liberi?: number | null;
};

export type SalvataggioPost = {
  stato: StatoPost; data: string | null; formato: FormatoPlanner | null; dataEvento: string | null; sposta: string | null; ok: boolean;
  istantanea: { titolo: string; tipoL: string; fase: FasePlanner; ob: string; span: number } | null; risultati: Record<string, unknown> | null;
};

export type Riga = {
  id: string; ev: EventoPlanner | null; off: number; tipoL: string; w: number; fase: FasePlanner; fmt: FormatoPlanner; ob: string; span: number; opz: boolean;
  ideal: string; giorni: number; chiuso?: boolean;
  /** Per le storie di annuncio: la raccolta delle storie in evidenza dove resta. */
  evid?: string;
  /** Il passo c'è solo perché i posti liberi sono pochi: si può dire "ultimi posti". */
  pochi?: boolean;
  /** Passo che deve venire prima: [id della riga, giorni minimi]. */
  dopo?: [string, number];
  // calcolati dal piano
  s?: Partial<SalvataggioPost>; st?: StatoPost; f?: FormatoPlanner; data?: string; fisso?: boolean; ritardo?: boolean; orfano?: boolean; avviso?: boolean;
  titoloEv?: string; conf?: { txt: string; togli?: boolean; sposta?: string; fmt?: FormatoPlanner };
};

const diff = (a: string, b: string) => Math.round((Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10)) - Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10))) / 86_400_000);
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const MESI_L = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
export const breve = (iso: string) => `${Number(iso.slice(8))} ${MESI[Number(iso.slice(5, 7)) - 1]}`;
const lungo = (iso: string) => `${Number(iso.slice(8))} ${MESI_L[Number(iso.slice(5, 7)) - 1]}`;

function serie(id: string, titolo: string, data: string): EventoPlanner {
  return { id, tipo: 'serie', titolo, data, fine: null, luogo: null, prezzoEuro: 0, posti: 0, con: null, orario: null, completo: false, extra: {} };
}

/** "Ultimi posti" ha senso solo se i posti liberi sono davvero pochi: al massimo il 30% e almeno uno. Se non si sa, non si dice. */
export function pochiPosti(ev: EventoPlanner): boolean {
  return typeof ev.liberi === 'number' && ev.posti > 0 && ev.liberi > 0 && ev.liberi / ev.posti <= 0.3;
}

/** Le righe del piano: un post per ogni passo previsto per ogni evento, più le rubriche che ci sono sempre. */
export function righe(eventi: readonly EventoPlanner[], oggi: string): Riga[] {
  const R: Riga[] = [];
  for (const ev of eventi) {
    if (ev.tipo === 'serie') continue;
    const t = PL_TIPI[ev.tipo];
    t.p.forEach((passo, i) => {
      const base = passo.rif === 'scadenza' ? ev.extra.scadenza : passo.o > 0 && ev.fine ? ev.fine : ev.data;
      if (!base) return;
      if (passo.pochi && !pochiPosti(ev)) return;
      const ideal = aggiungiGiorni(base, passo.o);
      if (passo.salta && ideal < oggi) return;
      const ancora = passo.rif === 'scadenza' ? base >= oggi : ideal >= oggi || ev.data >= oggi || (passo.f === 'recap' && ideal >= aggiungiGiorni(oggi, -7));
      if (!ancora) return;
      R.push({
        id: `${ev.id}~${i}`, ev, off: passo.o, tipoL: t.l, w: t.w, fase: passo.f, fmt: passo.m, ob: passo.t, span: passo.d ?? 0, opz: Boolean(passo.x), ideal, giorni: diff(ev.data, oggi),
        chiuso: ev.completo && (passo.f === 'promemoria' || passo.f === 'countdown'),
        ...(passo.evid && t.evid ? { evid: t.evid } : {}), ...(passo.pochi ? { pochi: true } : {}), ...(passo.dopo ? { dopo: [`${ev.id}~${passo.dopo[0]}`, passo.dopo[1]] as [string, number] } : {}),
      });
    });
  }
  // Quando i posti finiscono, un solo post per dirlo e invitare a mettersi in lista.
  for (const ev of eventi) {
    if (ev.completo && ev.tipo !== 'serie' && ev.data >= oggi) {
      const t = PL_TIPI[ev.tipo];
      R.push({ id: `${ev.id}~completo`, ev, off: 0, tipoL: t.l, w: t.w + 1, fase: 'completo', fmt: 'post', span: 0, opz: false, ideal: oggi, giorni: diff(ev.data, oggi),
        ob: ev.tipo === 'percorso' ? 'Dire che i posti sono finiti e invitare a mettersi in lista per il prossimo percorso' : 'Dire che i posti sono finiti e invitare a mettersi in lista' });
    }
  }
  const rubrica = (ev: EventoPlanner, k: string, fase: FasePlanner, fmt: FormatoPlanner, ob: string, ideal: string, w: number, tipoL: string) => {
    if (ideal >= oggi) R.push({ id: `${ev.id}~${k}`, ev, off: 0, tipoL, w, fase, fmt, ob, span: 0, opz: false, ideal, giorni: diff(ideal, oggi) });
  };
  // Una lezione di prova ogni due settimane, a partire da un lunedì di riferimento.
  const ancora = '2026-01-05';
  for (let i = 0; i < 90; i++) {
    const d = aggiungiGiorni(oggi, i);
    if (giornoDellaSettimana(d) === 1 && (diff(d, ancora) / 7) % 2 === 0) {
      rubrica(serie(`pr-${d}`, 'Lezione di prova', d), 'p', 'rubrica', 'carosello', 'Portare alla prima lezione: come funziona e cosa aspettarsi, passo per passo', d, 1, 'Lezione di prova');
    }
  }
  // Il Wrapped di fine anno.
  for (const a of [Number(oggi.slice(0, 4)), Number(oggi.slice(0, 4)) + 1]) {
    const ev = serie(`wr-${a}`, `Wrapped di fine anno ${a}`, `${a}-12-20`);
    rubrica(ev, 't', 'annuncio', 'post', "Teaser dei dati dell'anno", `${a}-12-13`, 3, 'Wrapped');
    rubrica(ev, 'p', 'giorno', 'carosello', "Il Wrapped: il recap dell'anno", `${a}-12-20`, 3, 'Wrapped');
  }
  return R;
}

/**
 * Il piano: i post già confermati restano dove sono, solo quelli proposti si sistemano
 * (prima chi ha più priorità, mai prima della data ideale; un post nel feed al giorno, fino a 6 storie al giorno).
 */
export function piano(base: Riga[], salvati: Record<string, Partial<SalvataggioPost>>, oggi: string): Riga[] {
  const R = base.map((r) => ({ ...r }));
  const viste = new Set(R.map((r) => r.id));
  for (const [id, s] of Object.entries(salvati)) {
    if (!viste.has(id) && s.stato && PL_BLOCCATI.includes(s.stato) && s.istantanea) {
      R.push({ id, ev: null, orfano: true, off: 0, tipoL: s.istantanea.tipoL, fase: s.istantanea.fase, fmt: formatoOggi(s.formato) ?? 'storie', ob: s.istantanea.ob, span: s.istantanea.span, opz: false, w: 0, ideal: s.data ?? oggi, giorni: 0, titoloEv: s.istantanea.titolo });
    }
  }
  for (const r of R) {
    r.s = salvati[r.id] ?? {};
    r.st = r.s.stato ?? 'proposto';
    r.f = formatoOggi(r.s.formato) ?? r.fmt;
    r.titoloEv = r.ev ? (r.ev.tipo === 'serie' ? r.ev.titolo : `${r.ev.titolo} · ${breve(r.ev.data)}`) : r.titoloEv;
  }
  // Al completo i contenuti che invitano a iscriversi non servono più: quelli solo proposti spariscono, quelli già confermati si chiedono.
  for (let i = R.length - 1; i >= 0; i--) if (R[i].chiuso && R[i].st === 'proposto') R.splice(i, 1);
  for (const r of R) {
    if (r.chiuso && r.ev && (r.st === 'confermato' || r.st === 'creato')) r.conf = { txt: `${r.ev.tipo === 'percorso' ? 'Il percorso' : "L'evento"} è al completo: questo contenuto invita a iscriversi. Lo tolgo?`, togli: true };
  }
  const occF: Record<string, number> = {};
  const occS: Record<string, number> = {};
  // Un messaggio alla Tribù a settimana al massimo (chiave: il lunedì di quella settimana).
  const occM: Record<string, number> = {};
  const lunedi = (x: string) => aggiungiGiorni(x, -((giornoDellaSettimana(x) + 6) % 7));
  const giorniDi = (r: Riga) => Array.from({ length: Math.max(1, r.span) }, (_, i) => aggiungiGiorni(r.data as string, i));
  const occupa = (r: Riga) => {
    if (PL_FEED.includes(r.f as FormatoPlanner)) occF[r.data as string] = (occF[r.data as string] ?? 0) + 1;
    else if (r.f === 'storie') for (const k of giorniDi(r)) occS[k] = (occS[k] ?? 0) + 1;
    else if (r.f === 'messaggio') occM[lunedi(r.data as string)] = (occM[lunedi(r.data as string)] ?? 0) + 1;
  };
  for (const r of R.filter((x) => x.st !== 'annullato' && ((x.st && PL_BLOCCATI.includes(x.st)) || x.s?.sposta))) {
    r.data = (r.st && PL_BLOCCATI.includes(r.st) ? r.s?.data : r.s?.sposta) ?? r.ideal;
    r.fisso = true;
    occupa(r);
  }
  const pr = (r: Riga) => r.w * (1 + 14 / (1 + Math.max(0, r.giorni))) * (r.opz ? 0.5 : 1);
  const proposte = R.filter((r) => r.st === 'proposto' && !r.fisso).sort((a, b) => pr(b) - pr(a) || a.ideal.localeCompare(b.ideal) || (a.id < b.id ? -1 : 1));
  const per = new Map(R.map((r) => [r.id, r]));
  const dipende = (r: Riga) => { const x = r.dopo ? per.get(r.dopo[0]) : undefined; return x && x.st !== 'annullato' ? x : undefined; };
  const assegna = (r: Riga) => {
    let d = r.ideal < oggi ? oggi : r.ideal;
    const prima = dipende(r);
    if (prima?.data && r.dopo && aggiungiGiorni(prima.data, r.dopo[1]) > d) d = aggiungiGiorni(prima.data, r.dopo[1]);
    r.ritardo = r.ideal < oggi && d === oggi;
    r.data = d;
    if (PL_FEED.includes(r.f as FormatoPlanner)) {
      const fineSett = aggiungiGiorni(d, 6 - ((giornoDellaSettimana(d) + 6) % 7));
      const limite = r.ev && r.ev.tipo !== 'serie' && r.fase !== 'recap' ? r.ev.data : aggiungiGiorni(d, 6);
      let x = d;
      while (x <= fineSett && x <= limite && (occF[x] ?? 0) >= 1) x = aggiungiGiorni(x, 1);
      if (x <= fineSett && x <= limite) r.data = x;
      else {
        let y = aggiungiGiorni(fineSett, 1);
        while ((occF[y] ?? 0) >= 1) y = aggiungiGiorni(y, 1);
        r.conf = y <= limite
          ? { txt: `Tutti i giorni di questa settimana hanno già un post nel feed. Lo sposto a ${breve(y)}?`, sposta: y }
          : { txt: 'Tutti i giorni di questa settimana hanno già un post nel feed e dopo sarebbe troppo tardi. Lo trasformo in una storia?', fmt: 'storie' };
      }
    } else if (r.f === 'messaggio' && (occM[lunedi(d)] ?? 0) >= 1) {
      const limite = r.ev && r.ev.tipo !== 'serie' ? r.ev.data : aggiungiGiorni(d, 28);
      let y = aggiungiGiorni(d, 7);
      while ((occM[lunedi(y)] ?? 0) >= 1) y = aggiungiGiorni(y, 7);
      r.conf = y <= limite
        ? { txt: `Questa settimana c'è già un messaggio alla Tribù: uno a settimana basta. Lo sposto a ${breve(y)}?`, sposta: y }
        : { txt: "Questa settimana c'è già un messaggio alla Tribù e dopo sarebbe troppo tardi: conviene unire i due in un messaggio solo." };
    }
    occupa(r);
  };
  // Si sistema prima chi non dipende da nessuno: la Tribù viene prima di Instagram.
  const coda = [...proposte];
  while (coda.length) {
    const i = coda.findIndex((r) => { const x = dipende(r); return !x || Boolean(x.data); });
    assegna(coda.splice(i < 0 ? 0 : i, 1)[0]);
  }
  // Un lancio grosso alla volta: due annunci di ritiro, seminario o corso su Instagram a meno di 10 giorni uno dall'altro.
  const grandi = R.filter((r) => r.st !== 'annullato' && r.fase === 'annuncio' && r.f === 'carosello' && r.ev && ['ritiro', 'seminario', 'corso'].includes(r.ev.tipo) && r.data)
    .sort((a, b) => (a.data as string).localeCompare(b.data as string) || (a.id < b.id ? -1 : 1));
  for (let i = 1; i < grandi.length; i++) {
    const prima = grandi[i - 1], r = grandi[i];
    if (diff(r.data as string, prima.data as string) >= 10 || r.st !== 'proposto' || r.conf) continue;
    const y = aggiungiGiorni(prima.data as string, 10);
    r.conf = r.ev && y <= r.ev.data
      ? { txt: `Due lanci grossi a meno di 10 giorni uno dall'altro (${prima.ev?.titolo}). Lo sposto a ${breve(y)}?`, sposta: y }
      : { txt: `Due lanci grossi a meno di 10 giorni uno dall'altro (${prima.ev?.titolo}): conviene lasciarne uno solo per ora.` };
  }
  const perGiorno: Record<string, Riga[]> = {};
  for (const r of R.filter((x) => x.st !== 'annullato' && x.f === 'storie' && x.data)) for (const k of giorniDi(r)) (perGiorno[k] = perGiorno[k] ?? []).push(r);
  for (const [k, a] of Object.entries(perGiorno)) {
    if (a.length > 6) {
      a.sort((x, y) => (y.fisso ? 1e6 : pr(y)) - (x.fisso ? 1e6 : pr(x))).slice(6).forEach((r) => { r.conf = r.conf ?? { txt: `Il ${breve(k)} ci sono più di 6 storie: conviene unirne qualcuna o toglierne una.` }; });
    }
  }
  for (const r of R) {
    const e = r.ev;
    r.avviso = Boolean(r.st && PL_BLOCCATI.includes(r.st) && !r.s?.ok && (r.orfano || !e || (r.s?.dataEvento && e.tipo !== 'serie' && r.s.dataEvento !== e.data)));
  }
  return R.sort((a, b) => (a.data as string).localeCompare(b.data as string) || (PL_ORA[a.f as FormatoPlanner] < PL_ORA[b.f as FormatoPlanner] ? -1 : 1) || (a.id < b.id ? -1 : 1));
}

/**
 * Il prezzo va solo nei contenuti che invitano a iscriversi (promemoria e ultimi giorni): da 2 settimane prima per seminari e corsi,
 * da 3 mesi prima per i ritiri (si decide con i voli). Mai nei messaggi alla Tribù, nei fogli stampati, né negli annunci.
 */
export function eConversione(r: Riga): boolean {
  const f = r.f ?? r.fmt;
  const tipo = r.ev?.tipo;
  if (!tipo || f === 'messaggio' || f === 'evidenza' || f === 'a4' || !['ritiro', 'seminario', 'corso'].includes(tipo)) return false;
  return (r.fase === 'promemoria' || r.fase === 'countdown') && r.off <= -1 && r.off >= (tipo === 'ritiro' ? -90 : -14);
}
export const prezzoRiga = (r: Riga): string => (eConversione(r) && r.ev && r.ev.prezzoEuro ? `${r.ev.prezzoEuro}€` : '');

export function titoloRiga(r: Riga): string {
  const f = r.f ?? r.fmt;
  if (f === 'messaggio') return `Messaggio alla Tribù: ${r.titoloEv}`;
  if (f === 'evidenza') return `Togli dalle evidenza: ${r.titoloEv}`;
  return `${PL_FASE[r.fase]}: ${r.titoloEv}`;
}

export function descrizioneRiga(r: Riga): string {
  const x = r.ev?.extra;
  return r.ob + (/scadenza/.test(r.ob) && x?.scadenza ? `, entro il ${breve(x.scadenza)}` : '');
}

/** Una storia resta in evidenza (solo l'annuncio) oppure dura 24 ore. Per gli altri formati niente. */
export function durataStoria(r: Riga): 'evidenza' | 'oggi' | null {
  if ((r.f ?? r.fmt) !== 'storie') return null;
  return r.evid ? 'evidenza' : 'oggi';
}

/**
 * A chi va un messaggio alla Tribù. Solo chi ha acconsentito alle comunicazioni, e mai scelto per genere o per condizione di salute:
 * i temi di Sara (pavimento pelvico, gravidanza, neonato) vanno solo a chi li ha scelti in "Cosa ti interessa".
 */
export function pubblicoRiga(r: Riga): string {
  if ((r.f ?? r.fmt) !== 'messaggio') return '';
  const e = r.ev;
  const base = 'Chi ha acconsentito alle comunicazioni. Chi si è già iscritto non lo riceve.';
  if (!e) return base;
  if (e.tipo === 'percorso' || e.tipo === 'salute') return `Solo chi ha scelto il tema in "Cosa ti interessa". ${base}`;
  if (e.extra.pubblico === 'principianti') return `Chi sta iniziando. ${base}`;
  if (e.extra.pubblico === 'avanzati') return `Chi pratica già da tempo. ${base}`;
  return base;
}

/** Bozza della didascalia. Per Salute femminile e Percorsi c'è sempre il promemoria di rileggerla con attenzione. */
export function didascalia(r: Riga, oggi: string, telefonoStudio: string, telefonoSara: string): string {
  const e = r.ev;
  const titolo = e ? e.titolo : r.titoloEv ?? '';
  const x = e?.extra ?? {};
  const quando = e ? (e.fine ? `dal ${Number(e.data.slice(8))}${e.data.slice(5, 7) === e.fine.slice(5, 7) ? '' : ` ${MESI_L[Number(e.data.slice(5, 7)) - 1]}`} al ${lungo(e.fine)}` : lungo(e.data)) : '';
  const gg = e ? Math.max(0, diff(e.data, oggi)) : 0;
  const conIscrizioni = e && ['ritiro', 'corso', 'seminario'].includes(e.tipo);
  const hook: Record<FasePlanner, string> = {
    annuncio: `${titolo}, ${quando}.${conIscrizioni ? ' Si aprono le iscrizioni.' : ''}`,
    promemoria: gg > 45 ? `${titolo}, ${quando}.` : gg > 1 ? `Mancano ${gg} giorni a ${titolo}.` : `${titolo} è quasi qui.`,
    countdown: `Ultimi posti per ${titolo}.`, giorno: `Oggi: ${titolo}.`, recap: `Com'è andata: ${titolo}.`, rubrica: `${titolo}.`, completo: `${titolo}: siamo al completo.`,
  };
  if ((r.f ?? r.fmt) === 'messaggio' && e && e.tipo !== 'serie') {
    const tel = e.tipo === 'percorso' ? telefonoSara : telefonoStudio;
    const dove = e.luogo ? `, ${e.luogo.replace(/^Studio /, '')}` : '';
    const testo = r.fase === 'promemoria'
      ? `Un ricordo gentile: le iscrizioni a ${titolo} chiudono il ${x.scadenza ? breve(x.scadenza) : 'prima della data'}. Se ti va trovi tutto sul sito. Se hai già deciso, grazie: non serve fare altro.`
      : e.tipo === 'avviso'
        ? `Ciao! Ti avvisiamo in anticipo: ${titolo}, ${quando}. Per qualsiasi cosa scrivici su WhatsApp al ${tel}.`
        : `Ciao! Si aprono le iscrizioni a ${titolo}, ${quando}${dove}. Tutti i dettagli sul sito: yogatribu.it. Se hai domande rispondi pure qui o scrivici su WhatsApp al ${tel}.`;
    return testo + (['salute', 'percorso'].includes(e.tipo) ? '\n\n[Salute femminile: rileggi con attenzione prima di mandare]' : '');
  }
  const riga: string[] = [];
  if (e && e.tipo !== 'serie') {
    if (e.tipo === 'percorso' && e.orario) riga.push(`Quando: ${e.orario}`);
    if (e.luogo) riga.push(`Dove: ${e.luogo.replace(/^Studio /, '')}`);
    if (e.con) riga.push(`Con: ${e.con}`);
    if (prezzoRiga(r)) riga.push(`Quota: ${prezzoRiga(r)}`);
    if (e.posti && ['ritiro', 'corso', 'seminario', 'percorso'].includes(e.tipo)) riga.push(`Posti: ${e.posti}`);
  }
  if (x.scadenza) riga.push(`Iscrizioni entro il ${breve(x.scadenza)}`);
  if (x.pubblico && x.pubblico !== 'tutti') riga.push(x.pubblico === 'principianti' ? 'Adatto a chi inizia' : 'Per chi pratica già');
  const conv = eConversione(r) || r.fase === 'promemoria' || r.fase === 'countdown' || (r.fase === 'annuncio' && conIscrizioni) || (e?.tipo === 'serie' && r.tipoL === 'Lezione di prova');
  const cta = e?.tipo === 'percorso'
    ? (r.fase === 'completo' ? `Per metterti in lista scrivi a Sara su WhatsApp al ${telefonoSara}.` : r.fase === 'recap' ? 'Tutte le informazioni nel link in bio.' : `Per iscriverti scrivi a Sara su WhatsApp al ${telefonoSara}.`)
    : conv ? (x.link ? `Per prenotare: ${x.link}. Oppure scrivici su WhatsApp al ${telefonoStudio}.` : `Per prenotare scrivici su WhatsApp al ${telefonoStudio}.`)
    : 'Tutte le informazioni nel link in bio.';
  const tag = e?.tipo === 'percorso'
    ? ['#yogatribu', '#salutefemminile', '#pavimentopelvico', '#cassola', '#yogaveneto']
    : ['#yogatribu', '#yogabassano', '#yogacassola', '#praticayoga', e?.tipo === 'ritiro' ? '#ritiroyoga' : e?.tipo === 'seminario' ? '#seminarioyoga' : '#yogaveneto', '#iyengaryoga', e?.tipo === 'ritiro' ? '#yogaretreat' : '#yogacommunity'];
  return [hook[r.fase], riga.join('\n'), cta, tag.join(' ')].filter(Boolean).join('\n\n') + (e && ['salute', 'percorso'].includes(e.tipo) ? '\n\n[Salute femminile: rileggi con attenzione prima di confermare]' : '');
}

export const TEL_STUDIO = '328 767 5966';
export const TEL_SARA = '347 109 8694';

const TIPO_DA_EVENTO: Record<string, TipoPlanner> = { workshop: 'approfondimento', incontro: 'incontro', seminario: 'seminario', ritiro: 'ritiro', percorso: 'percorso' };
/** Un evento dell'app (Programma) come lo vede il Planner: serve a ricavare i post previsti per un evento appena creato. */
export function eventoPlannerDa(e: { id: string; tipo: string; titolo: string; da: string; a: string | null; luogo: string; suRichiesta: boolean; prezzoCent: number | null; posti: number; insegnanti: string[]; orario: string | null; chiuso: boolean }): EventoPlanner {
  return {
    id: e.id, tipo: TIPO_DA_EVENTO[e.tipo] ?? 'incontro', titolo: e.titolo, data: e.da, fine: e.a, luogo: e.luogo, prezzoEuro: e.suRichiesta ? 0 : (e.prezzoCent ?? 0) / 100, posti: e.posti,
    con: e.insegnanti.join(' e ') || null, orario: e.orario, completo: e.chiuso, extra: {},
  };
}

// ---- Quale modello di contenuto usare per un passo ----

export type ModelloContenuto = { tipo: 'richiamo' | 'posti' | 'completo' | 'grazie' | 'teaser' | 'oggi' | null; fmt: 'post' | 'storia'; campi: Record<string, string> };

const quandoTesto = (gg: number) => (gg <= 0 ? 'Oggi' : gg === 1 ? 'Domani' : `Fra ${gg} giorni`);

/**
 * Per ogni riga del planner, quale modello apre il Generatore (storie, post, caroselli) e con quali campi già compilati.
 * `tipo: null` vuol dire il modello dell'annuncio del tipo di evento (il più completo). I messaggi alla Tribù e le storie in evidenza non hanno immagini.
 */
export function modelloRiga(r: Riga, oggi: string): ModelloContenuto | null {
  const f = r.f ?? r.fmt;
  const e = r.ev;
  if (!e || f === 'messaggio' || f === 'evidenza' || f === 'a4' || f === 'carosello') return null;
  const storia = f === 'storie';
  const gg = Math.max(0, diff(e.data, r.data ?? oggi));
  const con = e.con ? `con ${e.con}` : '';
  const quando = e.fine ? `${Number(e.data.slice(8))}-${lungo(e.fine)}` : lungo(e.data);
  const base: Record<string, string> = { TITOLO: e.titolo, CHI: con, DATA: quando, ETICHETTA: r.tipoL };
  const fmt = storia ? 'storia' : 'post';
  const percorso = e.tipo === 'percorso';
  if (r.fase === 'completo') return { tipo: 'completo', fmt, campi: { ...base, ETICHETTA: 'Al completo', TESTO: percorso ? 'I posti sono finiti. Puoi metterti in lista per il prossimo percorso.' : 'I posti sono finiti. Puoi metterti in lista per la prossima volta.', ...(percorso ? { TELEFONO: TEL_SARA } : {}) } };
  if (e.tipo === 'serie') return r.fase === 'rubrica' ? null : { tipo: 'teaser', fmt: 'post', campi: { TITOLO: e.titolo, DATA: lungo(e.data), TESTO: '', ETICHETTA: 'Presto' } };
  if (r.fase === 'giorno') return { tipo: 'oggi', fmt: 'storia', campi: { TITOLO: e.titolo, CHI: con, OCCHIELLO: 'Oggi' } };
  if (r.fase === 'recap') {
    const grazie = percorso ? 'Grazie a chi ha iniziato.' : e.tipo === 'salute' ? 'Grazie a chi è venuta.' : "Grazie a chi c'era.";
    return { tipo: 'grazie', fmt, campi: { TITOLO: grazie, TESTO: '', PROSSIMO: '' } };
  }
  if (r.pochi && e.liberi) return { tipo: 'posti', fmt: 'storia', campi: { ...base, ETICHETTA: 'Ultimi posti', POSTI: String(e.liberi), POSTI_TESTO: e.liberi === 1 ? 'posto ancora libero' : 'posti ancora liberi', QUOTA: prezzoRiga(r), ...(percorso ? { TELEFONO: TEL_SARA } : {}) } };
  if (r.fase === 'promemoria' || r.fase === 'countdown') return { tipo: 'richiamo', fmt, campi: { ...base, QUANDO: gg > 45 ? '' : quandoTesto(gg), QUOTA: prezzoRiga(r), TESTO: '', ...(percorso ? { TELEFONO: TEL_SARA } : {}) } };
  return { tipo: null, fmt, campi: {} };
}

/** Quale modello di carosello apre il Generatore per una riga del planner (il ritiro ha le sue tappe). */
export function caroselloDiRiga(r: Riga): 'annuncio' | 'ritiro-posto' | 'ritiro-giornate' | 'ritiro-gruppo' | 'tema' | 'passo-passo' | 'recap' | null {
  if ((r.f ?? r.fmt) !== 'carosello') return null;
  if (r.fase === 'recap') return 'recap';
  if (r.ev?.tipo === 'serie') return r.tipoL === 'Lezione di prova' ? 'passo-passo' : 'tema';
  if (r.ev?.tipo === 'ritiro') return r.off === -270 ? 'ritiro-posto' : r.off === -210 ? 'ritiro-giornate' : r.off === -150 ? 'ritiro-gruppo' : 'annuncio';
  if (r.ev && ['approfondimento', 'salute'].includes(r.ev.tipo)) return 'tema';
  return 'annuncio';
}
