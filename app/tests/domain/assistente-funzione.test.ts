import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  contieneTelefono, controllaRichiesta, controllaUscita, costruisciFatti, costruisciIstruzioni, dataScritta, ErroreMistral, FRASI, gestisci, mistralVero, MODELLO_BOZZE, ENDPOINT_MISTRAL,
  type Archivio, type ChiamaMistral,
} from '../../supabase/functions/assistente/index.ts';

const base = {
  studio: 'tribu', formato: 'carosello', fase: 'promemoria', tipo: 'seminario', titolo: 'Seminario intensivo Iyengar', data: '2026-11-28', fine: '2026-11-29',
  luogo: 'Studio Yoga Tribù · Via Mazzini 1, San Giuseppe di Cassola (VI)', obiettivo: 'Convertire: un assaggio del lavoro del seminario', conversione: true, prezzoEuro: 90, giorniAllEvento: 21,
};

function archivioFinto(o: Partial<{ ruolo: string | null; riserva: string }> = {}) {
  const registro = { chiusi: [] as [string, number, number][], rilasciati: [] as string[], tipi: [] as string[] };
  const archivio: Archivio = {
    ruoloIn: async () => (o.ruolo === undefined ? 'gestione' : o.ruolo),
    riserva: async (_s, tipo) => { registro.tipi.push(tipo); return o.riserva ? { errore: o.riserva } : { id: 'uso1' }; },
    chiudi: async (id, i, u) => { registro.chiusi.push([id, i, u]); },
    rilascia: async (id) => { registro.rilasciati.push(id); },
  };
  return { archivio, registro };
}
const BOZZA = 'Un fine settimana per praticare con calma, con più tempo per capire ogni posizione. Sabato pomeriggio e domenica mattina allo studio, per chi pratica da poco e per chi lo fa da anni.';
function mistralFinto(testi: (string | Error)[]) {
  const corpi: Record<string, unknown>[] = [];
  const f: ChiamaMistral = async (corpo) => {
    corpi.push(JSON.parse(JSON.stringify(corpo)));
    const t = testi.shift();
    if (t === undefined) throw new Error('Mistral finto: risposte finite');
    if (t instanceof Error) throw t;
    return { testo: t, tokenIn: 400, tokenOut: 90 };
  };
  return { f, corpi };
}

test('richiesta: tiene solo i campi attesi, il prezzo solo nei contenuti per iscriversi', () => {
  const c = controllaRichiesta({ ...base, nome: 'Maria Rossi', telefono: '328 767 5966', extra: 'x' });
  assert.equal(c.ok, true);
  if (!c.ok) return;
  assert.deepEqual(Object.keys(c.r).sort(), ['contesto', 'data', 'fase', 'fine', 'formato', 'giorniAllEvento', 'luogo', 'obiettivo', 'prezzoEuro', 'studio', 'tipo', 'titolo', 'conversione'].sort());
  assert.equal(c.r.prezzoEuro, 90);
  const senza = controllaRichiesta({ ...base, conversione: false });
  assert.equal(senza.ok && senza.r.prezzoEuro, null);
});

test('richiesta: Salute femminile e Percorsi non partono mai', () => {
  for (const tipo of ['salute', 'percorso']) assert.deepEqual(controllaRichiesta({ ...base, tipo }), { ok: false, codice: 'non_ammessa' });
});

test('richiesta: formato, fase, studio, date e testi sbagliati o con dati personali', () => {
  for (const x of [{ studio: 'altro' }, { formato: 'reel' }, { formato: 'a4' }, { fase: 'boh' }, { data: '2026-02-31' }, { titolo: '' }, { titolo: 'Scrivi a anna@esempio.it' }, { luogo: 'chiama 328 767 5966' }, { obiettivo: 'a 3287675966' }]) {
    assert.deepEqual(controllaRichiesta({ ...base, ...x }), { ok: false, codice: 'richiesta_non_valida' }, JSON.stringify(x));
  }
  assert.deepEqual(controllaRichiesta(null), { ok: false, codice: 'richiesta_non_valida' });
});

