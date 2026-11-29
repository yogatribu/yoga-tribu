// Supabase risponde al massimo con 1000 righe per volta. Per non tagliare in silenzio elenchi che crescono (prenotazioni, registro dei crediti,
// persone) si leggono a pagine finché ce ne sono: ogni pagina deve avere un ordine fisso (per esempio .order('id')) per non perdere né ripetere righe.

export const RIGHE_PER_PAGINA = 1000;

type Pagina<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

export type RisultatoPagine<T> = { righe: T[]; errore?: undefined } | { righe?: undefined; errore: unknown };

/** `leggi(da, a)` chiede le righe da `da` ad `a` compresi (come `.range(da, a)`). Restituisce tutte le righe, oppure l'errore della pagina che è fallita. */
export async function leggiPagine<T>(leggi: (da: number, a: number) => Pagina<T>, perPagina: number = RIGHE_PER_PAGINA, massimoPagine = 500): Promise<RisultatoPagine<T>> {
  const tutte: T[] = [];
  for (let pagina = 0; pagina < massimoPagine; pagina++) {
    const { data, error } = await leggi(pagina * perPagina, pagina * perPagina + perPagina - 1);
    if (error || !data) return { errore: error ?? new Error('Nessun dato') };
    tutte.push(...data);
    if (data.length < perPagina) return { righe: tutte };
  }
  return { errore: new Error('Troppe pagine') }; // oltre il massimo: meglio un errore che un elenco tagliato senza dirlo
}

/** Come leggiPagine, ma dà null se una pagina fallisce. */
export async function tutteLeRighe<T>(leggi: (da: number, a: number) => Pagina<T>, perPagina: number = RIGHE_PER_PAGINA, massimoPagine = 500): Promise<T[] | null> {
  const r = await leggiPagine(leggi, perPagina, massimoPagine);
  return r.righe ?? null;
}
