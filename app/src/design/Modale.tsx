import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useIndietro } from '@/design/indietro';

// Finestra di scelta o di conferma (stile in src/app/modale.css).
// Sul computer sta al centro di ciò che si vede, sul telefono è un foglio che sale dal basso. Dentro non si perde mai l'aggancio allo schermo:
// la finestra è fuori dalla pagina che anima (portale), quindi nessuna trasformazione della pagina può spostarla o tagliarne lo sfondo.
// Mentre è aperta la pagina dietro non scorre; Esc o un tocco sullo sfondo la chiudono; Tab resta dentro; alla chiusura il focus torna dov'era.

let aperte = 0;
let salvato: { overflow: string; padding: string } | null = null;

function bloccaPagina() {
  if (aperte++ > 0) return;
  const b = document.body;
  salvato = { overflow: b.style.overflow, padding: b.style.paddingRight };
  const barra = window.innerWidth - document.documentElement.clientWidth; // senza di questo la pagina "salta" quando sparisce la barra di scorrimento
  b.style.overflow = 'hidden';
  if (barra > 0) b.style.paddingRight = `${barra}px`;
}

function sbloccaPagina() {
  if (--aperte > 0 || !salvato) return;
  document.body.style.overflow = salvato.overflow;
  document.body.style.paddingRight = salvato.padding;
  salvato = null;
}

const FOCALIZZABILI = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modale({ riga, titolo, onChiudi, children }: { riga: string; titolo: string; onChiudi: () => void; children: ReactNode }) {
  const scheda = useRef<HTMLDivElement>(null);
  const chiudi = useRef(onChiudi);
  chiudi.current = onChiudi;
  const idTitolo = useId();
  useIndietro(true, onChiudi); // il tasto o il gesto indietro chiudono la finestra

  useEffect(() => {
    const prima = document.activeElement as HTMLElement | null;
    bloccaPagina();
    scheda.current?.focus({ preventScroll: true });
    const tasto = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); chiudi.current(); return; }
      if (e.key !== 'Tab' || !scheda.current) return;
      const f = [...scheda.current.querySelectorAll<HTMLElement>(FOCALIZZABILI)].filter((x) => x.offsetParent !== null);
      if (f.length === 0) { e.preventDefault(); return; }
      const primo = f[0];
      const ultimo = f[f.length - 1];
      const ora = document.activeElement;
      if (e.shiftKey && (ora === primo || ora === scheda.current)) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && ora === ultimo) { e.preventDefault(); primo.focus(); }
    };
    document.addEventListener('keydown', tasto, true);
    return () => {
      document.removeEventListener('keydown', tasto, true);
      sbloccaPagina();
      prima?.focus?.({ preventScroll: true });
    };
  }, []);

  // Dentro .studio le finestre ricevono gli stessi stili dei pulsanti e dei titoli della pagina; fuori dalla pagina che anima, mai spostate.
  const dove = document.querySelector('.studio') ?? document.body;
  return createPortal(
    <div className="smodal mdl" onPointerDown={(e) => { if (e.target === e.currentTarget) chiudi.current(); }}>
      <div ref={scheda} className="smodal-card" role="dialog" aria-modal="true" aria-labelledby={idTitolo} tabIndex={-1}>
        <button type="button" className="x" aria-label="Chiudi" onClick={onChiudi}>×</button>
        <p className="eyebrow">{riga}</p>
        <h3 id={idTitolo} className="serif big wide">{titolo}</h3>
        {children}
      </div>
    </div>,
    dove,
  );
}
