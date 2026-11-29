import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { AvvisoRete } from '@/design/AvvisoRete';
import { NuovaVersione } from '@/design/NuovaVersione';
import { avviaGestoIndietro } from '@/design/gestoIndietro';
import { avviaAggiornamentoAutomatico, avviaTiraPerAggiornare, registraServiceWorker } from '@/design/aggiornamento';
import '@/app/index.css';
import '@/app/tema.css';
import '@/app/prototipo.css';
import '@/app/telefono.css';
import '@/app/desktop.css';
import '@/app/modale.css';
import '@/app/editor.css';
import '@/app/stati.css';
import '@/app/assistente.css';
import '@/app/regali.css';

// Gesto "indietro" dal bordo sinistro nell'app installata su iPhone. In sviluppo si prova aggiungendo ?gesto=1 all'indirizzo.
avviaGestoIndietro(import.meta.env.DEV && location.search.includes('gesto=1'));
avviaTiraPerAggiornare(import.meta.env.DEV && location.search.includes('gesto=1'));
avviaAggiornamentoAutomatico();
registraServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <AvvisoRete />
    <NuovaVersione />
  </StrictMode>,
);
