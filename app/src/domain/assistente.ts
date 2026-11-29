// L'assistente a pulsanti: quali domande ci sono, per chi, e come si registrano le proposte. Funzioni pure.
// I numeri si calcolano in assistente-report.ts, con quello che l'app già legge. Nessun modello, nessun dato che esce.
import { aggiungiGiorni } from './date.ts';
import {
  reportEventi, reportInteressati, reportOccupazione, reportPostiLiberi, reportPromozione, riepilogoSettimana,
  type DatiReport, type Report, type Suggerimento,
} from './assistente-report.ts';

export type Azione = 'riepilogo' | 'occupazione' | 'posti' | 'interessati' | 'eventi' | 'promuovere';

export const AZIONI: { chiave: Azione; etichetta: string; soloResponsabili?: boolean }[] = [
  { chiave: 'riepilogo', etichetta: 'Cosa è importante questa settimana' },
  { chiave: 'occupazione', etichetta: "Com'è l'occupazione?" },
  { chiave: 'posti', etichetta: 'Quanti posti liberi?' },
  { chiave: 'interessati', etichetta: 'Interessati nuovi' },
  { chiave: 'eventi', etichetta: 'Prossimi eventi' },
  { chiave: 'promuovere', etichetta: 'Cosa promuovere questa settimana', soloResponsabili: true },
];

/** I pulsanti di un ruolo: "Cosa promuovere" e le proposte sono di chi gestisce lo studio (Andrea, Glenda). */
export const azioniPer = (puoProporre: boolean) => AZIONI.filter((a) => puoProporre || !a.soloResponsabili);

export type TipoRegistro = 'suggerimento' | 'evento' | 'foto' | 'bozza';
export type PropostaRegistro = { id: string; tipo: TipoRegistro; titolo: string; testo: string; perche: string; stato: 'attesa' | 'confermata' | 'scartata'; creatoIl: string; decisoDa: string | null; decisoIl: string | null };
export const NOME_STATO_PROPOSTA = { confermata: 'Presa in carico', scartata: 'Scartata' } as const;
/** Le azioni fatte con l'assistente (evento creato, foto scelta, bozza scritta) sono "Fatto"; i suggerimenti nati dai numeri "Presa in carico". */
export const nomeStatoRegistro = (p: Pick<PropostaRegistro, 'tipo' | 'stato'>): string => (p.stato === 'scartata' ? 'Scartata' : p.tipo === 'suggerimento' ? 'Presa in carico' : 'Fatto');

/** I titoli già proposti nell'ultima settimana (confermati, scartati o in attesa): non si ripropongono. */
export function titoliRecenti(registro: readonly PropostaRegistro[], oggi: string, giorni = 7): string[] {
  const da = aggiungiGiorni(oggi, -giorni);
  return registro.filter((p) => p.creatoIl.slice(0, 10) >= da).map((p) => p.titolo);
}

export type Risultato = Report & { suggerimenti: Suggerimento[] };

/** Compone la risposta di un pulsante con i numeri dell'app. */
export function rispondi(azione: Azione, d: DatiReport, puoProporre: boolean, giaProposti: readonly string[] = []): Risultato {
  const vuoto: Suggerimento[] = [];
  switch (azione) {
    case 'riepilogo': return { ...riepilogoSettimana(d, puoProporre, giaProposti), suggerimenti: vuoto };
    case 'occupazione': return { ...reportOccupazione(d), suggerimenti: vuoto };
    case 'posti': return { ...reportPostiLiberi(d), suggerimenti: vuoto };
    case 'interessati': return { ...reportInteressati(d), suggerimenti: vuoto };
    case 'eventi': return { ...reportEventi(d), suggerimenti: vuoto };
    case 'promuovere': return puoProporre ? reportPromozione(d, giaProposti) : { ...riepilogoSettimana(d, false), suggerimenti: vuoto };
  }
}
