import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { CARTELLA_APP, CARTELLA_DA_INCOLLARE, lanciaFile, nuovoDb } from './banco.ts';

// Prova del database con i file veri: le migrazioni e i controlli che Andrea incolla in Supabase.
// Un controllo che dice "DA SISTEMARE" o che si ferma con un errore fa fallire il test.

const CONTROLLI = [
  '2-controlli.sql', '2b-controllo-solo-eventi.sql', '2c-controllo-solo-planner.sql', '2d-controllo-solo-prenotazioni.sql',
  '2e-controllo-solo-accesso-insegnanti.sql', '2f-controlli-planner-prenotazioni-accesso.sql', '2g-controlli-interessati-private-ciclo.sql',
  '2k-controlli-g-h-i-j.sql', '2m-controllo-contatto-sito.sql', '2n-controllo-eventi-sito.sql', '2p-controllo-contenuto-eventi.sql',
  '2r-controllo-approfondimenti.sql', '2s-controllo-assistente.sql',
  ...fs.readdirSync(CARTELLA_DA_INCOLLARE).filter((f) => /^2[t-z]-.*\.sql$/.test(f)).sort(),
];
const TEST_SQL = fs.readdirSync(path.join(CARTELLA_APP, 'supabase/tests')).filter((f) => f.endsWith('.sql')).sort();

let db: PGlite;
before(async () => { db = await nuovoDb(); });

for (const f of CONTROLLI) {
  test(`controllo ${f}`, async () => {
    const r = await lanciaFile(db, path.join(CARTELLA_DA_INCOLLARE, f));
    assert.ok(r.ok, r.testo);
  });
}

for (const f of TEST_SQL) {
  test(`prova supabase/tests/${f}`, async () => {
    const r = await lanciaFile(db, path.join(CARTELLA_APP, 'supabase/tests', f));
    assert.ok(r.ok, r.testo);
  });
}

test('controllo di sicurezza (3): tutto OK tranne le tre voci che dipendono dal progetto vero', async () => {
  const r = await db.query<{ n?: number; controllo: string; esito: string; dettaglio: string }>(
    fs.readFileSync(path.join(CARTELLA_DA_INCOLLARE, '3-controllo-sicurezza.sql'), 'utf8'),
  );
  // Voci che in un database vuoto non possono essere a posto: insegnanti senza email, elenco di chi vede tutto, pg_cron.
  const attese = /^(Insegnanti attivi senza email|Chi può vedere tutto|Estensione per il regalo automatico)/;
  const male = r.rows.filter((x) => x.esito !== 'OK' && !attese.test(x.controllo));
  assert.deepEqual(male.map((x) => `${x.controllo}: ${x.dettaglio}`), []);
});
