import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';
import fs from 'node:fs';
import path from 'node:path';

// Solo in locale: serve le foto vere dei volantini (volantini/foto) per il generatore di contenuti.
const fotoVolantini = {
  name: 'foto-volantini',
  configureServer(server) {
    const base = path.resolve('volantini/foto');
    server.middlewares.use('/volantini-foto', (req, res, next) => {
      const p = path.resolve(base, decodeURIComponent(req.url.split('?')[0]).replace(/^\//, ''));
      if (!p.startsWith(base + path.sep) || !fs.existsSync(p) || !fs.statSync(p).isFile()) return next();
      const tipi = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
      res.setHeader('Content-Type', tipi[path.extname(p).toLowerCase()] || 'application/octet-stream');
      fs.createReadStream(p).pipe(res);
    });
  },
};

const pagesExcludedFromSitemap = new Set([
  '/cookie/',
  '/privacy/',
  '/termini/',
  '/links/',
  '/quiz/',
  '/recensione/',
  '/app-demo/',
  '/pratiche/flow/',
  '/pratiche/teen-yoga/',
  '/pratiche/vinyasa/',
  '/insegnanti/asia/',
  '/insegnanti/giulia/',
]);

export default defineConfig({
  integrations: [
    tailwind(),
    sitemap({
      filter: (page) => !pagesExcludedFromSitemap.has(new URL(page).pathname),
    }),
  ],
  devToolbar: { enabled: false },
  vite: { plugins: [fotoVolantini] },
  site: 'https://www.yogatribu.it',
  redirects: {
    '/quiz': '/trova-la-tua-pratica',
    '/pratiche/flow': '/pratiche/vinyasa',
    '/corsi': '/pratiche',
    '/corsi/flow': '/pratiche/vinyasa',
    '/corsi/iyengar': '/pratiche/iyengar',
    '/corsi/ashtanga': '/pratiche/ashtanga',
    '/corsi/vinyasa': '/pratiche/vinyasa',
    '/corsi/teen-yoga': '/pratiche/teen-yoga',
    '/corsi/salute-femminile': '/pratiche/salute-femminile',
  },
});
