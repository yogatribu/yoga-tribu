// Genera versioni ridimensionate delle foto usate dal sito, per servirle con srcset
// tramite src/components/ui/FotoResponsiva.astro. Vedi docs/foto-responsive.md.
//
// Cerca in src/ ogni percorso "/images/....(webp|jpg|jpeg|png)", e per ogni foto più larga
// delle misure in LARGHEZZE scrive public/images/varianti/<percorso>-<larghezza>.webp.
// Salta le varianti già presenti, quindi rilanciarlo costa poco. Se si sostituisce una foto
// tenendo lo stesso nome, rifare le sue varianti con `npm run foto -- --rifai`.
// Gira da solo prima di `npm run build` (prebuild); a mano: `npm run foto`.
// Un errore su una foto non blocca la build: la pagina userà l'originale.

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const RADICE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PUBLIC = path.join(RADICE, 'public');
const CARTELLA_VARIANTI = path.join(PUBLIC, 'images', 'varianti');

// Tenere allineato con LARGHEZZE in src/lib/foto-responsive.ts.
// 1024 è la versione per i telefoni: qualità 75, circa 130-150 KB per le foto dei ritiri.
const LARGHEZZE = [
  { larghezza: 1024, qualita: 75 },
  { larghezza: 1600, qualita: 78 },
];
// Una variante si fa solo se l'originale è almeno il 15% più largo: sotto non si risparmia nulla.
const MARGINE = 1.15;
const RIFAI = process.argv.includes('--rifai');

function fileSorgenti(cartella) {
  return fs.readdirSync(cartella, { withFileTypes: true }).flatMap((voce) => {
    const p = path.join(cartella, voce.name);
    if (voce.isDirectory()) return fileSorgenti(p);
    return /\.(astro|md|mdx|ts|js|mjs|json)$/.test(voce.name) ? [p] : [];
  });
}

function fotoUsate() {
  const trovate = new Set();
  const re = /\/images\/[\w\-./]+?\.(?:webp|jpe?g|png)/gi;
  for (const file of fileSorgenti(path.join(RADICE, 'src'))) {
    for (const m of fs.readFileSync(file, 'utf8').matchAll(re)) {
      // Le varianti stesse e le immagini per le anteprime social (og-*) restano fuori.
      if (!m[0].startsWith('/images/varianti/') && !/\/og-[^/]*$/.test(m[0])) trovate.add(m[0]);
    }
  }
  return [...trovate].sort();
}

function percorsoVariante(src, larghezza) {
  const relativo = src.replace(/^\/images\//, '').replace(/\.[^.]+$/, '');
  return `/images/varianti/${relativo}-${larghezza}.webp`;
}

async function main() {
  let create = 0;
  let presenti = 0;
  for (const src of fotoUsate()) {
    const originale = path.join(PUBLIC, src);
    if (!fs.existsSync(originale)) continue;
    try {
      const { width } = await sharp(originale).metadata();
      for (const { larghezza, qualita } of LARGHEZZE) {
        if (!width || width < larghezza * MARGINE) continue;
        const destinazione = path.join(PUBLIC, percorsoVariante(src, larghezza));
        if (!RIFAI && fs.existsSync(destinazione)) {
          presenti++;
          continue;
        }
        fs.mkdirSync(path.dirname(destinazione), { recursive: true });
        await sharp(originale)
          .resize({ width: larghezza })
          .webp({ quality: qualita, effort: 6, smartSubsample: true })
          .toFile(destinazione);
        create++;
        const kb = (b) => `${Math.round(b / 1024)} KB`;
        console.log(`foto: ${src} → ${larghezza} px, ${kb(fs.statSync(originale).size)} → ${kb(fs.statSync(destinazione).size)}`);
      }
    } catch (errore) {
      console.warn(`foto: salto ${src}: ${errore.message}`);
    }
  }
  console.log(`foto: ${create} varianti create, ${presenti} già presenti (${path.relative(RADICE, CARTELLA_VARIANTI)})`);
}

main();
