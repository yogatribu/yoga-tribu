// Banco di prova del database: un Postgres in memoria (PGlite) con finti "auth" e "storage" come quelli di Supabase.
// Applica le migrazioni vere e lancia i file di controllo che Andrea incolla in Supabase. Non tocca nessun database online.
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';

export const CARTELLA_APP = path.resolve(import.meta.dirname, '../..');
export const CARTELLA_MIGRAZIONI = path.join(CARTELLA_APP, 'supabase/migrations');
export const CARTELLA_DA_INCOLLARE = path.join(CARTELLA_APP, 'supabase/da-incollare');

const PREPARAZIONE = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role supabase_auth_admin nologin;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid $$;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant usage on schema auth, storage to anon, authenticated, service_role;
grant select on auth.users to authenticated;
grant all on storage.objects to authenticated;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
alter default privileges in schema public grant usage, select on sequences to anon, authenticated, service_role;
`;

/** Un database nuovo con le migrazioni da 0001 fino a quella indicata (tutte, se non si indica nulla). */
export async function nuovoDb(opzioni: { fino?: number } = {}): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(PREPARAZIONE);
  const fino = opzioni.fino ?? 9999;
  for (const f of fs.readdirSync(CARTELLA_MIGRAZIONI).filter((x) => x.endsWith('.sql')).sort()) {
    if (Number(f.slice(0, 4)) > fino) continue;
    try {
      await db.exec(fs.readFileSync(path.join(CARTELLA_MIGRAZIONI, f), 'utf8'));
    } catch (e) {
      throw new Error(`Migrazione ${f}: ${(e as Error).message}`);
    }
  }
  return db;
}

export type EsitoControllo = { ok: boolean; testo: string };

/**
 * Lancia un file SQL come lo lancia Andrea nell'editor. I controlli finiscono con un errore voluto che elenca le righe:
 * passa se il messaggio comincia con CONTROLLO, ha righe OK e nessuna "DA SISTEMARE". Un file che finisce in silenzio (Success) passa.
 */
export async function lanciaFile(db: PGlite, file: string): Promise<EsitoControllo> {
  try {
    await db.exec(fs.readFileSync(file, 'utf8'));
    return { ok: true, testo: 'Success' };
  } catch (e) {
    const err = e as Error & { where?: string };
    try { await db.exec('rollback'); } catch { /* nessuna transazione aperta */ }
    const testo = err.message + (err.where ? `\nIN: ${err.where}` : '');
    return { ok: /^CONTROLLO/.test(err.message) && /^OK/m.test(err.message) && !/DA SISTEMARE/.test(err.message), testo };
  }
}
