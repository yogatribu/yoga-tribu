// Aprire una pagina e tornare indietro: la pagina di partenza si ritrova dove l'avevi lasciata, quella aperta parte dall'alto.
// Si usa dove una scheda prende il posto di un elenco (scheda di una persona, dettaglio dei dati, profilo): `apriPagina` prima di aprirla,
// `tornaIndietro` quando si preme la freccia. Con la stessa chiave si ricorda un solo punto: l'ultimo.

const salvate = new Map<string, number>();

const eTelefono = () => window.matchMedia('(max-width: 760px)').matches;

/** Prima di aprire: ricorda dove sei e porta la nuova pagina in alto. Con `soloTelefono` non fa nulla sul computer (elenco e scheda stanno affiancati). */
export function apriPagina(chiave: string, soloTelefono = false): void {
  if (soloTelefono && !eTelefono()) return;
  salvate.set(chiave, window.scrollY);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/** Tornando indietro: riporta la pagina al punto ricordato. Se i contenuti non sono ancora tornati riprova per un attimo (circa mezzo secondo). */
export function tornaIndietro(chiave: string): void {
  const y = salvate.get(chiave);
  salvate.delete(chiave);
  if (y === undefined || y <= 0) return;
  let tentativi = 0;
  const prova = () => {
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: Math.min(y, max), behavior: 'instant' });
    if (max < y && tentativi++ < 30) requestAnimationFrame(prova);
  };
  // dopo che React ha ridisegnato la pagina
  requestAnimationFrame(() => requestAnimationFrame(prova));
}
