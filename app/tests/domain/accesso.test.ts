import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codiceValido, emailNonAbilitata, emailValida, MESSAGGIO_CODICE_NON_INVIATO, pulisciCodice } from '../../src/domain/accesso.ts';

test('email: valide e non valide', () => {
  assert.equal(emailValida('glenda@yogatribu.it'), true);
  assert.equal(emailValida('  sara@yogatribu.it '), true);
  assert.equal(emailValida('sara@'), false);
  assert.equal(emailValida('sara yogatribu.it'), false);
  assert.equal(emailValida(''), false);
});

test('codice: solo cifre, anche se incollato con spazi', () => {
  assert.equal(codiceValido('123456'), true);
  assert.equal(codiceValido('123 456'), true);
  assert.equal(codiceValido('12345'), false);
  assert.equal(codiceValido('12345a'), false);
  assert.equal(pulisciCodice(' 123 456 '), '123456');
});

test('errore di invio: riconosce l\'email non abilitata dal messaggio di Supabase', () => {
  assert.equal(emailNonAbilitata('Database error saving new user'), true);
  assert.equal(emailNonAbilitata('Email non abilitata'), true);
  assert.equal(emailNonAbilitata('email rate limit exceeded'), false);
  assert.equal(emailNonAbilitata('Error sending magic link email'), false);
});

test('il messaggio quando il codice non parte non rivela se l\'email è abilitata né dettagli tecnici', () => {
  assert.doesNotMatch(MESSAGGIO_CODICE_NON_INVIATO, /abilitat|database|errore|supabase|limite|rate|non trovato/i);
  assert.match(MESSAGGIO_CODICE_NON_INVIATO, /codice/);
});
