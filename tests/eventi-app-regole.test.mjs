// Le regole sui link e sulle foto delle pagine eventi sono scritte tre volte: nell'app (app/src/domain/contenuto-evento.ts, quando si salva)
// e nei due siti (src/lib/eventi-app.ts, quando si mostra). Qui si controlla che facciano la stessa cosa e che il sito del Pozzo abbia lo stesso file.
// Si lancia con: node --test tests/eventi-app-regole.test.mjs (non serve il browser).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fotoAmmessa as fotoApp, linkSicuro as linkApp } from '../app/src/domain/contenuto-evento.ts';
import { fotoAmmessa as fotoSito, linkSicuro as linkSito, urlFoto } from '../src/lib/eventi-app.ts';

const LINK = ['https://www.bab-zouina.com/posto', 'https://x.it', 'javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', 'http://x.it', '//x.it', 'x.it', 'https://u:p@x.it', 'https://x it', 'https://localhost', '', 'vbscript:x'];
const FOTO = ['/images/a.webp', '/images/marocco/b.jpg', 'tribu/3f2a1b9c-1111-4222-8333-444455556666.webp', 'https://abcdefgh.supabase.co/storage/v1/object/public/eventi/tribu/3f2a1b9c-1111-4222-8333-444455556666.webp',
  'https://sito-malevolo.example/pixel.png', 'http://x.it/a.png', '//x.it/a.png', '/../x.png', 'javascript:alert(1)', 'data:image/png;base64,AA', '/a b.webp', 'abc.webp', '', '/x:y'];

test('app e sito accettano gli stessi link e le stesse foto', () => {
  for (const l of LINK) assert.equal(linkSito(l), linkApp(l), l);
  for (const f of FOTO) assert.equal(fotoSito(f), fotoApp(f), f);
});

test('sul sito un link con javascript: o una foto di un altro sito non passano', () => {
  assert.equal(linkSito('javascript:alert(1)'), '');
  assert.equal(urlFoto('https://sito-malevolo.example/pixel.png', 'https://p.supabase.co'), null);
  assert.equal(urlFoto('/images/a.webp', 'https://p.supabase.co'), '/images/a.webp');
});

test('il file del sito del Pozzo è uguale a quello di Yoga Tribù (se la cartella del Pozzo c\'è)', { skip: !fs.existsSync('/Users/andrea/pozzo-eternita/src/lib/eventi-app.ts') }, () => {
  assert.equal(fs.readFileSync('/Users/andrea/pozzo-eternita/src/lib/eventi-app.ts', 'utf8'), fs.readFileSync('src/lib/eventi-app.ts', 'utf8'));
});
