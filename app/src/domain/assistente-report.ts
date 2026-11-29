// I report dell'assistente: domande a pulsante, risposte composte dal codice con i numeri dell'app. Nessun modello, nessun dato che esce.
// Funzioni pure. L'algoritmo di "Cosa promuovere" è quello di app/docs/algoritmo-contenuti.md (senza il ritmo dei post, che l'app non registra per pratica).
import { aggiungiGiorni, giornoDellaSettimana } from './date.ts';
import type { Prenotazione } from './prenotazioni.ts';
import { NOME_GIORNO, NOME_STILE, type Blocco, type Modello } from './programma.ts';
import { capienza, lezioniSvolte, occupazione, somma, type LezioneFatta } from './statistiche.ts';

export type StudioReport = 'tribu' | 'pozzo';
export type ContattoReport = { fase: string; creatoIl: string; fonte: string | null; cerca: string | null };
export type EventoReport = { titolo: string; tipo: string; da: string; posti: number; presi: number };

export type DatiReport = {
  oggi: string;
  studio: StudioReport;
  modelli: Modello[];
  blocchi: Blocco[];
  pren: Prenotazione[];
  contatti: ContattoReport[];
  eventi: EventoReport[];
  /** date di iscrizione delle persone (per un insegnante, solo le sue) */
  iscrittiIl: string[];
};

export type Report = { titolo: string; righe: string[]; fonti: string[]; pochiDati: boolean };
export type FormatoSuggerito = 'carosello' | 'post' | 'storie' | null;
export type Suggerimento = { chiave: string; titolo: string; testo: string; perche: string; formato: FormatoSuggerito };

/** Sotto questa soglia i numeri dicono poco: si dice e non si traggono conclusioni (regola dell'algoritmo dei contenuti). */
export const MINIMO_PRENOTAZIONI = 20;

const SPEZZA = /\s+e\s+|\s*,\s*/;
/** Le lezioni di un insegnante: il suo nome compare in "Glenda", "Glenda e Mattia", "Giulia, Victor". */
export function modelliDi(modelli: readonly Modello[], nome: string): Modello[] {
  const n = nome.trim().toLowerCase();
  return n ? modelli.filter((m) => m.insegnante.split(SPEZZA).some((t) => t.trim().toLowerCase() === n)) : [...modelli];
}

const pc = (v: number) => `${v}%`;
const nomePratica = (stile: string) => NOME_STILE[stile] ?? stile;
const etichettaLezione = (m: Modello, data?: string) => `${NOME_GIORNO[m.giorno]}${data ? ` ${Number(data.slice(8))}` : ''} alle ${m.ora}${m.tipo ? `, ${m.tipo}` : ''}`;
const plurale = (n: number, uno: string, molti: string) => `${n} ${n === 1 ? uno : molti}`;
const pochi = (n: number) => n < MINIMO_PRENOTAZIONI;

type Periodo = { lezioni: LezioneFatta[]; occ: number; pren: number; posti: number };
function periodo(d: DatiReport, da: string, a: string): Periodo {
  const lezioni = lezioniSvolte(d.modelli, d.blocchi, d.pren, da, a);
  return { lezioni, occ: occupazione(lezioni), pren: somma(lezioni), posti: capienza(lezioni) };
}

const perPratica = (lezioni: readonly LezioneFatta[]) => {
  const m = new Map<string, { p: number; c: number; n: number }>();
  for (const x of lezioni) {
    const e = m.get(x.modello.stile) ?? { p: 0, c: 0, n: 0 };
    e.p += x.pren; e.c += x.modello.posti; e.n += 1;
    m.set(x.modello.stile, e);
  }
  return [...m.entries()].map(([stile, e]) => ({ stile, pren: e.p, posti: e.c, lezioni: e.n, occ: e.c ? Math.round((e.p / e.c) * 100) : 0 }));
};

