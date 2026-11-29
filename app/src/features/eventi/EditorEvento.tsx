import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Chip } from '@/design/Chip';
import { LUOGHI } from '@/config/luoghi';
import type { StudioId } from '@/config/tema';
import * as realeEventi from '@/data/eventi';
import * as realeFoto from '@/data/foto-eventi';
import type { DatiEvento } from '@/data/eventi';
import { altroStudio, condiviso, dateEvento, NOME_TIPO, TIPI_EVENTO, type Evento } from '@/domain/eventi';
import { linkSicuro, pulisciContenuto, slugDaTitolo, type ContenutoEvento, type FotoEvento, type GiornoProgramma } from '@/domain/contenuto-evento';

// Tutto ciò che ha la pagina di un evento sul sito: dati di base, foto, testi, programma, cosa è incluso, ospite, contatti.
// Ogni sezione è facoltativa: la pagina mostra solo ciò che c'è. Le foto si scelgono dal telefono o dal computer e vanno nell'archivio dell'app.

type ApiEventi = Pick<typeof realeEventi, 'salvaEvento'>;
type ApiFoto = typeof realeFoto;

const NOME_BREVE: Record<StudioId, string> = { tribu: 'Yoga Tribù', pozzo: 'Pozzo' };
const ANCHE_A: Record<StudioId, string> = { tribu: 'a Yoga Tribù', pozzo: 'al Pozzo' };

function datiIniziali(e: Evento): DatiEvento {
  return {
    tipo: (e.tipo === 'percorso' ? 'workshop' : e.tipo), titolo: e.titolo, descrizione: e.descrizione ?? '', da: e.da, a: e.a ?? '', date: e.dateIncontri ?? [e.da],
    ora: e.ora ?? '', orario: e.orario ?? '', luogo: e.luogo, prezzoEuro: e.prezzoCent === null ? null : e.prezzoCent / 100, suRichiesta: e.suRichiesta, posti: e.posti,
    insegnanti: e.insegnanti, slug: e.slug ?? slugDaTitolo(e.titolo, e.da), anche: condiviso(e), contenuto: e.contenuto ?? {},
  };
}

/** Tutte le foto a cui il contenuto si riferisce (per sapere quali tenere nell'archivio). */
export function fotoUsate(c: ContenutoEvento): string[] {
  const f = c.foto ?? {};
  return [f.hero, f.principale, f.secondaria, f.dopoStruttura, ...(f.dopoProgramma ?? [])].filter((x): x is string => Boolean(x));
}

function Righe({ titolo, valori, onCambia, segnaposto, lungo = false }: { titolo: string; valori: string[]; onCambia: (v: string[]) => void; segnaposto?: string; lungo?: boolean }) {
  const cambia = (i: number, v: string) => onCambia(valori.map((x, j) => (j === i ? v : x)));
  return (
    <div>
      <p className="eyebrow" style={{ marginTop: 16 }}>{titolo}</p>
      {valori.map((v, i) => (
        <div className="ed-riga" key={i}>
          {lungo
            ? <textarea className="ed-in" rows={4} value={v} placeholder={segnaposto} aria-label={`${titolo}, voce ${i + 1}`} onChange={(e) => cambia(i, e.target.value)} />
            : <input className="ed-in" value={v} placeholder={segnaposto} aria-label={`${titolo}, voce ${i + 1}`} onChange={(e) => cambia(i, e.target.value)} />}
          <button type="button" className="chip" aria-label={`Togli la voce ${i + 1} di ${titolo}`} onClick={() => onCambia(valori.filter((_, j) => j !== i))}>Togli</button>
        </div>
      ))}
      <div className="chips"><button type="button" className="chip" onClick={() => onCambia([...valori, ''])}>+ Aggiungi</button></div>
    </div>
  );
}

