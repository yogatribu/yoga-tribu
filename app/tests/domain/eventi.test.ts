import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  altroStudio, condiviso, coorti, completo, dateIncontri, eventiDelGiorno, iscrittiAltroStudio, prossimiEventi, fase, liberi, occupati, orarioPercorso, prossimoIncontro, stato, testoPassoSuccessivo,
  validaNuovoEvento, validaNuovoPercorso, type Evento,
} from '../../src/domain/eventi.ts';

const ev = (o: Partial<Evento> = {}): Evento => ({
  id: 'e1', tipo: 'percorso', titolo: 'Massaggio neonatale', descrizione: null, da: '2026-11-10', a: '2026-12-01', dateIncontri: null, ora: '10:15', orario: null,
  luogo: 'Studio', prezzoCent: null, suRichiesta: true, posti: 15, iscrittiFissi: 12, listaFissa: 0, studioOrigine: 'tribu', soloStudio: 'tribu',
  insegnanti: ['Sara'], passo: 'neonatale', chiuso: false, slug: null, contenuto: {}, ...o,
});
const isc = (...stati: ('in_attesa' | 'confermata' | 'lista')[]) => stati.map((s) => ({ stato: s }));

test('posti: gli iscritti fissi più chi è in attesa o confermato, non la lista', () => {
  assert.equal(occupati(ev(), isc('confermata', 'in_attesa', 'lista')), 14);
  assert.equal(liberi(ev(), isc('confermata', 'in_attesa', 'lista')), 1);
  assert.equal(liberi(ev(), isc('confermata', 'confermata', 'confermata', 'confermata')), 0);
});

test('al completo: senza posti o chiuso a mano; stato', () => {
  assert.equal(completo(ev(), isc('confermata', 'confermata', 'confermata')), true);
  assert.equal(completo(ev({ iscrittiFissi: 2 }), []), false);
  assert.equal(completo(ev({ iscrittiFissi: 2, chiuso: true }), []), true);
  assert.deepEqual(stato(ev({ iscrittiFissi: 2 }), []), { testo: 'Aperto', tono: 'ok' });
  assert.deepEqual(stato(ev({ iscrittiFissi: 12 }), []), { testo: 'Ultimi posti', tono: 'w' });
  assert.deepEqual(stato(ev({ iscrittiFissi: 15 }), []), { testo: 'Al completo', tono: 'w' });
});

test('fase del percorso rispetto a oggi', () => {
  assert.equal(fase(ev(), '2026-11-02'), 'prossimo');
  assert.equal(fase(ev(), '2026-11-10'), 'incorso');
  assert.equal(fase(ev(), '2026-12-01'), 'incorso');
  assert.equal(fase(ev(), '2026-12-02'), 'finito');
});

test('prossimo incontro e numero d\'ordine', () => {
  const e = ev({ dateIncontri: ['2026-11-10', '2026-11-17', '2026-11-24', '2026-12-01'] });
  assert.deepEqual(prossimoIncontro(e, '2026-11-12'), { data: '2026-11-17', n: 2, tot: 4 });
  assert.equal(prossimoIncontro(e, '2026-12-02'), null);
});

test('coorti: percorsi finiti o in chiusura entro una settimana, non troppo vecchi', () => {
  const finito = ev({ id: 'a', da: '2026-10-05', a: '2026-10-26' });
  const incorso = ev({ id: 'b', da: '2026-10-26', a: '2026-11-05' });
  const lontano = ev({ id: 'c', da: '2026-11-20', a: '2026-12-10' });
  const vecchio = ev({ id: 'd', da: '2026-06-01', a: '2026-06-22' });
  assert.deepEqual(coorti([finito, incorso, lontano, vecchio], '2026-11-02').map((x) => x.id), ['a', 'b']);
});

test('messaggio del passo dopo: usa il nome e non parla di salute', () => {
  const t = testoPassoSuccessivo('gravidanza', 'Chiara Bianchi');
  assert.match(t, /^Ciao Chiara, è stato un piacere averti nel percorso\./);
  assert.match(t, /massaggio neonatale/);
  assert.match(t, /Sara$/);
  assert.doesNotMatch(t, /infortun|salute|incint/i);
});

test('date degli incontri: una a settimana', () => {
  assert.deepEqual(dateIncontri('2026-11-12', 3), ['2026-11-12', '2026-11-19', '2026-11-26']);
  assert.equal(orarioPercorso('2026-11-12', '20:00', 4), 'Giovedì 20:00 · 4 incontri');
});

test('nuovo percorso e nuovo evento: controlli', () => {
  assert.deepEqual(validaNuovoPercorso('2026-11-12', 4, 15, '2026-11-02'), { ok: true });
  assert.equal(validaNuovoPercorso('', 4, 15, '2026-11-02').ok, false);
  assert.equal(validaNuovoPercorso('2026-10-01', 4, 15, '2026-11-02').ok, false);
  assert.equal(validaNuovoPercorso('2026-11-12', 13, 15, '2026-11-02').ok, false);
  assert.equal(validaNuovoPercorso('2026-11-12', 4, 0, '2026-11-02').ok, false);
  assert.deepEqual(validaNuovoEvento('Ritiro', 'ritiro', '2026-11-12', '2026-11-14', 20), { ok: true });
  assert.equal(validaNuovoEvento('Ritiro', 'ritiro', '2026-11-12', '2026-11-10', 20).ok, false);
  assert.equal(validaNuovoEvento('', 'workshop', '2026-11-12', '', 20).ok, false);
});


import { eventiAlCompleto } from '../../src/domain/eventi.ts';

