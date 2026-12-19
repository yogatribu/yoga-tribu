// Trova le versioni ridimensionate di una foto di public/images, generate da
// scripts/foto-varianti.mjs. Usato da src/components/ui/FotoResponsiva.astro.
// Vedi docs/foto-responsive.md.
//
// Gira solo durante la build (e in dev): legge i file da public/. Se una variante manca,
// la foto viene servita com'era, senza srcset.

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

// Tenere allineato con LARGHEZZE in scripts/foto-varianti.mjs.
export const LARGHEZZE = [1024, 1600];
// La versione che ricevono sempre i telefoni (fino a 767 px di finestra, il punto md di Tailwind).
export const LARGHEZZA_TELEFONO = 1024;

export interface VariantiFoto {
  /** srcset per finestre da tablet in su: varianti più l'originale, con la loro larghezza. */
  srcset: string;
  /** La variante da servire ai telefoni, se esiste. */
  telefono?: string;
}

const PUBLIC = path.join(process.cwd(), 'public');
const cache = new Map<string, Promise<VariantiFoto | null>>();

export function percorsoVariante(src: string, larghezza: number): string {
  const relativo = src.replace(/^\/images\//, '').replace(/\.[^.]+$/, '');
  return `/images/varianti/${relativo}-${larghezza}.webp`;
}

async function cerca(src: string): Promise<VariantiFoto | null> {
  if (!src.startsWith('/images/') || src.startsWith('/images/varianti/')) return null;
  const originale = path.join(PUBLIC, src);
  if (!fs.existsSync(originale)) return null;

  const presenti = LARGHEZZE.filter((l) => fs.existsSync(path.join(PUBLIC, percorsoVariante(src, l))));
  if (presenti.length === 0) return null;

  let larghezzaOriginale: number | undefined;
  try {
    larghezzaOriginale = (await sharp(originale).metadata()).width;
  } catch {
    return null;
  }
  if (!larghezzaOriginale) return null;

  const candidati = presenti.map((l) => `${percorsoVariante(src, l)} ${l}w`);
  candidati.push(`${src} ${larghezzaOriginale}w`);
  return {
    srcset: candidati.join(', '),
    telefono: presenti.includes(LARGHEZZA_TELEFONO) ? percorsoVariante(src, LARGHEZZA_TELEFONO) : undefined,
  };
}

export function variantiFoto(src: string): Promise<VariantiFoto | null> {
  let risultato = cache.get(src);
  if (!risultato) {
    risultato = cerca(src);
    cache.set(src, risultato);
  }
  return risultato;
}
