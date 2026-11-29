import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as PuntatoreEvento, type KeyboardEvent as TastoEvento, type ReactNode } from 'react';
import { Icona, type NomeIcona } from '@/design/Icone';
import { LOGHI, LOGHI_COMPLETI, MAIUSCOLO, type StudioId } from '@/config/tema';

// Testata e menù della vista studio, con lo stesso markup del prototipo: <header class="top">, <main class="studio">,
// <div class="sbar"><nav class="snav"> (nome lungo su computer, nome corto e icona su telefono).
// Su computer il menù è una barra laterale a sinistra con le voci raggruppate (src/app/desktop.css); su telefono resta la barra in basso.
export type VoceMenu = { chiave: string; nome: string; corto: string; icona: NomeIcona; soloComputer?: boolean };

// Raggruppamento della barra laterale (al massimo due livelli, titoli brevi). Sul telefono i gruppi non si vedono e l'ordine è quello di `voci`.
const GRUPPI: { nome: string; chiavi: string[] }[] = [
  { nome: '', chiavi: ['oggi'] },
  { nome: 'Persone', chiavi: ['allievi', 'interessati', 'contattare', 'ricorrenze'] },
  { nome: 'Lezioni', chiavi: ['programma', 'percorsi'] },
  { nome: 'Studio', chiavi: ['assistente', 'stat', 'contenuti', 'impostazioni'] },
];
const ordineDesktop = (chiave: string): number => {
  const g = GRUPPI.findIndex((x) => x.chiavi.includes(chiave));
  return g < 0 ? 900 : g * 100 + 10 + GRUPPI[g].chiavi.indexOf(chiave);
};

