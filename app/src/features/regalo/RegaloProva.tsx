import * as finto from '@/data/finto-regali';
import type { StudioId } from '@/config/tema';
import { RegaloPubblico } from './RegaloPubblico';

// Solo in sviluppo: la pagina pubblica del biglietto con dati finti (apri #regalo-prova, o #regalo-prova-TRI-SEM-4KS per un altro biglietto).
export function RegaloProva({ codice, studio }: { codice: string; studio: StudioId }) {
  return <RegaloPubblico codice={codice} studioIniziale={studio} api={finto} />;
}
