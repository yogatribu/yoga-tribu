import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Problema 22 del controllo: le scritte piccole devono avere un contrasto di almeno 4,5 a 1 sullo sfondo.
// Il verde oliva di marca (#9c9a66) non si tocca: si scuriscono solo grigi neutri e colori di stato.

const luminanza = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrasto = (a: string, b: string) => {
  const [x, y] = [luminanza(a), luminanza(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

function leggiTuttiIFile(cartella: string): { file: string; testo: string }[] {
  return fs.readdirSync(cartella, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(cartella, d.name);
    if (d.isDirectory()) return leggiTuttiIFile(p);
    return /\.(css|ts|tsx)$/.test(d.name) ? [{ file: p, testo: fs.readFileSync(p, 'utf8') }] : [];
  });
}
const SRC = path.resolve(import.meta.dirname, '../../src');

test('i colori di stato e il grigio hanno contrasto sufficiente', () => {
  assert.ok(contrasto('#b44a3c', '#ffffff') >= 4.5, 'rosso su bianco');
  assert.ok(contrasto('#b44a3c', '#faeeed') >= 4.5, 'rosso su rosa chiaro');
  assert.ok(contrasto('#ffffff', '#b44a3c') >= 4.5, 'bianco sul rosso (numero sulla barra)');
  assert.ok(contrasto('#7d5810', '#f3ecdf') >= 4.5, 'ambra su beige');
  assert.ok(contrasto('#5f5f5f', '#efe9df') >= 4.5, 'grigio su beige');
  assert.ok(contrasto('#5f5f5f', '#ffffff') >= 4.5, 'grigio su bianco');
});

test('i vecchi colori troppo chiari non compaiono più, e il verde oliva di marca è rimasto', () => {
  const file = leggiTuttiIFile(SRC);
  for (const vecchio of ['#c95a4a', '#8f6513', '#6b6b6b']) {
    const dove = file.filter((f) => f.testo.toLowerCase().includes(vecchio)).map((f) => path.relative(SRC, f.file));
    assert.deepEqual(dove, [], `${vecchio} è ancora in ${dove.join(', ')}`);
  }
  const tema = fs.readFileSync(path.join(SRC, 'app/tema.css'), 'utf8');
  assert.match(tema, /--t-p:#9c9a66/);
  assert.match(tema, /--t-pd:#7c7a4d/);
});
