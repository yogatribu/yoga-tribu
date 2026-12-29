import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';

const pagesExcludedFromSitemap = new Set([
  '/cookie/',
  '/privacy/',
  '/termini/',
  '/links/',
  '/regalo/',
  '/quiz/',
  '/recensione/',
  '/pratiche/flow/',
  '/pratiche/vinyasa/',
  '/insegnanti/giulia/',
  '/insegnanti/mattia/',
]);

export default defineConfig({
  integrations: [
    tailwind(),
    sitemap({
      filter: (page) => !pagesExcludedFromSitemap.has(new URL(page).pathname),
    }),
  ],
  site: 'https://www.yogatribu.it',
  // Il prefetch automatico di Astro (attivato dalle View Transitions su tutti i link al
  // passaggio del mouse) è spento: lo sostituisce src/components/layout/Prefetch.astro,
  // mirato ai percorsi verso la prenotazione. Vedi docs/precaricamento.md.
  prefetch: false,
  redirects: {
    '/quiz': '/trova-la-tua-pratica',
    '/pratiche/flow': '/pratiche/vinyasa',
    '/corsi': '/pratiche',
    '/corsi/flow': '/pratiche/vinyasa',
    '/corsi/iyengar': '/pratiche/iyengar',
    '/corsi/ashtanga': '/pratiche/ashtanga',
    '/corsi/vinyasa': '/pratiche/vinyasa',
    // Pagine tolte: chi ha il vecchio link arriva all'elenco
    '/corsi/teen-yoga': '/pratiche',
    '/pratiche/teen-yoga': '/pratiche',
    '/insegnanti/asia': '/chi-siamo',
    '/corsi/salute-femminile': '/pratiche/salute-femminile',
  },
});