type Futura = { data: string; modello: Modello; posti: number; prenotati: number; lista: number; liberi: number };
/** Le lezioni dei prossimi giorni (da oggi), senza quelle ferme, con posti, prenotati e lista d'attesa. */
export function lezioniFuture(d: DatiReport, giorni: number): Futura[] {
  const r: Futura[] = [];
  for (let i = 0; i < giorni; i++) {
    const data = aggiungiGiorni(d.oggi, i);
    for (const m of d.modelli) {
      if (!m.attivo || m.giorno !== giornoDellaSettimana(data) || d.blocchi.some((b) => b.modelloId === m.id && b.data === data)) continue;
      const sue = d.pren.filter((p) => p.modelloId === m.id && p.data === data);
      const prenotati = sue.filter((p) => p.stato === 'prenotata').length;
      r.push({ data, modello: m, posti: m.posti, prenotati, lista: sue.filter((p) => p.stato === 'lista').length, liberi: Math.max(m.posti - prenotati, 0) });
    }
  }
  return r.sort((a, b) => a.data.localeCompare(b.data) || a.modello.ora.localeCompare(b.modello.ora));
}

// ---- I report a pulsante ----

export function reportOccupazione(d: DatiReport, giorni = 30): Report {
  const ora = periodo(d, aggiungiGiorni(d.oggi, -giorni), aggiungiGiorni(d.oggi, -1));
  const prima = periodo(d, aggiungiGiorni(d.oggi, -2 * giorni), aggiungiGiorni(d.oggi, -giorni - 1));
  const fonti = [`Programma e prenotazioni, ultimi ${giorni} giorni`];
  if (ora.lezioni.length === 0) return { titolo: 'Occupazione', righe: [`Negli ultimi ${giorni} giorni non ci sono lezioni da contare.`], fonti, pochiDati: true };
  const righe = [`Negli ultimi ${giorni} giorni i posti occupati sono il ${pc(ora.occ)}: ${plurale(ora.pren, 'prenotazione', 'prenotazioni')} su ${ora.posti} posti.`];
  if (pochi(ora.pren)) righe.push(`Pochi dati: meno di ${MINIMO_PRENOTAZIONI} prenotazioni in questo periodo, i numeri dicono poco.`);
  else if (!pochi(prima.pren)) {
    const x = ora.occ - prima.occ;
    righe.push(x === 0 ? `Come nei ${giorni} giorni prima.` : `${x > 0 ? 'Sale' : 'Scende'} di ${Math.abs(x)} punti rispetto ai ${giorni} giorni prima (${pc(prima.occ)}).`);
  }
  const pratiche = perPratica(ora.lezioni).filter((p) => !pochi(p.pren)).sort((a, b) => b.occ - a.occ);
  if (pratiche.length > 1 && !pochi(ora.pren)) righe.push(`Per pratica: ${pratiche.slice(0, 5).map((p) => `${nomePratica(p.stile)} ${pc(p.occ)}`).join(', ')}.`);
  const slot = new Map<string, { p: number; c: number; n: number; m: Modello }>();
  for (const x of ora.lezioni) {
    const k = `${x.modello.giorno}|${x.modello.ora}|${x.modello.tipo}`;
    const e = slot.get(k) ?? { p: 0, c: 0, n: 0, m: x.modello };
    e.p += x.pren; e.c += x.modello.posti; e.n += 1;
    slot.set(k, e);
  }
  const orari = [...slot.values()].filter((e) => e.n >= 3 && e.c).map((e) => ({ m: e.m, occ: Math.round((e.p / e.c) * 100) })).sort((a, b) => b.occ - a.occ);
  if (orari.length >= 2 && !pochi(ora.pren)) {
    const su = orari[0], giu = orari[orari.length - 1];
    righe.push(`L'orario più pieno è ${etichettaLezione(su.m)} (${pc(su.occ)}), il più vuoto ${etichettaLezione(giu.m)} (${pc(giu.occ)}).`);
  }
  return { titolo: 'Occupazione', righe, fonti, pochiDati: pochi(ora.pren) };
}

