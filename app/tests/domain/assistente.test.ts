import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AZIONI, azioniPer, rispondi, titoliRecenti, type PropostaRegistro } from '../../src/domain/assistente.ts';
import type { DatiReport } from '../../src/domain/assistente-report.ts';
import type { Modello } from '../../src/domain/programma.ts';
import type { Prenotazione } from '../../src/domain/prenotazioni.ts';

const m = (id: string, giorno: number, stile: string, posti = 10): Modello => ({ id, giorno, ora: '18:00', stile, tipo: 'Lezione', insegnante: 'Victor', durataMin: null, posti, attivo: true });
let n = 0;
const tante = (modelloId: string, data: string, quante: number): Prenotazione[] => Array.from({ length: quante }, () => ({ id: `p${n++}`, modelloId, data, personId: `x${n}`, stato: 'prenotata', disdettaIl: null, minutiPrima: null }));
const dati: DatiReport = {
  oggi: '2026-11-07', studio: 'tribu', modelli: [m('a', 4, 'ashtanga')], blocchi: [], eventi: [], contatti: [], iscrittiIl: [],
  pren: ['2026-10-15', '2026-10-22', '2026-10-29', '2026-11-05'].flatMap((g) => tante('a', g, 6)),
};

test('i pulsanti: "Cosa promuovere" solo a chi gestisce lo studio', () => {
  assert.equal(AZIONI.length, 6);
  assert.deepEqual(azioniPer(false).map((a) => a.chiave), ['riepilogo', 'occupazione', 'posti', 'interessati', 'eventi']);
  assert.equal(azioniPer(true).at(-1)?.chiave, 'promuovere');
});

test('ogni pulsante risponde con righe e fonti, senza suggerimenti tranne "Cosa promuovere"', () => {
  for (const a of AZIONI) {
    const r = rispondi(a.chiave, dati, true);
    assert.ok(r.righe.length > 0 && r.fonti.length > 0, a.chiave);
    if (a.chiave !== 'promuovere') assert.equal(r.suggerimenti.length, 0, a.chiave);
    for (const riga of r.righe) assert.doesNotMatch(riga, /—|–|reel/i, riga);
  }
});

test('un insegnante che prova a chiedere "Cosa promuovere" riceve solo il riepilogo, senza suggerimenti', () => {
  const r = rispondi('promuovere', dati, false);
  assert.equal(r.suggerimenti.length, 0);
  assert.equal(r.titolo, 'Questa settimana');
});

test('titoli recenti: solo l\'ultima settimana, di ogni stato', () => {
  const p = (titolo: string, creatoIl: string, stato: PropostaRegistro['stato']): PropostaRegistro => ({ id: titolo, tipo: 'suggerimento', titolo, testo: '', perche: '', stato, creatoIl, decisoDa: null, decisoIl: null });
  assert.deepEqual(titoliRecenti([p('A', '2026-11-05T10:00:00Z', 'scartata'), p('B', '2026-11-01T10:00:00Z', 'confermata'), p('C', '2026-10-01T10:00:00Z', 'confermata'), p('D', '2026-11-06T10:00:00Z', 'attesa')], '2026-11-07'), ['A', 'B', 'D']);
});
