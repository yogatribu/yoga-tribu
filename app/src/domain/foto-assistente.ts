// La foto di un evento nuovo: si cerca prima nella galleria del Generatore (foto del sito) con parole chiave, a codice, senza servizi esterni.
// Funzione pura. Propone fino a 3 candidate; se una corrisponde chiaramente la usa e lo dice.
import type { BozzaEvento } from './evento-assistente.ts';

const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const parole = (t: string) => norm(t).split(/[^a-z0-9]+/).filter(Boolean);
const SCARTA = new Set(['studio', 'yoga', 'tribu', 'pozzo', 'eternita', 'della', 'delle', 'degli', 'nuovo', 'nuova', 'serata', 'incontro', 'seminario', 'ritiro', 'approfondimento', 'workshop', 'intensivo', 'general', 'class', 'con', 'per', 'del', 'dei']);
const CHIAVI_TIPO: Record<string, string[]> = { ritiro: ['ritiro', 'retreat'], seminario: ['seminari'], workshop: [], incontro: [] };

export type RisultatoFoto = { candidate: string[]; automatica: string | null };

export function cercaFoto(b: BozzaEvento, elenco: readonly string[]): RisultatoFoto {
  const titolo = parole(b.titolo ?? '').filter((p) => p.length >= 4 && !SCARTA.has(p));
  const maestri = b.insegnanti.flatMap((n) => parole(n)).filter((p) => p.length >= 3);
  const luogo = parole(b.luogo ?? '').filter((p) => p.length >= 5 && !SCARTA.has(p) && !['mazzini', 'giuseppe', 'cassola', 'colico', 'italia'].includes(p));
  const tipo = b.tipo ? (CHIAVI_TIPO[b.tipo] ?? []) : [];
  const punteggi = elenco.map((url) => {
    const pezzi = url.split('/').filter(Boolean);
    const nome = norm(pezzi[pezzi.length - 1].replace(/\.[a-z]+$/, '')).replace(/[^a-z0-9]+/g, ' ');
    const cartelle = norm(pezzi.slice(0, -1).join(' ')).replace(/[^a-z0-9]+/g, ' ');
    let p = 0;
    for (const t of titolo) { if (nome.includes(t)) p += 5; else if (cartelle.includes(t)) p += 3; }
    for (const m of maestri) if (nome === m || nome.split(' ').includes(m)) p += 3;
    for (const l of luogo) if (nome.includes(l) || cartelle.includes(l)) p += 2;
    for (const k of tipo) if (nome.includes(k) || cartelle.includes(k)) p += 2;
    if (p > 0 && /hero|principale|pratica/.test(nome)) p += 1;
    return { url, p };
  }).filter((x) => x.p > 0).sort((a, b2) => b2.p - a.p || a.url.localeCompare(b2.url));
  const candidate = punteggi.slice(0, 3).map((x) => x.url);
  const [primo, secondo] = punteggi;
  const automatica = primo && primo.p >= 5 && (!secondo || secondo.p <= primo.p - 3) ? primo.url : null;
  return { candidate, automatica };
}
