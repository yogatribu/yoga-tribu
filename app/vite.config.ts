import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// App separata dal sito pubblico (Astro). Vedi docs/decisioni-app.md.
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    react(),
    VitePWA({
      // "prompt": la versione nuova aspetta e l'app mostra "Nuova versione, tocca per aggiornare" (src/design/NuovaVersione.tsx).
      // Con "autoUpdate" una versione nuova restava in attesa in silenzio finché l'app non veniva chiusa del tutto.
      registerType: 'prompt',
      // Un manifest per studio (public/manifest-tribu.webmanifest e manifest-pozzo.webmanifest), scelto da index.html.
      manifest: false,
    }),
  ],
  server: { port: 4324 },
});
