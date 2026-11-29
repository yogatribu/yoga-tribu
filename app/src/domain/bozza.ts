// La bozza con l'assistente: cosa parte verso il servizio esterno (solo informazioni pubbliche dell'evento) e come si compone il testo.
// Funzioni pure. La bozza standard del Planner (didascalia in planner.ts) resta sempre disponibile: se l'assistente non risponde, vale quella.
import { diffGiorni } from './date.ts';
import { eConversione, descrizioneRiga, type Riga } from './planner.ts';

export type RichiestaBozza = {
  studio: string; formato: 'carosello' | 'post' | 'storie'; fase: string; tipo: string; titolo: string; data: string | null; fine: string | null; luogo: string | null;
  obiettivo: string; conversione: boolean; prezzoEuro: number | null; giorniAllEvento: number | null; contesto?: { pratica?: string; occupazione?: number; postiLiberi?: number };
};

export type RispostaBozza = { ok: true; testo: string } | { ok: false; codice: string; messaggio: string };

export const FRASE_STANDARD = 'Questa volta la bozza è quella standard.';
export const FRASE_NON_RISPONDE = `L'assistente adesso non risponde. ${FRASE_STANDARD}`;

/** Salute femminile e Percorsi: la bozza è sempre quella standard, da rileggere con attenzione. Niente parte verso l'esterno. */
export const TIPI_SENZA_ASSISTENTE: readonly string[] = ['salute', 'percorso'];

export function puoScrivereBozza(r: Riga): boolean {
  const f = r.f ?? r.fmt;
  return Boolean(r.ev) && !TIPI_SENZA_ASSISTENTE.includes((r.ev as { tipo: string }).tipo) && f !== 'a4' && f !== 'messaggio' && f !== 'evidenza';
}

/** Solo informazioni pubbliche: titolo, tipo, date, luogo, obiettivo del post e, nei contenuti per iscriversi, la quota. Mai nomi né persone. */
export function richiestaBozza(r: Riga, studio: string, oggi: string, contesto?: RichiestaBozza['contesto']): RichiestaBozza | null {
  if (!puoScrivereBozza(r) || !r.ev) return null;
  const conversione = eConversione(r);
  return {
    studio, formato: (r.f ?? r.fmt) as RichiestaBozza['formato'], fase: r.fase, tipo: r.ev.tipo, titolo: r.ev.titolo, data: r.ev.data ?? null, fine: r.ev.fine ?? null,
    luogo: r.ev.luogo ?? null, obiettivo: descrizioneRiga(r), conversione, prezzoEuro: conversione && r.ev.prezzoEuro ? r.ev.prezzoEuro : null,
    giorniAllEvento: r.ev.data ? diffGiorni(r.ev.data, oggi) : null, ...(contesto ? { contesto } : {}),
  };
}

/** La bozza dell'assistente più la chiusura della bozza standard (invito a prenotare con il numero giusto e hashtag): numeri e hashtag non li scrive il modello. */
export function componiBozza(testoAssistente: string, standard: string): string {
  const blocchi = standard.split(/\n\n/);
  // la bozza standard finisce sempre con l'invito (numero di WhatsApp o link in bio) e gli hashtag
  return [testoAssistente.trim(), ...blocchi.slice(-2)].join('\n\n');
}
