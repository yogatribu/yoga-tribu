// Date come testo "AAAA-MM-GG", per evitare problemi di fuso orario.

export function aggiungiGiorni(data: string, giorni: number): string {
  const [a, m, g] = data.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1, g + giorni));
  return d.toISOString().slice(0, 10);
}

// Lo studio è in Italia: date e orari delle lezioni sono sempre quelli di Roma, qualunque sia il fuso del telefono o del computer
// (per esempio durante il ritiro in Marocco, un'ora indietro).
const FUSO = 'Europe/Rome';
const formatoRoma = new Intl.DateTimeFormat('en-GB', {
  timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function partiRoma(ms: number): { a: number; m: number; g: number; h: number; mi: number; s: number } {
  const p: Record<string, number> = {};
  for (const x of formatoRoma.formatToParts(new Date(ms))) if (x.type !== 'literal') p[x.type] = Number(x.value);
  return { a: p.year, m: p.month, g: p.day, h: p.hour, mi: p.minute, s: p.second };
}

/** Di quanti millisecondi Roma è avanti rispetto a UTC in quell'istante (1 o 2 ore, secondo l'ora legale). */
function scostamentoRoma(ms: number): number {
  const p = partiRoma(ms);
  return Date.UTC(p.a, p.m - 1, p.g, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000;
}

/** Data di oggi a Roma, come "AAAA-MM-GG". */
export function oggi(adesso: Date = new Date()): string {
  const p = partiRoma(adesso.getTime());
  return `${p.a}-${String(p.m).padStart(2, '0')}-${String(p.g).padStart(2, '0')}`;
}

/** L'ora a Roma (da 0 a 23). */
export function oraRoma(adesso: Date = new Date()): number {
  return partiRoma(adesso.getTime()).h;
}

/** L'istante (millisecondi) in cui a Roma sono le `ora` del giorno `data`. */
export function istanteRoma(data: string, ora: string): number {
  const [a, m, g] = data.split('-').map(Number);
  const [h, mi] = ora.split(':').map(Number);
  const nominale = Date.UTC(a, m - 1, g, h, mi);
  const prima = nominale - scostamentoRoma(nominale);
  return nominale - scostamentoRoma(prima);
}

/** 0 = domenica ... 6 = sabato, come in JavaScript. */
export function giornoDellaSettimana(data: string): number {
  const [a, m, g] = data.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, g)).getUTCDay();
}

/** Il lunedì della settimana che contiene la data. */
export function lunedi(data: string): string {
  const g = giornoDellaSettimana(data);
  return aggiungiGiorni(data, g === 0 ? -6 : 1 - g);
}

export function giorniDellaSettimana(primo: string): string[] {
  return Array.from({ length: 7 }, (_, i) => aggiungiGiorni(primo, i));
}

/** Quanti giorni da `b` ad `a` (positivo se `a` viene dopo). */
export function diffGiorni(a: string, b: string): number {
  const t = (x: string) => Date.UTC(Number(x.slice(0, 4)), Number(x.slice(5, 7)) - 1, Number(x.slice(8, 10)));
  return Math.round((t(a) - t(b)) / 86_400_000);
}
