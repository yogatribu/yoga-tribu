import { useEffect, useRef, useState } from 'react';
import { Bottone } from '@/design/Bottone';
import { Chip } from '@/design/Chip';
import { FOTO } from '@/config/volantini-foto.generated';
import type { StudioId } from '@/config/tema';
import * as realeAssistente from '@/data/assistente';
import * as realeBozza from '@/data/bozza';
import * as realeEventi from '@/data/eventi';
import { oggi } from '@/domain/date';
import {
  BOZZA_VUOTA, controllaMessaggio, dataLunga, datiNuovoEvento, daModulo, estraiACodice, MAX_MESSAGGIO, moduloDa, NOME_TIPO_PARLATO, prossimaDomanda, riepilogo, titoloDi, unisci,
  type BozzaEvento, type DatiParlati, type ModuloEvento,
} from '@/domain/evento-assistente';
import { TIPI_EVENTO } from '@/domain/eventi';
import { cercaFoto } from '@/domain/foto-assistente';

// "Scrivigli un messaggio": Andrea o Glenda scrivono (o dettano con il microfono della tastiera del telefono: l'audio non va a nessun servizio)
// i dati di un evento. L'assistente li capisce, il codice li controlla, UNA domanda breve alla volta se manca qualcosa, poi "Giusto?" e solo con Conferma
// crea l'evento come fa il Programma. Poi la foto (prima dalla galleria, a codice) e il Generatore già compilato. Si pubblica a mano su Instagram:
// l'app non pubblica. Ogni passo che cambia qualcosa finisce nel registro delle azioni. Se il servizio non risponde: un modulo con gli stessi campi.
export type ApiChat = { bozza: typeof realeBozza; eventi: typeof realeEventi; assistente: typeof realeAssistente };
export const apiChatReale: ApiChat = { bozza: realeBozza, eventi: realeEventi, assistente: realeAssistente };
export type DaAssistente = { eventoId: string; foto: string };

type Voce = { id: number; ruolo: 'utente' | 'assistente'; testo: string; errore?: boolean };
type Fase = 'scrivi' | 'conferma' | 'modulo' | 'creo' | 'foto' | 'pronto';
const MODULO_VUOTO: ModuloEvento = { tipo: '', titolo: '', data: '', fine: '', ora: '', luogo: '', prezzo: '', posti: '', insegnanti: '' };
const nomeFoto = (u: string) => (u.startsWith('data:') ? 'foto caricata dal telefono' : u.split('/').slice(-2).join('/'));
let n = 0;

