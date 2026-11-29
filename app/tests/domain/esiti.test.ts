import { test } from 'node:test';
import assert from 'node:assert/strict';
import { databaseDaAggiornare, FILE_CREDITI, giaFatto, messaggioErroreDb } from '../../src/domain/esiti.ts';

const GENERICO = 'Non sono riuscito a salvare.';

test('le parole del database diventano frasi semplici', () => {
  assert.match(messaggioErroreDb({ message: 'completa', code: 'P0001' }, GENERICO), /al completo/);
  assert.match(messaggioErroreDb({ message: 'senza_crediti', code: 'P0001' }, GENERICO), /Non ha crediti/);
  assert.match(messaggioErroreDb({ message: 'non_piu_prenotata', code: 'P0001' }, GENERICO), /già stata disdetta/);
  assert.match(messaggioErroreDb({ message: 'crediti_gia_usati', code: 'P0001' }, GENERICO), /correggili a mano/);
  assert.match(messaggioErroreDb({ code: '23505', message: 'duplicate key value' }, GENERICO), /già iscritta/);
});

test('un errore sconosciuto usa la frase generica, senza mostrare dettagli tecnici', () => {
  const m = messaggioErroreDb({ message: 'connection refused by host 10.0.0.1', code: '08006' }, GENERICO);
  assert.equal(m, GENERICO);
  assert.equal(messaggioErroreDb(null, GENERICO), GENERICO);
});

test('database non aggiornato: la frase dice quale file incollare', () => {
  for (const code of ['PGRST202', '42883', '42703', 'PGRST204']) {
    assert.equal(databaseDaAggiornare({ code }), true, code);
    const m = messaggioErroreDb({ code, message: 'Could not find the function' }, GENERICO);
    assert.match(m, new RegExp(FILE_CREDITI.replace('.', '\\.')));
    assert.match(m, /Incolla in Supabase/);
  }
  assert.equal(databaseDaAggiornare({ code: 'P0001', message: 'completa' }), false);
  assert.match(messaggioErroreDb({ code: 'PGRST202' }, GENERICO, '1t-ruoli-permessi-foto-limiti.sql'), /1t-ruoli-permessi-foto-limiti\.sql/);
});

test('"già fatto" riconosce le operazioni ripetute', () => {
  assert.equal(giaFatto({ message: 'non_piu_prenotata' }), true);
  assert.equal(giaFatto({ message: 'non_tardiva' }), true);
  assert.equal(giaFatto({ message: 'completa' }), false);
  assert.equal(giaFatto(null), false);
});
