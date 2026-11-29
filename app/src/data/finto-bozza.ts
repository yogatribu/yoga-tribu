// Base dati finta con la stessa funzione di data/bozza.ts (solo per la galleria di prova in sviluppo): nessuna chiamata vera, una bozza scritta a mano.
// Se il titolo contiene "errore" risponde come quando il servizio non c'è, per vedere la bozza standard.
import type * as Reale from './bozza';
import { FRASE_NON_RISPONDE } from '@/domain/bozza';
import { estraiACodice } from '@/domain/evento-assistente';

export const chiediBozza: typeof Reale.chiediBozza = async (r) => {
  await new Promise((ok) => setTimeout(ok, 700));
  if (/errore/i.test(r.titolo)) return { ok: false, codice: 'non_risponde', messaggio: FRASE_NON_RISPONDE };
  return { ok: true, testo: `${r.titolo}. Un'occasione per praticare con calma, con più tempo per capire ogni posizione. Lo facciamo insieme allo studio, aperto a chi pratica da poco e a chi lo fa da anni.${r.conversione && r.prezzoEuro ? ` La quota è ${r.prezzoEuro} euro.` : ''}` };
};

// Capire il messaggio senza il servizio: usa il ripiego a codice. Un messaggio con la parola "errore" simula il servizio che non risponde.
export const capisciEvento: typeof Reale.capisciEvento = async (_studio, messaggio) => {
  await new Promise((ok) => setTimeout(ok, 700));
  if (/errore/i.test(messaggio)) return { ok: false, codice: 'non_risponde', messaggio: "L'assistente adesso non risponde. Questa volta compila tu i campi." };
  return { ok: true, dati: estraiACodice(messaggio) };
};
