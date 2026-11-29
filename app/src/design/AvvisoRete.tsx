import { useInRete } from '@/design/aggiornamento';

/** Una striscia in alto quando manca la rete: i dati sullo schermo potrebbero non essere aggiornati e le modifiche non partirebbero. */
export function AvvisoRete() {
  const inRete = useInRete();
  if (inRete) return null;
  return <div className="rete-assente" role="status">Sei senza connessione. I dati potrebbero non essere aggiornati e le modifiche non si salvano.</div>;
}
