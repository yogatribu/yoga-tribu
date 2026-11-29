import { lazy, Suspense, useEffect, useState } from 'react';
import { supabaseConfigurato } from '@/services/supabase';
import { applicaTema, NOMI_STUDI, studioDellApp, type StudioId } from '@/config/tema';
import { Accesso } from '@/features/auth/Accesso';
import { Home } from '@/features/studio/Home';
import { ascoltaSessione, esci, leggiAppartenenze, leggiProfilo, type Appartenenza } from '@/data/sessione';
import { Profilo } from '@/features/profilo/Profilo';
import { RegaloPubblico } from '@/features/regalo/RegaloPubblico';
import { eStudioId } from '@/config/tema';
import { normalizzaCodice } from '@/domain/regali';

// La galleria di prova (dati finti) si carica solo in sviluppo: nella versione pubblicata non esiste.
const Galleria = import.meta.env.DEV ? lazy(() => import('@/features/galleria/Galleria').then((m) => ({ default: m.Galleria }))) : null;

// Schermate di servizio con lo stesso aspetto dell'accesso del prototipo (.auth, .au-h, .btn).
function Servizio({ titolo, em, testo, children }: { titolo: string; em: string; testo: string; children?: React.ReactNode }) {
  return (
    <div className="demo" style={{ position: 'relative', minHeight: '100vh' }}>
      <div className="auth">
        <div style={{ width: '100%', maxWidth: 420, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="au-h">{titolo} <em>{em}</em></h2>
          <p className="muted au-p">{testo}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

const RegaloProva = import.meta.env.DEV ? lazy(() => import('@/features/regalo/RegaloProva').then((m) => ({ default: m.RegaloProva }))) : null;

export default function App() {
  // Solo in sviluppo: le stesse schermate con una base dati finta, per confrontarle con il prototipo.
  if (Galleria && location.hash.startsWith('#galleria')) {
    return <Suspense fallback={null}><Galleria studio={location.hash.includes('pozzo') ? 'pozzo' : 'tribu'} /></Suspense>;
  }
  // Il link del regalo (?regalo=CODICE) apre il biglietto senza chiedere l'accesso: lo vede chi lo riceve, anche senza account.
  const regalo = new URLSearchParams(location.search).get('regalo');
  const studioLink = new URLSearchParams(location.search).get('studio');
  if (regalo && supabaseConfigurato) return <RegaloPubblico codice={normalizzaCodice(regalo)} studioIniziale={studioLink && eStudioId(studioLink) ? studioLink : (studioDellApp() ?? 'tribu')} />;
  // Solo in sviluppo: il biglietto con dati finti (#regalo-prova, oppure #regalo-prova-CODICE).
  if (import.meta.env.DEV && location.hash.startsWith('#regalo-prova')) {
    return RegaloProva ? <Suspense fallback={null}><RegaloProva codice={location.hash.split('-').slice(2).join('-') || 'TRI-PAN-2VK'} studio={location.hash.includes('pozzo') ? 'pozzo' : 'tribu'} /></Suspense> : null;
  }
  if (!supabaseConfigurato) {
    return <Servizio titolo="Manca il" em="collegamento." testo="Copia il file .env.example in .env.local e inserisci l'indirizzo e la chiave pubblica del progetto Supabase." />;
  }
  return <Collegata />;
}

function Collegata() {
  const [connesso, setConnesso] = useState<boolean | null>(null);
  const [appartenenze, setAppartenenze] = useState<Appartenenza[] | null>(null);
  const [completo, setCompleto] = useState<boolean | null>(null);
  // Lo studio lo decide l'indirizzo con cui si è aperta l'app (ognuno ha il suo, dal sito del proprio studio): nessuna scelta da fare.
  const [studioFisso] = useState<StudioId | null>(studioDellApp);

  useEffect(() => ascoltaSessione(setConnesso), []);

  useEffect(() => {
    if (!connesso) {
      setAppartenenze(null);
      setCompleto(null);
      return;
    }
    void leggiProfilo().then((p) => setCompleto(Boolean(p && p.nome.trim() && p.telefono.trim())));
    void leggiAppartenenze().then(setAppartenenze);
  }, [connesso]);

  // Senza un indirizzo di studio (l'app installata da prima): si apre l'unico studio della persona, o Yoga Tribù se ne ha due.
  const studio: StudioId | null = studioFisso ?? (appartenenze && appartenenze.length > 0
    ? (appartenenze.length === 1 ? appartenenze[0].studio : appartenenze.find((a) => a.studio === 'tribu')?.studio ?? appartenenze[0].studio)
    : null);

  useEffect(() => {
    applicaTema(studio ?? 'tribu');
  }, [studio]);

  if (connesso === null) return null;
  if (!connesso) return <Accesso studio={studio ?? 'tribu'} />;
  if (appartenenze === null) return null;

  if (appartenenze.length === 0) {
    return (
      <Servizio titolo="Accesso non ancora" em="abilitato." testo="Hai fatto l'accesso, ma nessuno studio ti ha ancora assegnato un ruolo. Scrivi allo studio e ti abilitiamo.">
        <button type="button" className="btn wide ghost" onClick={() => void esci()}>Esci</button>
      </Servizio>
    );
  }

  if (completo === null) return null;
  if (!completo) {
    return (
      <Servizio titolo="È ora di" em="presentarci." testo="Ci servono il tuo nome e il tuo telefono: il nome per salutarti, il numero per avvisarti se cambia qualcosa. Lo scrivi una volta sola, poi puoi cambiarlo dal tuo profilo.">
        <Profilo iniziale onSalvato={() => setCompleto(true)} />
      </Servizio>
    );
  }

  const attiva = appartenenze.find((a) => a.studio === studio);
  if (!attiva) {
    // Ha fatto l'accesso ma non è abilitato in questo studio (lo è forse nell'altro): lo si dice, senza proporre scelte.
    const altro = appartenenze[0];
    return (
      <Servizio titolo="Non sei ancora" em="abilitato." testo={`Questa è l'app di ${NOMI_STUDI[studio ?? 'tribu']} e con questa email non hai ancora un ruolo qui.${altro ? ` Per ${NOMI_STUDI[altro.studio]} usa la sua app.` : ''} Scrivi allo studio e ti abilitiamo.`}>
        <button type="button" className="btn wide ghost" onClick={() => void esci()}>Esci</button>
      </Servizio>
    );
  }

  return <Home studio={attiva.studio} ruolo={attiva.ruolo} />;
}