function Coppie({ titolo, valori, onCambia, nomi, segnaposti }: { titolo: string; valori: { a: string; b: string }[]; onCambia: (v: { a: string; b: string }[]) => void; nomi: [string, string]; segnaposti: [string, string] }) {
  const cambia = (i: number, k: 'a' | 'b', v: string) => onCambia(valori.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <div>
      <p className="eyebrow" style={{ marginTop: 16 }}>{titolo}</p>
      {valori.map((v, i) => (
        <div className="ed-riga2" key={i}>
          <input className="ed-in" value={v.a} placeholder={segnaposti[0]} aria-label={`${nomi[0]} ${i + 1}`} onChange={(e) => cambia(i, 'a', e.target.value)} />
          <input className="ed-in" value={v.b} placeholder={segnaposti[1]} aria-label={`${nomi[1]} ${i + 1}`} onChange={(e) => cambia(i, 'b', e.target.value)} />
          <button type="button" className="chip" aria-label={`Togli la riga ${i + 1} di ${titolo}`} onClick={() => onCambia(valori.filter((_, j) => j !== i))}>Togli</button>
        </div>
      ))}
      <div className="chips"><button type="button" className="chip" onClick={() => onCambia([...valori, { a: '', b: '' }])}>+ Aggiungi</button></div>
    </div>
  );
}

function CampoFoto({ etichetta, valore, onCambia, onCaricata, studio, api, aiuto }: {
  etichetta: string; valore: string; onCambia: (v: string) => void; onCaricata: (percorso: string) => void; studio: StudioId; api: ApiFoto; aiuto?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [carico, setCarico] = useState(false);
  const [msg, setMsg] = useState('');
  const anteprima = valore ? api.anteprimaFoto(valore) : null;
  async function scelta(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setCarico(true);
    setMsg('');
    const r = await api.caricaFotoEvento(studio, f);
    setCarico(false);
    if (!r.ok) return setMsg(r.motivo);
    onCaricata(r.percorso);
    onCambia(r.percorso);
  }
  return (
    <div className="ed-foto">
      <p className="eyebrow" style={{ marginTop: 0 }}>{etichetta}</p>
      {aiuto && <p className="muted small" style={{ margin: '2px 0 0' }}>{aiuto}</p>}
      <div className="ed-foto-r">
        <div className="ed-foto-img">{anteprima ? <img src={anteprima} alt="" /> : <span>{valore ? 'Foto del sito' : 'Nessuna foto'}</span>}</div>
        <div className="ed-foto-az">
          {valore && <small className="muted">{valore.split('/').pop()}</small>}
          <div className="chips">
            <button type="button" className="chip" disabled={carico} onClick={() => input.current?.click()}>{carico ? 'Carico la foto…' : valore ? 'Cambia foto' : 'Scegli una foto'}</button>
            {valore && !carico && <button type="button" className="chip" onClick={() => onCambia('')}>Togli</button>}
          </div>
        </div>
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => void scelta(e)} />
      {msg && <p className="note" role="alert">{msg}</p>}
    </div>
  );
}

function Sezione({ titolo, conta, aperta = false, children }: { titolo: string; conta?: string; aperta?: boolean; children: ReactNode }) {
  return (
    <details className="bform ed-sez" open={aperta}>
      <summary><p className="eyebrow">{titolo}</p>{conta && <small>{conta}</small>}</summary>
      {children}
    </details>
  );
}

const nVoci = (n: number, uno: string, molti: string) => (n === 0 ? '' : `${n} ${n === 1 ? uno : molti}`);

