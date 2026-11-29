import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tutteLeRighe } from '../../src/data/paginato.ts';

// Un archivio finto che, come Supabase, risponde con al massimo `perPagina` righe e rispetta .range(da, a).
function archivio(n: number) {
  const righe = Array.from({ length: n }, (_, i) => ({ id: i }));
  const richieste: [number, number][] = [];
  const leggi = async (da: number, a: number) => { richieste.push([da, a]); return { data: righe.slice(da, a + 1), error: null }; };
  return { righe, richieste, leggi };
}

test('più di 1000 righe: si leggono tutte, a pagine, senza perderne né ripeterne', async () => {
  const a = archivio(2500);
  const r = await tutteLeRighe(a.leggi);
  assert.equal(r?.length, 2500);
  assert.deepEqual(r?.map((x) => x.id), a.righe.map((x) => x.id));
  assert.deepEqual(a.richieste, [[0, 999], [1000, 1999], [2000, 2999]]);
});

test('esattamente 1000 righe: una pagina piena, ne chiede una seconda vuota e si ferma', async () => {
  const a = archivio(1000);
  const r = await tutteLeRighe(a.leggi);
  assert.equal(r?.length, 1000);
  assert.equal(a.richieste.length, 2);
});

test('poche righe o nessuna: una sola richiesta', async () => {
  const a = archivio(37);
  assert.equal((await tutteLeRighe(a.leggi))?.length, 37);
  assert.equal(a.richieste.length, 1);
  assert.deepEqual(await tutteLeRighe(archivio(0).leggi), []);
});

test('un errore in una pagina dà null: meglio un errore che un elenco tagliato', async () => {
  let n = 0;
  const r = await tutteLeRighe(async () => (++n === 2 ? { data: null, error: { code: 'x' } } : { data: Array.from({ length: 10 }, () => ({})), error: null }), 10);
  assert.equal(r, null);
});

test('il numero massimo di pagine protegge da cicli infiniti', async () => {
  const r = await tutteLeRighe(async () => ({ data: [{}, {}], error: null }), 2, 5);
  assert.equal(r, null);
});

test('leggiPagine dà l\'errore della pagina fallita (serve a capire se il database è vecchio)', async () => {
  const { leggiPagine } = await import('../../src/data/paginato.ts');
  const r = await leggiPagine(async () => ({ data: null, error: { code: '42703' } }));
  assert.deepEqual(r.errore, { code: '42703' });
  assert.equal(r.righe, undefined);
  const ok = await leggiPagine(async () => ({ data: [{ a: 1 }], error: null }));
  assert.deepEqual(ok.righe, [{ a: 1 }]);
});
