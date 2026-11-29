import { useCallback, useEffect, useState } from 'react';
import { Chip } from '@/design/Chip';
import { Caricamento, ErroreCaricamento } from '@/design/Stati';
import { COMUNITA, type StudioId } from '@/config/tema';
import * as realeAssistente from '@/data/assistente';
import * as realeBozza from '@/data/bozza';
import * as realeEventi from '@/data/eventi';
import * as realeLeads from '@/data/leads';
import * as realePersone from '@/data/persone';
import * as realePrenotazioni from '@/data/prenotazioni';
import * as realeProgramma from '@/data/programma';
import type { DatiReport } from '@/domain/assistente-report';
import { azioniPer, nomeStatoRegistro, rispondi, titoliRecenti, type Azione, type PropostaRegistro } from '@/domain/assistente';
import { oggi } from '@/domain/date';
import { caricaDatiReport, type ApiDatiReport } from '@/features/assistente/carica';
import { ChatEvento, type DaAssistente } from '@/features/assistente/ChatEvento';

// L'assistente: domande a pulsante, risposte composte dal codice con i numeri dell'app. Niente chat libera, niente servizio esterno, nessun costo:
// i numeri non escono dall'app. I suggerimenti di "Cosa promuovere" si confermano o si scartano e restano nel registro (chi, quando, cosa).
// Un'insegnante vede solo i numeri delle sue lezioni. Il servizio esterno (Mistral) serve solo a scrivere la bozza di un contenuto, dal Planner.
export type ApiAssistente = ApiDatiReport & { assistente: typeof realeAssistente; bozza: typeof realeBozza };
const reale: ApiAssistente = { persone: realePersone, prenotazioni: realePrenotazioni, programma: realeProgramma, leads: realeLeads, eventi: realeEventi, assistente: realeAssistente, bozza: realeBozza };

const quando = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : '');

