import { useEffect, useMemo, useState } from 'react';
import { Modale } from '@/design/Modale';
import { Chip } from '@/design/Chip';
import type { StudioId } from '@/config/tema';
import { NOMI_STUDI } from '@/config/tema';
import * as realeEventi from '@/data/eventi';
import * as realePersone from '@/data/persone';
import * as realeRegali from '@/data/regali';
import { oggi } from '@/domain/date';
import { MAX_LEZIONI, MAX_MESSAGGIO, periodo, luogoBreve } from '@/domain/regali';
import { nomeCompleto, type Persona } from '@/domain/persone';
import type { Evento } from '@/domain/eventi';

// Dare un regalo: lezioni o un posto a un evento. Il biglietto lo vede chi lo riceve, perciò niente note di salute nel messaggio.
export type ApiNuovoRegalo = {
  regali: Pick<typeof realeRegali, 'creaRegalo'>;
  eventi: Pick<typeof realeEventi, 'elencaEventi'>;
  persone: Pick<typeof realePersone, 'elencaPersone'>;
};

export type Iniziale = { personaId?: string; per?: string; messaggio?: string; giaAccreditato?: boolean; crediti?: number };

export function NuovoRegalo({ studio, nomeStaff, iniziale = {}, api, onFatto, onChiudi }: {
  studio: StudioId; nomeStaff: string; iniziale?: Iniziale; api: ApiNuovoRegalo; onFatto: (codice: string) => void; onChiudi: () => void;
}) {
  const [tipo, setTipo] = useState<'lezioni' | 'evento'>('lezioni');
  const [crediti, setCrediti] = useState(iniziale.crediti ?? 1);
  const [eventi, setEventi] = useState<Evento[] | null>(null);
  const [eventoId, setEventoId] = useState('');
  const [persone, setPersone] = useState<Persona[]>([]);
  const [personaId, setPersonaId] = useState<string | null>(iniziale.personaId ?? null);
  const [cerca, setCerca] = useState('');
  const [per, setPer] = useState(iniziale.per ?? '');
  const [da, setDa] = useState(nomeStaff || NOMI_STUDI[studio]);
  const [messaggio, setMessaggio] = useState(iniziale.messaggio ?? '');
  const [errore, setErrore] = useState('');
  const [invio, setInvio] = useState(false);
  const giaAccreditato = Boolean(iniziale.giaAccreditato) && tipo === 'lezioni';

  useEffect(() => {
    void api.eventi.elencaEventi().then((l) => setEventi(l ?? []));
    void api.persone.elencaPersone(studio).then((l) => setPersone((l ?? []).map((s) => s.persona)));
  }, [api, studio]);

  const futuri = useMemo(() => (eventi ?? []).filter((e) => e.tipo !== 'percorso' && e.da >= oggi() && (!e.soloStudio || e.soloStudio === studio)).sort((a, b) => a.da.localeCompare(b.da)), [eventi, studio]);
  const persona = persone.find((p) => p.id === personaId) ?? null;
  const trovate = cerca.trim().length >= 2 ? persone.filter((p) => nomeCompleto(p).toLowerCase().includes(cerca.trim().toLowerCase())).slice(0, 5) : [];

  async function crea() {
    setErrore('');
    if (!da.trim()) return setErrore('Scrivi chi regala.');
    if (tipo === 'evento' && !eventoId) return setErrore('Scegli l\'evento.');
    setInvio(true);
    const r = await api.regali.creaRegalo(studio, { tipo, crediti, eventoId: tipo === 'evento' ? eventoId : null, personaId, per, da, messaggio, giaAccreditato });
    setInvio(false);
    if (r.ok) onFatto(r.codice); else setErrore(r.motivo);
  }

  return (
    <Modale riga="Regali" titolo="Nuovo regalo" onChiudi={onChiudi}>
      <p className="eyebrow" style={{ marginTop: 4 }}>Cosa regali</p>
      <div className="chips">
        <Chip acceso={tipo === 'lezioni'} onClick={() => setTipo('lezioni')}>Lezioni</Chip>
        <Chip acceso={tipo === 'evento'} onClick={() => setTipo('evento')}>Un posto a un evento</Chip>
      </div>
      {tipo === 'lezioni' && (
        <>
          <p className="eyebrow" style={{ marginTop: 18 }}>Quante lezioni</p>
          <div className="chips">
            {[1, 2, 3, 5, 10].filter((n) => n <= MAX_LEZIONI).map((n) => <Chip key={n} acceso={crediti === n} onClick={() => setCrediti(n)}>{n}</Chip>)}
          </div>
        </>
      )}
      {tipo === 'evento' && (
        <label className="rg-campo">Quale evento
          <select value={eventoId} onChange={(e) => setEventoId(e.target.value)}>
            <option value="">{eventi === null ? 'Carico…' : futuri.length ? 'Scegli' : 'Nessun evento in arrivo'}</option>
            {futuri.map((e) => <option key={e.id} value={e.id}>{e.titolo} · {periodo(e)} · {luogoBreve(e.luogo)}</option>)}
          </select>
        </label>
      )}
      <p className="eyebrow" style={{ marginTop: 18 }}>Per chi</p>
      {persona ? (
        <div className="chips"><Chip acceso onClick={() => { setPersonaId(null); }} aria-label={`Togli ${nomeCompleto(persona)}`}>{nomeCompleto(persona)} ×</Chip></div>
      ) : (
        <>
          <label className="rg-campo" style={{ marginTop: 0 }}>Cerca tra le persone (facoltativo)
            <input type="search" value={cerca} onChange={(e) => setCerca(e.target.value)} autoComplete="off" enterKeyHint="search" />
          </label>
          {trovate.length > 0 && <div className="chips" style={{ marginTop: 10 }}>{trovate.map((p) => <Chip key={p.id} onClick={() => { setPersonaId(p.id); setPer(p.nome); setCerca(''); }}>{nomeCompleto(p)}</Chip>)}</div>}
        </>
      )}
      <label className="rg-campo">Il nome sul biglietto
        <input value={per} maxLength={40} onChange={(e) => setPer(e.target.value)} autoCapitalize="words" placeholder="Per esempio Alessandra" />
      </label>
      <label className="rg-campo">Da chi
        <input value={da} maxLength={40} onChange={(e) => setDa(e.target.value)} autoCapitalize="words" />
      </label>
      <label className="rg-campo">Un messaggio (facoltativo)
        <textarea rows={3} maxLength={MAX_MESSAGGIO} value={messaggio} onChange={(e) => setMessaggio(e.target.value)} />
      </label>
      <p className="rg-conta">{messaggio.length} / {MAX_MESSAGGIO}</p>
      <p className="note">Il biglietto lo legge chi lo riceve: non scrivere cose sulla salute di nessuno.</p>
      {giaAccreditato && <p className="note">La lezione è già nei crediti della persona (regalo automatico): il biglietto la comunica soltanto.</p>}
      {tipo === 'lezioni' && !giaAccreditato && <p className="note">Le lezioni si aggiungono ai crediti quando il regalo viene usato in studio.</p>}
      {errore && <p className="note" role="alert" style={{ background: '#fdf2ef', color: '#a43f31' }}>{errore}</p>}
      <div className="mdl-azioni">
        <button type="button" className="btn wide" disabled={invio} onClick={() => void crea()}>{invio ? 'Creo…' : 'Crea il regalo'}</button>
        <button type="button" className="btn ghost wide" onClick={onChiudi}>Annulla</button>
      </div>
    </Modale>
  );
}
