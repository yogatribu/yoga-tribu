import { getCollection } from 'astro:content';

// Il prossimo ritiro non ancora concluso: i blocchi "in evidenza" (home, menu, link in bio)
// lo leggono da qui, così quando un ritiro finisce passano da soli al successivo
// (o spariscono se non ce ne sono). Si aggiorna col rebuild notturno.
const MESI = ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];

function periodo(inizio: string, fine: string) {
  const a = new Date(inizio), b = new Date(fine);
  const da = `${a.getDate()}${a.getMonth() === b.getMonth() ? '' : ' ' + MESI[a.getMonth()]}`;
  return `${da} - ${b.getDate()} ${MESI[b.getMonth()]} ${b.getFullYear()}`;
}

export async function prossimoRitiro() {
  const oggi = new Date();
  oggi.setHours(0, 0, 0, 0);
  const ritiri = (await getCollection('ritiri'))
    .filter((r) => new Date(r.data.date_fine).getTime() >= oggi.getTime())
    .sort((a, b) => new Date(a.data.date_inizio).getTime() - new Date(b.data.date_inizio).getTime());
  const r = ritiri[0];
  if (!r) return null;
  const hero = r.data.foto_hero ?? r.data.foto_principale ?? '';
  return {
    href: `/eventi/ritiri/${r.slug}`,
    titolo: r.data.title,
    periodo: periodo(r.data.date_inizio, r.data.date_fine),
    anno: new Date(r.data.date_fine).getFullYear(),
    luogo: r.data.location.replace(/\s*\(.*\)$/, ''),
    breve: r.data.descrizione_breve,
    foto: hero,
    thumb: hero.replace(/\.webp$/, '-thumb.webp'),
    alt: r.data.foto_hero_alt ?? r.data.title,
  };
}