export function reportPostiLiberi(d: DatiReport, giorni = 7): Report {
  const f = lezioniFuture(d, giorni);
  const fonti = [`Programma e prenotazioni, prossimi ${giorni} giorni`];
  if (f.length === 0) return { titolo: 'Posti liberi', righe: [`Nei prossimi ${giorni} giorni non ci sono lezioni.`], fonti, pochiDati: false };
  const liberi = f.reduce((s, x) => s + x.liberi, 0);
  const posti = f.reduce((s, x) => s + x.posti, 0);
  const righe = [`Nei prossimi ${giorni} giorni ci sono ${liberi} posti liberi su ${posti}, in ${plurale(f.length, 'lezione', 'lezioni')}.`];
  const vuote = f.filter((x) => x.liberi / x.posti >= 0.5).sort((a, b) => b.liberi - a.liberi).slice(0, 3);
  if (vuote.length) righe.push(`Le più vuote: ${vuote.map((x) => `${etichettaLezione(x.modello, x.data)} (${x.liberi} liberi)`).join('; ')}.`);
  const piene = f.filter((x) => x.liberi === 0);
  if (piene.length) righe.push(`${plurale(piene.length, 'lezione è al completo', 'lezioni sono al completo')}${piene.some((x) => x.lista > 0) ? `, con ${piene.reduce((s, x) => s + x.lista, 0)} in lista d'attesa` : ''}: ${piene.slice(0, 3).map((x) => etichettaLezione(x.modello, x.data)).join('; ')}.`);
  return { titolo: 'Posti liberi', righe, fonti, pochiDati: false };
}

const NOME_FASE: Record<string, [string, string]> = { prova_fissata: ['ha già fissato la prova', 'hanno già fissato la prova'], prova_fatta: ['ha fatto la prova', 'hanno fatto la prova'], iscritto: ['si è iscritto', 'si sono iscritti'] };

export function reportInteressati(d: DatiReport, giorni = 7): Report {
  const da = aggiungiGiorni(d.oggi, -giorni);
  const nuovi = d.contatti.filter((c) => c.creatoIl.slice(0, 10) >= da);
  const fonti = [`Interessati e persone, ultimi ${giorni} giorni`];
  const righe = [nuovi.length === 0 ? `Negli ultimi ${giorni} giorni non sono arrivati contatti nuovi.` : `Negli ultimi ${giorni} giorni ${nuovi.length === 1 ? 'è arrivato 1 contatto nuovo' : `sono arrivati ${nuovi.length} contatti nuovi`}.`];
  if (nuovi.length) {
    const fonte = new Map<string, number>();
    for (const c of nuovi) { const k = (c.fonte ?? '').trim().toLowerCase() || 'non indicata'; fonte.set(k, (fonte.get(k) ?? 0) + 1); }
    righe.push(`Da dove arrivano: ${[...fonte.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} ${n}`).join(', ')}.`);
    const fasi = Object.entries(NOME_FASE).map(([k, [uno, molti]]) => { const n = nuovi.filter((c) => c.fase === k).length; return n ? `${n} ${n === 1 ? uno : molti}` : ''; }).filter(Boolean);
    if (fasi.length) righe.push(`${fasi.join(', ')}.`);
  }
  const iscritti = d.iscrittiIl.filter((x) => x >= da).length;
  if (iscritti) righe.push(`Persone nuove iscritte: ${iscritti}.`);
  return { titolo: 'Interessati nuovi', righe, fonti, pochiDati: false };
}

export function reportEventi(d: DatiReport): Report {
  const prossimi = d.eventi.filter((e) => e.tipo !== 'percorso' && e.da >= d.oggi).sort((a, b) => a.da.localeCompare(b.da)).slice(0, 5);
  const fonti = ['Eventi in arrivo'];
  if (prossimi.length === 0) return { titolo: 'Prossimi eventi', righe: ['Non ci sono eventi in programma.'], fonti, pochiDati: false };
  return {
    titolo: 'Prossimi eventi',
    righe: prossimi.map((e) => `${e.titolo}, ${Number(e.da.slice(8))}/${Number(e.da.slice(5, 7))}: ${e.presi} iscritti su ${e.posti} posti (${pc(e.posti ? Math.round((e.presi / e.posti) * 100) : 0)}).`),
    fonti, pochiDati: false,
  };
}

// ---- Cosa promuovere ----

export type PunteggioPratica = {
  stile: string; nome: string; punteggio: number; pochiDati: boolean; occ: number; calo: number; liberi: number; posti: number; lista: number; richieste: number;
  situazione: 'pieno' | 'prima_lezione' | 'mantenere' | 'far_conoscere' | 'pochi_dati';
};

/** Il bisogno di ogni pratica da 0 a 100: posti vuoti (40), calo (25), richieste senza prova (15). Il ritmo dei post (20) non c'è ancora. */
export function punteggiPratiche(d: DatiReport): PunteggioPratica[] {
  const ultime = periodo(d, aggiungiGiorni(d.oggi, -28), aggiungiGiorni(d.oggi, -1));
  const prima = periodo(d, aggiungiGiorni(d.oggi, -56), aggiungiGiorni(d.oggi, -29));
  const futuro = lezioniFuture(d, 14);
  const sogliaRichieste = aggiungiGiorni(d.oggi, -30);
  const stili = [...new Set(d.modelli.filter((m) => m.attivo).map((m) => m.stile))];
  return stili.map((stile) => {
    const ora = perPratica(ultime.lezioni).find((p) => p.stile === stile);
    const pre = perPratica(prima.lezioni).find((p) => p.stile === stile);
    const fut = futuro.filter((x) => x.modello.stile === stile);
    const posti = fut.reduce((s, x) => s + x.posti, 0);
    const liberi = fut.reduce((s, x) => s + x.liberi, 0);
    const lista = fut.reduce((s, x) => s + x.lista, 0);
    const nome = nomePratica(stile).toLowerCase();
    const richieste = d.contatti.filter((c) => c.creatoIl.slice(0, 10) >= sogliaRichieste && (c.fase === 'interessato' || c.fase === 'prova_fissata') && c.cerca && (c.cerca.toLowerCase().includes(stile) || c.cerca.toLowerCase().includes(nome))).length;
    const occ = ora?.occ ?? 0;
    const calo = ora && pre && !pochi(pre.pren) ? Math.max(0, pre.occ - ora.occ) : 0;
    const vuoti = posti ? liberi / posti : 0;
    const poco = !ora || pochi(ora.pren);
    const punteggio = Math.round(((40 * vuoti + 25 * Math.min(calo / 20, 1) + 15 * Math.min(richieste / 3, 1)) / 80) * 100);
    const situazione: PunteggioPratica['situazione'] = poco ? 'pochi_dati'
      : lista > 0 || (posti > 0 && vuoti <= 0.1) ? 'pieno'
      : richieste > 0 ? 'prima_lezione'
      : vuoti <= 0.25 && calo < 5 ? 'mantenere' : 'far_conoscere';
    return { stile, nome: nomePratica(stile), punteggio, pochiDati: poco, occ, calo, liberi, posti, lista, richieste, situazione };
  }).sort((a, b) => b.punteggio - a.punteggio);
}

const perche = (p: PunteggioPratica) =>
  `${p.nome}: ${pc(p.occ)} negli ultimi 28 giorni${p.calo > 0 ? `, in calo di ${p.calo} punti` : ''}, ${p.liberi} posti liberi su ${p.posti} nelle prossime due settimane${p.richieste ? `, ${plurale(p.richieste, 'richiesta senza prova', 'richieste senza prova')}` : ''}.`;

/** Al massimo due suggerimenti. Mai Reel (carosello, post 4:5, storie); il prezzo solo nei contenuti per iscriversi. Pratiche piene: niente promozione, un suggerimento interno. */
export function suggerimentiPromozione(d: DatiReport, giaProposti: readonly string[] = []): Suggerimento[] {
  const fatti = new Set(giaProposti);
  const out: Suggerimento[] = [];
  for (const p of punteggiPratiche(d)) {
    if (out.length >= 2) break;
    const aggiungi = (chiave: string, titolo: string, testo: string, formato: FormatoSuggerito) => {
      if (!fatti.has(titolo)) out.push({ chiave: `${p.stile}|${chiave}`, titolo, testo, perche: perche(p), formato });
    };
    if (p.situazione === 'far_conoscere') aggiungi('conoscere', `Far conoscere ${p.nome}`, `Un carosello su cos'è ${p.nome}, per chi è e com'è una lezione. Ci sono ${p.liberi} posti liberi nelle prossime due settimane.`, 'carosello');
    else if (p.situazione === 'prima_lezione') aggiungi('prima', `Portare alla prima lezione di ${p.nome}`, `${p.richieste === 1 ? "C'è 1 richiesta" : `Ci sono ${p.richieste} richieste`} su ${p.nome} senza prova fatta: un carosello o un post su com'è la prima lezione. Qui, e solo qui, si può scrivere il prezzo della prova.`, 'carosello');
    else if (p.situazione === 'mantenere' && p.punteggio >= 10) aggiungi('mantenere', `Un consiglio di pratica su ${p.nome}`, `${p.nome} va bene (${pc(p.occ)} negli ultimi 28 giorni): un post 4:5 con un consiglio di pratica o un dettaglio.`, 'post');
    else if (p.situazione === 'pieno') aggiungi('pieno', `Valutare una lezione in più per ${p.nome}`, `${p.nome} è quasi piena o ha la lista d'attesa: non serve promuoverla. Valuta una lezione in più, e una storia "si libera un posto" quando capita.`, 'storie');
  }
  return out;
}

