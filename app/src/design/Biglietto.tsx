import type { CSSProperties } from 'react';
import type { StudioId } from '@/config/tema';
import { dataBreve, FRASI, formaDi, fotoRitiro, luogoBreve, periodo, STATO_TESTO, type RegaloPubblico } from '@/domain/regali';
import { urlFoto } from '@/domain/contenuto-evento';

// Il biglietto di un regalo. La forma cambia con il regalo: ritiro = biglietto aereo con la foto del posto che sfuma nel bianco,
// seminario = biglietto del cinema, approfondimento = ingresso, incontro = tagliando, lezioni = tessera con un cerchio per lezione.
// Non è un biglietto vero: non promette voli, serve solo a far capire a colpo d'occhio che è un regalo. Stili in src/app/regali.css.

const CITTA: Record<StudioId, string> = { tribu: 'Yoga Tribù', pozzo: "Pozzo dell'Eternità" };
const COLORE: Record<string, string> = { aereo: 'var(--t-earth, var(--t-p))', cinema: 'var(--t-p)', ingresso: 'var(--t-acc, var(--t-p))', tagliando: 'var(--t-acc3, var(--t-p))', tessera: 'var(--t-acc, var(--t-p))' };

/** Codice a barre solo decorativo (l'aspetto di un biglietto): le barre dipendono dal codice, ma non lo contengono. */
function Barre({ testo }: { testo: string }) {
  let x = 0;
  const barre: { x: number; w: number }[] = [];
  for (let i = 0; i < 44; i++) {
    const w = 1 + ((testo.charCodeAt(i % testo.length) * 3 + i * 7) % 3);
    if (i % 2 === 0) barre.push({ x, w });
    x += w;
  }
  return (
    <svg className="tk-barre" viewBox={`0 0 ${x} 30`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {barre.map((b) => <rect key={b.x} x={b.x} y={0} width={b.w} height={30} />)}
    </svg>
  );
}

export function Biglietto({ regalo, codice, usatoIl = null, urlProgetto = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '' }: {
  regalo: RegaloPubblico;
  /** Il codice si mostra solo a chi ha il biglietto: nell'anteprima prima della creazione non c'è. */
  codice: string | null;
  usatoIl?: string | null;
  urlProgetto?: string;
}) {
  const forma = formaDi(regalo);
  const e = regalo.evento;
  const per = regalo.per ?? 'Chi riceve';
  const regaloDi = <small>Regalo di {regalo.da}</small>;
  const cod = codice ?? '···-···-···';
  const blocchiCodice = (
    <div className="tk-cod"><small>Codice</small><b>{cod}</b></div>
  );
  let corpo;
  if (forma === 'aereo') {
    const foto = fotoRitiro(e, (p) => urlFoto(p, urlProgetto));
    corpo = (
      <div className="tk tk-aereo">
        <div className={`tk-top ${foto ? 'con-foto' : 'senza-foto'}`}>
          {foto && <div className="tk-fotobox"><i className="tk-foto" style={{ backgroundImage: `url('${foto}')` }} /></div>}
          <div className="tk-in">
            <div className="tk-riga"><small>Ritiro</small>{regaloDi}</div>
            <b className="tk-tit">{regalo.titolo}</b>
            <div className="tk-griglia">
              <div><small>Per</small><b>{per}</b></div>
              {e && <div><small>Dal</small><b>{dataBreve(e.da)}</b></div>}
              {e?.a && <div><small>Al</small><b>{dataBreve(e.a)}</b></div>}
            </div>
          </div>
        </div>
        <div className="tk-stub"><Barre testo={cod} />{blocchiCodice}</div>
      </div>
    );
  } else if (forma === 'cinema') {
    corpo = (
      <div className="tk tk-cinema">
        <div className="tk-st"><span>Un posto</span></div>
        <div className="tk-corpo">
          <div className="tk-riga">{regaloDi}</div>
          <b className="tk-tit">{regalo.titolo}</b>
          <div className="tk-griglia">
            {e && <div><small>Data</small><b>{periodo(e)}</b></div>}
            {e && <div><small>Sala</small><b>{luogoBreve(e.luogo)}</b></div>}
            <div><small>Per</small><b>{per}</b></div>
          </div>
          {blocchiCodice}
        </div>
      </div>
    );
  } else if (forma === 'ingresso') {
    corpo = (
      <div className="tk tk-ingresso">
        <div className="tk-corpo">
          <div className="tk-riga"><small>Ingresso</small>{regaloDi}</div>
          <b className="tk-tit">{FRASI.ingresso}</b>
          <div className="tk-griglia">
            {e && <div><small>Quando</small><b>{dataBreve(e.da)}</b></div>}
            {e && <div><small>Dove</small><b>{luogoBreve(e.luogo)}</b></div>}
            <div><small>Per</small><b>{per}</b></div>
          </div>
          {blocchiCodice}
        </div>
        <div className="tk-lato"><span>Una persona</span></div>
      </div>
    );
  } else if (forma === 'tagliando') {
    corpo = (
      <div className="tk tk-coupon">
        <div className="tk-riga"><small>Biglietto</small>{regaloDi}</div>
        <b className="tk-tit">{FRASI.tagliando}</b>
        <p className="tk-sotto">{regalo.titolo}{e ? ` · ${dataBreve(e.da)}` : ''}</p>
        <div className="tk-griglia">
          {e && <div><small>Dove</small><b>{luogoBreve(e.luogo)}</b></div>}
          <div><small>Per</small><b>{per}</b></div>
        </div>
        {blocchiCodice}
      </div>
    );
  } else {
    const n = Math.min(regalo.crediti || 1, 20);
    corpo = (
      <div className="tk tk-tessera">
        <div className="tk-riga"><small>Carnet</small>{regaloDi}</div>
        <b className="tk-tit">{regalo.titolo}</b>
        <p className="tk-sotto">{FRASI.tessera}. Una lezione alla volta, quando vuoi.</p>
        <div className="tk-fori" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i}>{i + 1}</i>)}</div>
        <div className="tk-griglia"><div><small>Per</small><b>{per}</b></div></div>
        {blocchiCodice}
      </div>
    );
  }
  const stato = regalo.stato === 'attivo' ? null : STATO_TESTO[regalo.stato];
  return (
    <div className="tk-w" style={{ '--c': COLORE[forma] } as CSSProperties} role="img" aria-label={`Biglietto: ${regalo.titolo}, per ${per}, ${CITTA[regalo.studio]}`}>
      {corpo}
      {stato && <div className="tk-timbro" aria-hidden="true">{stato}{regalo.stato === 'usato' && usatoIl ? ` il ${dataBreve(usatoIl.slice(0, 10))}` : ''}</div>}
    </div>
  );
}

