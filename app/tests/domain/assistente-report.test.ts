import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  lezioniFuture, MINIMO_PRENOTAZIONI, modelliDi, punteggiPratiche, reportEventi, reportInteressati, reportOccupazione, reportPostiLiberi, reportPromozione, riepilogoSettimana, suggerimentiPromozione,
  type DatiReport,
} from '../../src/domain/assistente-report.ts';
import type { Prenotazione } from '../../src/domain/prenotazioni.ts';
import type { Modello } from '../../src/domain/programma.ts';

// Oggi è sabato 7 novembre 2026. Ashtanga il giovedì (quasi sempre pieno), Iyengar il martedì (in calo e vuoto), Vinyasa il sabato (pochi dati).
const OGGI = '2026-11-07';
const m = (id: string, giorno: number, ora: string, stile: string, tipo: string, insegnante: string, posti = 10): Modello => ({ id, giorno, ora, stile, tipo, insegnante, durataMin: null, posti, attivo: true });
const modelli = [m('ash', 4, '17:30', 'ashtanga', 'Mysore', 'Victor'), m('iye', 2, '19:00', 'iyengar', 'Forza', 'Glenda e Mattia'), m('flo', 6, '10:30', 'flow', 'Vinyasa', 'Giulia')];
let n = 0;
const pr = (modelloId: string, data: string, stato: Prenotazione['stato'] = 'prenotata'): Prenotazione => ({ id: `p${n++}`, modelloId, data, personId: `x${n}`, stato, disdettaIl: null, minutiPrima: null });
const tante = (modelloId: string, data: string, quante: number, stato: Prenotazione['stato'] = 'prenotata') => Array.from({ length: quante }, () => pr(modelloId, data, stato));

function dati(extra: Partial<DatiReport> = {}): DatiReport {
  const pren: Prenotazione[] = [
    // Ashtanga, ultimi 28 giorni: 9 su 10 ogni giovedì (90%)
    ...['2026-10-15', '2026-10-22', '2026-10-29', '2026-11-05'].flatMap((g) => tante('ash', g, 9)),
    // e prima: 9 su 10 anche prima
    ...['2026-09-17', '2026-09-24', '2026-10-01', '2026-10-08'].flatMap((g) => tante('ash', g, 9)),
    // Iyengar ultimi 28 giorni: 5 su 10 (50%), prima 7 su 10 (70%)
    ...['2026-10-13', '2026-10-20', '2026-10-27', '2026-11-03'].flatMap((g) => tante('iye', g, 5)),
    ...['2026-09-15', '2026-09-22', '2026-09-29', '2026-10-06'].flatMap((g) => tante('iye', g, 7)),
    // Vinyasa: pochi dati (2 a lezione)
    ...['2026-10-17', '2026-10-24', '2026-10-31'].flatMap((g) => tante('flo', g, 2)),
    // prossime due settimane: Ashtanga giovedì 12 pieno con 2 in lista, Iyengar martedì 10 e 17 quasi vuoto
    ...tante('ash', '2026-11-12', 10), ...tante('ash', '2026-11-12', 2, 'lista'), ...tante('ash', '2026-11-19', 10),
    ...tante('iye', '2026-11-10', 2), ...tante('iye', '2026-11-17', 2),
    // una disdetta in tempo non conta
    pr('iye', '2026-11-10', 'annullata'),
  ];
  return { oggi: OGGI, studio: 'tribu', modelli, blocchi: [], pren, contatti: [], eventi: [], iscrittiIl: [], ...extra };
}

const senzaTrattiniLunghi = (testi: string[]) => testi.forEach((t) => { assert.doesNotMatch(t, /—|–/, t); assert.doesNotMatch(t, /reel/i, t); });

test('modelliDi: un insegnante conta solo le sue lezioni, anche quando ne condivide una', () => {
  assert.deepEqual(modelliDi(modelli, 'Glenda').map((x) => x.id), ['iye']);
  assert.deepEqual(modelliDi(modelli, 'mattia').map((x) => x.id), ['iye']);
  assert.deepEqual(modelliDi(modelli, 'Vic').map((x) => x.id), []);
  assert.equal(modelliDi(modelli, '').length, 3);
});

