import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { caroselloModello, corpoTesto, fotoPerEvento, fotoRipetute, personeDaInsegnanti, personeHtml, quandoCarosello, TIPI_DI_PASSO, caroselloDaEvento, caroselloHtml, costruisci, daEvento, lum, lumN, meta, nuovoCarosello, slideCarosello, slug, TIPI, ErroreVolantino, type Dati, type Templates } from '../../src/domain/volantini.ts';
import type { Evento } from '../../src/domain/eventi.ts';

// I template veri, come li prepara scripts/sync-contenuti.mjs (stessa pulizia).
const T: Templates = {};
const sorgente = readFileSync(new URL('../../src/config/volantini-template.generated.ts', import.meta.url), 'utf8');
Object.assign(T, JSON.parse(sorgente.slice(sorgente.indexOf('{'), sorgente.lastIndexOf('}') + 1)));

const ev = (o: Partial<Evento> = {}): Evento => ({
  id: 'e1', tipo: 'workshop', titolo: 'Torsioni', descrizione: 'Una mattinata **dedicata** alle torsioni.', da: '2026-11-18', a: null, dateIncontri: null, ora: '9:00', orario: null, luogo: 'Studio Yoga Tribù · San Giuseppe di Cassola',
  prezzoCent: 3000, suRichiesta: false, posti: 15, iscrittiFissi: 0, listaFissa: 0, studioOrigine: 'tribu', soloStudio: null, insegnanti: ['Glenda', 'Mattia'], passo: null, chiuso: false, slug: null, contenuto: {}, ...o,
});
const base: Dati = { LUMINOSITA: 50, FOTO_X: 50, FOTO_Y: 40, FOTO: '/images/studio.webp' };

test('luminosità: il centro è il valore di prima, gli estremi sono i limiti', () => {
  assert.deepEqual(lum(50, { min: [0, .94], media: [.24, .96], max: [.55, .98] }), ['0.240', '0.960']);
  assert.deepEqual(lum(0, { min: [0, .94], media: [.24, .96], max: [.55, .98] }), ['0.000', '0.940']);
  assert.equal(lumN('scura'), 75);
  assert.equal(lumN(250), 100);
});

test('ogni tipo di post si compila da un evento senza lasciare segni vuoti, in post e in storia', () => {
  for (const [tipo] of TIPI) {
    if (tipo === 'carosello' || tipo === 'avviso-a4') continue;
    const { d } = daEvento(ev(), base);
    for (const fmt of meta(T, tipo).formati as ('post' | 'storia')[]) {
      const r = costruisci(T, tipo, fmt, { ...d, TITOLO: 'Ritrovare spazio\ncon le torsioni.' }, true);
      assert.ok(!/\{\{[A-Z0-9_]+\}\}/.test(r.html), `${tipo} ${fmt} ha segni vuoti`);
      assert.match(r.html, /Ritrovare spazio<br>con le torsioni\./);
      assert.doesNotMatch(r.html, /<script/i, `${tipo} ${fmt}: nessuno script dentro il volantino`);
      assert.ok(r.minTitolo > 0);
    }
  }
});

test('il grassetto con ** diventa <b> e il testo è protetto', () => {
  const r = costruisci(T, 'approfondimento', 'post', { ...base, TITOLO: 'Ciao', TESTO: 'Una **parola** e <script>' }, true);
  assert.match(r.html, /Una <b>parola<\/b> e &lt;script&gt;/);
});

test('il trattino lungo diventa corto e lo dice', () => {
  const r = costruisci(T, 'approfondimento', 'post', { ...base, TITOLO: 'A — B' }, true);
  assert.match(r.html, /A – B/);
  assert.deepEqual(r.avvisi, ['Ho sostituito il trattino lungo con un trattino corto.']);
});

test('esportando servono titolo e foto; in anteprima no', () => {
  assert.throws(() => costruisci(T, 'approfondimento', 'post', { ...base, TITOLO: '' }, false), ErroreVolantino);
  assert.throws(() => costruisci(T, 'approfondimento', 'post', { TITOLO: 'x' }, false), /foto/);
  assert.doesNotThrow(() => costruisci(T, 'approfondimento', 'post', { TITOLO: '' }, true));
});

