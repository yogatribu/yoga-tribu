import { puoTornareIndietro, tornaIndietroOra } from '@/design/indietro';

// Gesto "indietro" dal bordo sinistro: un dito che parte dal bordo e scivola verso destra chiude la pagina aperta.
// Serve nell'app installata su iPhone (aperta a schermo intero), dove non c'è né un tasto indietro né il gesto del browser.
// Altrove (Android, browser, computer) il gesto o il tasto indietro del sistema fanno già la stessa cosa e questo resta spento.
// Il pallino con la freccia segue il dito (1 a 1) e si ferma a metà strada: se si lascia prima, torna al bordo e non succede niente.

const BORDO = 28; // il dito deve partire da qui, in punti dal bordo sinistro
const SOGLIA = 84; // quanto deve scorrere per contare come "indietro"

export const installataSuIphone = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true || (/iPhone|iPad|iPod/.test(navigator.userAgent) && window.matchMedia('(display-mode: standalone)').matches);

export function avviaGestoIndietro(forza = false): void {
  if (!forza && !installataSuIphone()) return;
  let x0 = 0;
  let y0 = 0;
  let attivo = false;
  let pallino: HTMLDivElement | null = null;

  const crea = () => {
    const d = document.createElement('div');
    d.setAttribute('aria-hidden', 'true');
    d.textContent = '‹';
    d.style.cssText = 'position:fixed;left:0;top:50%;z-index:200;width:44px;height:44px;margin-top:-22px;border-radius:50%;display:grid;place-items:center;font-size:26px;line-height:1;background:var(--t-bg,#fff);color:var(--t-ink,#222);box-shadow:0 6px 22px rgba(0,0,0,.18);pointer-events:none;opacity:0;transform:translateX(-60px);';
    document.body.append(d);
    return d;
  };
  const togli = () => { pallino?.remove(); pallino = null; };

  document.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    attivo = e.touches.length === 1 && t.clientX <= BORDO && puoTornareIndietro();
    x0 = t.clientX;
    y0 = t.clientY;
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!attivo) return;
    const t = e.touches[0];
    const dx = t.clientX - x0;
    const dy = t.clientY - y0;
    if (Math.abs(dy) > Math.abs(dx) * 1.2 && dx < 24) { attivo = false; togli(); return; } // è uno scorrimento in verticale
    if (dx <= 0) return;
    pallino ??= crea();
    const avanza = Math.min(dx, SOGLIA + 20);
    pallino.style.transform = `translateX(${avanza - 52}px)`;
    pallino.style.opacity = String(Math.min(1, dx / 40));
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (!attivo) return;
    attivo = false;
    const dx = e.changedTouches[0].clientX - x0;
    const dy = Math.abs(e.changedTouches[0].clientY - y0);
    togli();
    if (dx >= SOGLIA && dy < dx / 1.5) tornaIndietroOra();
  }, { passive: true });

  document.addEventListener('touchcancel', () => { attivo = false; togli(); }, { passive: true });
}