test('richiesta: i numeri del contesto sono limitati e il testo libero della pratica controllato', () => {
  const c = controllaRichiesta({ ...base, contesto: { pratica: 'Ashtanga', occupazione: 250, postiLiberi: 12.4, nome: 'Anna' } });
  assert.deepEqual(c.ok && c.r.contesto, { pratica: 'Ashtanga', occupazione: 100, postiLiberi: 12 });
  assert.equal(controllaRichiesta({ ...base, contesto: { pratica: 'mail a x@y.it' } }).ok, false);
});

test('istruzioni: regole di marca, e il Pozzo non nomina Yoga Tribù', () => {
  const t = costruisciIstruzioni('tribu');
  for (const r of [/Mai Reel/, /Non nominare nessuna persona/, /Niente trattini lunghi/, /Non inventare/, /Niente hashtag, niente numeri di telefono/]) assert.match(t, r);
  assert.doesNotMatch(t, /Mai nominare Yoga Tribù/);
  assert.match(costruisciIstruzioni('pozzo'), /Non nominare mai Yoga Tribù/);
  assert.doesNotMatch(t + costruisciIstruzioni('pozzo'), /—/);
});

test('fatti: solo informazioni pubbliche dell\'evento; la quota solo se serve a iscriversi', () => {
  const c = controllaRichiesta(base);
  assert.ok(c.ok);
  if (!c.ok) return;
  const t = costruisciFatti(c.r);
  assert.match(t, /Titolo: Seminario intensivo Iyengar/);
  assert.match(t, /Quando: dal sabato 28 novembre 2026 al domenica 29 novembre 2026/);
  assert.match(t, /Mancano 21 giorni/);
  assert.match(t, /Quota: 90 euro/);
  const n = controllaRichiesta({ ...base, conversione: false, prezzoEuro: 90 });
  assert.ok(n.ok);
  if (!n.ok) return;
  assert.match(costruisciFatti(n.r), /Non scrivere nessun prezzo/);
  assert.doesNotMatch(costruisciFatti(n.r), /90/);
  assert.equal(dataScritta('2026-11-07'), 'sabato 7 novembre 2026');
});

test('uscita: ripulisce trattini lunghi, grassetto, elenchi e virgolette', () => {
  const r = controllaUscita('"**Un fine settimana** — per praticare con calma.\n- Sabato pomeriggio e domenica mattina allo studio, per chi pratica da poco."', { studio: 'tribu', conversione: false });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.doesNotMatch(r.testo, /[—–*]|^- /m);
  assert.match(r.testo, /^Un fine settimana, per praticare con calma\./);
});

test('uscita: scarta Reel, telefoni, link, hashtag, gravidanza, prezzi non previsti, Yoga Tribù per il Pozzo', () => {
  const ok = { studio: 'tribu', conversione: false };
  const lungo = (x: string) => `Una mattinata per praticare con calma e attenzione. ${x} Un invito aperto a chi pratica da poco.`;
  const casi: [string, typeof ok & { prezzoEuro?: number | null }][] = [
    [lungo('Ne parliamo anche in un Reel.'), ok], [lungo('Scrivici al 328 767 5966.'), ok], [lungo('Info su https://esempio.it.'), ok], [lungo('Vieni! #yoga'), ok],
    [lungo('Adatto anche in gravidanza.'), ok], [lungo('La quota è 30 euro.'), ok], [lungo('La quota è 30€.'), { studio: 'tribu', conversione: true, prezzoEuro: 90 }],
    [lungo('Più dolce di Yoga Tribù.'), { studio: 'pozzo', conversione: false }], ['Troppo corta.', ok],
  ];
  for (const [t, req] of casi) assert.equal(controllaUscita(t, req).ok, false, t);
  assert.equal(controllaUscita(lungo('La quota è 90€.'), { studio: 'tribu', conversione: true, prezzoEuro: 90 }).ok, true);
  assert.equal(controllaUscita(lungo('La quota è 90 euro.'), { studio: 'tribu', conversione: true, prezzoEuro: 90 }).ok, true);
});

