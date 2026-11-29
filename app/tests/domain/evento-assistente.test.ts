import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  controllaMessaggio, dataLunga, datiNuovoEvento, daModulo, estraiACodice, moduloDa, prossimaDomanda, riepilogo, risolviData, unisci, BOZZA_VUOTA,
} from '../../src/domain/evento-assistente.ts';
import { LUOGHI } from '../../src/config/luoghi.ts';

// Oggi è sabato 7 novembre 2026.
const OGGI = '2026-11-07';

test('messaggio: breve, senza telefoni né email (arriva a un servizio esterno)', () => {
  assert.equal(controllaMessaggio('  approfondimento   domenica 22 novembre alle 9 a Colico, 40 euro ').ok, true);
  assert.equal(controllaMessaggio('ok').ok, false);
  assert.equal(controllaMessaggio('x'.repeat(401)).ok, false);
  for (const t of ['chiama maria al 328 767 5966', 'scrivi a anna@esempio.it', '3287675966']) {
    const r = controllaMessaggio(t);
    assert.equal(r.ok, false);
    assert.match(r.ok ? '' : r.motivo, /telefono|email|telefoni/);
  }
  assert.equal(controllaMessaggio('seminario il 2026-11-28 alle 15').ok, true, 'una data non è un telefono');
});

test('date: "domenica 22", "il 15", "22 novembre", "domani", "domenica"', () => {
  assert.deepEqual(risolviData({ giorno: 22, giornoSettimana: 'domenica' }, OGGI), { ok: true, data: '2026-11-22' });
  assert.deepEqual(risolviData({ giorno: 22, mese: 11 }, OGGI), { ok: true, data: '2026-11-22' });
  assert.deepEqual(risolviData({ giorno: 15 }, OGGI), { ok: true, data: '2026-11-15' });
  assert.deepEqual(risolviData({ giorno: 3 }, OGGI), { ok: true, data: '2026-12-03' }, 'il 3 è passato questo mese: il prossimo');
  assert.deepEqual(risolviData({ relativa: 'domani' }, OGGI), { ok: true, data: '2026-11-08' });
  assert.deepEqual(risolviData({ relativa: 'oggi' }, OGGI), { ok: true, data: OGGI });
  assert.deepEqual(risolviData({ giornoSettimana: 'domenica' }, OGGI), { ok: true, data: '2026-11-08' });
  assert.deepEqual(risolviData({ giornoSettimana: 'sabato' }, OGGI), { ok: true, data: '2026-11-14' }, 'oggi è sabato: il prossimo');
  assert.deepEqual(risolviData({ giornoSettimana: 'Giovedì' }, OGGI), { ok: true, data: '2026-11-12' });
});

test('date: passate, impossibili o che non tornano si rifiutano', () => {
  assert.deepEqual(risolviData({ giorno: 5, mese: 10 }, OGGI), { ok: false, motivo: 'passata' });
  assert.deepEqual(risolviData({ giorno: 22, mese: 11, anno: 2025 }, OGGI), { ok: false, motivo: 'passata' });
  assert.deepEqual(risolviData({ giorno: 31, mese: 2 }, OGGI), { ok: false, motivo: 'non_valida' });
  assert.deepEqual(risolviData({ giorno: 22, mese: 11, giornoSettimana: 'lunedì' }, OGGI), { ok: false, motivo: 'incoerente' });
  assert.deepEqual(risolviData({ giorno: 23, giornoSettimana: 'domenica' }, OGGI).ok, false, '23 novembre non è domenica e nemmeno i mesi dopo lo sono finché non capita');
  assert.deepEqual(risolviData({ giorno: 40 }, OGGI), { ok: false, motivo: 'non_valida' });
  assert.deepEqual(risolviData({ giornoSettimana: 'domenicaa' }, OGGI), { ok: false, motivo: 'non_valida' });
  assert.deepEqual(risolviData({ giorno: 22, mese: 11, anno: 2030 }, OGGI), { ok: false, motivo: 'non_valida' });
  assert.deepEqual(risolviData(null, OGGI), { ok: false, motivo: 'mancante' });
  assert.deepEqual(risolviData({}, OGGI), { ok: false, motivo: 'mancante' });
});

