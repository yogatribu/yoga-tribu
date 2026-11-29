import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { installataSuIphone } from '@/design/gestoIndietro';

// Tenere l'app fresca senza che nessuno debba pensarci.
// 1. Quando l'app torna in primo piano (e ogni ora) controlla se c'è una versione nuova: se c'è, compare "Nuova versione, tocca per aggiornare". Se è stata ferma più di 5 minuti
//    e non si sta scrivendo niente, rinnova i dati della schermata.
// 2. Nell'app installata su iPhone si può tirare giù dalla cima per rinnovare i dati.
// 3. Se manca la rete lo dice, invece di lasciare dati vecchi come se fossero giusti.
// "Rinnovare" vuol dire far ripartire le schermate (evento "rinnova-dati", lo ascolta Home.tsx): non si ricarica la pagina e non si esce dalla sezione.

const SOGLIA_PRIMO_PIANO = 5 * 60_000;
const OGNI_ORA = 60 * 60_000;
export const EVENTO_NUOVA_VERSIONE = 'nuova-versione';
let applicaVersione: ((ricarica?: boolean) => Promise<void>) | null = null;
let versioneInAttesa = false;

/** Registra il service worker e avvisa quando c'è una versione nuova (la schermata la mostra con "Nuova versione, tocca per aggiornare"). Cerca aggiornamenti ogni ora. */
export function registraServiceWorker(): void {
  applicaVersione = registerSW({
    onNeedRefresh() {
      versioneInAttesa = true;
      window.dispatchEvent(new Event(EVENTO_NUOVA_VERSIONE));
    },
    onRegisteredSW(_url, registrazione) {
      if (registrazione) setInterval(() => void registrazione.update().catch(() => undefined), OGNI_ORA);
    },
  });
}

/** Installa la versione nuova e ricarica l'app. */
export function applicaAggiornamento(): void {
  if (applicaVersione) void applicaVersione(true);
  else window.location.reload();
}

/** true quando c'è una versione nuova pronta, finché non la si installa. */
export function useNuovaVersione(): boolean {
  const [nuova, setNuova] = useState(versioneInAttesa);
  useEffect(() => {
    const su = () => setNuova(true);
    window.addEventListener(EVENTO_NUOVA_VERSIONE, su);
    return () => window.removeEventListener(EVENTO_NUOVA_VERSIONE, su);
  }, []);
  return nuova;
}
const rinnova = () => window.dispatchEvent(new Event('rinnova-dati'));
const staScrivendo = () => Boolean(document.querySelector('.smodal, .ed-sez, textarea:focus, input:focus, select:focus'));

export function avviaAggiornamentoAutomatico(): void {
  let nascostaDal = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { nascostaDal = Date.now(); return; }
    void navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => undefined);
    if (nascostaDal && Date.now() - nascostaDal > SOGLIA_PRIMO_PIANO && !staScrivendo()) rinnova();
    nascostaDal = 0;
  });
}

/** Tirare giù dalla cima (solo nell'app installata su iPhone, dove non c'è il gesto del browser). */
export function avviaTiraPerAggiornare(forza = false): void {
  if (!forza && !installataSuIphone()) return;
  const SOGLIA = 84;
  let y0 = 0;
  let x0 = 0;
  let attivo = false;
  let ind: HTMLDivElement | null = null;
  const togli = () => { ind?.remove(); ind = null; };
  document.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    attivo = e.touches.length === 1 && window.scrollY <= 0 && t.clientX > 32 && !document.querySelector('.smodal');
    y0 = t.clientY;
    x0 = t.clientX;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!attivo) return;
    const t = e.touches[0];
    const dy = t.clientY - y0;
    if (dy <= 0 || Math.abs(t.clientX - x0) > dy) { if (dy < -8) { attivo = false; togli(); } return; }
    if (window.scrollY > 0) { attivo = false; togli(); return; }
    if (!ind) {
      ind = document.createElement('div');
      ind.className = 'tira-agg';
      ind.setAttribute('aria-hidden', 'true');
      document.body.append(ind);
    }
    const p = Math.min(dy, SOGLIA + 30);
    ind.textContent = dy >= SOGLIA ? 'Rilascia per aggiornare' : 'Tira per aggiornare';
    ind.style.transform = `translate(-50%, ${p - 80}px)`;
    ind.style.opacity = String(Math.min(1, dy / 40));
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!attivo) return;
    attivo = false;
    const dy = e.changedTouches[0].clientY - y0;
    togli();
    if (dy >= SOGLIA && window.scrollY <= 0) rinnova();
  }, { passive: true });
  document.addEventListener('touchcancel', () => { attivo = false; togli(); }, { passive: true });
}

/** true se c'è la rete. */
export function useInRete(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const su = () => setOnline(true);
    const giu = () => setOnline(false);
    window.addEventListener('online', su);
    window.addEventListener('offline', giu);
    return () => { window.removeEventListener('online', su); window.removeEventListener('offline', giu); };
  }, []);
  return online;
}
