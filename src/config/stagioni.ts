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
  // Inverno: lo stesso verde-blu dei caroselli e di seminario-inverno.png (gen-caroselli-inverno.py),
  // così chi arriva da Instagram ritrova il colore. La sez. 12.1 del design system dice ancora #123241.
  { slug: 'inverno',   label: 'Inverno',   colore: '#2e5c60' },
  { slug: 'primavera', label: 'Primavera', colore: '#3d4a12' },
  { slug: 'estate',    label: 'Estate',    colore: '#5c2a08' },
];

export const stagione = (slug: StagioneSlug): Stagione =>
  STAGIONI.find((s) => s.slug === slug)!;