test('dalla frase di esempio a un evento completo, con "Giusto?"', () => {
  const d = estraiACodice("c'è un nuovo approfondimento domenica 22 novembre alle 9 a Colico, 40 euro, 30 per chi è iscritto, con Glenda e Mattia");
  const { bozza, problemi } = unisci(BOZZA_VUOTA, d, OGGI);
  assert.deepEqual(problemi, []);
  assert.equal(bozza.tipo, 'workshop');
  assert.equal(bozza.da, '2026-11-22');
  assert.equal(bozza.ora, '9:00');
  assert.equal(bozza.luogo, LUOGHI.pozzo);
  assert.equal(bozza.prezzoEuro, 40);
  assert.equal(bozza.prezzoIscritti, 30);
  assert.deepEqual(bozza.insegnanti, ['Glenda', 'Mattia']);
  assert.equal(prossimaDomanda(bozza), null);
  assert.equal(riepilogo(bozza, 'pozzo', OGGI), 'Ho capito: Approfondimento, domenica 22 novembre, 9:00, Colico, 40 euro (30 per chi è iscritto), con Glenda e Mattia. 15 posti (li cambi nel Programma). Giusto?');
  const n = datiNuovoEvento(bozza, 'pozzo');
  assert.deepEqual([n.tipo, n.titolo, n.da, n.ora, n.prezzoEuro, n.suRichiesta, n.prezzoIscritti, n.posti, n.anche], ['workshop', 'Approfondimento', '2026-11-22', '9:00', 40, false, 30, 15, false]);
  assert.deepEqual(n.insegnanti, ['Glenda', 'Mattia']);
});

test('una domanda alla volta, nell\'ordine: tipo, giorno, ora', () => {
  let b = unisci(BOZZA_VUOTA, estraiACodice('domenica 22 novembre'), OGGI).bozza;
  assert.equal(prossimaDomanda(b), 'Che cosa è: un approfondimento, un seminario, un incontro o un ritiro?');
  b = unisci(b, { tipo: 'seminario' }, OGGI).bozza;
  assert.equal(prossimaDomanda(b), 'A che ora comincia?');
  b = unisci(b, estraiACodice('alle 15.30'), OGGI).bozza;
  assert.equal(b.ora, '15:30');
  assert.equal(prossimaDomanda(b), null);
  assert.equal(prossimaDomanda(unisci(BOZZA_VUOTA, {}, OGGI).bozza), 'Che cosa è: un approfondimento, un seminario, un incontro o un ritiro?');
  assert.equal(prossimaDomanda({ tipo: 'workshop', insegnanti: [] }), 'Che giorno è?');
});

test('un ritiro non chiede l\'ora ma chiede quando finisce', () => {
  let b = unisci(BOZZA_VUOTA, { tipo: 'ritiro', data: { giorno: 29, mese: 5, anno: 2027 } }, OGGI).bozza;
  assert.equal(prossimaDomanda(b), 'Che giorno finisce?');
  b = unisci(b, { fine: { giorno: 3, mese: 6, anno: 2027 } }, OGGI).bozza;
  assert.equal(prossimaDomanda(b), null);
  assert.match(riepilogo(b, 'tribu', OGGI), /dal sabato 29 maggio 2027 al giovedì 3 giugno 2027/);
  assert.equal(datiNuovoEvento(b, 'tribu').a, '2027-06-03');
  assert.equal(datiNuovoEvento(b, 'tribu').ora, '');
});

