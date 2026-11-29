// Crea src/design/icone.generated.ts con le icone Phosphor (licenza MIT) in due versioni: a contorno e piena (per la voce attiva).
// Da lanciare se si cambia la scelta delle icone: npm run genera-icone
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = path.join(app, 'node_modules/@phosphor-icons/core/assets');
// nome nell'app -> nome Phosphor
const SCELTE = {
  user: 'user', cal: 'calendar-blank', card: 'credit-card', bell: 'bell', heart: 'heart', doc: 'file-text', img: 'image',
  chart: 'chart-bar', gear: 'gear', home: 'house', help: 'question', percorsi: 'flower-lotus', assistente: 'sparkle',
};
const dentro = (svg) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const out = {};
for (const [nome, ph] of Object.entries(SCELTE)) {
  out[nome] = {
    contorno: dentro(fs.readFileSync(path.join(base, 'regular', `${ph}.svg`), 'utf8')),
    piena: dentro(fs.readFileSync(path.join(base, 'fill', `${ph}-fill.svg`), 'utf8')),
  };
}
fs.writeFileSync(path.join(app, 'src/design/icone.generated.ts'), `// Generato da scripts/genera-icone.mjs (Phosphor Icons, licenza MIT): non si modifica a mano.\nexport const ICONE = ${JSON.stringify(out, null, 1)} as const;\n`);
console.log(Object.keys(out).length, 'icone');
