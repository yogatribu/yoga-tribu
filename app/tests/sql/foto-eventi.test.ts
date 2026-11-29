import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { nuovoDb } from './banco.ts';

// Problema 12 del controllo: ogni responsabile tocca solo le foto della cartella del proprio studio, e può cancellarle davvero.
// Qui si scrive nell'archivio finto come farebbe l'app (in Supabase vero non si può scrivere a mano nell'archivio).

const U = { tribu: '00000000-0000-0000-0000-0000000000a1', pozzo: '00000000-0000-0000-0000-0000000000a2', ins: '00000000-0000-0000-0000-0000000000a3' };
let db: PGlite;

async function come<T>(utente: string, f: () => Promise<T>): Promise<T> {
  await db.exec(`select set_config('request.jwt.claims', '{"sub":"${utente}","role":"authenticated"}', false); set role authenticated`);
  try { return await f(); } finally { await db.exec('reset role'); }
}
const conta = async (nome: string) => Number((await db.query<{ n: number }>(`select count(*)::int as n from storage.objects where name = '${nome}'`)).rows[0].n);

before(async () => {
  db = await nuovoDb();
  await db.exec(`
    insert into auth.users (id, email) values ('${U.tribu}', 'a@prova.invalid'), ('${U.pozzo}', 'b@prova.invalid'), ('${U.ins}', 'c@prova.invalid');
    insert into public.memberships (user_id, studio_id, ruolo) values ('${U.tribu}', 'tribu', 'amministrazione'), ('${U.pozzo}', 'pozzo', 'amministrazione'), ('${U.ins}', 'tribu', 'insegnante');
  `);
});

test('un responsabile carica nella cartella del proprio studio e non in quella dell\'altro', async () => {
  await come(U.tribu, () => db.exec(`insert into storage.objects (bucket_id, name) values ('eventi', 'tribu/a.webp')`));
  await assert.rejects(come(U.tribu, () => db.exec(`insert into storage.objects (bucket_id, name) values ('eventi', 'pozzo/b.webp')`)), /row-level security/);
  await assert.rejects(come(U.tribu, () => db.exec(`insert into storage.objects (bucket_id, name) values ('eventi', 'senza-cartella.webp')`)), /row-level security/);
  await assert.rejects(come(U.ins, () => db.exec(`insert into storage.objects (bucket_id, name) values ('eventi', 'tribu/c.webp')`)), /row-level security/);
});

test('l\'altro studio non vede, non cambia e non cancella le foto', async () => {
  const vede = await come(U.pozzo, async () => Number((await db.query<{ n: number }>(`select count(*)::int as n from storage.objects where name = 'tribu/a.webp'`)).rows[0].n));
  assert.equal(vede, 0);
  await come(U.pozzo, () => db.exec(`delete from storage.objects where name = 'tribu/a.webp'`));
  await come(U.pozzo, () => db.exec(`update storage.objects set name = 'pozzo/rubata.webp' where name = 'tribu/a.webp'`));
  assert.equal(await conta('tribu/a.webp'), 1);
});

test('un insegnante non cancella: la cartella è dei responsabili', async () => {
  await come(U.ins, () => db.exec(`delete from storage.objects where name = 'tribu/a.webp'`));
  assert.equal(await conta('tribu/a.webp'), 1);
});

test('il responsabile del proprio studio legge e cancella davvero (senza lettura la cancellazione non troverebbe il file)', async () => {
  const cancellate = await come(U.tribu, async () => (await db.query(`delete from storage.objects where name = 'tribu/a.webp' returning name`)).rows.length);
  assert.equal(cancellate, 1);
  assert.equal(await conta('tribu/a.webp'), 0);
});