test('prezzi e posti solo se detti; luogo predefinito = lo studio di chi scrive; "anche all\'altro studio" solo se detto', () => {
  const b = unisci(BOZZA_VUOTA, { tipo: 'incontro', data: { giorno: 15 }, ora: '16:00' }, OGGI).bozza;
  const r = riepilogo(b, 'tribu', OGGI);
  assert.match(r, /prezzo su richiesta/);
  assert.match(r, /30 posti \(li cambi nel Programma\)/);
  assert.doesNotMatch(r, /altro studio/);
  const n = datiNuovoEvento(b, 'tribu');
  assert.equal(n.luogo, LUOGHI.tribu);
  assert.equal(n.suRichiesta, true);
  assert.equal(n.anche, false);
  assert.equal(datiNuovoEvento(unisci(b, { ancheAltroStudio: true }, OGGI).bozza, 'tribu').anche, true);
  assert.equal(datiNuovoEvento(unisci(b, { ancheAltroStudio: false }, OGGI).bozza, 'tribu').anche, false);
});

test('date passate: la bozza non si tiene la data e dice cosa chiedere', () => {
  const r = unisci({ tipo: 'workshop', insegnanti: [], da: '2026-11-22' }, { data: { giorno: 5, mese: 10 } }, OGGI);
  assert.deepEqual(r.problemi, ['Quella data è già passata: che giorno è?']);
  assert.equal(r.bozza.da, undefined);
});

test('dati strani dal modello: tipi sbagliati, nomi con numeri, testi con telefoni, numeri fuori misura', () => {
  const r = unisci(BOZZA_VUOTA, {
    tipo: 'cena', titolo: 'Serata con 3287675966', luogo: 'scrivi a x@y.it', prezzoEuro: -5, posti: 0, ora: '25:00', insegnanti: ['Glenda', 'Mario3', 'a'.repeat(40)],
  } as never, OGGI);
  assert.equal(r.bozza.tipo, undefined);
  assert.equal(r.bozza.titolo, undefined);
  assert.equal(r.bozza.luogo, undefined);
  assert.equal(r.bozza.prezzoEuro, undefined);
  assert.equal(r.bozza.posti, undefined);
  assert.equal(r.bozza.ora, undefined);
  assert.deepEqual(r.bozza.insegnanti, ['Glenda']);
  assert.equal(unisci(BOZZA_VUOTA, { tipo: 'Approfondimento' }, OGGI).bozza.tipo, 'workshop');
});

test('il ripiego a codice capisce solo ciò che è certo', () => {
  assert.deepEqual(estraiACodice('boh'), {});
  const d = estraiACodice('seminario il 28 novembre alle 15, 90 euro, 20 posti, a Cassola');
  assert.equal(d.tipo, 'seminario');
  assert.deepEqual(d.data, { giorno: 28, mese: 11 });
  assert.equal(d.ora, '15:00');
  assert.equal(d.prezzoEuro, 90);
  assert.equal(d.posti, 20);
  assert.equal(d.luogo, 'Cassola');
  assert.equal(estraiACodice('domani alle 18:30').data?.relativa, 'domani');
});

test('il modulo di ripiego passa dagli stessi controlli e si precompila con quello che si sa', () => {
  const m = { tipo: 'workshop', titolo: '', data: '2026-11-22', fine: '', ora: '09:00', luogo: 'Colico', prezzo: '40', posti: '', insegnanti: 'Glenda e Mattia' };
  const r = daModulo(m, BOZZA_VUOTA, OGGI);
  assert.deepEqual(r.problemi, []);
  assert.equal(r.bozza.da, '2026-11-22');
  assert.equal(r.bozza.ora, '9:00');
  assert.deepEqual(r.bozza.insegnanti, ['Glenda', 'Mattia']);
  assert.equal(daModulo({ ...m, data: '2026-10-05' }, BOZZA_VUOTA, OGGI).problemi.length, 1);
  assert.deepEqual(moduloDa(r.bozza).data, '2026-11-22');
  assert.equal(moduloDa(r.bozza).ora, '09:00');
  assert.equal(dataLunga('2026-11-22', OGGI), 'domenica 22 novembre');
  assert.equal(dataLunga('2027-01-10', OGGI), 'domenica 10 gennaio 2027');
});
