import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ago, disdettaInTempo, minutiAllaLezione, postiLiberi, primoDellaLista, puoPrenotare, statoAllievo, ultimaLezione, lezioniFatte, type Prenotazione,
} from '../../src/domain/prenotazioni.ts';

const p = (o: Partial<Prenotazione> & { creato?: string } = {}) => ({ id: 'b', modelloId: 'm', data: '2026-11-10', personId: 'p1', stato: 'prenotata' as const, disdettaIl: null, minutiPrima: null, creato: '2026-11-01', ...o });

test('minuti alla lezione e disdetta: oltre 2 ore il credito torna', () => {
  // Il 10 novembre a Roma è ora solare (UTC+1): le 17:15 di Roma sono le 16:15 UTC.
  assert.equal(minutiAllaLezione('2026-11-10', '19:15', new Date('2026-11-10T16:15:00Z')), 120);
  assert.equal(disdettaInTempo(121), true);
  assert.equal(disdettaInTempo(120), false);
  assert.equal(disdettaInTempo(30), false);
  assert.equal(minutiAllaLezione('2026-11-10', '07:00', new Date('2026-11-10T07:00:00Z')), -60);
});

test('posti liberi: contano solo le prenotate, non la lista né le disdette', () => {
  const l = [p(), p({ personId: 'p2' }), p({ personId: 'p3', stato: 'lista' }), p({ personId: 'p4', stato: 'annullata' })];
  assert.equal(postiLiberi(3, l), 1);
  assert.equal(postiLiberi(2, l), 0);
});

test('prenotare: crediti, doppioni, posti, lezione iniziata', () => {
  const ok = { creditiIllimitati: false, saldo: 3 };
  assert.deepEqual(puoPrenotare(ok, 15, [], 'p1', false), { ok: true });
  assert.equal(puoPrenotare({ creditiIllimitati: false, saldo: 0 }, 15, [], 'p1', false).ok, false);
  assert.deepEqual(puoPrenotare({ creditiIllimitati: true, saldo: 0 }, 15, [], 'p1', false), { ok: true });
  assert.equal(puoPrenotare(ok, 15, [p()], 'p1', false).ok, false);
  assert.equal(puoPrenotare(ok, 1, [p({ personId: 'p9' })], 'p1', false).ok, false);
  assert.equal(puoPrenotare(ok, 15, [], 'p1', true).ok, false);
});

test('lista d\'attesa: entra il primo che ha ancora un credito', () => {
  const l = [p({ personId: 'a', stato: 'lista', creato: '2026-11-01' }), p({ personId: 'b', stato: 'lista', creato: '2026-11-02' })];
  assert.equal(primoDellaLista(l, { a: { creditiIllimitati: false, saldo: 0 }, b: { creditiIllimitati: false, saldo: 2 } })?.personId, 'b');
  assert.equal(primoDellaLista(l, { a: { creditiIllimitati: false, saldo: 1 }, b: { creditiIllimitati: false, saldo: 2 } })?.personId, 'a');
  assert.equal(primoDellaLista(l, { a: { creditiIllimitati: false, saldo: 0 }, b: { creditiIllimitati: false, saldo: 0 } }), null);
});

test('stato dell\'allievo come nel prototipo', () => {
  const oggi = '2026-11-02';
  assert.equal(statoAllievo(1, '2026-10-30', '2026-10-30', oggi), 'In prova');
  assert.equal(statoAllievo(5, '2026-10-20', '2026-10-30', oggi), 'Nuovo ingresso');
  assert.equal(statoAllievo(20, '2025-01-01', '2026-10-25', oggi), 'Regolare');
  assert.equal(statoAllievo(20, '2025-01-01', '2026-10-10', oggi), 'A rischio');
  assert.equal(statoAllievo(20, '2025-01-01', '2026-08-01', oggi), 'In pausa');
  assert.equal(statoAllievo(20, '2025-01-01', null, oggi), 'In pausa');
});

test('ultima lezione e lezioni fatte: solo prenotate (non disdette, nemmeno tardi) con data passata o di oggi', () => {
  const l = [p({ data: '2026-10-20' }), p({ data: '2026-10-30' }), p({ data: '2026-11-10' }), p({ data: '2026-10-25', stato: 'annullata' }), p({ data: '2026-10-28', stato: 'tardiva' }), p({ data: '2026-10-29', stato: 'restituita' })];
  assert.equal(lezioniFatte(l, '2026-11-02').length, 2);
  assert.equal(ultimaLezione(l, '2026-11-02'), '2026-10-30');
  // una persona che disdice sempre tardi non risulta "Regolare": non c'era a nessuna lezione
  const sempreTardi = ['2026-10-26', '2026-10-28', '2026-10-30'].map((data) => p({ data, stato: 'tardiva' }));
  assert.equal(lezioniFatte(sempreTardi, '2026-11-02').length, 0);
  assert.equal(statoAllievo(lezioniFatte(sempreTardi, '2026-11-02').length, '2025-01-01', ultimaLezione(sempreTardi, '2026-11-02'), '2026-11-02'), 'In prova');
  assert.equal(lezioniFatte([p({ data: '2026-11-02' })], '2026-11-02').length, 1); // oggi conta
  assert.equal(lezioniFatte([p({ data: '2026-11-03' })], '2026-11-02').length, 0); // domani no
  assert.equal(ultimaLezione([], '2026-11-02'), null);
});

test('ago', () => {
  assert.equal(ago(0), 'oggi');
  assert.equal(ago(1), 'ieri');
  assert.equal(ago(8), '8 giorni fa');
});
