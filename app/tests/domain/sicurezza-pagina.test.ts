import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Problema 19: la pagina ha una Content Security Policy e nessuno script scritto dentro index.html (la CSP non li ammette).
const radice = path.resolve(import.meta.dirname, '../..');

test('vercel.json: CSP che ammette solo l\'app, Supabase e i font locali', () => {
  const v = JSON.parse(fs.readFileSync(path.join(radice, 'vercel.json'), 'utf8'));
  const csp = v.headers[0].headers.find((h: { key: string }) => h.key === 'Content-Security-Policy')?.value as string;
  assert.ok(csp, 'manca la Content-Security-Policy');
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.doesNotMatch(csp, /script-src[^;]*unsafe/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /connect-src 'self' https:\/\/\*\.supabase\.co wss:\/\/\*\.supabase\.co/);
});

test('index.html non ha script scritti nella pagina', () => {
  const html = fs.readFileSync(path.join(radice, 'index.html'), 'utf8');
  for (const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) assert.match(m[1], /src=/, 'script scritto dentro la pagina');
  assert.ok(fs.existsSync(path.join(radice, 'public/avvio-studio.js')));
});
