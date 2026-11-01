import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'blog'>;

// In sviluppo le bozze si vedono, così si può lavorare sull'impaginazione.
// In produzione compaiono solo gli articoli pubblicati.
export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('blog', ({ data }) => import.meta.env.DEV || data.draft !== true);
  return posts.sort((a, b) => new Date(b.data.data).getTime() - new Date(a.data.data).getTime());
}

export function formatDataPost(d: string) {
  return new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function tempoLettura(body: string) {
  const parole = body.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(parole / 200));
}
