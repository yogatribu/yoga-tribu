// Base dati finta in memoria con le stesse funzioni di data/assistente.ts (solo per la galleria di prova in sviluppo).
import type * as Reale from './assistente';
import type * as RealePrenotazioni from './prenotazioni';
import * as fintoProgramma from './finto-programma';
import { aggiungiGiorni, giornoDellaSettimana, oggi } from '../domain/date';

const ok = { ok: true } as const;
const registro: Awaited<ReturnType<typeof Reale.elencaProposte>> & object = [
  { id: 'a1', tipo: 'suggerimento', titolo: 'Spingere il sabato mattina', testo: 'Un carosello su com\'è una lezione di Vinyasa il sabato alle 10:30.', perche: 'Vinyasa: 40% negli ultimi 28 giorni.', stato: 'confermata', creatoIl: new Date(Date.now() - 9 * 86400000).toISOString(), decisoDa: 'Glenda', decisoIl: new Date(Date.now() - 8 * 86400000).toISOString() },
];
let n = 10;

export const elencaProposte: typeof Reale.elencaProposte = async () => registro.map((p) => ({ ...p }));
export const decidiProposta: typeof Reale.decidiProposta = async (id, conferma) => {
  const p = registro.find((x) => x.id === id);
  if (p && p.stato === 'attesa') { p.stato = conferma ? 'confermata' : 'scartata'; p.decisoDa = 'Andrea'; p.decisoIl = new Date().toISOString(); }
  return ok;
};
export const registraDecisione: typeof Reale.registraDecisione = async (_studio, s, conferma) => {
  registro.unshift({ id: `a${n++}`, tipo: s.tipo ?? 'suggerimento', titolo: s.titolo, testo: s.testo, perche: s.perche, stato: conferma ? 'confermata' : 'scartata', creatoIl: new Date().toISOString(), decisoDa: 'Andrea', decisoIl: new Date().toISOString() });
  return ok;
};

// Prenotazioni dimostrative solo per la schermata dell'assistente: Ashtanga quasi piena, Iyengar in calo e vuota, il resto con pochi dati.
// Servono a vedere come si presentano numeri e suggerimenti; non hanno niente a che fare con i dati veri.
export const elencaPrenotazioniDimostrative: typeof RealePrenotazioni.elencaPrenotazioni = async (studio, da, a) => {
  const modelli = (await fintoProgramma.elencaModelli(studio)) ?? [];
  const adesso = oggi();
  const fuori: Awaited<ReturnType<typeof RealePrenotazioni.elencaPrenotazioni>> & object = [];
  let k = 0;
  for (let d = da; d <= a; d = aggiungiGiorni(d, 1)) {
    for (const m of modelli) {
      if (m.giorno !== giornoDellaSettimana(d)) continue;
      const futura = d >= adesso;
      const ultime4 = !futura && d >= aggiungiGiorni(adesso, -28);
      const quota = m.stile === 'ashtanga' ? (futura ? 1 : 0.9) : m.stile === 'iyengar' ? (futura ? 0.15 : ultime4 ? 0.5 : 0.7) : 0.1;
      const n = Math.round(m.posti * quota);
      for (let i = 0; i < n + (m.stile === 'ashtanga' && futura ? 2 : 0); i++) {
        fuori.push({ id: `d${k++}`, modelloId: m.id, data: d, personId: `x${k}`, stato: i < n ? 'prenotata' : 'lista', disdettaIl: null, minutiPrima: null, creato: d });
      }
    }
  }
  return fuori;
};
