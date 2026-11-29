import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cercaFoto } from '../../src/domain/foto-assistente.ts';
import { FOTO } from '../../src/config/volantini-foto.generated.ts';

test('foto: una corrispondenza chiara si usa da sola', () => {
  const r = cercaFoto({ tipo: 'workshop', titolo: 'Estate in villa', insegnanti: [] }, FOTO);
  assert.equal(r.automatica, '/images/estate_in_villa.webp');
  assert.equal(r.candidate[0], '/images/estate_in_villa.webp');
});

test('foto: un ritiro in Marocco propone le foto del Marocco, al massimo tre, senza sceglierne una da sola', () => {
  const r = cercaFoto({ tipo: 'ritiro', titolo: 'Ritiro in Marocco', insegnanti: [] }, FOTO);
  assert.equal(r.candidate.length, 3);
  assert.ok(r.candidate.every((u) => u.includes('marocco')), r.candidate.join(' '));
  assert.equal(r.automatica, null);
});

test('foto: i nomi degli insegnanti trovano le loro foto, ma due insegnanti pari non scelgono da soli', () => {
  const r = cercaFoto({ tipo: 'workshop', titolo: 'Approfondimento', insegnanti: ['Glenda', 'Mattia'] }, FOTO);
  assert.deepEqual([...r.candidate].sort(), ['/images/insegnanti/glenda.webp', '/images/insegnanti/mattia.webp']);
  assert.equal(r.automatica, null);
});

test('foto: senza niente in comune non si propone niente e si chiede la foto', () => {
  const r = cercaFoto({ tipo: 'incontro', titolo: 'Zzz', insegnanti: [] }, ['/images/hero.webp', '/images/cactus.webp']);
  assert.deepEqual(r, { candidate: [], automatica: null });
});

test('foto: il testo libero con accenti e maiuscole non rompe la ricerca', () => {
  const r = cercaFoto({ tipo: 'seminario', titolo: 'SEMINARIO Rachele Di Fino', insegnanti: ['Rachele'] }, FOTO);
  assert.ok(r.candidate.some((u) => u.includes('rachele-di-fino')), r.candidate.join(' '));
});
