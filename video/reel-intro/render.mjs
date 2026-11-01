// Genera index.html dal template e lo esporta in MP4 1080x1920 a 30fps.
// Uso: node video/reel-intro/render.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const FPS = 30;

const svg = readFileSync(join(root, 'public/logo/logo-completo-ocra.svg'), 'utf8');
const inner = svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>'));
const html = readFileSync(join(here, 'template.html'), 'utf8').replaceAll('__LOGO__', inner);
const page = join(here, 'index.html');
writeFileSync(page, html);

const out = join(here, 'yoga-tribu-reel.mp4');
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
await tab.goto(pathToFileURL(page).href + '?render');
await tab.waitForFunction(() => window.ready === true);
const duration = await tab.evaluate(() => window.DURATION);

const ff = spawn('ffmpeg', [
  '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'slow',
  '-movflags', '+faststart', out,
], { stdio: ['pipe', 'ignore', 'inherit'] });

const frames = Math.round(duration * FPS);
for (let i = 0; i < frames; i++) {
  await tab.evaluate(t => window.renderAt(t), i / FPS);
  ff.stdin.write(await tab.screenshot({ type: 'png' }));
  if (i % 60 === 0) console.log(`frame ${i}/${frames}`);
}
ff.stdin.end();
await new Promise(r => ff.on('close', r));
await browser.close();
console.log('fatto:', out);
