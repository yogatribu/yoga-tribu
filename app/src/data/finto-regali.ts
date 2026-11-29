// Base dati finta in memoria con le stesse funzioni di data/regali.ts (solo per la galleria di prova in sviluppo).
import type * as Reale from './regali';
import { aggiungiGiorni, oggi } from '../domain/date';
import { normalizzaCodice, type Regalo, type RegaloPubblico } from '../domain/regali';

const EVENTI_FINTI: Record<string, NonNullable<RegaloPubblico['evento']>> = {
  pantelleria: { tipo: 'ritiro', titolo: 'Ritiro Iyengar a Pantelleria', da: '2027-10-13', a: '2027-10-17', luogo: "Zibibbo d'Oro, Scauri, Pantelleria (TP)", foto: null },
  marrakech: { tipo: 'ritiro', titolo: 'Ritiro Iyengar a Marrakech', da: '2027-05-29', a: '2027-06-03', luogo: 'Bab Zouina, Marrakech (Marocco)', foto: null },
  seminario: { tipo: 'seminario', titolo: 'Seminario intensivo Iyengar · General Class', da: '2026-11-28', a: '2026-11-29', luogo: 'Studio Yoga Tribù · San Giuseppe di Cassola', foto: null },
  approfondimento: { tipo: 'workshop', titolo: 'Approfondimento', da: '2026-12-13', a: null, luogo: 'Studio Yoga Tribù · San Giuseppe di Cassola', foto: null },
  incontro: { tipo: 'incontro', titolo: "Un pomeriggio sull'induismo", da: '2026-11-15', a: null, luogo: 'Studio Yoga Tribù · San Giuseppe di Cassola', foto: null },
};

type Dentro = Regalo & { evento: RegaloPubblico['evento'] };
const base = (id: string, codice: string, o: Partial<Dentro>): Dentro => ({
  id, studio: 'tribu', codice, tipo: 'lezioni', titolo: 'Una lezione', crediti: 1, eventoId: null, personaId: null, da: 'Glenda', per: null, messaggio: null, giaAccreditato: false,
  stato: 'attivo', scadeIl: aggiungiGiorni(oggi(), 364), creatoIl: new Date().toISOString(), usatoIl: null, evento: null, ...o,
});
const regali: Dentro[] = [
  base('r1', 'TRI-PAN-2VK', { tipo: 'evento', titolo: EVENTI_FINTI.pantelleria.titolo, crediti: 0, eventoId: 'e-pan', per: 'Alessandra', messaggio: 'Buon compleanno! Ho pensato a te perché meriti un viaggio tutto tuo.', evento: EVENTI_FINTI.pantelleria }),
  base('r2', 'TRI-SEM-4KS', { tipo: 'evento', titolo: EVENTI_FINTI.seminario.titolo, crediti: 0, eventoId: 'e-sem', per: 'Marco', da: 'Mattia', evento: EVENTI_FINTI.seminario }),
  base('r3', 'TRI-APP-7MQ', { tipo: 'evento', titolo: EVENTI_FINTI.approfondimento.titolo, crediti: 0, eventoId: 'e-app', per: 'Giulia', evento: EVENTI_FINTI.approfondimento }),
  base('r4', 'TRI-INC-3PN', { tipo: 'evento', titolo: EVENTI_FINTI.incontro.titolo, crediti: 0, eventoId: 'e-inc', per: 'Paolo', messaggio: 'Ti aspetto!', evento: EVENTI_FINTI.incontro }),
  base('r5', 'TRI-DEM-4KS', { tipo: 'lezioni', titolo: '3 lezioni', crediti: 3, per: 'Chiara', personaId: 'p1', messaggio: 'Per ringraziarti di esserci.' }),
  base('r6', 'TRI-USA-9ZZ', { tipo: 'lezioni', titolo: 'Una lezione', crediti: 1, per: 'Anna', giaAccreditato: true, stato: 'usato', usatoIl: new Date().toISOString(), messaggio: 'Buon compleanno!' }),
  base('r7', 'TRI-MAR-5HD', { tipo: 'evento', titolo: EVENTI_FINTI.marrakech.titolo, crediti: 0, eventoId: 'e-mar', per: 'Sara', evento: EVENTI_FINTI.marrakech }),
];
let n = 0;

export const elencaRegali: typeof Reale.elencaRegali = async (studio) => regali.filter((r) => r.studio === studio).map((r) => ({ ...r }));
export const creaRegalo: typeof Reale.creaRegalo = async (studio, d) => {
  const codice = `${studio === 'tribu' ? 'TRI' : 'POZ'}-N${++n}K-${100 + n}`.replace(/1/g, 'J').replace(/0/g, 'Q').slice(0, 11);
  regali.unshift(base(`n${n}`, codice, { studio, tipo: d.tipo, titolo: d.tipo === 'lezioni' ? (d.crediti === 1 ? 'Una lezione' : `${d.crediti} lezioni`) : 'Evento di prova', crediti: d.tipo === 'lezioni' ? d.crediti : 0, eventoId: d.eventoId, personaId: d.personaId, da: d.da, per: d.per || null, messaggio: d.messaggio || null, giaAccreditato: Boolean(d.giaAccreditato), evento: d.tipo === 'evento' ? EVENTI_FINTI.seminario : null }));
  return { ok: true, codice };
};
export const usaRegalo: typeof Reale.usaRegalo = async (codice) => {
  const r = regali.find((x) => x.codice === normalizzaCodice(codice));
  if (!r) return { ok: false, motivo: 'Non trovo questo codice. Controlla lettere e numeri.' };
  if (r.stato !== 'attivo') return { ok: false, motivo: 'Questo regalo è già stato usato.' };
  r.stato = 'usato';
  r.usatoIl = new Date().toISOString();
  return { ok: true };
};
export const annullaRegalo: typeof Reale.annullaRegalo = async (codice) => {
  const r = regali.find((x) => x.codice === normalizzaCodice(codice));
  if (!r || r.stato !== 'attivo') return { ok: false, motivo: 'Non si può annullare.' };
  r.stato = 'annullato';
  return { ok: true };
};
export const regaloDelCodice: typeof Reale.regaloDelCodice = async (codice) => {
  const r = regali.find((x) => x.codice === normalizzaCodice(codice));
  if (!r) return { ok: false, motivo: 'non_trovato' };
  return { ok: true, regalo: { studio: r.studio, tipo: r.tipo, titolo: r.titolo, crediti: r.crediti, da: r.da, per: r.per, messaggio: r.messaggio, stato: r.stato, scadeIl: r.scadeIl, evento: r.evento } };
};