test('eventi al completo: solo futuri, del proprio studio, con posti finiti o iscrizioni chiuse', () => {
  const base = { tipo: 'workshop', titolo: 'x', descrizione: null, a: null, dateIncontri: null, ora: null, orario: null, luogo: 'l', prezzoCent: null, suRichiesta: false, posti: 10, iscrittiFissi: 2, listaFissa: 0, studioOrigine: 'tribu', soloStudio: null, insegnanti: [], passo: null, chiuso: false } as const;
  const ev = (id: string, o: object = {}) => ({ ...base, id, da: '2026-12-01', ...o }) as unknown as Parameters<typeof eventiAlCompleto>[0][number];
  const lista = [ev('pieno'), ev('aperto'), ev('chiuso', { chiuso: true }), ev('passato', { da: '2026-10-01' }), ev('altro', { soloStudio: 'pozzo' })];
  const r = eventiAlCompleto(lista, { pieno: 10, aperto: 5, passato: 10, altro: 10 }, '2026-11-04', 'tribu').map((e) => e.id);
  assert.deepEqual(r, ['pieno', 'chiuso']);
});

import { dateEvento } from '../../src/domain/eventi.ts';

test('date di un evento: senza vuoti né doppioni, in ordine', () => {
  assert.deepEqual(dateEvento(['2026-12-06', '', '2026-12-04', '2026-12-06', ' 2026-12-05 ']), ['2026-12-04', '2026-12-05', '2026-12-06']);
  assert.deepEqual(dateEvento(['', '']), []);
});

test('evento condiviso: pubblicato in entrambi gli studi se non è riservato a uno', () => {
  assert.equal(condiviso(ev({ soloStudio: null })), true);
  assert.equal(condiviso(ev({ soloStudio: 'tribu' })), false);
  assert.equal(altroStudio('tribu'), 'pozzo');
  assert.equal(altroStudio('pozzo'), 'tribu');
});

test('iscritti dell\'altro studio: posti presi meno fissi e meno quelli del proprio studio', () => {
  const e = ev({ iscrittiFissi: 3 });
  assert.equal(iscrittiAltroStudio(e, 3, []), 0);
  assert.equal(iscrittiAltroStudio(e, 5, isc('confermata', 'in_attesa')), 0);
  assert.equal(iscrittiAltroStudio(e, 8, isc('confermata', 'in_attesa')), 3);
  assert.equal(iscrittiAltroStudio(e, 5, isc('confermata', 'lista')), 1);
  assert.equal(iscrittiAltroStudio(e, 1, isc('confermata')), 0);
});

test('calendario: gli eventi che cadono in un giorno', () => {
  const ritiro = ev({ tipo: 'ritiro', da: '2026-11-10', a: '2026-11-13', soloStudio: null, dateIncontri: null });
  const seminario = ev({ id: 's', tipo: 'seminario', da: '2026-11-28', a: '2026-11-29', dateIncontri: ['2026-11-28', '2026-11-29'], soloStudio: 'tribu' });
  const multiData = ev({ id: 'm', tipo: 'incontro', da: '2026-11-01', a: '2026-11-15', dateIncontri: ['2026-11-01', '2026-11-15'], soloStudio: null });
  const percorso = ev({ id: 'p', tipo: 'percorso', da: '2026-11-11', a: '2026-11-11', dateIncontri: null });
  const delPozzo = ev({ id: 'z', tipo: 'workshop', da: '2026-11-11', a: null, dateIncontri: null, soloStudio: 'pozzo' });
  const tutti = [ritiro, seminario, multiData, percorso, delPozzo];
  assert.deepEqual(eventiDelGiorno(tutti, '2026-11-11', 'tribu').map((e) => e.id), ['e1']); // ritiro sì; percorso e evento del Pozzo no
  assert.deepEqual(eventiDelGiorno(tutti, '2026-11-11', 'pozzo').map((e) => e.id), ['e1', 'z']);
  assert.deepEqual(eventiDelGiorno(tutti, '2026-11-29', 'tribu').map((e) => e.id), ['s']);
  assert.deepEqual(eventiDelGiorno(tutti, '2026-11-29', 'pozzo').map((e) => e.id), []); // seminario solo di Tribù
  assert.deepEqual(eventiDelGiorno(tutti, '2026-11-08', 'tribu').map((e) => e.id), []); // un giorno in mezzo alle date scelte non conta
  assert.deepEqual(eventiDelGiorno(tutti, '2026-11-15', 'tribu').map((e) => e.id), ['m']);
});

test('calendario: i prossimi eventi in ordine, senza passati né percorsi', () => {
  const a = ev({ id: 'a', tipo: 'workshop', da: '2026-11-22', a: null, soloStudio: null });
  const b = ev({ id: 'b', tipo: 'ritiro', da: '2026-11-05', a: '2026-11-08', soloStudio: null });
  const c = ev({ id: 'c', tipo: 'workshop', da: '2026-11-01', a: null, soloStudio: null });
  const d = ev({ id: 'd', tipo: 'seminario', da: '2026-12-01', a: '2026-12-02', soloStudio: 'pozzo' });
  const e = ev({ id: 'e', tipo: 'percorso', da: '2026-11-10', a: '2026-12-01' });
  assert.deepEqual(prossimiEventi([a, b, c, d, e], '2026-11-06', 'tribu').map((x) => x.id), ['b', 'a']);
  assert.deepEqual(prossimiEventi([a, b, c, d, e], '2026-11-06', 'pozzo').map((x) => x.id), ['b', 'a', 'd']);
  assert.deepEqual(prossimiEventi([a, b, c, d, e], '2026-11-06', 'pozzo', 1).map((x) => x.id), ['b']);
});