test('occupazione: totale, confronto, pratiche con abbastanza dati, orario più pieno e più vuoto', () => {
  const r = reportOccupazione(dati());
  assert.match(r.righe[0], /Negli ultimi 30 giorni i posti occupati sono il \d+%/);
  assert.equal(r.pochiDati, false);
  assert.ok(r.righe.some((x) => /Per pratica: Ashtanga 90%, Iyengar 50%/.test(x)), r.righe.join(' | '));
  assert.ok(!r.righe.find((x) => x.startsWith('Per pratica:'))?.includes('Vinyasa'), 'Vinyasa ha pochi dati: non entra nelle pratiche');
  assert.ok(r.righe.some((x) => /più pieno è Giovedì alle 17:30, Mysore \(90%\)/.test(x)), r.righe.join(' | '));
  senzaTrattiniLunghi(r.righe);
});

test('occupazione: pochi dati si dice e non si traggono conclusioni', () => {
  const r = reportOccupazione(dati({ pren: tante('ash', '2026-11-05', 5) }));
  assert.equal(r.pochiDati, true);
  assert.ok(r.righe.some((x) => x.includes(`meno di ${MINIMO_PRENOTAZIONI} prenotazioni`)));
  assert.ok(!r.righe.some((x) => /Sale|Scende|più pieno/.test(x)));
  assert.match(reportOccupazione(dati({ pren: [], modelli: [] })).righe[0], /non ci sono lezioni da contare/);
});

