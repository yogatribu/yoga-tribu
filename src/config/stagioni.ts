// Le quattro stagioni del ciclo editoriale. I colori sono quelli del
// design system dei volantini (sezione 12.1), pensati per reggere testo bianco.
export type StagioneSlug = 'autunno' | 'inverno' | 'primavera' | 'estate';

export interface Stagione {
  slug: StagioneSlug;
  label: string;
  colore: string;
}

export const STAGIONI: Stagione[] = [
  { slug: 'autunno',   label: 'Autunno',   colore: '#3d2b1a' },
  { slug: 'inverno',   label: 'Inverno',   colore: '#123241' },
  { slug: 'primavera', label: 'Primavera', colore: '#3d4a12' },
  { slug: 'estate',    label: 'Estate',    colore: '#5c2a08' },
];

export const stagione = (slug: StagioneSlug): Stagione =>
  STAGIONI.find((s) => s.slug === slug)!;