export function EditorEvento({
  studio, evento, insegnanti, apiEventi = realeEventi, apiFoto = realeFoto, onFatto, onIndietro,
}: {
  studio: StudioId; evento: Evento; insegnanti: string[]; apiEventi?: ApiEventi; apiFoto?: ApiFoto; onFatto: () => void | Promise<void>; onIndietro: () => void;
}) {
  const [d, setD] = useState<DatiEvento>(() => datiIniziali(evento));
  const [msg, setMsg] = useState('');
  const [salvo, setSalvo] = useState(false);
  const [caricate, setCaricate] = useState<string[]>([]); // foto caricate in questa sessione: se non si salva, vanno tolte dall'archivio
  const iniziali = useRef(fotoUsate(evento.contenuto ?? {}));
  const altro = altroStudio(evento.studioOrigine);
  const c = d.contenuto;
  const f: FotoEvento = c.foto ?? {};

  const agg = (p: Partial<DatiEvento>) => setD((x) => ({ ...x, ...p }));
  const aggC = (p: Partial<ContenutoEvento>) => setD((x) => ({ ...x, contenuto: { ...x.contenuto, ...p } }));
  const aggF = (p: Partial<FotoEvento>) => setD((x) => ({ ...x, contenuto: { ...x.contenuto, foto: { ...x.contenuto.foto, ...p } } }));
  const caricata = (p: string) => setCaricate((l) => [...l, p]);
  const campoFoto = (etichetta: string, chiave: 'hero' | 'principale' | 'secondaria' | 'dopoStruttura', aiuto?: string) => (
    <CampoFoto etichetta={etichetta} aiuto={aiuto} valore={f[chiave] ?? ''} onCambia={(v) => aggF({ [chiave]: v } as Partial<FotoEvento>)} onCaricata={caricata} studio={studio} api={apiFoto} />
  );

  const programma: GiornoProgramma[] = c.programma ?? [];
  const cambiaGiorno = (i: number, g: GiornoProgramma) => aggC({ programma: programma.map((x, j) => (j === i ? g : x)) });

  async function salva() {
    const date = dateEvento(d.date);
    const da = d.tipo === 'ritiro' ? d.da : date[0] ?? d.da;
    if (d.tipo === 'ritiro' && d.a && d.a < d.da) return setMsg('La data finale va dopo quella iniziale.');
    const link = d.contenuto.struttura?.linkUrl?.trim() ?? '';
    if (link !== '' && linkSicuro(link) === '') return setMsg('Il link deve cominciare con https:// (per esempio https://www.sito.it). Correggilo o toglilo.');
    setSalvo(true);
    setMsg('');
    const esito = await apiEventi.salvaEvento(evento.id, evento.studioOrigine as StudioId, { ...d, da, date, contenuto: pulisciContenuto(d.contenuto) });
    setSalvo(false);
    if (!esito.ok) return setMsg(esito.motivo);
    // Foto tolte dalla pagina (o caricate e poi non usate): si liberano nell'archivio solo dopo che il salvataggio è andato a buon fine.
    const finali = new Set(fotoUsate(pulisciContenuto(d.contenuto)));
    const daTogliere = [...new Set([...iniziali.current, ...caricate])].filter((p) => !finali.has(p));
    const esiti = await Promise.all(daTogliere.map((p) => apiFoto.togliFotoEvento(p)));
    const fallito = esiti.find((x) => !x.ok);
    // L'evento è salvato: se una foto non si è cancellata lo si dice e si resta qui, così un nuovo "Salva" riprova.
    if (fallito && !fallito.ok) return setMsg(`L'evento è salvato. ${fallito.motivo}`);
    await onFatto();
  }

  async function annulla() {
    await Promise.all(caricate.map((p) => apiFoto.togliFotoEvento(p))); // foto appena caricate e mai usate: se una resta nell'archivio non è collegata a nessuna pagina
    onIndietro();
  }

  return (
    <>
      <div className="nav">
        <button type="button" aria-label="Indietro senza salvare" onClick={() => void annulla()}>‹</button>
        <b>Modifica l'evento</b>
        <button type="button" className="btn sm" disabled={salvo} onClick={() => void salva()}>{salvo ? 'Salvo…' : 'Salva'}</button>
      </div>
      <p className="muted" style={{ margin: '4px 0 18px' }}>{NOME_TIPO[evento.tipo]} · le sezioni sono facoltative: la pagina del sito mostra solo ciò che compili.</p>

      <Sezione titolo="Informazioni" aperta>
        <label className="nl">Titolo<input className="ed-in" value={d.titolo} onChange={(e) => agg({ titolo: e.target.value })} /></label>
        <p className="eyebrow" style={{ marginTop: 16 }}>Che cos'è</p>
        <div className="chips">{TIPI_EVENTO.map((t) => <Chip key={t} acceso={d.tipo === t} onClick={() => agg({ tipo: t })}>{NOME_TIPO[t]}</Chip>)}</div>
        {d.tipo === 'ritiro' ? (
          <div className="dates" style={{ marginTop: 12 }}>
            <label>Dal<input type="date" className="ed-in" value={d.da} onChange={(e) => agg({ da: e.target.value })} /></label>
            <label>Al<input type="date" className="ed-in" value={d.a} onChange={(e) => agg({ a: e.target.value })} /></label>
          </div>
        ) : (
          <>
            <p className="eyebrow" style={{ marginTop: 16 }}>{d.date.length > 1 ? 'Date' : 'Data'}</p>
            {d.date.map((x, i) => (
              <div className="ed-riga" key={i}>
                <input type="date" className="ed-in" aria-label={`Giorno ${i + 1}`} value={x} onChange={(e) => agg({ date: d.date.map((y, j) => (j === i ? e.target.value : y)) })} />
                {d.date.length > 1 && <button type="button" className="chip" aria-label={`Togli il giorno ${i + 1}`} onClick={() => agg({ date: d.date.filter((_, j) => j !== i) })}>Togli</button>}
              </div>
            ))}
            <div className="chips"><button type="button" className="chip" onClick={() => agg({ date: [...d.date, ''] })}>+ Aggiungi un altro giorno</button></div>
          </>
        )}
        <div className="dates" style={{ marginTop: 14 }}>
          <label>Ora di inizio<input className="ed-in" value={d.ora} placeholder="9:00" onChange={(e) => agg({ ora: e.target.value })} /></label>
          <label>Orario scritto<input className="ed-in" value={d.orario} placeholder="9:00 - 11:30" onChange={(e) => agg({ orario: e.target.value })} /></label>
        </div>
        <p className="eyebrow" style={{ marginTop: 16 }}>Dove</p>
        <div className="chips">
          <Chip acceso={d.luogo === LUOGHI.tribu} onClick={() => agg({ luogo: LUOGHI.tribu })}>Cassola</Chip>
          <Chip acceso={d.luogo === LUOGHI.pozzo} onClick={() => agg({ luogo: LUOGHI.pozzo })}>Colico</Chip>
        </div>
        <label className="nl">Luogo scritto<input className="ed-in" value={d.luogo} onChange={(e) => agg({ luogo: e.target.value })} /></label>
        <div className="dates" style={{ marginTop: 14 }}>
          <label>Prezzo (€)<input type="number" min={0} className="ed-in" value={d.prezzoEuro ?? ''} disabled={d.suRichiesta} onChange={(e) => agg({ prezzoEuro: e.target.value === '' ? null : Number(e.target.value) })} /></label>
          <label>Posti<input type="number" min={1} className="ed-in" value={d.posti} onChange={(e) => agg({ posti: Number(e.target.value) })} /></label>
        </div>
        <div className="chips" style={{ marginTop: 10 }}>
          <Chip acceso={d.suRichiesta} onClick={() => agg({ suRichiesta: !d.suRichiesta })}>Prezzo su richiesta</Chip>
        </div>
        <p className="eyebrow" style={{ marginTop: 16 }}>Insegnanti</p>
        <div className="chips">
          {[...new Set([...insegnanti, ...d.insegnanti])].map((x) => (
            <Chip key={x} acceso={d.insegnanti.includes(x)} onClick={() => agg({ insegnanti: d.insegnanti.includes(x) ? d.insegnanti.filter((y) => y !== x) : [...d.insegnanti, x] })}>{x}</Chip>
          ))}
        </div>
        <label className="nl">Descrizione breve (nell'elenco degli eventi)<textarea className="ed-in" rows={3} value={d.descrizione} onChange={(e) => agg({ descrizione: e.target.value })} /></label>
        <p className="eyebrow" style={{ marginTop: 16 }}>Dove lo pubblichi</p>
        <div className="chips">
          <Chip acceso={!d.anche} onClick={() => agg({ anche: false })}>Solo {NOME_BREVE[evento.studioOrigine as StudioId]}</Chip>
          <Chip acceso={d.anche} onClick={() => agg({ anche: true })}>Anche {ANCHE_A[altro]}</Chip>
        </div>
        <label className="nl">Indirizzo della pagina sul sito<input className="ed-in" value={d.slug} placeholder="ritiro-in-marocco-2027" onChange={(e) => agg({ slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })} /></label>
        <div className="chips" style={{ marginTop: 8 }}><button type="button" className="chip" onClick={() => agg({ slug: slugDaTitolo(d.titolo, d.tipo === 'ritiro' ? d.da : dateEvento(d.date)[0] ?? d.da) })}>Crea dal titolo</button></div>
        <p className="note">Solo lettere minuscole, numeri e trattini. Cambiarlo cambia anche il link della pagina.</p>
      </Sezione>

      <Sezione titolo="Foto" conta={nVoci(fotoUsate(c).length, 'foto', 'foto')} aperta>
        {campoFoto('Copertina', 'hero', "In cima alla pagina e nell'elenco degli eventi. Meglio orizzontale.")}
        <label className="nl">Cosa mostra la copertina (per chi non la vede)<input className="ed-in" value={f.heroAlt ?? ''} placeholder="Positano, Costiera Amalfitana" onChange={(e) => aggF({ heroAlt: e.target.value })} /></label>
        {campoFoto('Foto accanto al testo', 'principale')}
        {campoFoto('Seconda foto', 'secondaria')}
        <p className="eyebrow" style={{ marginTop: 16 }}>Foto dopo il programma (fino a 4)</p>
        {(f.dopoProgramma ?? []).map((p, i) => (
          <CampoFoto key={i} etichetta={`Foto ${i + 1}`} valore={p} studio={studio} api={apiFoto} onCaricata={caricata}
            onCambia={(v) => aggF({ dopoProgramma: (f.dopoProgramma ?? []).map((x, j) => (j === i ? v : x)).filter((x, j) => x !== '' || j !== i) })} />
        ))}
        {(f.dopoProgramma ?? []).length < 4 && <div className="chips" style={{ marginTop: 8 }}><button type="button" className="chip" onClick={() => aggF({ dopoProgramma: [...(f.dopoProgramma ?? []), ''] })}>+ Aggiungi una foto</button></div>}
        {campoFoto('Foto dopo il testo sul luogo', 'dopoStruttura')}
      </Sezione>

      <Sezione titolo="Testo" conta={nVoci((c.paragrafi ?? []).length, 'paragrafo', 'paragrafi')} aperta>
        <label className="nl">Riga sopra il titolo (per esempio "Il seminario")<input className="ed-in" value={c.occhiello ?? ''} onChange={(e) => aggC({ occhiello: e.target.value })} /></label>
        <label className="nl">Titolo del testo<input className="ed-in" value={c.titoloSezione ?? ''} placeholder="Un fine settimana di pratica completa." onChange={(e) => aggC({ titoloSezione: e.target.value })} /></label>
        <Righe titolo="Paragrafi" lungo valori={c.paragrafi ?? []} onCambia={(v) => aggC({ paragrafi: v })} segnaposto="Scrivi il paragrafo" />
      </Sezione>

      <Sezione titolo="Ospite" conta={c.ospite ?? ''}>
        <label className="nl">Chi guida l'evento (se viene da fuori)<input className="ed-in" value={c.ospite ?? ''} onChange={(e) => aggC({ ospite: e.target.value })} /></label>
        <Righe titolo="Chi è (paragrafi)" lungo valori={c.bioOspite ?? []} onCambia={(v) => aggC({ bioOspite: v })} segnaposto="Scrivi un paragrafo sulla biografia" />
      </Sezione>

      <Sezione titolo="Programma" conta={nVoci(programma.length + (c.giorni ?? []).length + (c.scaletta ?? []).length, 'voce', 'voci')}>
        <p className="muted small" style={{ margin: '0 0 6px' }}>Giorno per giorno (ritiri), giorni con l'orario (seminari) o scaletta con le durate (workshop): usa quello che serve.</p>
        <p className="eyebrow" style={{ marginTop: 12 }}>Giorno per giorno</p>
        {programma.map((g, i) => (
          <div className="ed-giorno" key={i}>
            <div className="ed-riga">
              <input className="ed-in" value={g.giorno} placeholder="Giovedì 8 ottobre" aria-label={`Giorno ${i + 1}`} onChange={(e) => cambiaGiorno(i, { ...g, giorno: e.target.value })} />
              <button type="button" className="chip" aria-label={`Togli il giorno ${i + 1}`} onClick={() => aggC({ programma: programma.filter((_, j) => j !== i) })}>Togli</button>
            </div>
            {g.attivita.map((a, k) => (
              <div className="ed-riga2" key={k}>
                <input className="ed-in" value={a.ora} placeholder="7:30" aria-label={`Ora ${k + 1} del giorno ${i + 1}`} onChange={(e) => cambiaGiorno(i, { ...g, attivita: g.attivita.map((y, j) => (j === k ? { ...y, ora: e.target.value } : y)) })} />
                <input className="ed-in" value={a.cosa} placeholder="Pratica yoga (3 ore)" aria-label={`Attività ${k + 1} del giorno ${i + 1}`} onChange={(e) => cambiaGiorno(i, { ...g, attivita: g.attivita.map((y, j) => (j === k ? { ...y, cosa: e.target.value } : y)) })} />
                <button type="button" className="chip" aria-label={`Togli l'attività ${k + 1} del giorno ${i + 1}`} onClick={() => cambiaGiorno(i, { ...g, attivita: g.attivita.filter((_, j) => j !== k) })}>Togli</button>
              </div>
            ))}
            <div className="chips"><button type="button" className="chip" onClick={() => cambiaGiorno(i, { ...g, attivita: [...g.attivita, { ora: '', cosa: '' }] })}>+ Aggiungi un'attività</button></div>
          </div>
        ))}
        <div className="chips"><button type="button" className="chip" onClick={() => aggC({ programma: [...programma, { giorno: '', attivita: [{ ora: '', cosa: '' }] }] })}>+ Aggiungi un giorno</button></div>
        <Coppie titolo="Giorni e orari (seminari)" nomi={['Giorno', 'Orario']} segnaposti={['Sabato 28 · pomeriggio', '15:00 - 18:00']}
          valori={(c.giorni ?? []).map((g) => ({ a: g.giorno, b: g.orario }))} onCambia={(v) => aggC({ giorni: v.map((x) => ({ giorno: x.a, orario: x.b })) })} />
        <Coppie titolo="Scaletta con le durate (workshop)" nomi={['Durata', 'Cosa']} segnaposti={['30 min', 'Respirazione e riscaldamento']}
          valori={(c.scaletta ?? []).map((g) => ({ a: g.durata, b: g.cosa }))} onCambia={(v) => aggC({ scaletta: v.map((x) => ({ durata: x.a, cosa: x.b })) })} />
        <label className="nl">Frase sopra la scaletta<input className="ed-in" value={c.scalettaIntro ?? ''} onChange={(e) => aggC({ scalettaIntro: e.target.value })} /></label>
      </Sezione>

      <Sezione titolo="Cosa è incluso e per chi" conta={nVoci((c.incluso ?? []).length + (c.escluso ?? []).length + (c.perChi ?? []).length + (c.portare ?? []).length, 'voce', 'voci')}>
        <Righe titolo="Incluso" valori={c.incluso ?? []} onCambia={(v) => aggC({ incluso: v })} segnaposto="Vitto completo" />
        <Righe titolo="Non incluso" valori={c.escluso ?? []} onCambia={(v) => aggC({ escluso: v })} segnaposto="Trasporto" />
        <Righe titolo="Per chi è" valori={c.perChi ?? []} onCambia={(v) => aggC({ perChi: v })} segnaposto="Chi vuole una sessione lunga" />
        <Righe titolo="Cosa portare" valori={c.portare ?? []} onCambia={(v) => aggC({ portare: v })} segnaposto="Il proprio tappetino" />
      </Sezione>

      <Sezione titolo="Prezzi" conta={nVoci((c.prezzi ?? []).length, 'formula', 'formule')}>
        <Coppie titolo="Formule di prezzo" nomi={['Prezzo (€)', 'Nome della formula']} segnaposti={['350', 'Solo yoga']}
          valori={(c.prezzi ?? []).map((p) => ({ a: String(p.prezzo), b: p.label }))} onCambia={(v) => aggC({ prezzi: v.map((x) => ({ prezzo: Number(x.a), label: x.b })) })} />
        <label className="nl">Quota per chi è già iscritto allo studio (€)<input type="number" min={0} className="ed-in" value={c.prezzoIscritti ?? ''} onChange={(e) => aggC({ prezzoIscritti: e.target.value === '' ? undefined : Number(e.target.value) })} /></label>
      </Sezione>

      <Sezione titolo="Il luogo" conta={c.struttura?.titolo ?? ''}>
        <label className="nl">Titolo<input className="ed-in" value={c.struttura?.titolo ?? ''} placeholder="Bab Zouina, centro Iyengar a Marrakech" onChange={(e) => aggC({ struttura: { ...c.struttura, titolo: e.target.value } })} /></label>
        <label className="nl">Testo<textarea className="ed-in" rows={5} value={c.struttura?.testo ?? ''} onChange={(e) => aggC({ struttura: { ...c.struttura, testo: e.target.value } })} /></label>
        <label className="nl">Link (solo https://)<input className="ed-in" value={c.struttura?.linkUrl ?? ''} placeholder="https://"inputMode="url" onChange={(e) => aggC({ struttura: { ...c.struttura, linkUrl: e.target.value } })} /></label>
        <label className="nl">Scritta del link<input className="ed-in" value={c.struttura?.linkLabel ?? ''} placeholder="Scopri il posto" onChange={(e) => aggC({ struttura: { ...c.struttura, linkLabel: e.target.value } })} /></label>
      </Sezione>

      <Sezione titolo="Contatti e note">
        <label className="nl">Nota in evidenza<textarea className="ed-in" rows={3} value={c.nota ?? ''} onChange={(e) => aggC({ nota: e.target.value })} /></label>
        <label className="nl">Telefono per informazioni<input className="ed-in" value={c.telefono ?? ''} placeholder="328 767 5966" inputMode="tel" onChange={(e) => aggC({ telefono: e.target.value })} /></label>
        <label className="nl">Messaggio WhatsApp già scritto<textarea className="ed-in" rows={3} value={c.waTesto ?? ''} placeholder="Ciao! Vorrei avere più informazioni sul ritiro." onChange={(e) => aggC({ waTesto: e.target.value })} /></label>
        <div className="chips" style={{ marginTop: 12 }}>
          <Chip acceso={c.prenotazioneObbligatoria === true} onClick={() => aggC({ prenotazioneObbligatoria: c.prenotazioneObbligatoria === true ? undefined : true })}>Su prenotazione</Chip>
        </div>
      </Sezione>

      {msg && <p className="note" role="alert">{msg}</p>}
      <div className="two-btn" style={{ gridTemplateColumns: 'auto auto', justifyContent: 'start', marginBottom: 24 }}>
        <button type="button" className="btn" disabled={salvo} onClick={() => void salva()}>{salvo ? 'Salvo…' : 'Salva'}</button>
        <button type="button" className="btn ghost" onClick={() => void annulla()}>Esci senza salvare</button>
      </div>
    </>
  );
}