export function Assistente({ studio, puoProporre, nomeInsegnante, api = reale, onApriGeneratore }: { studio: StudioId; puoProporre: boolean; nomeInsegnante: string | null; api?: ApiAssistente; onApriGeneratore?: (x: DaAssistente) => void }) {
  const [dati, setDati] = useState<DatiReport | null>(null);
  const [errore, setErrore] = useState(false);
  const [azione, setAzione] = useState<Azione>('riepilogo');
  const [registro, setRegistro] = useState<PropostaRegistro[] | null>(null);
  const [avviso, setAvviso] = useState('');
  const [fatti, setFatti] = useState<string[]>([]); // suggerimenti già decisi in questa visita

  const caricaRegistro = useCallback(async () => {
    if (puoProporre) setRegistro(await api.assistente.elencaProposte(studio));
  }, [api, studio, puoProporre]);

  useEffect(() => {
    void caricaDatiReport(api, studio, oggi(), nomeInsegnante).then((d) => (d ? setDati(d) : setErrore(true))).catch(() => setErrore(true));
    void caricaRegistro();
  }, [api, studio, nomeInsegnante, caricaRegistro]);

  async function decidi(s: { titolo: string; testo: string; perche: string }, conferma: boolean) {
    const esito = await api.assistente.registraDecisione(studio, s, conferma);
    if (!esito.ok) return setAvviso(esito.motivo);
    setAvviso(conferma ? 'Segnata come presa in carico.' : 'Proposta scartata.');
    setFatti((f) => [...f, s.titolo]);
    await caricaRegistro();
  }
  async function decidiInAttesa(id: string, conferma: boolean) {
    const esito = await api.assistente.decidiProposta(id, conferma);
    setAvviso(esito.ok ? (conferma ? 'Segnata come presa in carico.' : 'Proposta scartata.') : esito.motivo);
    await caricaRegistro();
  }

  if (errore) return <ErroreCaricamento testo="Non riesco a leggere i numeri dello studio." />;
  if (dati === null) return <Caricamento testo="Leggo i numeri…" />;

  const giaProposti = [...titoliRecenti(registro ?? [], dati.oggi), ...fatti];
  const r = rispondi(azione, dati, puoProporre, giaProposti);
  const suggerimenti = r.suggerimenti.filter((s) => !fatti.includes(s.titolo));
  const inAttesa = (registro ?? []).filter((p) => p.stato === 'attesa');
  const decise = (registro ?? []).filter((p) => p.stato !== 'attesa').slice(0, 10);

  return (
    <div className="as-w">
      <div>
        <p className="eyebrow">Assistente</p>
        <h1>I numeri della <em>{COMUNITA[studio]}</em>, in breve.</h1>
        <p className="muted">
          {puoProporre ? "Scrivigli un messaggio per preparare un evento, oppure scegli una domanda: le risposte si compongono sui numeri dell'app, senza inviare niente fuori. Non decide niente da solo: ogni passo aspetta la tua conferma." : "Scegli una domanda: la risposta si compone sui numeri dell'app, senza inviare niente fuori."}{nomeInsegnante !== null ? ' Vedi i numeri delle tue lezioni.' : ''}
        </p>
      </div>

      {puoProporre && <ChatEvento studio={studio} api={{ bozza: api.bozza, eventi: api.eventi, assistente: api.assistente }} onApriGeneratore={onApriGeneratore} />}

      <section className="card as-c" aria-labelledby="as-domande">
        <p className="eyebrow" id="as-domande">Cosa vuoi sapere?</p>
        <div className="chips">
          {azioniPer(puoProporre).map((a) => <Chip key={a.chiave} acceso={azione === a.chiave} onClick={() => setAzione(a.chiave)}>{a.etichetta}</Chip>)}
        </div>
      </section>

      <section className="card as-c" aria-live="polite" aria-labelledby="as-risposta">
        <p className="eyebrow" id="as-risposta">{r.titolo}</p>
        <div className="as-t">
          {r.righe.map((riga, i) => <p key={i}>{riga}</p>)}
          {r.fonti.length > 0 && <small className="as-fonti">Numeri usati: {r.fonti.join(' · ')}</small>}
        </div>
        {suggerimenti.map((s) => (
          <div className="req" key={s.chiave}>
            <b>{s.titolo}</b>
            <p className="muted">{s.testo}</p>
            <p className="muted small">Perché: {s.perche}</p>
            <div className="chips">
              <button type="button" className="btn sm" onClick={() => void decidi(s, true)}>Conferma</button>
              <button type="button" className="btn sm ghost" onClick={() => void decidi(s, false)}>Scarta</button>
            </div>
          </div>
        ))}
        {suggerimenti.length > 0 && <p className="muted small">Se confermi, il suggerimento resta nel registro come preso in carico: non parte nessun messaggio e non si pubblica niente. La bozza del testo si scrive dal Planner.</p>}
        {avviso && <p className="muted small" role="status">{avviso}</p>}
      </section>

      {puoProporre && inAttesa.length > 0 && (
        <section className="card as-c" aria-labelledby="as-attesa">
          <p className="eyebrow" id="as-attesa">Proposte in attesa</p>
          {inAttesa.map((p) => (
            <div className="req" key={p.id}>
              <b>{p.titolo}</b>
              <p className="muted">{p.testo}</p>
              {p.perche && <p className="muted small">Perché: {p.perche}</p>}
              <div className="chips">
                <button type="button" className="btn sm" onClick={() => void decidiInAttesa(p.id, true)}>Conferma</button>
                <button type="button" className="btn sm ghost" onClick={() => void decidiInAttesa(p.id, false)}>Scarta</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {puoProporre && decise.length > 0 && (
        <section className="card as-c" aria-labelledby="as-registro">
          <p className="eyebrow" id="as-registro">Registro</p>
          <div className="pc-rl">
            {decise.map((p) => (
              <div className="pc-r" key={p.id}>
                <div className="pc-m"><b>{p.titolo}</b><small className="muted">{p.decisoDa}{p.decisoIl ? ` · ${quando(p.decisoIl)}` : ''}</small></div>
                <span className={`pc-ch ${p.stato === 'confermata' ? 'ok' : ''}`}>{nomeStatoRegistro(p)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