export function ChatEvento({ studio, api = apiChatReale, galleria = FOTO, onApriGeneratore }: { studio: StudioId; api?: ApiChat; galleria?: readonly string[]; onApriGeneratore?: (x: DaAssistente) => void }) {
  const [voci, setVoci] = useState<Voce[]>([]);
  const [testo, setTesto] = useState('');
  const [attesa, setAttesa] = useState(false);
  const [fase, setFase] = useState<Fase>('scrivi');
  const [bozza, setBozza] = useState<BozzaEvento>(BOZZA_VUOTA);
  const [modulo, setModulo] = useState<ModuloEvento>(MODULO_VUOTO);
  const [eventoId, setEventoId] = useState<string | null>(null);
  const [candidate, setCandidate] = useState<string[]>([]);
  const [foto, setFoto] = useState<string | null>(null);
  const [problema, setProblema] = useState('');
  const fondo = useRef<HTMLDivElement | null>(null);
  const giorno = oggi();

  useEffect(() => {
    if (voci.length) fondo.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [voci.length, fase, attesa]);

  const di = (testoVoce: string, errore = false) => setVoci((v) => [...v, { id: ++n, ruolo: 'assistente', testo: testoVoce, errore }]);
  const ricomincia = () => { setVoci([]); setBozza(BOZZA_VUOTA); setFase('scrivi'); setEventoId(null); setFoto(null); setCandidate([]); setProblema(''); setTesto(''); };

  /** Dopo ogni messaggio: se c'è un problema lo dice, se manca qualcosa fa UNA domanda, se c'è tutto chiede conferma. */
  function prosegui(prima: BozzaEvento, dati: DatiParlati, dalModulo = false) {
    const { bozza: b, problemi } = unisci(prima, dati, giorno);
    setBozza(b);
    const domanda = problemi[0] ?? prossimaDomanda(b);
    if (domanda) { di(domanda); setFase(dalModulo ? 'modulo' : 'scrivi'); return; }
    di(riepilogo(b, studio, giorno));
    setFase('conferma');
  }

  async function invia() {
    const c = controllaMessaggio(testo);
    if (!c.ok) return setProblema(c.motivo);
    if (attesa) return;
    setProblema('');
    setVoci((v) => [...v, { id: ++n, ruolo: 'utente', testo: c.testo }]);
    setTesto('');
    setAttesa(true);
    const r = await api.bozza.capisciEvento(studio, c.testo, bozza);
    setAttesa(false);
    if (r.ok) return prosegui(bozza, r.dati);
    // Il servizio non c'è: quello che si capisce a codice si precompila e il resto lo compila chi scrive.
    di(r.messaggio, true);
    const { bozza: b } = unisci(bozza, estraiACodice(c.testo), giorno);
    setBozza(b);
    setModulo(moduloDa(b));
    setFase('modulo');
  }

  function continuaDalModulo() {
    const { bozza: b, problemi } = daModulo(modulo, bozza, giorno);
    if (problemi.length) return setProblema(problemi[0]);
    setProblema('');
    const domanda = prossimaDomanda(b);
    if (domanda) return setProblema(domanda);
    setBozza(b);
    di(riepilogo(b, studio, giorno));
    setFase('conferma');
  }

  async function conferma() {
    setFase('creo');
    const esito = await api.eventi.creaEvento(studio, datiNuovoEvento(bozza, studio));
    if (!esito.ok) { di(esito.motivo, true); return setFase('conferma'); }
    const titolo = titoloDi(bozza);
    void api.assistente.registraDecisione(studio, { tipo: 'evento', titolo: `Evento creato: ${titolo}, ${bozza.da ? dataLunga(bozza.da, giorno) : ''}`, testo: riepilogo(bozza, studio, giorno).replace(/^Ho capito: /, '').replace(/\. Giusto\?$/, ''), perche: '' }, true);
    const tutti = (await api.eventi.elencaEventi()) ?? [];
    setEventoId(tutti.filter((e) => e.titolo === titolo && e.da === bozza.da).at(-1)?.id ?? null);
    const f = cercaFoto(bozza, galleria);
    di("Fatto: l'evento è nel Programma e il Planner prepara da solo i post. Ora la foto.");
    if (f.automatica) {
      di(`Ho trovato una foto adatta nella galleria e la uso: ${nomeFoto(f.automatica)}. Puoi cambiarla.`);
      void scegli(f.automatica, true);
      setCandidate(f.candidate);
    } else if (f.candidate.length) {
      di('Ho trovato queste foto nella galleria. Scegli quella giusta, oppure mandami la tua.');
      setCandidate(f.candidate);
      setFase('foto');
    } else {
      di('Nella galleria non trovo una foto adatta. Mandami la foto.');
      setFase('foto');
    }
  }

  async function scegli(url: string, automatica = false) {
    setFoto(url);
    setFase('pronto');
    void api.assistente.registraDecisione(studio, { tipo: 'foto', titolo: `Foto scelta per ${titoloDi(bozza)}`, testo: automatica ? `Dalla galleria, scelta dall'assistente: ${nomeFoto(url)}` : `${url.startsWith('data:') ? 'Caricata dal telefono' : `Dalla galleria: ${nomeFoto(url)}`}`, perche: '' }, true);
    if (!automatica) di(`Foto scelta: ${nomeFoto(url)}. Ora apro il Generatore già compilato.`);
  }

  async function daFile(file: File | undefined) {
    if (!file) return;
    const url = await new Promise<string>((r) => { const rd = new FileReader(); rd.onload = () => r(String(rd.result)); rd.readAsDataURL(file); });
    void scegli(url);
  }

  const campo = (k: keyof ModuloEvento, v: string) => setModulo((m) => ({ ...m, [k]: v }));

  return (
    <section className="card as-c" aria-labelledby="as-msg">
      <p className="eyebrow" id="as-msg">Scrivigli un messaggio</p>
      {voci.length === 0 && <p className="muted">Scrivi o detta i dati di un evento nuovo: l'assistente lo prepara, tu confermi. Per esempio: «nuovo approfondimento domenica 22 novembre alle 9 a Colico, 40 euro, con Glenda e Mattia».</p>}
      <div className="as-chat" aria-live="polite">
        {voci.map((v) => v.ruolo === 'utente'
          ? <div className="as-u" key={v.id}>{v.testo}</div>
          : <div className={`bubble as-a${v.errore ? ' as-err' : ''}`} key={v.id}>{v.testo}</div>)}
        {attesa && <div className="bubble as-a" role="status"><span className="vh">L'assistente sta leggendo il messaggio</span><i className="sk sk-r"></i></div>}
        <div ref={fondo}></div>
      </div>

      {fase === 'conferma' && (
        <div className="chips">
          <Bottone onClick={() => void conferma()}>Conferma</Bottone>
          <Bottone variante="secondario" onClick={() => { di('Va bene, scrivimi cosa cambiare.'); setFase('scrivi'); }}>Cambia qualcosa</Bottone>
          <Bottone variante="secondario" onClick={ricomincia}>Annulla</Bottone>
        </div>
      )}
      {fase === 'creo' && <p className="muted" role="status">Creo l'evento…</p>}

      {fase === 'foto' && (
        <div className="as-foto">
          {candidate.length > 0 && <div className="as-gr">{candidate.map((u) => <button type="button" key={u} onClick={() => void scegli(u)} aria-label={`Scegli ${nomeFoto(u)}`}><img src={u} alt="" /><small>{nomeFoto(u)}</small></button>)}</div>}
          <label className="btn sm ghost">Mandami la foto
            <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void daFile(f); }} />
          </label>
        </div>
      )}

      {fase === 'pronto' && foto && (
        <div className="as-foto">
          <img className="as-anteprima" src={foto} alt="La foto scelta" />
          <div className="chips">
            <Bottone onClick={() => eventoId && onApriGeneratore?.({ eventoId, foto })} disabled={!eventoId || !onApriGeneratore}>Apri il Generatore</Bottone>
            {candidate.length > 1 && <Bottone variante="secondario" onClick={() => setFase('foto')}>Cambia foto</Bottone>}
            <Bottone variante="secondario" onClick={ricomincia}>Fine</Bottone>
          </div>
          <p className="muted small">Si pubblica a mano su Instagram: l'app prepara il post, non lo pubblica.</p>
        </div>
      )}

      {fase === 'modulo' && (
        <div className="as-mod">
          <div className="chips">{TIPI_EVENTO.map((t) => <Chip key={t} acceso={modulo.tipo === t} onClick={() => campo('tipo', t)}>{NOME_TIPO_PARLATO[t]}</Chip>)}</div>
          <label className="nl">Titolo (se vuoto: {modulo.tipo ? NOME_TIPO_PARLATO[modulo.tipo as keyof typeof NOME_TIPO_PARLATO] : 'il tipo'})<input value={modulo.titolo} maxLength={120} onChange={(e) => campo('titolo', e.target.value)} /></label>
          <label className="nl">Giorno<input type="date" value={modulo.data} onChange={(e) => campo('data', e.target.value)} /></label>
          {modulo.tipo === 'ritiro'
            ? <label className="nl">Ultimo giorno<input type="date" value={modulo.fine} onChange={(e) => campo('fine', e.target.value)} /></label>
            : <label className="nl">Ora<input type="time" value={modulo.ora} onChange={(e) => campo('ora', e.target.value)} /></label>}
          <label className="nl">Luogo (se vuoto: il tuo studio)<input value={modulo.luogo} maxLength={120} onChange={(e) => campo('luogo', e.target.value)} /></label>
          <label className="nl">Prezzo in euro (se vuoto: su richiesta)<input inputMode="decimal" value={modulo.prezzo} onChange={(e) => campo('prezzo', e.target.value)} /></label>
          <label className="nl">Posti (se vuoto: quelli di partenza)<input inputMode="numeric" value={modulo.posti} onChange={(e) => campo('posti', e.target.value)} /></label>
          <label className="nl">Chi lo tiene<input value={modulo.insegnanti} maxLength={80} onChange={(e) => campo('insegnanti', e.target.value)} /></label>
          <div className="chips"><Bottone onClick={continuaDalModulo}>Continua</Bottone><Bottone variante="secondario" onClick={ricomincia}>Annulla</Bottone></div>
        </div>
      )}

      {(fase === 'scrivi' || fase === 'conferma') && (
        <>
          <form className="as-in" onSubmit={(e) => { e.preventDefault(); void invia(); }}>
            <textarea
              rows={2} value={testo} maxLength={MAX_MESSAGGIO} enterKeyHint="send" autoComplete="off"
              placeholder="Scrivi o detta un messaggio" aria-label="Scrivi o detta i dati dell'evento"
              onChange={(e) => { setTesto(e.target.value); setProblema(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void invia(); } }}
            />
            <button type="submit" className="btn" disabled={attesa || testo.trim().length < 3}>Invia</button>
          </form>
          {problema && <p className="note" role="alert">{problema}</p>}
          <p className="muted small">Scrivi solo i dati dell'evento: niente nomi di allievi né telefoni. Per dettare usa il microfono della tastiera del telefono: l'audio non va a nessun servizio. Il testo va a Mistral (società europea) solo per capirlo.</p>
        </>
      )}
      {fase === 'modulo' && problema && <p className="note" role="alert">{problema}</p>}
    </section>
  );
}
