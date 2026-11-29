import { useCallback, useEffect, useState } from 'react';
import type { StudioId } from '@/config/tema';
import * as realeEventi from '@/data/eventi';
import { oggi } from '@/domain/date';
import { eventiAlCompleto, type Evento } from '@/domain/eventi';

// Avvisi per chi gestisce lo studio: un evento (o percorso) appena andato al completo resta "da vedere" finché non si preme "Ho visto".
// Il pallino rosso sulla Home conta questi. Quali sono già stati visti si ricorda su questo dispositivo.
const CHIAVE = 'completi-visti';
const SEGNALE = 'avvisi-cambiati';

function leggiVisti(): string[] {
  try { return JSON.parse(localStorage.getItem(CHIAVE) ?? '[]') as string[]; } catch { return []; }
}

export function segnaVisti(ids: readonly string[]): void {
  try { localStorage.setItem(CHIAVE, JSON.stringify([...new Set([...leggiVisti(), ...ids])])); } catch { /* senza memoria: tornano a comparire */ }
  window.dispatchEvent(new Event(SEGNALE));
}

export const eNuovo = (id: string, visti: readonly string[]): boolean => !visti.includes(id);
export const vistiOra = leggiVisti;
export const SEGNALE_AVVISI = SEGNALE;

/** Gli eventi appena andati al completo che chi gestisce non ha ancora visto. Si aggiorna ogni minuto e quando si preme "Ho visto". */
export function usaNuoviCompleti(studio: StudioId, attivo: boolean, api: Pick<typeof realeEventi, 'elencaEventi' | 'postiPresi'> = realeEventi): Evento[] {
  const [nuovi, setNuovi] = useState<Evento[]>([]);
  const carica = useCallback(async () => {
    if (!attivo) return setNuovi([]);
    const eventi = await api.elencaEventi();
    if (!eventi) return;
    const giorno = oggi();
    const futuri = eventi.filter((e) => e.da >= giorno && (!e.soloStudio || e.soloStudio === studio));
    const presi: Record<string, number> = {};
    for (const e of futuri) presi[e.id] = (await api.postiPresi(e.id)) ?? e.iscrittiFissi;
    const visti = leggiVisti();
    setNuovi(eventiAlCompleto(futuri, presi, giorno, studio).filter((e) => eNuovo(e.id, visti)));
  }, [api, studio, attivo]);
  useEffect(() => {
    void carica();
    const t = setInterval(() => void carica(), 60_000);
    window.addEventListener(SEGNALE, carica);
    return () => { clearInterval(t); window.removeEventListener(SEGNALE, carica); };
  }, [carica]);
  return nuovi;
}