test('bozza intera: va a Mistral solo con istruzioni e fatti, torna controllata e il registro conta le parole', async () => {
  const { archivio, registro } = archivioFinto();
  const { f, corpi } = mistralFinto([BOZZA]);
  const r = await gestisci({ ...base, nome: 'Anna Bianchi', telefono: '3287675966' }, archivio, f);
  assert.deepEqual(r, { ok: true, testo: BOZZA });
  assert.deepEqual(registro.chiusi, [['uso1', 400, 90]]);
  assert.equal(corpi[0].model, MODELLO_BOZZE);
  assert.equal(corpi[0].max_tokens, 700);
  assert.deepEqual(Object.keys(corpi[0]).sort(), ['max_tokens', 'messages', 'model', 'temperature']);
  const tutto = JSON.stringify(corpi[0]);
  assert.doesNotMatch(tutto, /Anna|Bianchi|3287675966|@|Bearer|eyJ|service_role/);
  assert.equal((corpi[0].messages as { role: string }[]).map((m) => m.role).join(), 'system,user');
});

test('chi non gestisce lo studio non arriva a Mistral; i limiti hanno la loro frase e la bozza standard resta', async () => {
  for (const ruolo of [null, 'insegnante', 'allievo']) {
    const { archivio } = archivioFinto({ ruolo });
    const { f, corpi } = mistralFinto([]);
    const r = await gestisci(base, archivio, f);
    assert.deepEqual(r, { ok: false, codice: 'non_autorizzato', messaggio: FRASI.non_autorizzato });
    assert.equal(corpi.length, 0);
  }
  for (const codice of ['limite_persona', 'limite_studio'] as const) {
    const { archivio } = archivioFinto({ riserva: codice });
    const { f, corpi } = mistralFinto([]);
    assert.deepEqual(await gestisci(base, archivio, f), { ok: false, codice, messaggio: FRASI[codice] });
    assert.equal(corpi.length, 0);
  }
  for (const [, frase] of Object.entries(FRASI).filter(([c]) => c !== 'non_capito' && c !== 'dati_personali')) assert.match(frase, /Questa volta la bozza è quella standard\.$/);
});

test('rete di sicurezza: Mistral non risponde o il gratuito è finito, la bozza standard resta e la bozza non partita non si conta', async () => {
  const silenzio = console.error;
  console.error = () => undefined;
  try {
    for (const [errore, codice] of [[new ErroreMistral(503), 'non_risponde'], [new ErroreMistral(429), 'servizio_pieno'], [new Error('rete'), 'non_risponde']] as const) {
      const { archivio, registro } = archivioFinto();
      const r = await gestisci(base, archivio, mistralFinto([errore]).f);
      assert.deepEqual(r, { ok: false, codice, messaggio: FRASI[codice] });
      assert.deepEqual(registro.rilasciati, ['uso1']);
      assert.equal(registro.chiusi.length, 0);
    }
    // una bozza che rompe le regole si scarta (ma le parole usate si registrano)
    const { archivio, registro } = archivioFinto();
    const r = await gestisci(base, archivio, mistralFinto(['Un invito per il seminario, anche in un Reel, per chi vuole praticare con calma e attenzione.']).f);
    assert.deepEqual(r, { ok: false, codice: 'bozza_scartata', messaggio: FRASI.bozza_scartata });
    assert.equal(registro.chiusi.length, 1);
  } finally {
    console.error = silenzio;
  }
});

test('Salute femminile: la richiesta non arriva nemmeno al database né a Mistral', async () => {
  const { archivio, registro } = archivioFinto();
  const { f, corpi } = mistralFinto([]);
  const r = await gestisci({ ...base, tipo: 'salute' }, archivio, f);
  assert.deepEqual(r, { ok: false, codice: 'non_ammessa', messaggio: FRASI.non_ammessa });
  assert.equal(corpi.length, 0);
  assert.equal(registro.chiusi.length + registro.rilasciati.length, 0);
});

