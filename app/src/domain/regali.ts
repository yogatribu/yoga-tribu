// Regali con codice: lezioni o un posto a un evento, dati dallo studio e mostrati con un biglietto. Funzioni pure.
// Le regole di sicurezza e l'uso del regalo sono nel database (migrazione 0026). Qui: forma del biglietto, codice, link, messaggio, calendario.
import type { StudioId } from '@/config/tema';
import { linkWhatsApp } from './messaggi.ts';
import { aggiungiGiorni } from './date.ts';

export type TipoRegalo = 'lezioni' | 'evento';
export type StatoRegalo = 'attivo' | 'usato' | 'annullato';
/** Lo stato che vede chi apre il biglietto: un regalo attivo oltre la scadenza risulta scaduto. */
export type StatoBiglietto = StatoRegalo | 'scaduto';
/** Ritiro = biglietto aereo, seminario = cinema, approfondimento = ingresso, incontro = tagliando, lezioni = tessera con un cerchio per lezione. */
export type FormaBiglietto = 'aereo' | 'cinema' | 'ingresso' | 'tagliando' | 'tessera';

export type Regalo = {
  id: string;
  studio: StudioId;
  codice: string;
  tipo: TipoRegalo;
  titolo: string;
  crediti: number;
  eventoId: string | null;
  personaId: string | null;
  da: string;
  per: string | null;
  messaggio: string | null;
  giaAccreditato: boolean;
  stato: StatoRegalo;
  scadeIl: string;
  creatoIl: string;
  usatoIl: string | null;
};

export type EventoBiglietto = { tipo: string; titolo: string; da: string; a: string | null; luogo: string; foto: string | null };

/** Quello che serve a disegnare il biglietto (e nient'altro): è ciò che la pagina pubblica riceve dal codice. */
export type RegaloPubblico = {
  studio: StudioId;
  tipo: TipoRegalo;
  titolo: string;
  crediti: number;
  da: string;
  per: string | null;
  messaggio: string | null;
  stato: StatoBiglietto;
  scadeIl: string;
  evento: EventoBiglietto | null;
};

export const MAX_MESSAGGIO = 140;
export const MAX_LEZIONI = 20;

// ---- Codice: TRI-K7M-4QX (senza 0, O, 1, I, L: si legge bene a voce) ----

