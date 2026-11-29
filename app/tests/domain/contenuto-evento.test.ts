import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dimensioniRidotte, fotoAmmessa, fotoDelSito, linkSicuro, pulisciContenuto, slugDaTitolo, slugValido, urlFoto } from '../../src/domain/contenuto-evento.ts';

test('pulisci: toglie vuoti e spazi, tiene solo ciò che la pagina mostra', () => {
  const c = pulisciContenuto({
    occhiello: '  Il seminario ', titoloSezione: '   ', paragrafi: ['  Uno ', '', '  '], incluso: [], nota: '',
    programma: [{ giorno: ' Sabato ', attivita: [{ ora: '9:00', cosa: ' Pratica ' }, { ora: '', cosa: '' }] }, { giorno: 'Domenica', attivita: [] }, { giorno: '', attivita: [{ ora: '1', cosa: 'x' }] }],
    prezzi: [{ label: ' Solo yoga ', prezzo: 350 }, { label: '', prezzo: 10 }, { label: 'Negativo', prezzo: -5 }],
    prezzoIscritti: 30, prenotazioneObbligatoria: false,
    struttura: { titolo: ' Bab Zouina ', testo: '', linkUrl: 'https://x.it', linkLabel: '' },
    foto: { hero: ' tribu/3f2a1b9c-1111-4222-8333-444455556666.webp ', heroAlt: '', dopoProgramma: ['/images/a.webp', '', '/images/b.webp', '/images/c.webp', '/images/d.webp', '/images/e.webp'] },
  });
  assert.deepEqual(c, {
    occhiello: 'Il seminario', paragrafi: ['Uno'],
    programma: [{ giorno: 'Sabato', attivita: [{ ora: '9:00', cosa: 'Pratica' }] }],
    prezzi: [{ label: 'Solo yoga', prezzo: 350 }], prezzoIscritti: 30,
    struttura: { titolo: 'Bab Zouina', linkUrl: 'https://x.it' },
    foto: { hero: 'tribu/3f2a1b9c-1111-4222-8333-444455556666.webp', dopoProgramma: ['/images/a.webp', '/images/b.webp', '/images/c.webp', '/images/d.webp'] },
  });
  assert.deepEqual(pulisciContenuto({}), {});
});

test('indirizzo della pagina dal titolo e dalla data', () => {
  assert.equal(slugDaTitolo('Ritiro in Marocco', '2027-05-29'), 'ritiro-in-marocco-2027-05-29');
  assert.equal(slugDaTitolo("Approfondimento · Studio Pozzo dell'Eternità", '2026-11-22'), 'approfondimento-studio-pozzo-dell-eternita-2026-11-22');
  assert.equal(slugDaTitolo('Dinacharya, le pratiche di igiene!', ''), 'dinacharya-le-pratiche-di-igiene');
  assert.ok(slugDaTitolo('x'.repeat(200), '2026-11-22').length <= 90);
  assert.ok(slugValido(slugDaTitolo('Città è così', '2026-01-02')));
  assert.equal(slugValido('Maiuscola'), false);
  assert.equal(slugValido('due  spazi'), false);
  assert.equal(slugValido(''), false);
});

test('foto: del sito o nell\'archivio dell\'app', () => {
  assert.equal(fotoDelSito('/images/marocco/hero.webp'), true);
  assert.equal(fotoDelSito('https://x.it/a.webp'), true);
  assert.equal(fotoDelSito('tribu/3f2a1b9c-1111-4222-8333-444455556666.webp'), false);
  assert.equal(urlFoto('/images/a.webp', 'https://p.supabase.co'), '/images/a.webp');
  assert.equal(urlFoto('tribu/3f2a1b9c-1111-4222-8333-444455556666.webp', 'https://p.supabase.co/'), 'https://p.supabase.co/storage/v1/object/public/eventi/tribu/3f2a1b9c-1111-4222-8333-444455556666.webp');
});

test('foto ridotta: lato lungo al massimo, mai ingrandita', () => {
  assert.deepEqual(dimensioniRidotte(4000, 3000), { w: 1800, h: 1350 });
  assert.deepEqual(dimensioniRidotte(3000, 4000), { w: 1350, h: 1800 });
  assert.deepEqual(dimensioniRidotte(800, 600), { w: 800, h: 600 });
});


test('link: solo https://, mai javascript:, data:, http: né indirizzi con nome utente', () => {
  assert.equal(linkSicuro('https://www.bab-zouina.com/posto'), 'https://www.bab-zouina.com/posto');
  assert.equal(linkSicuro('  https://x.it  '), 'https://x.it');
  for (const cattivo of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', ' javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'http://x.it', '//x.it', 'x.it', 'https://utente:pass@x.it', 'https://x it', 'https://localhost', 'https://', '', 'vbscript:x', 'file:///etc/passwd']) {
    assert.equal(linkSicuro(cattivo), '', cattivo);
  }
  assert.equal(linkSicuro(undefined), '');
});

test('foto: solo del sito (percorso con "/") o dell\'archivio dell\'app, mai di altri siti', () => {
  for (const buono of ['/images/marocco/bolster.webp', '/images/ritiro.jpg', 'tribu/3f2a1b9c-1111-4222-8333-444455556666.webp', 'pozzo/3f2a1b9c-1111-4222-8333-444455556666.jpg',
    'https://abcdefgh.supabase.co/storage/v1/object/public/eventi/tribu/3f2a1b9c-1111-4222-8333-444455556666.webp']) {
    assert.equal(fotoAmmessa(buono), true, buono);
  }
  for (const cattivo of ['https://sito-malevolo.example/pixel.png', 'http://x.it/a.png', '//sito-malevolo.example/a.png', '/../segreto.png', '/a/../../b.png', 'javascript:alert(1)', 'data:image/png;base64,AAAA', '/images/a b.webp',
    'https://abcdefgh.supabase.co/storage/v1/object/public/altro/x.webp', 'https://evil.example/storage/v1/object/public/eventi/x.webp', 'prova/foto-1.webp', 'abc.webp', '', '/x:y']) {
    assert.equal(fotoAmmessa(cattivo), false, cattivo);
  }
  assert.equal(urlFoto('https://sito-malevolo.example/pixel.png', 'https://p.supabase.co'), null);
  assert.equal(urlFoto('/images/a.webp', 'https://p.supabase.co'), '/images/a.webp');
  assert.equal(urlFoto('tribu/3f2a1b9c-1111-4222-8333-444455556666.webp', 'https://p.supabase.co/'), 'https://p.supabase.co/storage/v1/object/public/eventi/tribu/3f2a1b9c-1111-4222-8333-444455556666.webp');
});

test('pulisci: un link o una foto non ammessi spariscono dal contenuto che va sul sito', () => {
  const c = pulisciContenuto({
    struttura: { titolo: 'Posto', linkUrl: 'javascript:alert(1)', linkLabel: 'Scopri' },
    foto: { hero: 'https://sito-malevolo.example/pixel.png', heroAlt: 'Una foto', principale: '/images/a.webp', secondaria: '//x.it/a.png', dopoProgramma: ['https://x.it/a.png', '/images/b.webp'] },
  });
  assert.deepEqual(c.struttura, { titolo: 'Posto', linkLabel: 'Scopri' });
  assert.deepEqual(c.foto, { heroAlt: 'Una foto', principale: '/images/a.webp', dopoProgramma: ['/images/b.webp'] });
});
