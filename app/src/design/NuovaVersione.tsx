import { applicaAggiornamento, useNuovaVersione } from '@/design/aggiornamento';

/** Una striscia in basso quando c'è una versione nuova dell'app: toccandola l'app si aggiorna e si riapre. */
export function NuovaVersione() {
  const nuova = useNuovaVersione();
  if (!nuova) return null;
  return (
    <button type="button" className="nuova-versione" onClick={applicaAggiornamento}>
      <b>Nuova versione.</b> Tocca per aggiornare.
    </button>
  );
}
