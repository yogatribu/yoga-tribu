import { getCollection, type CollectionEntry } from 'astro:content';
import { stagione } from '../config/stagioni';

export type Post = CollectionEntry<'blog'>;

// Compaiono solo gli articoli pubblicati, anche in anteprima sul computer.
// Per far uscire un articolo: nel suo file metti draft: false.
export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('blog', ({ data }) => data.draft !== true);
  return posts.sort((a, b) => new Date(b.data.data).getTime() - new Date(a.data.data).getTime());
}

export function formatDataPost(d: string) {
  return new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function tempoLettura(body: string) {
  const parole = body.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(parole / 200));
}

// La scritta sopra il titolo: "Inverno 1" se l'articolo ha un numero, altrimenti "Inverno · tema".
export function etichettaPost(d: Post['data']) {
  const st = stagione(d.stagione);
  return d.numero ? `${st.label} ${d.numero}` : `${st.label} · ${d.tema}`;
}