test('le parti fisse si possono cambiare', () => {
  const m = meta(T, 'approfondimento');
  assert.ok(m.cta.length > 0);
  const r = costruisci(T, 'approfondimento', 'post', { ...base, TITOLO: 'x', CTA: 'Scrivici ora', TELEFONO: '347 109 8694' }, true);
  assert.match(r.html, /Scrivici ora/);
  assert.match(r.html, /347 109 8694/);
});

test("l'avviso A4 si compila e ha i suoi campi", () => {
  const m = meta(T, 'avviso-a4');
  assert.deepEqual(m.formati, ['a4']);
  const r = costruisci(T, 'avviso-a4', 'a4', { TITOLO: 'Orari da settembre', PARAGRAFO: 'Testo' }, true);
  assert.ok(!/\{\{[A-Z0-9_]+\}\}/.test(r.html));
});

test('da evento: tipo, quota, periodo e luogo del Pozzo', () => {
  const a = daEvento(ev({ tipo: 'ritiro', da: '2026-06-05', a: '2026-06-09', titolo: 'Ritiro in Marocco' }), base);
  assert.equal(a.tipo, 'ritiro');
  assert.equal(a.d.DATE, '5-9 giugno');
  assert.equal(a.d.FOTO, '/images/marocco/hero_marocco.webp');
  const b = daEvento(ev({ luogo: "Studio Pozzo dell'Eternità · Colico", prezzoCent: null, suRichiesta: true }), base);
  assert.match(String(b.d.LUOGO), /Colico/);
  assert.equal(b.d.QUOTA, '');
  assert.equal(daEvento(ev(), base).d.QUOTA, '30€');
  assert.equal(daEvento(ev({ tipo: 'percorso' }), base).tipo, 'salute-femminile');
});

test('slug del nome file', () => {
  assert.equal(slug('Ritrovare spazio\ncon le torsioni!'), 'ritrovare-spazio-con-le-torsioni');
  assert.equal(slug(''), 'volantino');
});

test('carosello: copertina, foto interne e chiusura facoltativa', () => {
  const k = nuovoCarosello('tribu');
  assert.equal(slideCarosello(k).length, 3);
  k.cta.on = true;
  const sl = slideCarosello(k);
  assert.equal(sl.length, 4);
  assert.equal(sl[3].tipo, 'cta');
  for (let i = 0; i < sl.length; i++) assert.ok(!/\{\{[A-Z0-9_]+\}\}/.test(caroselloHtml(T, k, i)), `slide ${i}`);
  assert.match(caroselloHtml(T, k, 3), /Scrivici su WhatsApp/);
  assert.throws(() => caroselloHtml(T, k, 9), /almeno una foto/);
  assert.equal(caroselloDaEvento(k, ev({ tipo: 'seminario', luogo: 'Pozzo · Colico' })).luogo, 'pozzo');
});

// ---- Modelli per i passi del calendario di pubblicazione ----

