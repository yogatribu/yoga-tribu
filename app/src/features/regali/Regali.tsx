import { useCallback, useEffect, useMemo, useState } from 'react';
import { Biglietto } from '@/design/Biglietto';
import { Chip } from '@/design/Chip';
import { Conferma } from '@/design/Conferma';
import { Modale } from '@/design/Modale';
import { Caricamento, ErroreCaricamento } from '@/design/Stati';
import type { StudioId } from '@/config/tema';
import * as realeEventi from '@/data/eventi';
import * as realePersone from '@/data/persone';
import * as realeRegali from '@/data/regali';
import { numeroWhatsApp } from '@/domain/leads';
import { nomeCompleto, type Persona } from '@/domain/persone';
import type { Evento } from '@/domain/eventi';
import { dataLunga, indirizzoRegalo, linkInvito, messaggioInvito, MOTIVI_USO, normalizzaCodice, STATO_TESTO, type Regalo, type RegaloPubblico } from '@/domain/regali';
import { NuovoRegalo, type ApiNuovoRegalo, type Iniziale } from './NuovoRegalo';

// I regali dello studio: elenco, nuovo regalo, mandare il biglietto con WhatsApp, usarlo quando la persona si presenta, annullarlo (i responsabili).
// Possono darli e usarli tutti gli insegnanti; annullare solo chi gestisce lo studio. Il database applica le stesse regole (migrazione 0026).
export type ApiRegali = ApiNuovoRegalo & { regali: Pick<typeof realeRegali, 'elencaRegali' | 'creaRegalo' | 'usaRegalo' | 'annullaRegalo'> };
export const apiRegaliReale: ApiRegali = { regali: realeRegali, eventi: realeEventi, persone: realePersone };
const reale = apiRegaliReale;

export function comePubblico(r: Regalo, eventi: Evento[]): RegaloPubblico {
  const e = r.eventoId ? eventi.find((x) => x.id === r.eventoId) : null;
  const scaduto = r.stato === 'attivo' && r.scadeIl < new Date().toISOString().slice(0, 10);
  return {
    studio: r.studio, tipo: r.tipo, titolo: r.titolo, crediti: r.crediti, da: r.da, per: r.per, messaggio: r.messaggio, stato: scaduto ? 'scaduto' : r.stato, scadeIl: r.scadeIl,
    evento: e ? { tipo: e.tipo, titolo: e.titolo, da: e.da, a: e.a, luogo: e.luogo, foto: e.contenuto?.foto?.hero ?? null } : null,
  };
}