/** Il codice scritto come capita (minuscole, spazi, senza trattini) diventa quello vero. Stessa regola del database. */
export function normalizzaCodice(v: string): string {
  const c = (v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === 9 ? `${c.slice(0, 3)}-${c.slice(3, 6)}-${c.slice(6)}` : c;
}

export function codiceValido(c: string): boolean {
  return /^[A-Z]{3}-[A-HJKMNP-Z2-9]{3}-[A-HJKMNP-Z2-9]{3}$/.test(c);
}

// ---- Forma del biglietto ----

export function formaDi(r: Pick<RegaloPubblico, 'tipo' | 'evento'>): FormaBiglietto {
  if (r.tipo === 'lezioni') return 'tessera';
  switch (r.evento?.tipo) {
    case 'ritiro': return 'aereo';
    case 'seminario': return 'cinema';
    case 'incontro': return 'tagliando';
    default: return 'ingresso';
  }
}

export const FRASI: Record<FormaBiglietto, string> = {
  tessera: "Un po' di tempo sul tappetino",
  ingresso: 'Una mattina per andare più a fondo',
  cinema: 'Un fine settimana di pratica',
  tagliando: 'Un pomeriggio da vivere insieme',
  aereo: 'Un viaggio da fare insieme',
};

/** La foto del posto per il biglietto del ritiro: quella dell'evento se c'è, altrimenti una delle foto dei ritiri già sul sito. */
export function fotoRitiro(e: Pick<EventoBiglietto, 'titolo' | 'luogo' | 'foto'> | null, urlFoto: (percorso: string) => string | null): string | null {
  if (!e) return null;
  if (e.foto) {
    const u = urlFoto(e.foto);
    if (u) return u;
  }
  const t = `${e.titolo} ${e.luogo}`;
  if (/marrakech|marocco/i.test(t)) return '/images/marocco/hero_marocco.webp';
  if (/pantelleria/i.test(t)) return '/images/pantelleria/hero_pantelleria.webp';
  if (/positano|amalfi/i.test(t)) return '/images/costiera_amalfitana/hero_costiera_amalfitana.webp';
  return null;
}

// ---- Date ----

const MESI_BREVI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

/** "13 ott" */
export function dataBreve(d: string): string {
  const [, m, g] = d.split('-').map(Number);
  return `${g} ${MESI_BREVI[m - 1]}`;
}

/** "13 ottobre 2027" */
export function dataLunga(d: string): string {
  const [y, m, g] = d.split('-').map(Number);
  return `${g} ${MESI[m - 1]} ${y}`;
}

/** "28 nov - 29 nov" oppure "28 nov" */
export function periodo(e: Pick<EventoBiglietto, 'da' | 'a'>): string {
  return e.a && e.a !== e.da ? `${dataBreve(e.da)} - ${dataBreve(e.a)}` : dataBreve(e.da);
}

/** Il luogo breve per la sala o "dove": "Studio Yoga Tribù · San Giuseppe di Cassola" diventa "San Giuseppe di Cassola". */
export function luogoBreve(luogo: string): string {
  const dopo = luogo.split(' · ')[1];
  return (dopo ?? luogo.split(',')[0]).replace(/\(.*\)/, '').trim();
}

// ---- Link, messaggio, calendario ----

/** L'indirizzo che si manda a chi riceve il regalo: apre il biglietto senza chiedere l'accesso. */
export function indirizzoRegalo(origine: string, studio: StudioId, codice: string): string {
  return `${origine.replace(/\/$/, '')}/?studio=${studio}&regalo=${encodeURIComponent(codice)}`;
}

/** Il messaggio che accompagna il link. Non dice cosa c'è dentro: la sorpresa resta nel regalo. */
export function messaggioInvito(r: { per: string | null }, indirizzo: string): string {
  return `Ciao${r.per ? ` ${r.per.split(' ')[0]}` : ''}! Ho un regalo per te. Aprilo qui: ${indirizzo}`;
}

export function linkInvito(numero: string | null, testo: string): string {
  return numero ? linkWhatsApp(numero, testo) : `https://wa.me/?text=${encodeURIComponent(testo)}`;
}

/** Un file di calendario (.ics) di un giorno intero o più. Chi regala o riceve lo aggiunge al telefono con un tocco. */
export function calendarioEvento(e: Pick<EventoBiglietto, 'titolo' | 'luogo' | 'da' | 'a'>, id: string, adesso: Date = new Date()): string {
  const pulito = (d: string) => d.replace(/-/g, '');
  const testo = (t: string) => t.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, ' ');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yoga Tribu//IT', 'BEGIN:VEVENT',
    `UID:${id}@regalo`, `DTSTAMP:${adesso.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${pulito(e.da)}`, `DTEND;VALUE=DATE:${pulito(aggiungiGiorni(e.a ?? e.da, 1))}`,
    `SUMMARY:${testo(e.titolo)}`, `LOCATION:${testo(e.luogo)}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

// ---- Frasi ----

export const STATO_TESTO: Record<StatoBiglietto, string> = {
  attivo: 'Attivo',
  usato: 'Usato',
  annullato: 'Annullato',
  scaduto: 'Scaduto',
};

/** Perché un regalo non si può usare (le parole che risponde il database). */
export const MOTIVI_USO: Record<string, string> = {
  non_trovato: 'Non trovo questo codice. Controlla lettere e numeri.',
  usato: 'Questo regalo è già stato usato.',
  annullato: 'Questo regalo è stato annullato.',
  scaduto: 'Questo regalo è scaduto.',
  serve_persona: 'Scegli la persona che lo usa.',
  persona: 'Questa persona non è di questo studio.',
  completa: "L'evento è al completo. Il regalo resta valido: trova una soluzione con la persona.",
  gia_iscritta: 'La persona è già iscritta a questo evento. Il regalo resta valido.',
  evento_tolto: "L'evento non c'è più. Il regalo resta valido: scegli con la persona un'altra data.",
  troppi: 'Troppi tentativi. Riprova tra qualche minuto.',
};

export function frasePerErrore(parola: string | undefined, generica: string): string {
  return (parola && MOTIVI_USO[parola]) || generica;
}

/** Un regalo "da darsi" per il compleanno: il database ha già messo la lezione nei crediti, il biglietto la comunica. */
export const MESSAGGIO_COMPLEANNO = 'Buon compleanno!';
