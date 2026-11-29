import { useEffect, useState } from 'react';
import { applicaTema, LOGHI, type StudioId } from '@/config/tema';
import * as reale from '@/data/regali';
import type { EsitoPubblico } from '@/data/regali';
import { Biglietto } from '@/design/Biglietto';
import { calendarioEvento, dataLunga, formaDi, FRASI, normalizzaCodice, type RegaloPubblico as Dati } from '@/domain/regali';

// La pagina che si apre dal link del regalo, senza chiedere l'accesso: messaggio -> scatola chiusa -> si tocca -> il coperchio si alza,
// il biglietto esce -> il messaggio di chi regala e tre gesti (calendario, grazie, mostrarlo in studio). Nessun suono, nessuna vibrazione.
// Con "riduci movimento" attivo l'animazione non c'è (regole in src/app/regali.css). Il biglietto non dice mai cosa c'è dentro prima dell'apertura.

type Api = Pick<typeof reale, 'regaloDelCodice'>;

const SCATOLA = (
  <svg className="rc-svg" viewBox="0 0 200 190" aria-hidden="true" focusable="false">
    <rect className="b1" x="30" y="90" width="140" height="88" rx="14" />
    <rect className="nastro" x="92" y="90" width="16" height="88" />
    <g className="rc-lid">
      <rect className="b2" x="20" y="62" width="160" height="38" rx="12" />
      <rect className="nastro" x="92" y="62" width="16" height="38" />
      <path className="fiocco" d="M100 62 C 70 22, 36 34, 62 56 C 76 66, 92 62, 100 62 Z" />
      <path className="fiocco" d="M100 62 C 130 22, 164 34, 138 56 C 124 66, 108 62, 100 62 Z" />
      <circle className="nodo" cx="100" cy="60" r="8" />
    </g>
  </svg>
);

function scaricaCalendario(r: Dati, codice: string) {
  if (!r.evento) return;
  const url = URL.createObjectURL(new Blob([calendarioEvento(r.evento, codice)], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'regalo.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Pagina({ studio, children }: { studio: StudioId; children: React.ReactNode }) {
  return (
    <div className="rg-pagina">
      <div className="rg-colonna">
        <div className="rg-marchio"><img src={LOGHI[studio]} alt="" aria-hidden="true" /></div>
        {children}
      </div>
    </div>
  );
}

export function RegaloPubblico({ codice, studioIniziale, api = reale }: { codice: string; studioIniziale: StudioId; api?: Api }) {
  const [esito, setEsito] = useState<EsitoPubblico | null>(null);
  const [aperto, setAperto] = useState(false);
  const [giro, setGiro] = useState(0);
  const cod = normalizzaCodice(codice);

  useEffect(() => {
    applicaTema(studioIniziale);
    document.title = 'Un regalo per te';
  }, [studioIniziale]);

  useEffect(() => {
    let vivo = true;
    setEsito(null);
    void api.regaloDelCodice(cod).then((r) => { if (vivo) setEsito(r); }).catch(() => { if (vivo) setEsito({ ok: false, motivo: 'errore' }); });
    return () => { vivo = false; };
  }, [api, cod, giro]);

  useEffect(() => {
    if (esito?.ok) applicaTema(esito.regalo.studio);
  }, [esito]);

  if (!esito) return <Pagina studio={studioIniziale}><p className="muted rg-avviso" role="status">Un attimo…</p></Pagina>;

  if (!esito.ok) {
    const testi = {
      non_trovato: ['Non troviamo questo regalo.', 'Controlla il link che ti hanno mandato, oppure scrivici: ti aiutiamo noi.'],
      troppi: ['Troppi tentativi.', 'Riprova tra qualche minuto.'],
      errore: ['Non riesco ad aprirlo.', 'Controlla la connessione e riprova.'],
    }[esito.motivo];
    return (
      <Pagina studio={studioIniziale}>
        <div className="rg-avviso" role="alert"><h2>{testi[0]}</h2><p className="muted">{testi[1]}</p>
          {esito.motivo !== 'non_trovato' && <button type="button" className="btn" onClick={() => setGiro((g) => g + 1)}>Riprova</button>}
        </div>
      </Pagina>
    );
  }

  const r = esito.regalo;
  const forma = formaDi(r);
  const messaggio = r.messaggio ? <p className="tk-msg">“{r.messaggio}”<small>{r.da}</small></p> : null;

  // Un regalo già usato, annullato o scaduto non ha più la sorpresa: si vede il biglietto con il timbro e si dice perché.
  if (r.stato !== 'attivo') {
    const frase = { usato: 'Questo regalo è già stato usato.', annullato: 'Questo regalo è stato annullato.', scaduto: 'Questo regalo è scaduto. Scrivici e vediamo insieme cosa fare.' }[r.stato];
    return (
      <Pagina studio={r.studio}>
        <div className="rc-tt" style={{ minHeight: 0, margin: '22px 0 12px' }}><h2 className="rg-titolo">{r.da} ha pensato a te.</h2></div>
        <Biglietto regalo={r} codice={cod} />
        <p className="rg-nota" role="status">{frase}</p>
      </Pagina>
    );
  }

  return (
    <Pagina studio={r.studio}>
      <div className={`rc-sc${aperto ? ' aperta' : ''}`}>
        <div className="rc-tt">
          <div className="rc-t1"><p className="eyebrow">Un regalo per te</p><h2>{r.da} ha pensato a te.</h2></div>
          <div className="rc-t2" aria-live="polite"><p className="eyebrow">Regalo di {r.da}</p><h2>{FRASI[forma]}.</h2></div>
        </div>
        <div className="rc-stage">
          <i className="rc-luce" />
          <button type="button" className="rc-box" onClick={() => setAperto(true)} aria-label="Apri il regalo" disabled={aperto}>{SCATOLA}</button>
          <div className="rc-ticket" aria-hidden={!aperto}>
            <Biglietto regalo={r} codice={cod} />
            {messaggio}
            {r.tipo === 'lezioni' && <small className="dn-sc" style={{ display: 'block', marginBottom: 6, fontSize: 12, color: 'var(--t-mut)' }}>Vale fino al {dataLunga(r.scadeIl)}</small>}
          </div>
        </div>
        <p className="muted rc-hint">Tocca il regalo per aprirlo.</p>
        <div className="rc-az">
          <p className="rg-nota">Per usarlo mostra questo biglietto in studio.</p>
          {r.evento && <button type="button" className="btn wide ghost" onClick={() => scaricaCalendario(r, cod)}>Aggiungi al calendario</button>}
          <a className="btn wide ghost" href={`https://wa.me/?text=${encodeURIComponent(`Grazie ${r.da}! Il regalo è bellissimo.`)}`} target="_blank" rel="noopener noreferrer">Dì grazie a {r.da}</a>
        </div>
      </div>
    </Pagina>
  );
}
