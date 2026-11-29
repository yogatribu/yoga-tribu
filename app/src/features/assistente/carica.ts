import type { StudioId } from '@/config/tema';
import type * as realeEventi from '@/data/eventi';
import type * as realeLeads from '@/data/leads';
import type * as realePersone from '@/data/persone';
import type * as realePrenotazioni from '@/data/prenotazioni';
import type * as realeProgramma from '@/data/programma';
import { modelliDi, type DatiReport } from '@/domain/assistente-report';
import { aggiungiGiorni } from '@/domain/date';
import type { Blocco } from '@/domain/programma';

export type ApiDatiReport = {
  persone: typeof realePersone; prenotazioni: typeof realePrenotazioni; programma: typeof realeProgramma; leads: typeof realeLeads; eventi: typeof realeEventi;
};

/**
 * Legge i numeri che servono ai report, con il login di chi chiede: valgono le regole di accesso del database (un insegnante vede solo i suoi allievi e le sue prenotazioni).
 * Un'insegnante conta solo le sue lezioni (`nomeInsegnante`): senza un nome non si contano lezioni, mai quelle degli altri. Nessun dato esce dall'app.
 */
export async function caricaDatiReport(api: ApiDatiReport, studio: StudioId, oggi: string, nomeInsegnante: string | null): Promise<DatiReport | null> {
  const [modelli, blocchi, pren, persone, contatti, eventi] = await Promise.all([
    api.programma.elencaModelli(studio), api.programma.elencaBlocchi(studio, aggiungiGiorni(oggi, -70), aggiungiGiorni(oggi, 30)),
    api.prenotazioni.elencaPrenotazioni(studio, aggiungiGiorni(oggi, -70), aggiungiGiorni(oggi, 30)),
    api.persone.elencaPersone(studio), api.leads.elencaContatti(studio), api.eventi.elencaEventi(),
  ]);
  if (!modelli || !blocchi || !pren || !persone || !contatti || !eventi) return null;
  const prossimi = eventi.filter((e) => e.da >= oggi && e.tipo !== 'percorso' && (!e.soloStudio || e.soloStudio === studio)).sort((a, b) => a.da.localeCompare(b.da)).slice(0, 5);
  const conPosti = await Promise.all(prossimi.map(async (e) => ({ titolo: e.titolo, tipo: e.tipo, da: e.da, posti: e.posti, presi: (await api.eventi.postiPresi(e.id)) ?? e.iscrittiFissi })));
  return {
    oggi, studio,
    modelli: nomeInsegnante === null ? modelli : nomeInsegnante.trim() ? modelliDi(modelli, nomeInsegnante) : [],
    blocchi: blocchi as Blocco[], pren,
    contatti: contatti.map((c) => ({ fase: c.fase, creatoIl: c.creatoIl, fonte: c.fonte, cerca: c.cerca })),
    eventi: conPosti,
    iscrittiIl: persone.map((s) => s.persona.iscrittoIl),
  };
}
