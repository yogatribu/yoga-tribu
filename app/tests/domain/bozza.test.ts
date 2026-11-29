import { test } from 'node:test';
import assert from 'node:assert/strict';
import { componiBozza, FRASE_STANDARD, puoScrivereBozza, richiestaBozza } from '../../src/domain/bozza.ts';
import { didascalia, type EventoPlanner, type Riga } from '../../src/domain/planner.ts';
import { diffGiorni } from '../../src/domain/date.ts';

const ev = (tipo: EventoPlanner['tipo'], extra: Partial<EventoPlanner> = {}): EventoPlanner => ({
  id: 'e1', tipo, titolo: 'Seminario intensivo Iyengar', data: '2026-11-28', fine: '2026-11-29', luogo: 'Studio Yoga Tribù', prezzoEuro: 90, posti: 20, con: 'Rachele Di Fino', orario: null, completo: false, extra: {}, ...extra,
});
const riga = (e: EventoPlanner | null, fase: Riga['fase'], off: number, fmt: Riga['fmt'] = 'carosello'): Riga => ({
  id: 'r1', ev: e, off, tipoL: 'Seminario', w: 5, fase, fmt, ob: 'Convertire: un assaggio del lavoro del seminario', span: 0, opz: false, ideal: '2026-11-14', giorni: 1, f: fmt, titoloEv: e?.titolo,
});

test('la richiesta contiene solo informazioni pubbliche dell\'evento, mai chi lo tiene né contatti', () => {
  const r = richiestaBozza(riga(ev('seminario'), 'promemoria', -14, 'post'), 'tribu', '2026-11-07');
  assert.ok(r);
  const testo = JSON.stringify(r);
  assert.doesNotMatch(testo, /Rachele|Di Fino|328|@|WhatsApp/);
  assert.deepEqual(Object.keys(r!).sort(), ['conversione', 'fase', 'fine', 'formato', 'giorniAllEvento', 'data', 'luogo', 'obiettivo', 'prezzoEuro', 'studio', 'tipo', 'titolo'].sort());
  assert.equal(r!.giorniAllEvento, 21);
});

test('il prezzo parte solo nei contenuti per iscriversi', () => {
  const conv = richiestaBozza(riga(ev('seminario'), 'promemoria', -14, 'post'), 'tribu', '2026-11-07');
  assert.equal(conv?.conversione, true);
  assert.equal(conv?.prezzoEuro, 90);
  const annuncio = richiestaBozza(riga(ev('seminario'), 'annuncio', -28), 'tribu', '2026-11-07');
  assert.equal(annuncio?.conversione, false);
  assert.equal(annuncio?.prezzoEuro, null);
});

test('Salute femminile, Percorsi, fogli A4 e righe senza evento: niente assistente', () => {
  assert.equal(richiestaBozza(riga(ev('salute'), 'annuncio', -10), 'tribu', '2026-11-07'), null);
  assert.equal(richiestaBozza(riga(ev('percorso'), 'annuncio', -21), 'tribu', '2026-11-07'), null);
  assert.equal(puoScrivereBozza(riga(ev('seminario'), 'annuncio', -28, 'a4')), false);
  assert.equal(puoScrivereBozza(riga(null, 'annuncio', -28)), false);
  assert.equal(puoScrivereBozza(riga(ev('ritiro'), 'annuncio', -56)), true);
});

test('la bozza dell\'assistente prende dalla standard solo invito a prenotare e hashtag (il numero giusto non lo scrive il modello)', () => {
  const r = riga(ev('seminario'), 'promemoria', -14, 'post');
  const standard = didascalia(r, '2026-11-07', '328 767 5966', '347 109 8694');
  const finale = componiBozza('Un fine settimana per praticare con calma.', standard);
  assert.ok(finale.startsWith('Un fine settimana per praticare con calma.'));
  assert.match(finale, /scrivici su WhatsApp al 328 767 5966/);
  assert.match(finale, /#yogatribu/);
  assert.doesNotMatch(finale, /Mancano \d+ giorni/, 'il testo della bozza standard non si ripete');
  assert.match(FRASE_STANDARD, /standard\.$/);
});

test('giorni tra due date', () => {
  assert.equal(diffGiorni('2026-11-28', '2026-11-07'), 21);
  assert.equal(diffGiorni('2026-11-07', '2026-11-28'), -21);
  assert.equal(diffGiorni('2026-03-29', '2026-03-28'), 1);
});
