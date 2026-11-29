import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calendarioEvento, codiceValido, dataBreve, dataLunga, formaDi, fotoRitiro, frasePerErrore, indirizzoRegalo, linkInvito, luogoBreve, messaggioInvito, normalizzaCodice, periodo,
} from '../../src/domain/regali.ts';

test('il codice scritto come capita diventa quello vero (come fa il database)', () => {
  assert.equal(normalizzaCodice('tri k7m-4qx'), 'TRI-K7M-4QX');
  assert.equal(normalizzaCodice('TRIK7M4QX'), 'TRI-K7M-4QX');
  assert.equal(normalizzaCodice('  tri-k7m-4qx '), 'TRI-K7M-4QX');
  assert.equal(normalizzaCodice('TRI-K7M'), 'TRIK7M');
  assert.equal(normalizzaCodice(''), '');
});

test('il codice ha la forma giusta: senza 0, O, 1, I, L', () => {
  assert.ok(codiceValido('TRI-K7M-4QX'));
  assert.ok(codiceValido('POZ-DVF-B4E'));
  assert.ok(!codiceValido('TRI-K0M-4QX'));
  assert.ok(!codiceValido('TRI-KIM-4QX'));
  assert.ok(!codiceValido('TRI-K7M-4QL'));
  assert.ok(!codiceValido('tri-k7m-4qx'));
  assert.ok(!codiceValido('TRI-K7M'));
});

test('la forma del biglietto cambia con il regalo', () => {
  const ev = (tipo: string) => ({ tipo, titolo: 'x', da: '2027-10-13', a: null, luogo: 'y', foto: null });
  assert.equal(formaDi({ tipo: 'lezioni', evento: null }), 'tessera');
  assert.equal(formaDi({ tipo: 'evento', evento: ev('ritiro') }), 'aereo');
  assert.equal(formaDi({ tipo: 'evento', evento: ev('seminario') }), 'cinema');
  assert.equal(formaDi({ tipo: 'evento', evento: ev('incontro') }), 'tagliando');
  assert.equal(formaDi({ tipo: 'evento', evento: ev('workshop') }), 'ingresso');
  assert.equal(formaDi({ tipo: 'evento', evento: null }), 'ingresso');
});

test('la foto del ritiro: quella dell\'evento, altrimenti una dei ritiri del sito, altrimenti niente', () => {
  const urlFoto = (p: string) => (p.startsWith('/') ? p : `https://x.supabase.co/storage/v1/object/public/eventi/${p}`);
  assert.equal(fotoRitiro({ titolo: 'Ritiro', luogo: 'Altrove', foto: 'tribu/mia.webp' }, urlFoto), 'https://x.supabase.co/storage/v1/object/public/eventi/tribu/mia.webp');
  assert.equal(fotoRitiro({ titolo: 'Ritiro Iyengar a Pantelleria', luogo: 'Scauri', foto: null }, urlFoto), '/images/pantelleria/hero_pantelleria.webp');
  assert.equal(fotoRitiro({ titolo: 'Ritiro Iyengar a Marrakech', luogo: 'Bab Zouina', foto: null }, urlFoto), '/images/marocco/hero_marocco.webp');
  assert.equal(fotoRitiro({ titolo: 'Ritiro', luogo: 'Altrove', foto: null }, urlFoto), null);
  assert.equal(fotoRitiro(null, urlFoto), null);
  // una foto non ammessa non passa e si ripiega sul resto
  assert.equal(fotoRitiro({ titolo: 'Ritiro a Pantelleria', luogo: 'x', foto: 'strana' }, () => null), '/images/pantelleria/hero_pantelleria.webp');
});

test('date e luoghi leggibili', () => {
  assert.equal(dataBreve('2027-10-13'), '13 ott');
  assert.equal(dataLunga('2027-10-13'), '13 ottobre 2027');
  assert.equal(periodo({ da: '2026-11-28', a: '2026-11-29' }), '28 nov - 29 nov');
  assert.equal(periodo({ da: '2026-11-15', a: null }), '15 nov');
  assert.equal(luogoBreve('Studio Yoga Tribù · San Giuseppe di Cassola'), 'San Giuseppe di Cassola');
  assert.equal(luogoBreve('Bab Zouina, Marrakech (Marocco)'), 'Bab Zouina');
});

test('il messaggio e il link non dicono cosa c\'è dentro', () => {
  const link = indirizzoRegalo('https://app.yogatribu.it/', 'tribu', 'TRI-K7M-4QX');
  assert.equal(link, 'https://app.yogatribu.it/?studio=tribu&regalo=TRI-K7M-4QX');
  const m = messaggioInvito({ per: 'Alessandra Prova' }, link);
  assert.equal(m, `Ciao Alessandra! Ho un regalo per te. Aprilo qui: ${link}`);
  assert.equal(messaggioInvito({ per: null }, link), `Ciao! Ho un regalo per te. Aprilo qui: ${link}`);
  assert.ok(!/ritiro|seminario|lezion|buono/i.test(m));
  assert.ok(linkInvito('393287675966', m).startsWith('https://wa.me/393287675966?text='));
  assert.ok(linkInvito(null, m).startsWith('https://wa.me/?text='));
});

test('il file di calendario è un giorno intero (o più) e protegge i caratteri speciali', () => {
  const ics = calendarioEvento({ titolo: 'Ritiro, Pantelleria; 2027', luogo: 'Scauri', da: '2027-10-13', a: '2027-10-17' }, 'abc', new Date('2026-11-10T10:00:00Z'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20271013'));
  assert.ok(ics.includes('DTEND;VALUE=DATE:20271018'));
  assert.ok(ics.includes('SUMMARY:Ritiro\\, Pantelleria\\; 2027'));
  assert.ok(ics.includes('DTSTAMP:20261110T100000Z'));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR') && ics.endsWith('END:VCALENDAR'));
  const uno = calendarioEvento({ titolo: 'Incontro', luogo: 'x', da: '2026-12-31', a: null }, 'z');
  assert.ok(uno.includes('DTEND;VALUE=DATE:20270101'));
});

test('le frasi per chi non può usare un regalo', () => {
  assert.match(frasePerErrore('usato', 'altro'), /già stato usato/);
  assert.match(frasePerErrore('completa', 'altro'), /resta valido/);
  assert.equal(frasePerErrore('boh', 'generica'), 'generica');
  assert.equal(frasePerErrore(undefined, 'generica'), 'generica');
});