export function Struttura({
  studio, voci, corrente, onScegli, badge = {}, children,
}: {
  studio: StudioId; voci: VoceMenu[]; corrente: string | null;
  onScegli: (chiave: string) => void; badge?: Record<string, number>; children: ReactNode;
}) {
  // Barra laterale aperta (voci con il nome) o chiusa (solo icone): si ricorda la scelta; senza scelta, aperta se la finestra è larga.
  const [aperta, setAperta] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('barra-laterale');
      if (v === 'aperta' || v === 'chiusa') return v === 'aperta';
    } catch { /* senza memoria: si decide dalla larghezza */ }
    return window.innerWidth >= 1060;
  });
  // Larghezza della barra aperta: si trascina il bordo (o si usano le frecce). Sotto una soglia la barra si chiude alle sole icone.
  const MIN = 200, MAX = 340, SOGLIA = 150, PREDEFINITA = 248;
  const [larghezza, setLarghezza] = useState<number>(() => {
    try { const n = Number(localStorage.getItem('barra-larghezza')); if (n >= MIN && n <= MAX) return n; } catch { /* larghezza di partenza */ }
    return PREDEFINITA;
  });
  const [trascina, setTrascina] = useState(false);
  const salvaBarra = (a: boolean, l: number) => {
    try { localStorage.setItem('barra-laterale', a ? 'aperta' : 'chiusa'); localStorage.setItem('barra-larghezza', String(l)); } catch { /* non si ricorda */ }
  };
  const iniziaTrascinamento = (e: PuntatoreEvento<HTMLDivElement>) => {
    e.preventDefault();
    const partenza = e.clientX;
    const base = aperta ? larghezza : 80;
    e.currentTarget.setPointerCapture(e.pointerId);
    setTrascina(true);
    let apertaOra = aperta;
    let largOra = larghezza;
    const muovi = (ev: PointerEvent) => {
      const w = base + (ev.clientX - partenza);
      if (w < SOGLIA) { apertaOra = false; } else { apertaOra = true; largOra = Math.max(MIN, Math.min(MAX, w)); }
      setAperta(apertaOra);
      setLarghezza(largOra);
    };
    const fine = () => {
      window.removeEventListener('pointermove', muovi);
      window.removeEventListener('pointerup', fine);
      setTrascina(false);
      salvaBarra(apertaOra, largOra);
    };
    window.addEventListener('pointermove', muovi);
    window.addEventListener('pointerup', fine);
  };
  const tastiManiglia = (e: TastoEvento<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const w = e.key === 'Home' ? 0 : e.key === 'End' ? MAX : (aperta ? larghezza : 80) + (e.key === 'ArrowRight' ? 16 : -16);
    if (w < SOGLIA) { setAperta(false); salvaBarra(false, larghezza); return; }
    const l = Math.max(MIN, Math.min(MAX, w));
    setAperta(true); setLarghezza(l); salvaBarra(true, l);
  };
  // Su telefono (come nella barra di iOS 26) scorrendo verso il basso la barra si riduce alle sole icone; risalendo o toccandola torna intera.
  const [ridotta, setRidotta] = useState(false);
  useEffect(() => {
    let ultimo = window.scrollY;
    const alScroll = () => {
      const y = window.scrollY;
      if (window.matchMedia('(min-width: 761px)').matches) return setRidotta(false);
      if (y > ultimo + 8 && y > 80) setRidotta(true);
      else if (y < ultimo - 8 || y < 40) setRidotta(false);
      ultimo = y;
    };
    window.addEventListener('scroll', alScroll, { passive: true });
    return () => window.removeEventListener('scroll', alScroll);
  }, []);
  const cambiaBarra = () => {
    setAperta((a) => {
      try { localStorage.setItem('barra-laterale', a ? 'chiusa' : 'aperta'); } catch { /* non si ricorda */ }
      return !a;
    });
  };
  useEffect(() => {
    document.body.dataset.view = 'studio';
    document.documentElement.dataset.studio = studio;
  }, [studio]);
  // Cambiando sezione la pagina riparte dall'alto: senza, restava alla posizione della sezione precedente.
  const prima = useRef(true);
  useEffect(() => {
    if (prima.current) { prima.current = false; return; }
    window.scrollTo({ top: 0 });
  }, [corrente]);
  // Indicatore che scorre sotto la voce attiva, come nella barra degli allievi (posTabPill nel prototipo).
  const barra = useRef<HTMLElement>(null);
  const pillola = useRef<HTMLSpanElement>(null);
  const primaVolta = useRef(true);
  useLayoutEffect(() => {
    const posiziona = () => {
      const b = barra.current?.querySelector<HTMLButtonElement>('button.on');
      const p = pillola.current;
      if (!b || !p || !b.offsetWidth) return;
      if (primaVolta.current) p.style.transition = 'none';
      // Su computer la barra è verticale: l'indicatore segue in alto e in altezza; su telefono, a sinistra e in larghezza.
      const verticale = window.matchMedia('(min-width: 761px)').matches;
      p.style.left = `${b.offsetLeft}px`;
      p.style.width = `${b.offsetWidth}px`;
      p.style.top = verticale ? `${b.offsetTop}px` : '';
      p.style.height = verticale ? `${b.offsetHeight}px` : '';
      if (primaVolta.current) {
        primaVolta.current = false;
        requestAnimationFrame(() => requestAnimationFrame(() => { p.style.transition = ''; }));
      }
    };
    posiziona();
    // la barra cambia larghezza con un movimento: l'indicatore si riallinea quando ha finito
    const t = setTimeout(posiziona, 340);
    window.addEventListener('resize', posiziona);
    return () => { clearTimeout(t); window.removeEventListener('resize', posiziona); };
  }, [corrente, voci, aperta, larghezza]);
  return (
    <div className={`demo${trascina ? ' trascina' : ''}`} data-lat={aperta ? 'aperta' : 'chiusa'} data-barra={ridotta ? 'ridotta' : 'intera'} style={aperta ? ({ ['--lat' as string]: `${larghezza}px` } as CSSProperties) : undefined}>
      <header className="top">
        <div className="top-in">
          <span className="logo" id="brand">
            <img src={LOGHI[studio]} alt="" aria-hidden="true" />
            {MAIUSCOLO[studio]}
          </span>
        </div>
      </header>
      <main className="studio">
        <div className="studio-in" id="studio-root">
          <div className="sbar">
            <nav className="snav" ref={barra} onClick={() => ridotta && setRidotta(false)}>
              <span className="tp" ref={pillola} aria-hidden="true" />
              <div
                className="snav-maniglia" role="separator" aria-orientation="vertical" aria-label="Allarga o stringi la barra laterale" tabIndex={0}
                aria-valuemin={80} aria-valuemax={MAX} aria-valuenow={aperta ? larghezza : 80}
                onPointerDown={iniziaTrascinamento} onKeyDown={tastiManiglia} onDoubleClick={cambiaBarra}
              />
              <div className="snav-testa">
                <img className="snav-logo-p" src={LOGHI_COMPLETI[studio]} alt="" aria-hidden="true" />
                <img className="snav-logo-i" src={LOGHI[studio]} alt="" aria-hidden="true" />
                <button type="button" className="snav-toggle" aria-label={aperta ? 'Chiudi la barra laterale' : 'Apri la barra laterale'} aria-expanded={aperta} title={aperta ? 'Chiudi la barra' : 'Apri la barra'} onClick={cambiaBarra}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="3" /><path d="M9.5 5v14" /></svg>
                </button>
              </div>
              {GRUPPI.filter((g) => g.nome && g.chiavi.some((k) => voci.some((v) => v.chiave === k))).map((g) => (
                <p className="snav-g" key={g.nome} style={{ ['--ord' as string]: ordineDesktop(g.chiavi[0]) - 10 }}>{g.nome}</p>
              ))}
              {voci.map((v) => (
                <button key={v.chiave} type="button" title={v.nome} style={{ ['--ord' as string]: ordineDesktop(v.chiave) }} className={`${corrente === v.chiave ? 'on' : ''}${v.soloComputer ? ' desk' : ''}`} onClick={() => { if (corrente === v.chiave) { window.scrollTo({ top: 0, behavior: 'smooth' }); window.dispatchEvent(new Event('scheda-ritoccata')); } setRidotta(false); onScegli(v.chiave); }}>
                  <Icona nome={v.icona} piena={corrente === v.chiave} />
                  <span className="l-f">{v.nome}</span>
                  <span className="l-s">{v.corto}</span>
                  {(badge[v.chiave] ?? 0) > 0 && <em className="n" aria-label={`${badge[v.chiave]} da vedere`}>{badge[v.chiave]}</em>}
                </button>
              ))}
            </nav>
          </div>
          <div className="pagina" key={corrente}>{children}</div>
        </div>
      </main>
      <div className="bfade" aria-hidden="true" />
    </div>
  );
}