test('posti liberi: liberi, le più vuote, quelle al completo con la lista d\'attesa; le disdette in tempo non occupano', () => {
  const f = lezioniFuture(dati(), 7);
  assert.deepEqual(f.map((x) => `${x.data} ${x.modello.id} ${x.prenotati}/${x.posti}`), ['2026-11-07 flo 0/10', '2026-11-10 iye 2/10', '2026-11-12 ash 10/10']);
  const r = reportPostiLiberi(dati(), 7);
  assert.match(r.righe[0], /18 posti liberi su 30, in 3 lezioni/);
  assert.ok(r.righe.some((x) => x.startsWith('Le più vuote:') && x.includes('Martedì 10 alle 19:00')));
  assert.ok(r.righe.some((x) => /1 lezione è al completo, con 2 in lista d'attesa: Giovedì 12/.test(x)), r.righe.join(' | '));
  assert.match(reportPostiLiberi(dati({ modelli: [] }), 7).righe[0], /non ci sono lezioni/);
});

test('posti liberi: una lezione ferma non conta', () => {
  const f = lezioniFuture(dati({ blocchi: [{ modelloId: 'ash', data: '2026-11-12', motivo: null }] }), 7);
  assert.ok(!f.some((x) => x.modello.id === 'ash'));
});

test('interessati: nuovi, fonti, fasi, persone nuove', () => {
  const c = (fase: string, creatoIl: string, fonte: string | null) => ({ fase, creatoIl, fonte, cerca: null });
  const r = reportInteressati(dati({
    contatti: [c('interessato', '2026-11-06T10:00:00Z', 'Instagram'), c('prova_fissata', '2026-11-05T10:00:00Z', 'instagram'), c('iscritto', '2026-11-03T10:00:00Z', null), c('interessato', '2026-10-01T10:00:00Z', 'Sito')],
    iscrittiIl: ['2026-11-04', '2026-09-01'],
  }));
  assert.match(r.righe[0], /sono arrivati 3 contatti nuovi/);
  assert.ok(r.righe.some((x) => x === 'Da dove arrivano: instagram 2, non indicata 1.'), r.righe.join(' | '));
  assert.ok(r.righe.some((x) => x === '1 ha già fissato la prova, 1 si è iscritto.'), r.righe.join(' | '));
  assert.ok(r.righe.includes('Persone nuove iscritte: 1.'));
  assert.match(reportInteressati(dati()).righe[0], /non sono arrivati contatti nuovi/);
});

test('eventi: i prossimi, mai i percorsi', () => {
  const r = reportEventi(dati({ eventi: [
    { titolo: 'Approfondimento', tipo: 'workshop', da: '2026-11-15', posti: 15, presi: 6 },
    { titolo: 'Percorso di prova', tipo: 'percorso', da: '2026-11-10', posti: 10, presi: 10 },
    { titolo: 'Vecchio', tipo: 'workshop', da: '2026-10-01', posti: 10, presi: 10 },
  ] }));
  assert.deepEqual(r.righe, ['Approfondimento, 15/11: 6 iscritti su 15 posti (40%).']);
  assert.deepEqual(reportEventi(dati()).righe, ['Non ci sono eventi in programma.']);
});

test('cosa promuovere: punteggi, situazioni e perché', () => {
  const p = punteggiPratiche(dati());
  const per = Object.fromEntries(p.map((x) => [x.stile, x]));
  assert.equal(per.ashtanga.situazione, 'pieno');
  assert.equal(per.iyengar.situazione, 'far_conoscere');
  assert.equal(per.iyengar.calo, 20);
  assert.equal(per.flow.situazione, 'pochi_dati');
  assert.equal(p[0].stile, 'iyengar', 'la più bisognosa per prima');
  assert.ok(per.iyengar.punteggio > per.ashtanga.punteggio);
});

test('cosa promuovere: al massimo due suggerimenti, mai Reel, il prezzo solo per la prima lezione, la pratica piena non si promuove', () => {
  const s = suggerimentiPromozione(dati());
  assert.deepEqual(s.map((x) => x.titolo), ['Far conoscere Iyengar', 'Valutare una lezione in più per Ashtanga']);
  assert.deepEqual(s.map((x) => x.formato), ['carosello', 'storie']);
  assert.match(s[0].perche, /Iyengar: 50% negli ultimi 28 giorni, in calo di 20 punti, 16 posti liberi su 20/);
  senzaTrattiniLunghi(s.flatMap((x) => [x.titolo, x.testo, x.perche]));
  assert.ok(!s.some((x) => /prezzo/.test(x.testo)), 'il prezzo compare solo nel contenuto per la prima lezione');
  assert.ok(s.every((x) => x.formato !== ('reel' as never)));
});

test('cosa promuovere: richieste senza prova diventano "portare alla prima lezione"', () => {
  const s = suggerimentiPromozione(dati({ contatti: [{ fase: 'interessato', creatoIl: '2026-11-01T10:00:00Z', fonte: 'Instagram', cerca: 'cerco iyengar vicino a casa' }] }));
  assert.equal(s[0].titolo, 'Portare alla prima lezione di Iyengar');
  assert.match(s[0].testo, /C'è 1 richiesta su Iyengar/);
  assert.match(s[0].testo, /Qui, e solo qui, si può scrivere il prezzo della prova/);
  assert.match(s[0].perche, /1 richiesta senza prova/);
});

test('cosa promuovere: una proposta già registrata non torna, e con pochi dati non si propone niente', () => {
  const s = suggerimentiPromozione(dati(), ['Far conoscere Iyengar']);
  assert.ok(!s.some((x) => x.titolo === 'Far conoscere Iyengar'));
  const poche = reportPromozione(dati({ pren: tante('ash', '2026-11-05', 4) }));
  assert.equal(poche.suggerimenti.length, 0);
  assert.equal(poche.pochiDati, true);
  assert.ok(poche.righe[0].includes('pochi dati'));
});

test('cosa promuovere: il resoconto spiega il perché senza classifiche e senza pratiche con pochi dati', () => {
  const r = reportPromozione(dati());
  assert.equal(r.righe[0], 'Questa settimana propongo due cose:');
  assert.ok(r.righe.some((x) => x.startsWith('Ashtanga:')));
  assert.ok(r.righe.some((x) => x === 'Pochi dati per Vinyasa: non ne parlo.'));
  senzaTrattiniLunghi(r.righe);
});

test('riepilogo: al massimo cinque righe; le proposte solo a chi può', () => {
  const ev = [{ titolo: 'Approfondimento', tipo: 'workshop', da: '2026-11-15', posti: 15, presi: 6 }];
  const co = [{ fase: 'interessato', creatoIl: '2026-11-06T10:00:00Z', fonte: 'Instagram', cerca: null }];
  const r = riepilogoSettimana(dati({ eventi: ev, contatti: co }), true);
  assert.ok(r.righe.length <= 5 && r.righe.length >= 4, r.righe.join(' | '));
  assert.ok(r.righe.some((x) => x.startsWith('Prossimi 7 giorni:')));
  assert.ok(r.righe.some((x) => x === 'Contatti nuovi: 1.'));
  assert.ok(r.righe.some((x) => x === 'Prossimo evento: Approfondimento, 15/11, 6 iscritti su 15.'));
  assert.ok(r.righe.at(-1)?.startsWith('Da valutare:'));
  const insegnante = riepilogoSettimana(dati({ eventi: ev, contatti: co }), false);
  assert.ok(!insegnante.righe.some((x) => x.startsWith('Da valutare')));
  senzaTrattiniLunghi([...r.righe, ...insegnante.righe]);
});
