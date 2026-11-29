// Foto finte per la galleria di prova: nessun caricamento, si mostra un'immagine disegnata sul momento.
import type * as Reale from './foto-eventi';

const colori = ['#9c9a66', '#bf9d70', '#7a9d6e', '#8a8f9c'];
const disegni = new Map<string, string>();
let n = 0;
const disegno = (c: string) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320"><rect width="480" height="320" fill="${c}"/><circle cx="240" cy="150" r="60" fill="rgba(255,255,255,.35)"/></svg>`)}`;

export const caricaFotoEvento: typeof Reale.caricaFotoEvento = async () => {
  const percorso = `tribu/00000000-0000-4000-8000-${String(++n).padStart(12, '0')}.webp`; // come quelli veri: cartella dello studio e codice
  disegni.set(percorso, disegno(colori[n % colori.length]));
  return { ok: true, percorso };
};
export const togliFotoEvento: typeof Reale.togliFotoEvento = async (percorso) => { disegni.delete(percorso); return { ok: true }; };
export const anteprimaFoto: typeof Reale.anteprimaFoto = (percorso) => disegni.get(percorso) ?? null;
