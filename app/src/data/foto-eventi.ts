import { supabase } from '@/services/supabase';
import type { StudioId } from '@/config/tema';
import { dimensioniRidotte, fotoDelSito, urlFoto } from '@/domain/contenuto-evento';

// Le foto delle pagine degli eventi: si scelgono dal telefono o dal computer, si riducono (lato lungo 1800 punti, WebP) e vanno
// nell'archivio pubblico "eventi" del database, da dove le legge il sito. Le foto già sul sito (percorso che comincia con "/") restano dove sono.

export type EsitoFoto = { ok: true; percorso: string } | { ok: false; motivo: string };

const MAX_BYTE_ORIGINALE = 30 * 1024 * 1024;

async function ridimensiona(file: File): Promise<Blob | null> {
  const img = await createImageBitmap(file); // tiene conto dell'orientamento scritto nella foto
  const { w, h } = dimensioniRidotte(img.width, img.height, 1800);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);
  img.close();
  const webp = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.82));
  if (webp && webp.type === 'image/webp') return webp;
  return new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.86)); // dove il browser non sa scrivere WebP
}

export async function caricaFotoEvento(studio: StudioId, file: File): Promise<EsitoFoto> {
  if (!supabase) return { ok: false, motivo: 'Il database non è collegato.' };
  if (!file.type.startsWith('image/')) return { ok: false, motivo: 'Scegli una foto (un file immagine).' };
  if (file.size > MAX_BYTE_ORIGINALE) return { ok: false, motivo: 'La foto è troppo grande (oltre 30 MB). Scegline una più piccola.' };
  let blob: Blob | null = null;
  try {
    blob = await ridimensiona(file);
  } catch {
    return { ok: false, motivo: 'Non riesco a leggere questa foto. Prova con un\'altra (JPG, PNG o WebP).' };
  }
  if (!blob) return { ok: false, motivo: 'Non riesco a preparare la foto. Riprova.' };
  const percorso = `${studio}/${crypto.randomUUID()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
  const { error } = await supabase.storage.from('eventi').upload(percorso, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
  if (error) return { ok: false, motivo: 'Non sono riuscito a caricare la foto. Controlla la connessione e riprova.' };
  return { ok: true, percorso };
}

export type EsitoTogli = { ok: true } | { ok: false; motivo: string };

/**
 * Toglie la foto dall'archivio (non fa nulla per le foto che stanno sul sito).
 * L'archivio risponde con l'elenco dei file davvero cancellati: se è vuoto la foto è ancora lì, e al suo indirizzo resta pubblica.
 */
export async function togliFotoEvento(percorso: string): Promise<EsitoTogli> {
  if (!supabase || fotoDelSito(percorso)) return { ok: true };
  const { data, error } = await supabase.storage.from('eventi').remove([percorso]);
  if (error || !data || data.length === 0) {
    return { ok: false, motivo: 'Una foto non si è cancellata dall\'archivio e resta visibile al suo indirizzo. Riprova a salvare; se succede ancora, controlla di avere il ruolo di responsabile e che sia stato incollato il file 1t-ruoli-permessi-foto-limiti.sql.' };
  }
  return { ok: true };
}

/** Indirizzo da cui il browser mostra la foto. Le foto del sito si vedono solo sul sito: nell'app ne compare il nome. */
export function anteprimaFoto(percorso: string): string | null {
  if (fotoDelSito(percorso)) return /^https?:\/\//.test(percorso) ? percorso : null;
  return urlFoto(percorso, import.meta.env.VITE_SUPABASE_URL ?? '');
}
