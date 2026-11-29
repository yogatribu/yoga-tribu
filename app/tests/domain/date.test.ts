import { test } from 'node:test';
import assert from 'node:assert/strict';
import { giornoDellaSettimana, giorniDellaSettimana, lunedi } from '../../src/domain/date.ts';

test('giorno della settimana: 0 domenica ... 6 sabato', () => {
  assert.equal(giornoDellaSettimana('2026-11-02'), 1); // lunedì
  assert.equal(giornoDellaSettimana('2026-11-08'), 0); // domenica
  assert.equal(giornoDellaSettimana('2026-11-07'), 6);
});

test('il lunedì della settimana, anche partendo da domenica e a cavallo dell\'anno', () => {
  assert.equal(lunedi('2026-11-02'), '2026-11-02');
  assert.equal(lunedi('2026-11-08'), '2026-11-02');
  assert.equal(lunedi('2027-01-01'), '2026-12-28');
});

test('sette giorni da lunedì a domenica', () => {
  const g = giorniDellaSettimana('2026-11-02');
  assert.equal(g.length, 7);
  assert.equal(g[0], '2026-11-02');
  assert.equal(g[6], '2026-11-08');
});

import { istanteRoma, oggi, oraRoma } from '../../src/domain/date.ts';
import { disdettaInTempo, minutiAllaLezione } from '../../src/domain/prenotazioni.ts';

// Problema 17: l'ora delle lezioni è sempre quella di Roma, anche se chi gestisce lo studio è in un altro fuso.
const FUSI = ['Europe/Rome', 'Africa/Casablanca', 'America/New_York', 'Pacific/Auckland', 'UTC'];

test('istante a Roma: ora legale e ora solare', () => {
  assert.equal(new Date(istanteRoma('2026-07-10', '19:15')).toISOString(), '2026-07-10T17:15:00.000Z'); // estate: UTC+2
  assert.equal(new Date(istanteRoma('2026-11-10', '19:15')).toISOString(), '2026-11-10T18:15:00.000Z'); // inverno: UTC+1
  assert.equal(new Date(istanteRoma('2026-03-29', '10:00')).toISOString(), '2026-03-29T08:00:00.000Z'); // giorno del cambio all'ora legale, dopo le 3
  assert.equal(new Date(istanteRoma('2026-10-25', '10:00')).toISOString(), '2026-10-25T09:00:00.000Z'); // giorno del ritorno all'ora solare
});

test('i minuti alla lezione e "oggi" non dipendono dal fuso del telefono', () => {
  const precedente = process.env.TZ;
  try {
    for (const fuso of FUSI) {
      process.env.TZ = fuso;
      // Le 17:30 a Roma in estate (15:30 UTC): la lezione delle 19:15 è tra 105 minuti, quindi la disdetta è tardiva.
      const adesso = new Date('2026-07-10T15:30:00Z');
      assert.equal(minutiAllaLezione('2026-07-10', '19:15', adesso), 105, fuso);
      assert.equal(disdettaInTempo(minutiAllaLezione('2026-07-10', '19:15', adesso)), false, fuso);
      // Le 23:30 a Roma sono ancora il 10 luglio, anche se in altri fusi è già il giorno dopo (o ancora il giorno prima)
      const tardi = new Date('2026-07-10T21:30:00Z');
      assert.equal(oggi(tardi), '2026-07-10', fuso);
      assert.equal(oraRoma(tardi), 23, fuso);
      // Mezzanotte e mezza a Roma: è già l'11
      assert.equal(oggi(new Date('2026-07-10T22:30:00Z')), '2026-07-11', fuso);
      assert.equal(oggi(new Date('2026-12-31T23:30:00Z')), '2027-01-01', fuso);
    }
  } finally {
    if (precedente === undefined) delete process.env.TZ; else process.env.TZ = precedente;
  }
});