export function reportPromozione(d: DatiReport, giaProposti: readonly string[] = []): Report & { suggerimenti: Suggerimento[] } {
  const pratiche = punteggiPratiche(d);
  const fonti = ['Programma, prenotazioni e interessati, ultime 8 settimane'];
  const suggerimenti = suggerimentiPromozione(d, giaProposti);
  const poche = pratiche.filter((p) => p.pochiDati);
  const righe: string[] = [];
  if (suggerimenti.length === 0) righe.push(pratiche.every((p) => p.pochiDati) ? `Per ora ci sono pochi dati: meno di ${MINIMO_PRENOTAZIONI} prenotazioni per pratica nelle ultime 4 settimane. Non propongo niente.` : 'Questa settimana non ho niente da proporre: le pratiche vanno bene.');
  else righe.push(suggerimenti.length === 1 ? 'Questa settimana propongo una cosa:' : 'Questa settimana propongo due cose:');
  // il perché di ogni pratica con abbastanza dati, senza classifiche tra pratiche
  for (const p of pratiche.filter((x) => !x.pochiDati).slice(0, 4)) righe.push(perche(p));
  if (poche.length && poche.length < pratiche.length) righe.push(`Pochi dati per ${poche.map((p) => p.nome).join(', ')}: non ne parlo.`);
  return { titolo: 'Cosa promuovere questa settimana', righe, fonti, pochiDati: pratiche.every((p) => p.pochiDati), suggerimenti };
}

