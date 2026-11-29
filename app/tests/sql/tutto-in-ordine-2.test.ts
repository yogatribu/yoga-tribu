import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CARTELLA_DA_INCOLLARE, lanciaFile, nuovoDb } from './banco.ts';

// Andrea incolla tutto-in-ordine-2.sql su un database che ha già le migrazioni fino alla 0021.
// Deve andare a buon fine, anche incollato due volte, e dopo i controlli devono dire tutti OK.

test('tutto-in-ordine-2.sql si incolla due volte senza errori e i controlli passano', async () => {
  const db = await nuovoDb({ fino: 21 });
  const sql = fs.readFileSync(path.join(CARTELLA_DA_INCOLLARE, 'tutto-in-ordine-2.sql'), 'utf8');
  await db.exec(sql);
  await db.exec(sql);
  for (const f of ['2t-controllo-ruoli-permessi.sql', '2u-controllo-crediti-prenotazioni.sql', '2v-controllo-regali-bisestili.sql', '2w-controllo-aggiorna-contatto.sql', '2x-controllo-regali.sql', '2y-controllo-regali-scadenza.sql', '2s-controllo-assistente.sql', '2m-controllo-contatto-sito.sql', '2p-controllo-contenuto-eventi.sql']) {
    const r = await lanciaFile(db, path.join(CARTELLA_DA_INCOLLARE, f));
    assert.ok(r.ok, `${f}\n${r.testo}`);
  }
});

test('ogni file 1t, 1u, 1v, 1w, 1x, 1y da solo si incolla due volte (stesso contenuto delle migrazioni)', async () => {
  const db = await nuovoDb({ fino: 21 });
  for (const f of fs.readdirSync(CARTELLA_DA_INCOLLARE).filter((x) => /^1[t-z]-.*\.sql$/.test(x)).sort()) {
    const sql = fs.readFileSync(path.join(CARTELLA_DA_INCOLLARE, f), 'utf8');
    await db.exec(sql);
    await db.exec(sql);
  }
});

test('tutto-in-ordine-2.sql è aggiornato: contiene ogni file 1t, 1u, 1v, 1w, 1x, 1y nell\'ordine giusto', () => {
  const sql = fs.readFileSync(path.join(CARTELLA_DA_INCOLLARE, 'tutto-in-ordine-2.sql'), 'utf8');
  let da = 0;
  for (const f of fs.readdirSync(CARTELLA_DA_INCOLLARE).filter((x) => /^1[t-z]-.*\.sql$/.test(x)).sort()) {
    const contenuto = fs.readFileSync(path.join(CARTELLA_DA_INCOLLARE, f), 'utf8');
    const posto = sql.indexOf(contenuto);
    assert.ok(posto >= da, `${f} manca o è fuori ordine in tutto-in-ordine-2.sql (rilancia: node scripts/componi-sql.mjs)`);
    da = posto;
  }
});