export function Regali({ studio, nomeStaff, puoAnnullare, iniziale = null, api = reale, onChiusoIniziale }: {
  studio: StudioId; nomeStaff: string; puoAnnullare: boolean; iniziale?: Iniziale | null; api?: ApiRegali; onChiusoIniziale?: () => void;
}) {
  const [elenco, setElenco] = useState<Regalo[] | null>(null);
  const [eventi, setEventi] = useState<Evento[]>([]);
  const [persone, setPersone] = useState<Persona[]>([]);
  const [errore, setErrore] = useState(false);
  const [nuovo, setNuovo] = useState<Iniziale | null>(iniziale);
  const [invito, setInvito] = useState<Regalo | null>(null);
  const [uso, setUso] = useState<Regalo | null>(null);
  const [annulla, setAnnulla] = useState<Regalo | null>(null);
  const [cerca, setCerca] = useState('');
  const [msg, setMsg] = useState('');

  const carica = useCallback(async () => {
    const [r, e, p] = await Promise.all([api.regali.elencaRegali(studio), api.eventi.elencaEventi(), api.persone.elencaPersone(studio)]);
    if (r === null) return setErrore(true);
    setErrore(false);
    setElenco(r);
    setEventi(e ?? []);
    setPersone((p ?? []).map((s) => s.persona));
  }, [api, studio]);
  useEffect(() => { void carica(); }, [carica]);

  const personaDi = (id: string | null) => persone.find((p) => p.id === id) ?? null;

  const attivi = useMemo(() => (elenco ?? []).filter((r) => r.stato === 'attivo'), [elenco]);
  const altri = useMemo(() => (elenco ?? []).filter((r) => r.stato !== 'attivo').slice(0, 30), [elenco]);

  function cercaCodice() {
    const c = normalizzaCodice(cerca);
    const r = (elenco ?? []).find((x) => x.codice === c);
    if (!r) return setMsg(MOTIVI_USO.non_trovato);
    setMsg('');
    if (r.stato !== 'attivo') return setMsg(r.stato === 'usato' ? MOTIVI_USO.usato : MOTIVI_USO.annullato);
    setUso(r);
  }

  if (errore) return <ErroreCaricamento testo="Non riesco a caricare i regali. Se è la prima volta, serve incollare in Supabase il file 1x-regali.sql." />;
  if (elenco === null) return <Caricamento />;

  const riga = (r: Regalo) => {
    const p = personaDi(r.personaId);
    return (
      <div className="rg-voce" key={r.id}>
        <b>{r.titolo} <span className={`rg-stato ${r.stato}`}>{STATO_TESTO[r.stato]}</span></b>
        <small>{r.per ? `Per ${r.per} · ` : ''}da {r.da} · {r.codice}{r.stato === 'attivo' && r.tipo === 'lezioni' ? ` · vale fino al ${dataLunga(r.scadeIl)}` : ''}{p && !r.per ? ` · ${nomeCompleto(p)}` : ''}</small>
        {r.stato === 'attivo' && (
          <div className="chips">
            <button type="button" className="btn sm" onClick={() => setInvito(r)}>Manda</button>
            <button type="button" className="btn sm ghost" onClick={() => setUso(r)}>Usa</button>
            {puoAnnullare && <button type="button" className="btn sm ghost" onClick={() => setAnnulla(r)}>Annulla</button>}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <section className="card">
        <p className="eyebrow">Usa un codice</p>
        <div className="rg-codice-in">
          <input value={cerca} onChange={(e) => setCerca(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') cercaCodice(); }} placeholder="TRI-ABC-123" aria-label="Codice del regalo" autoCapitalize="characters" autoComplete="off" spellCheck={false} enterKeyHint="go" />
          <button type="button" className="btn sm" onClick={cercaCodice}>Cerca</button>
        </div>
        {msg && <p className="note" role="status" style={{ marginTop: 12 }}>{msg}</p>}
      </section>

      <div className="rg-barra" style={{ marginTop: 14 }}>
        <button type="button" className="btn" onClick={() => setNuovo({})}>Nuovo regalo</button>
      </div>

      <section className="card">
        <p className="eyebrow">Da usare</p>
        {attivi.length === 0 ? <p className="muted">Nessun regalo da usare. Con "Nuovo regalo" ne dai uno, o dai compleanni in "Da contattare".</p> : attivi.map(riga)}
      </section>

      {altri.length > 0 && (
        <section className="card" style={{ marginTop: 14 }}>
          <p className="eyebrow">Già usati o annullati</p>
          {altri.map(riga)}
        </section>
      )}

      {nuovo && (
        <NuovoRegalo studio={studio} nomeStaff={nomeStaff} iniziale={nuovo} api={api}
          onChiudi={() => { setNuovo(null); onChiusoIniziale?.(); }}
          onFatto={async (codice) => { setNuovo(null); onChiusoIniziale?.(); await carica(); const r = (await api.regali.elencaRegali(studio))?.find((x) => x.codice === codice); if (r) setInvito(r); }} />
      )}

      {invito && <InvitoRegalo regalo={invito} eventi={eventi} telefono={personaDi(invito.personaId)?.telefono ?? null} onChiudi={() => setInvito(null)} />}

      {uso && <UsaRegalo regalo={uso} persone={persone} api={api} onChiudi={() => setUso(null)} onFatto={async (m) => { setUso(null); setMsg(m); await carica(); }} />}

      {annulla && (
        <Conferma riga="Regali" titolo="Annullare il regalo?" testo={`${annulla.titolo}, codice ${annulla.codice}. Dopo non si può più usare.`} ok="Annulla il regalo" pericolo
          onAnnulla={() => setAnnulla(null)}
          onOk={async () => { const r = await api.regali.annullaRegalo(annulla.codice); setAnnulla(null); setMsg(r.ok ? 'Regalo annullato.' : r.motivo); await carica(); }} />
      )}
    </>
  );
}

// Usare il regalo: se la persona non è sul regalo si sceglie qui. Crediti o iscrizione e "usato" avvengono insieme nel database.
function UsaRegalo({ regalo, persone, api, onChiudi, onFatto }: { regalo: Regalo; persone: Persona[]; api: ApiRegali; onChiudi: () => void; onFatto: (messaggio: string) => void }) {
  const [personaId, setPersonaId] = useState<string | null>(regalo.personaId);
  const [cerca, setCerca] = useState('');
  const [errore, setErrore] = useState('');
  const [invio, setInvio] = useState(false);
  const serve = !(regalo.tipo === 'lezioni' && regalo.giaAccreditato);
  const persona = persone.find((p) => p.id === personaId) ?? null;
  const trovate = cerca.trim().length >= 2 ? persone.filter((p) => nomeCompleto(p).toLowerCase().includes(cerca.trim().toLowerCase())).slice(0, 5) : [];
  const cosa = regalo.tipo === 'evento' ? `iscrive ${persona ? nomeCompleto(persona) : 'la persona'} a ${regalo.titolo}` : regalo.giaAccreditato ? 'segna il regalo come usato (le lezioni sono già nei crediti)' : `aggiunge ${regalo.crediti === 1 ? 'una lezione' : `${regalo.crediti} lezioni`} ai crediti di ${persona ? nomeCompleto(persona) : 'la persona'}`;

  async function conferma() {
    if (serve && !personaId) return setErrore(MOTIVI_USO.serve_persona);
    setInvio(true);
    const r = await api.regali.usaRegalo(regalo.codice, personaId);
    setInvio(false);
    if (r.ok) onFatto('Regalo usato.'); else setErrore(r.motivo);
  }

  return (
    <Modale riga="Regali" titolo="Usa il regalo" onChiudi={onChiudi}>
      <p><b>{regalo.titolo}</b></p>
      <p className="muted small">{regalo.per ? `Per ${regalo.per} · ` : ''}da {regalo.da} · {regalo.codice}</p>
      {serve && (
        persona ? (
          <div className="chips" style={{ marginTop: 12 }}><Chip acceso onClick={() => setPersonaId(null)} aria-label={`Togli ${nomeCompleto(persona)}`}>{nomeCompleto(persona)} ×</Chip></div>
        ) : (
          <>
            <label className="rg-campo">Chi lo usa
              <input type="search" value={cerca} onChange={(e) => setCerca(e.target.value)} autoComplete="off" placeholder="Cerca per nome" />
            </label>
            {trovate.length > 0 && <div className="chips" style={{ marginTop: 10 }}>{trovate.map((p) => <Chip key={p.id} onClick={() => { setPersonaId(p.id); setCerca(''); setErrore(''); }}>{nomeCompleto(p)}</Chip>)}</div>}
          </>
        )
      )}
      <p className="muted" style={{ marginTop: 14 }}>Confermando, si {cosa}.</p>
      {errore && <p className="note" role="alert" style={{ background: '#fdf2ef', color: '#a43f31' }}>{errore}</p>}
      <div className="mdl-azioni">
        <button type="button" className="btn wide" disabled={invio} onClick={() => void conferma()}>{invio ? 'Un attimo…' : 'Conferma'}</button>
        <button type="button" className="btn ghost wide" onClick={onChiudi}>Annulla</button>
      </div>
    </Modale>
  );
}

/** Il biglietto da mandare: anteprima, WhatsApp (con il numero se la persona è in anagrafica) e link da copiare. */
export function InvitoRegalo({ regalo, eventi, telefono, onChiudi }: { regalo: Regalo; eventi: Evento[]; telefono: string | null; onChiudi: () => void }) {
  const [copiato, setCopiato] = useState(false);
  const [msg, setMsg] = useState('');
  const link = indirizzoRegalo(typeof location !== 'undefined' ? location.origin : '', regalo.studio, regalo.codice);
  const numero = telefono ? numeroWhatsApp(telefono) : null;
  async function copia() {
    try { await navigator.clipboard.writeText(link); setCopiato(true); window.setTimeout(() => setCopiato(false), 2000); } catch { setMsg(`Copia il link: ${link}`); }
  }
  return (
    <Modale riga="Regali" titolo="Manda il biglietto" onChiudi={onChiudi}>
      <Biglietto regalo={comePubblico(regalo, eventi)} codice={regalo.codice} />
      <p className="muted small">Il messaggio e il link non dicono cosa c'è dentro: chi lo riceve scopre il regalo aprendo la scatola.</p>
      {msg && <p className="note" role="status">{msg}</p>}
      <div className="mdl-azioni">
        <a className="btn wide" href={linkInvito(numero, messaggioInvito(regalo, link))} target="_blank" rel="noopener noreferrer">Manda su WhatsApp</a>
        <button type="button" className="btn ghost wide" onClick={() => void copia()}>{copiato ? 'Link copiato' : 'Copia il link'}</button>
        <button type="button" className="btn ghost wide" onClick={onChiudi}>Fatto</button>
      </div>
    </Modale>
  );
}