/** Il riepilogo della settimana: al massimo cinque righe, dalle cose che contano. */
export function riepilogoSettimana(d: DatiReport, conSuggerimenti: boolean, giaProposti: readonly string[] = []): Report {
  const occ = periodo(d, aggiungiGiorni(d.oggi, -7), aggiungiGiorni(d.oggi, -1));
  const f = lezioniFuture(d, 7);
  const liberi = f.reduce((s, x) => s + x.liberi, 0);
  const posti = f.reduce((s, x) => s + x.posti, 0);
  const righe: string[] = [];
  if (occ.pren > 0) righe.push(`Ultimi 7 giorni: posti occupati ${pc(occ.occ)} (${plurale(occ.pren, 'prenotazione', 'prenotazioni')} su ${occ.posti}).${pochi(occ.pren) ? ' Sono pochi dati.' : ''}`);
  if (f.length) {
    const vuota = [...f].sort((a, b) => b.liberi - a.liberi)[0];
    const piene = f.filter((x) => x.liberi === 0);
    righe.push(`Prossimi 7 giorni: ${liberi} posti liberi su ${posti}. ${vuota && vuota.liberi / vuota.posti >= 0.5 ? `La più vuota è ${etichettaLezione(vuota.modello, vuota.data)} (${vuota.liberi} liberi). ` : ''}${piene.length ? `${plurale(piene.length, 'lezione al completo', 'lezioni al completo')}${piene.some((x) => x.lista > 0) ? ", con lista d'attesa" : ''}.` : ''}`.trim());
  }
  const nuovi = d.contatti.filter((c) => c.creatoIl.slice(0, 10) >= aggiungiGiorni(d.oggi, -7));
  righe.push(nuovi.length === 0 ? 'Nessun contatto nuovo negli ultimi 7 giorni.' : `Contatti nuovi: ${nuovi.length}${nuovi.filter((c) => c.fase !== 'interessato').length ? `, ${nuovi.filter((c) => c.fase !== 'interessato').length} già oltre il primo messaggio` : ''}.`);
  const ev = d.eventi.filter((e) => e.tipo !== 'percorso' && e.da >= d.oggi).sort((a, b) => a.da.localeCompare(b.da))[0];
  if (ev) righe.push(`Prossimo evento: ${ev.titolo}, ${Number(ev.da.slice(8))}/${Number(ev.da.slice(5, 7))}, ${ev.presi} iscritti su ${ev.posti}.`);
  if (conSuggerimenti) {
    const s = suggerimentiPromozione(d, giaProposti)[0];
    if (s) righe.push(`Da valutare: ${s.titolo}.`);
  }
  return { titolo: 'Questa settimana', righe: righe.slice(0, 5), fonti: ['Programma, prenotazioni, interessati ed eventi'], pochiDati: pochi(occ.pren) };
}
