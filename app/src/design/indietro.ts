import { useEffect, useRef } from 'react';

// "Indietro" vero: ogni pagina aperta sopra un'altra (scheda di una persona, dettaglio dei dati, profilo, finestra di conferma) mette una voce
// nella cronologia del browser. Così funzionano il tasto indietro di Android, quello dei browser e, nell'app installata su iPhone,
// il gesto dal bordo sinistro (design/gestoIndietro.ts). Chi apre la pagina dice cosa fare per chiuderla; chiudendola con la freccia
// dell'app la voce si toglie da sola, senza che la pagina "salti" due volte.
// Se una pagina si chiude e un'altra si apre subito dopo (per esempio una conferma che ne apre un'altra), la nuova aspetta che la
// cronologia abbia finito di togliere la voce vecchia: così le due operazioni non si incrociano.

type Voce = { id: number; chiudi: () => void; messa: boolean; annullata: boolean };
const pila: Voce[] = [];
let prossimo = 1;
let ignora = 0; // popstate causati da noi quando togliamo una voce dopo una chiusura con la freccia
let avviato = false;
const attese: (() => void)[] = [];

function avvia() {
  if (avviato) return;
  avviato = true;
  window.addEventListener('popstate', () => {
    if (ignora > 0) {
      ignora--;
      if (ignora === 0) attese.splice(0).forEach((f) => f());
      return;
    }
    pila.pop()?.chiudi();
  });
}

function metti(voce: Voce) {
  if (voce.annullata) return;
  voce.messa = true;
  history.pushState({ indietro: voce.id }, '');
}

/** Registra una pagina aperta. Restituisce la funzione da chiamare quando la pagina si chiude da sola. */
export function registraIndietro(chiudi: () => void): () => void {
  avvia();
  const voce: Voce = { id: prossimo++, chiudi, messa: false, annullata: false };
  pila.push(voce);
  if (ignora > 0) attese.push(() => metti(voce)); else metti(voce);
  return () => {
    const i = pila.indexOf(voce);
    if (i < 0) return; // già chiusa dal tasto indietro
    const inCima = i === pila.length - 1;
    pila.splice(i, 1);
    voce.annullata = true;
    if (voce.messa && inCima) { ignora++; history.back(); } // toglie la voce messa nella cronologia
  };
}

/** C'è una pagina da chiudere con "indietro"? */
export const puoTornareIndietro = () => pila.some((v) => v.messa);

/** Come premere il tasto indietro: chiude la pagina in cima. */
export function tornaIndietroOra(): boolean {
  if (!puoTornareIndietro()) return false;
  history.back();
  return true;
}

/** Mentre `attiva` è vero, "indietro" (tasto, gesto, browser) chiude la pagina chiamando `chiudi`. Anche toccare di nuovo la scheda già aperta nel menù la chiude. */
export function useIndietro(attiva: boolean, chiudi: () => void): void {
  const rif = useRef(chiudi);
  rif.current = chiudi;
  useEffect(() => {
    if (!attiva) return;
    let togli: (() => void) | null = null;
    // un attimo dopo, così le doppie esecuzioni di prova di React non toccano la cronologia
    const t = window.setTimeout(() => { togli = registraIndietro(() => rif.current()); }, 0);
    const ritocco = () => rif.current();
    window.addEventListener('scheda-ritoccata', ritocco);
    return () => { window.clearTimeout(t); window.removeEventListener('scheda-ritoccata', ritocco); togli?.(); };
  }, [attiva]);
}