test('chiamata vera a Mistral: endpoint, intestazioni, lettura della risposta (con un fetch finto)', async () => {
  const visti: { url: string; init: RequestInit }[] = [];
  const finto = (async (url: string, init: RequestInit) => {
    visti.push({ url, init });
    return new Response(JSON.stringify({ choices: [{ message: { content: 'Ciao' } }], usage: { prompt_tokens: 12, completion_tokens: 3 } }), { status: 200 });
  }) as unknown as typeof fetch;
  const r = await mistralVero('chiave-di-prova', finto)({ model: MODELLO_BOZZE, messages: [] });
  assert.deepEqual(r, { testo: 'Ciao', tokenIn: 12, tokenOut: 3 });
  assert.equal(visti[0].url, ENDPOINT_MISTRAL);
  assert.equal(ENDPOINT_MISTRAL, 'https://api.mistral.ai/v1/chat/completions');
  assert.equal((visti[0].init.headers as Record<string, string>).Authorization, 'Bearer chiave-di-prova');
  const a_pezzi = (async () => new Response(JSON.stringify({ choices: [{ message: { content: [{ type: 'text', text: 'Ci' }, { type: 'text', text: 'ao' }] } }] }), { status: 200 })) as unknown as typeof fetch;
  assert.equal((await mistralVero('k', a_pezzi)({})).testo, 'Ciao');
  const errore = (async () => new Response('{}', { status: 429 })) as unknown as typeof fetch;
  await assert.rejects(() => mistralVero('k', errore)({}), (e: unknown) => e instanceof ErroreMistral && e.stato === 429);
});

// ---- Modo "evento": capire un messaggio ----
import { controllaMessaggio, gestisciEvento, istruzioniEvento, leggiJson, oggiRoma, pulisciAttuale, pulisciEstratto } from '../../supabase/functions/assistente/index.ts';

const MESSAGGIO = "c'è un nuovo approfondimento domenica 22 novembre alle 9 a Colico, 40 euro, 30 per chi è iscritto, con Glenda e Mattia";
const ESTRATTO = '{"tipo":"workshop","titolo":null,"data":{"giorno":22,"mese":11,"anno":null,"giornoSettimana":"domenica"},"fine":null,"ora":"9:00","luogo":"Colico","prezzoEuro":40,"prezzoIscritti":30,"insegnanti":["Glenda","Mattia"],"posti":null,"ancheAltroStudio":null}';

test('evento: il modello riceve data di oggi, dati già noti e messaggio; torna JSON ripulito', async () => {
  const { archivio, registro } = archivioFinto();
  const { f, corpi } = mistralFinto([ESTRATTO]);
  const r = await gestisciEvento({ studio: 'pozzo', modo: 'evento', messaggio: MESSAGGIO, attuale: { tipo: 'workshop', telefono: '3287675966', insegnanti: ['Glenda'] } }, archivio, f, '2026-11-07');
  assert.ok(r.ok && 'dati' in r);
  if (!r.ok || !('dati' in r)) return;
  assert.deepEqual(r.dati, { tipo: 'workshop', ora: '9:00', luogo: 'Colico', prezzoEuro: 40, prezzoIscritti: 30, insegnanti: ['Glenda', 'Mattia'], data: { giorno: 22, mese: 11, giornoSettimana: 'domenica' } });
  assert.deepEqual(registro.tipi, ['messaggio']);
  assert.deepEqual(registro.chiusi, [['uso1', 400, 90]]);
  assert.equal(corpi[0].temperature, 0);
  assert.deepEqual(corpi[0].response_format, { type: 'json_object' });
  const msg = JSON.stringify(corpi[0].messages);
  assert.match(msg, /sabato 7 novembre 2026/);
  assert.match(msg, /nuovo approfondimento domenica 22 novembre/);
  assert.doesNotMatch(msg, /3287675966|telefono/);
});

test('evento: messaggi con telefoni o email, troppo corti o lunghi non partono; chi non gestisce lo studio non arriva a Mistral', async () => {
  for (const messaggio of ['chiama al 328 767 5966', 'scrivi a x@y.it', 'ok', 'a'.repeat(401), 42]) {
    const { archivio, registro } = archivioFinto();
    const { f, corpi } = mistralFinto([]);
    const r = await gestisciEvento({ studio: 'tribu', modo: 'evento', messaggio }, archivio, f);
    assert.equal(r.ok, false);
    assert.equal(corpi.length, 0);
    assert.deepEqual(registro.tipi, []);
  }
  for (const ruolo of [null, 'insegnante', 'allievo']) {
    const { archivio } = archivioFinto({ ruolo });
    const { f, corpi } = mistralFinto([]);
    const r = await gestisciEvento({ studio: 'tribu', modo: 'evento', messaggio: MESSAGGIO }, archivio, f);
    assert.deepEqual(r.ok === false && r.codice, 'non_autorizzato');
    assert.equal(corpi.length, 0);
  }
  assert.equal(controllaMessaggio('seminario il 2026-11-28 alle 15').ok, true);
});