test('ogni modello di passo ha almeno un formato e si compila senza lasciare segni vuoti', () => {
  const esempi: Record<string, Dati> = {
    richiamo: { TITOLO: 'Ritiro a Pantelleria', CHI: 'con Glenda', DATA: '13 ottobre', QUANDO: 'Fra 3 giorni', QUOTA: '350€' },
    posti: { TITOLO: 'Ritiro a Pantelleria', DATA: '13 ottobre', POSTI: '4', POSTI_TESTO: 'posti ancora liberi' },
    completo: { TITOLO: 'Ritiro a Pantelleria', DATA: '13 ottobre', TESTO: 'I posti sono finiti.' },
    grazie: { TITOLO: "Grazie a chi c'era.", TESTO: 'Una bella mattina.' },
    oggi: { TITOLO: 'Approfondimento', OCCHIELLO: 'Oggi' },
    teaser: { TITOLO: 'Il tuo anno', DATA: '20 dicembre' },
    evidenza: { TITOLO: 'Ritiri' },
  };
  for (const tipo of TIPI_DI_PASSO) {
    const m = meta(T, tipo);
    assert.ok(m.formati.length >= 1, tipo);
    for (const f of m.formati) {
      const r = costruisci(T, tipo, f, { ...base, ...esempi[tipo] }, false);
      assert.doesNotMatch(r.html, /\{\{/, `${tipo} ${f}`);
    }
  }
  assert.deepEqual(meta(T, 'posti').formati, ['storia']);
  assert.deepEqual(meta(T, 'teaser').formati, ['post']);
});

test('i campi facoltativi vuoti spariscono: senza quota il richiamo non ha la quota, senza "prossimo" il grazie non ha il blocco', () => {
  const r = costruisci(T, 'richiamo', 'storia', { ...base, TITOLO: 'Torsioni', QUANDO: 'Domani', DATA: '18 ottobre' }, false);
  assert.doesNotMatch(r.html, /Quota/);
  assert.match(r.html, /Domani/);
  const g = costruisci(T, 'grazie', 'post', { ...base, TITOLO: 'Grazie', TESTO: 'Bello.' }, false);
  assert.doesNotMatch(g.html, /prossimo appuntamento/i);
});

test('"Al completo" ha il bottone della lista d\'attesa, gli altri quello di WhatsApp; nessun trattino lungo nei template nuovi', () => {
  assert.match(costruisci(T, 'completo', 'post', { ...base, TITOLO: 'X', TESTO: 'Y' }, false).html, /Iscriviti alla lista d'attesa/);
  assert.match(costruisci(T, 'richiamo', 'post', { ...base, TITOLO: 'X' }, false).html, /Scrivici su WhatsApp/);
  for (const tipo of TIPI_DI_PASSO) for (const f of ['post', 'storia']) { const h = T[`${f}-${tipo}`]; if (h) assert.doesNotMatch(h, /—/, `${f}-${tipo}`); }
});

test('testo di una slide: paragrafi, elenco con i pallini e righe di programma', () => {
  const h = corpoTesto('Una frase **importante**.\n- primo\n- secondo\nMattina | pratica\nSera | cena');
  assert.match(h, /<p class="testo">Una frase <b>importante<\/b>\.<\/p>/);
  assert.match(h, /<ul class="punti"><li>primo<\/li><li>secondo<\/li><\/ul>/);
  assert.match(h, /<div class="righe"><div class="riga"><span class="g">Mattina<\/span><span class="o">pratica<\/span>/);
  assert.equal(corpoTesto('  \n '), '');
  assert.doesNotMatch(corpoTesto('<script>'), /<script>/);
});

test('un carosello da modello ha la copertina con luogo, titolo, insegnanti e date, e le slide come quelle fatte a mano', () => {
  const k = caroselloModello('ritiro-giornate', { titolo: 'Ritiro a Marrakech', luogo: 'Bab Zouina, Marrakech', con: 'Glenda e Mattia', quando: '29 maggio - 3 giugno 2027', kicker: 'Ritiro' }, 'tribu', nuovoCarosello('tribu'));
  assert.equal(k.titolo, 'Una giornata\ntipo.', 'la copertina dice di cosa parla questo carosello');
  assert.equal(k.sub, 'Ritiro a Marrakech', 'e sotto c\'è il titolo dell\'evento');
  assert.equal(k.kicker, 'Ritiro');
  assert.equal(k.sopra, 'Bab Zouina, Marrakech');
  assert.equal(k.quando, '29 maggio - 3 giugno 2027');
  assert.equal(k.cta.on, true);
  assert.equal(k.cta.occhiello, 'Prenota');
  assert.doesNotMatch(k.cta.titolo + k.cta.testo, /prossima volta|prossimo appuntamento/);
  assert.deepEqual(k.slides.slice(1).map((x) => x.titolo), ['La colazione.', 'Si pratica la mattina.', 'Il brunch.', 'Tempo libero.', 'La cena.'], 'un momento della giornata per slide');
  const cover = caroselloHtml(T, k, 0);
  assert.match(cover, /<div class="luogo">Bab Zouina, Marrakech<\/div>/);
  assert.match(cover, /<div class="quando">29 maggio - 3 giugno 2027<\/div>/);
  const interna = caroselloHtml(T, k, 1);
  assert.doesNotMatch(interna, /\{\{/);
  assert.match(interna, /<div class="occhiello">Al mattino<\/div>/);
  assert.match(interna, /<h1>La colazione\.<\/h1>/);
  assert.match(caroselloHtml(T, k, 6), /<div class="occhiello">Prenota<\/div>/);
  assert.equal(caroselloModello('recap', { titolo: 'X', kicker: 'Seminario' }, 'tribu', nuovoCarosello('tribu')).cta.on, false);
});

test('le date di un carosello: stesso mese, mesi diversi, un giorno solo', () => {
  assert.equal(quandoCarosello('2027-05-29', '2027-06-03'), '29 maggio - 3 giugno 2027');
  assert.equal(quandoCarosello('2027-05-10', '2027-05-14'), '10-14 maggio 2027');
  assert.equal(quandoCarosello('2027-05-10', null), '10 maggio 2027');
});

test('due insegnanti con la foto diventano due card sulla slide; con un solo nome o nomi senza foto non c\'è niente', () => {
  const due = personeDaInsegnanti('Glenda e Mattia');
  assert.deepEqual(due.map((x) => x.nome), ['Glenda', 'Mattia']);
  assert.match(due[0].foto, /glenda\.webp$/);
  assert.deepEqual(personeDaInsegnanti('Glenda'), []);
  assert.deepEqual(personeDaInsegnanti('Ekta Ghale'), []);
  assert.deepEqual(personeDaInsegnanti(null), []);
  const h = personeHtml(due);
  assert.match(h, /<div class="p a"><img src="\/images\/insegnanti\/glenda\.webp"><span>Glenda<\/span><\/div>/);
  assert.match(h, /<div class="p b">/);
  assert.equal(personeHtml([]), '');
  assert.doesNotMatch(personeHtml([{ foto: '/x.webp', nome: '<script>' }]), /<script>/);
});

test('il modello del gruppo mette i due insegnanti in una slide sola e il carosello esce senza segni vuoti', () => {
  const k = caroselloModello('ritiro-gruppo', { titolo: 'Ritiro a Marrakech', con: 'Glenda e Mattia', persone: personeDaInsegnanti('Glenda e Mattia'), kicker: 'Ritiro' }, 'tribu', nuovoCarosello('tribu'));
  assert.equal(k.slides[1].persone?.length, 2);
  assert.equal(k.slides[1].titolo, 'Glenda e Mattia.');
  assert.equal(k.titolo, 'Con chi\nsi parte.');
  const h = caroselloHtml(T, k, 1);
  assert.doesNotMatch(h, /\{\{/);
  assert.match(h, /class="persone"/);
  const senza = caroselloModello('ritiro-gruppo', { titolo: 'X', con: 'Sara', kicker: 'Ritiro' }, 'tribu', nuovoCarosello('tribu'));
  assert.equal(senza.slides[1].persone, undefined);
});

test('mai due foto uguali in un carosello: copertina e chiusura comprese', () => {
  const k = nuovoCarosello('tribu');
  assert.deepEqual(fotoRipetute({ ...k, slides: [{ foto: '/a.webp', x: 50, y: 50 }, { foto: '/b.webp', x: 50, y: 50 }], cta: { ...k.cta, on: false } }), []);
  const uguali = fotoRipetute({ ...k, slides: [{ foto: '/a.webp', x: 50, y: 50 }, { foto: '/b.webp', x: 50, y: 50 }], cta: { ...k.cta, on: true, foto: '/a.webp' } });
  assert.deepEqual(uguali, [{ foto: '/a.webp', slide: [1, 3] }]);
});

test('il modello dà una foto diversa a ogni slide quando ce ne sono abbastanza, e quelle del luogo dell\'evento', () => {
  const sito = ['/images/marocco/casa_marocco.webp', '/images/marocco/hero_marocco-thumb.webp', '/images/marocco/hero_marocco.webp', '/images/marocco/cibo.webp', '/images/marocco/bolster.webp', '/images/marocco/terrazzo_marocco.webp', '/images/pantelleria/hero_pantelleria.webp', '/images/studio.webp'];
  const pool = fotoPerEvento('Ritiro Iyengar a Marrakech', 'Bab Zouina, Marrakech (Marocco)', sito);
  assert.equal(pool[0], '/images/marocco/hero_marocco.webp');
  assert.equal(pool.some((f) => /thumb|pantelleria|studio/.test(f)), false);
  const k = caroselloModello('annuncio', { titolo: 'Ritiro a Marrakech', kicker: 'Ritiro' }, 'tribu', nuovoCarosello('tribu'), pool);
  assert.deepEqual(fotoRipetute(k), []);
  assert.equal(k.slides[0].foto, '/images/marocco/hero_marocco.webp');
  assert.deepEqual(fotoPerEvento('Approfondimento', 'Cassola', sito), []);
  // senza abbastanza foto restano uguali, e il controllo le segnala
  assert.ok(fotoRipetute(caroselloModello('annuncio', { titolo: 'X', kicker: 'Ritiro' }, 'tribu', nuovoCarosello('tribu'))).length > 0);
});