test('evento: limiti, errori e risposte illeggibili hanno la frase "compila tu i campi"', async () => {
  const silenzio = console.error;
  console.error = () => undefined;
  try {
    for (const codice of ['limite_persona', 'limite_studio'] as const) {
      const r = await gestisciEvento({ studio: 'tribu', modo: 'evento', messaggio: MESSAGGIO }, archivioFinto({ riserva: codice }).archivio, mistralFinto([]).f);
      assert.deepEqual(r.ok === false && r.codice, codice);
      assert.match(r.ok === false ? r.messaggio : '', /Questa volta compila tu i campi\.$/);
    }
    for (const [errore, codice] of [[new ErroreMistral(503), 'non_risponde'], [new ErroreMistral(429), 'servizio_pieno']] as const) {
      const { archivio, registro } = archivioFinto();
      const r = await gestisciEvento({ studio: 'tribu', modo: 'evento', messaggio: MESSAGGIO }, archivio, mistralFinto([errore]).f);
      assert.deepEqual(r.ok === false && r.codice, codice);
      assert.match(r.ok === false ? r.messaggio : '', /compila tu i campi\.$/);
      assert.deepEqual(registro.rilasciati, ['uso1']);
    }
    const { archivio, registro } = archivioFinto();
    const r = await gestisciEvento({ studio: 'tribu', modo: 'evento', messaggio: MESSAGGIO }, archivio, mistralFinto(['non è json']).f);
    assert.deepEqual(r, { ok: false, codice: 'non_capito', messaggio: FRASI.non_capito });
    assert.equal(registro.chiusi.length, 1);
  } finally {
    console.error = silenzio;
  }
});

test('evento: il JSON del modello si ripulisce (blocchi di codice, campi in più, tipi strani, testi con telefoni)', () => {
  assert.deepEqual(leggiJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(leggiJson('Ecco: {"a":1} fatto'), { a: 1 });
  assert.equal(leggiJson('niente'), null);
  assert.deepEqual(pulisciEstratto({ tipo: 'workshop', telefono: '3287675966', prezzoEuro: '40', posti: -1, ora: 900, insegnanti: ['Glenda', 5, ''], data: { giorno: 22, mese: 99, giornoSettimana: 'domenica', x: 1 }, ancheAltroStudio: 'si' }), { tipo: 'workshop', prezzoEuro: 40, insegnanti: ['Glenda'], data: { giorno: 22, giornoSettimana: 'domenica' } });
  assert.equal(pulisciEstratto([1]), null);
  assert.deepEqual(pulisciAttuale({ tipo: 'workshop', luogo: 'chiama 328 767 5966', insegnanti: ['Glenda'], prezzoEuro: 40, altro: 'x' }), { tipo: 'workshop', insegnanti: ['Glenda'], prezzoEuro: 40 });
  assert.match(istruzioniEvento('tribu', '2026-11-07'), /mai inventare/);
  assert.equal(oggiRoma(new Date('2026-11-07T23:30:00Z')), '2026-11-08', 'a mezzanotte e mezza in Italia è già domenica');
});

test('telefoni: si riconoscono anche scritti con trattini, punti, parentesi o prefisso; le date non sono telefoni', () => {
  for (const t of ['3287675966', '328 767 5966', '328-767-5966', '328.767.5966', '+39 328 767 5966', '0039 328 7675966', '(0423) 123456 7', 'chiamami al 328/767/5966'.replace(/\//g, ' ')]) {
    assert.equal(contieneTelefono(t), true, t);
  }
  for (const t of ['2026-11-28', 'domenica 22.11.2026 alle 9.00', '28/11/2026', 'dal 28-11-2026 al 29-11-2026', 'Via Mazzini 1, 36022 Cassola', 'prezzo 90 euro, 12 posti']) {
    assert.equal(contieneTelefono(t), false, t);
  }
});

test('richiesta: un telefono nascosto nel titolo con i trattini viene rifiutato', () => {
  assert.equal(controllaRichiesta({ ...base, titolo: 'Seminario, info 328-767-5966' }).ok, false);
  assert.equal(controllaRichiesta({ ...base, titolo: 'Seminario del 28-11-2026' }).ok, true);
});
