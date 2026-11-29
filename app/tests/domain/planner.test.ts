import { test } from 'node:test';
import assert from 'node:assert/strict';
import { didascalia, durataStoria, eConversione, modelloRiga, piano, pochiPosti, prezzoRiga, pubblicoRiga, righe, type EventoPlanner, type Riga } from '../../src/domain/planner.ts';

const OGGI = '2026-11-02'; // lunedì
const ev = (o: Partial<EventoPlanner> = {}): EventoPlanner => ({
  id: 'e1', tipo: 'seminario', titolo: 'Seminario sulle spalle', data: '2026-11-29', fine: null, luogo: 'Studio Yoga Tribù · Cassola', prezzoEuro: 60, posti: 20,
  con: 'Glenda', orario: null, completo: false, extra: {}, ...o,
});

test('un seminario genera i suoi post, il prezzo solo in quelli di conversione', () => {
  const r = righe([ev()], OGGI).filter((x) => x.ev?.id === 'e1');
  assert.equal(r.length, 8);
  const promemoria = r.find((x) => x.fase === 'promemoria' && x.off === -14) as Riga;
  assert.equal(prezzoRiga(promemoria), '60€');
  assert.equal(prezzoRiga(r.find((x) => x.fase === 'annuncio') as Riga), '');
});

test('un evento passato da un mese non genera più nulla, il recap dura una settimana', () => {
  assert.equal(righe([ev({ data: '2026-09-01' })], OGGI).filter((x) => x.ev?.id === 'e1').length, 0);
  const recent = righe([ev({ data: '2026-10-30' })], OGGI).filter((x) => x.ev?.id === 'e1');
  assert.deepEqual(recent.map((x) => x.fase), ['recap', 'recap']);
});

test('al completo: spariscono promemoria e ultimi giorni solo proposti, e nasce il post "al completo"', () => {
  const base = righe([ev({ completo: true })], OGGI);
  const p = piano(base, {}, OGGI).filter((x) => x.ev?.id === 'e1');
  assert.equal(p.some((x) => x.fase === 'promemoria' || x.fase === 'countdown'), false);
  assert.equal(p.filter((x) => x.fase === 'completo').length, 1);
});

test('al completo: un promemoria già confermato non sparisce, si chiede se toglierlo', () => {
  const base = righe([ev({ completo: true })], OGGI);
  const id = (base.find((x) => x.fase === 'promemoria') as Riga).id;
  const p = piano(base, { [id]: { stato: 'confermato', data: '2026-11-15', formato: 'post' } }, OGGI).find((x) => x.id === id) as Riga;
  assert.equal(p.conf?.togli, true);
  assert.equal(p.data, '2026-11-15');
});

test('i post nel feed: al massimo uno al giorno', () => {
  const eventi = [ev({ id: 'a' }), ev({ id: 'b', titolo: 'Altro seminario', data: '2026-11-30' }), ev({ id: 'c', tipo: 'corso', titolo: 'Corso', data: '2026-11-25' })];
  const p = piano(righe(eventi, OGGI), {}, OGGI).filter((x) => ['carosello', 'post'].includes(x.f as string) && !x.conf);
  const per: Record<string, number> = {};
  for (const r of p) per[r.data as string] = (per[r.data as string] ?? 0) + 1;
  assert.ok(Object.values(per).every((n) => n <= 1), JSON.stringify(per));
});

test('un post confermato resta dove è, anche se cambia il resto', () => {
  const base = righe([ev()], OGGI);
  const id = (base.find((x) => x.fase === 'annuncio') as Riga).id;
  const p = piano(base, { [id]: { stato: 'pubblicato', data: '2026-11-03', formato: 'carosello' } }, OGGI).find((x) => x.id === id) as Riga;
  assert.equal(p.data, '2026-11-03');
  assert.equal(p.fisso, true);
});

test('se la data dell\'evento cambia dopo la conferma, compare l\'avviso', () => {
  const base = righe([ev({ data: '2026-12-06' })], OGGI);
  const id = (base.find((x) => x.fase === 'annuncio') as Riga).id;
  const p = piano(base, { [id]: { stato: 'confermato', data: '2026-11-03', formato: 'carosello', dataEvento: '2026-11-29' } }, OGGI).find((x) => x.id === id) as Riga;
  assert.equal(p.avviso, true);
});

test('didascalia: dati dell\'evento, numero giusto e promemoria per la salute femminile', () => {
  const sem = righe([ev()], OGGI).find((x) => x.fase === 'promemoria' && x.off === -14) as Riga;
  const t = didascalia(sem, OGGI, '328 767 5966', '347 109 8694');
  assert.match(t, /Mancano 27 giorni a Seminario sulle spalle\./);
  assert.match(t, /Quota: 60€/);
  assert.match(t, /328 767 5966/);
  const perc = righe([ev({ id: 'p', tipo: 'percorso', titolo: 'Massaggio neonatale', orario: 'Giovedì 10:15 · 4 incontri', prezzoEuro: 0 })], OGGI).find((x) => x.ev?.id === 'p') as Riga;
  const tp = didascalia(perc, OGGI, '328 767 5966', '347 109 8694');
  assert.match(tp, /347 109 8694/);
  assert.doesNotMatch(tp, /328 767 5966/);
  assert.match(tp, /rileggi con attenzione/);
});

test('le rubriche fisse: lezione di prova ogni due settimane e Wrapped di fine anno', () => {
  const r = righe([], OGGI);
  assert.ok(r.some((x) => x.tipoL === 'Lezione di prova'));
  assert.ok(r.some((x) => x.tipoL === 'Wrapped' && x.fase === 'giorno'));
  const date = r.filter((x) => x.tipoL === 'Lezione di prova').map((x) => x.ideal);
  assert.equal(new Set(date).size, date.length);
});

// ---- Anticipi, canali e regole contro l'hype (calendario di pubblicazione) ----

const ritiro = (o: Partial<EventoPlanner> = {}): EventoPlanner => ev({ id: 'r1', tipo: 'ritiro', titolo: 'Ritiro a Marrakech', data: '2027-05-29', fine: '2027-06-03', prezzoEuro: 350, posti: 20, liberi: 20, ...o });

test('un ritiro lontano parte subito: prima la Tribù, Instagram almeno una settimana dopo, le tappe già passate non si recuperano', () => {
  const rs = righe([ritiro()], OGGI);
  assert.equal(rs.some((x) => x.id === 'r1~3' || x.id === 'r1~4'), false, 'le tappe larghe già passate saltano');
  const p = piano(rs, {}, OGGI);
  const tribu = p.find((x) => x.id === 'r1~0') as Riga;
  const insta = p.find((x) => x.id === 'r1~1') as Riga;
  assert.equal(tribu.f, 'messaggio');
  assert.equal(tribu.data, OGGI);
  assert.ok((insta.data as string) >= '2026-11-09', insta.data);
});

test('se la Tribù è già stata avvisata (annullato), Instagram parte comunque senza aspettare', () => {
  const p = piano(righe([ritiro()], OGGI), { 'r1~0': { stato: 'annullato' } }, OGGI);
  assert.equal((p.find((x) => x.id === 'r1~1') as Riga).data, OGGI);
});

test('"ultimi posti" solo se i posti liberi sono pochi davvero', () => {
  const pieno = righe([ritiro({ data: '2026-11-20', fine: '2026-11-24', liberi: 20 })], OGGI);
  assert.equal(pieno.some((x) => x.pochi), false);
  const quasi = righe([ritiro({ data: '2026-11-20', fine: '2026-11-24', liberi: 4 })], OGGI);
  assert.ok(quasi.some((x) => x.pochi && x.fase === 'countdown'));
  assert.equal(righe([ritiro({ data: '2026-11-20', liberi: 0 })], OGGI).some((x) => x.pochi), false);
  assert.equal(pochiPosti(ritiro({ liberi: 6 })), true);
  assert.equal(pochiPosti(ritiro({ liberi: 7 })), false);
  assert.equal(pochiPosti(ritiro({ liberi: undefined })), false);
});

test('il promemoria con la scadenza c\'è solo se la scadenza è stata scritta', () => {
  assert.equal(righe([ritiro({ data: '2026-12-20', fine: '2026-12-24' })], OGGI).some((x) => x.off === -7 && x.fmt === 'messaggio'), false);
  const con = righe([ritiro({ data: '2026-12-20', fine: '2026-12-24', extra: { scadenza: '2026-11-30' } })], OGGI);
  const m = con.find((x) => x.fmt === 'messaggio' && x.fase === 'promemoria') as Riga;
  assert.equal(m.ideal, '2026-11-23');
});

test('al massimo un messaggio alla Tribù a settimana: il secondo va in "Da sistemare"', () => {
  const a = ev({ id: 'a', tipo: 'seminario', data: '2026-12-20' });
  const b = ev({ id: 'b', tipo: 'seminario', titolo: 'Altro seminario', data: '2026-12-27' });
  const msg = piano(righe([a, b], OGGI), {}, OGGI).filter((x) => x.f === 'messaggio' && x.data === OGGI);
  assert.equal(msg.length, 2);
  assert.equal(msg.filter((x) => x.conf?.sposta).length, 1);
});

test('un lancio grosso alla volta: due annunci a meno di 10 giorni uno dall\'altro, il secondo va in "Da sistemare"', () => {
  const a = ev({ id: 'a', data: '2027-01-17' });
  const b = ev({ id: 'b', titolo: 'Altro seminario', data: '2027-01-24' });
  const ann = piano(righe([a, b], OGGI), {}, OGGI).filter((x) => x.f === 'carosello' && x.fase === 'annuncio');
  assert.equal(ann.length, 2);
  assert.ok(ann.some((x) => x.conf?.txt.includes('Due lanci grossi')));
});

test('il prezzo non va mai nei messaggi alla Tribù; nei ritiri compare da 3 mesi prima', () => {
  const rs = righe([ritiro({ data: '2026-12-20', fine: '2026-12-24', extra: { scadenza: '2026-12-01' } })], OGGI);
  const msg = rs.filter((x) => x.fmt === 'messaggio');
  assert.ok(msg.length >= 1);
  assert.ok(msg.every((x) => !eConversione(x) && prezzoRiga(x) === ''));
  assert.equal(eConversione(rs.find((x) => x.fmt === 'post' && x.off === -60) as Riga), true);
  assert.equal(eConversione(righe([ev()], OGGI).find((x) => x.off === -35) as Riga), false, 'per il seminario solo nelle ultime due settimane');
});

test('le storie di annuncio restano in evidenza, le altre durano un giorno, e dopo l\'evento si toglie', () => {
  const p = piano(righe([ev()], OGGI), {}, OGGI);
  const annuncio = p.find((x) => x.f === 'storie' && x.fase === 'annuncio') as Riga;
  assert.equal(annuncio.evid, 'Seminari');
  assert.equal(durataStoria(annuncio), 'evidenza');
  assert.equal(durataStoria(p.find((x) => x.f === 'storie' && x.fase === 'giorno') as Riga), 'oggi');
  const toglie = p.find((x) => x.f === 'evidenza') as Riga;
  assert.equal(toglie.ideal, '2026-11-30');
  assert.equal(modelloRiga(toglie, OGGI), null);
});

test('il messaggio alla Tribù è breve, senza prezzo né hashtag, con il numero giusto', () => {
  const m = piano(righe([ev({ tipo: 'percorso', id: 'p', titolo: 'Massaggio neonatale', prezzoEuro: 0, data: '2026-12-10' })], OGGI), {}, OGGI).find((x) => x.f === 'messaggio') as Riga;
  const t = didascalia(m, OGGI, '328 767 5966', '347 109 8694');
  assert.match(t, /347 109 8694/);
  assert.doesNotMatch(t, /#|Quota|€|328 767 5966/);
  assert.match(t, /rileggi con attenzione/);
  assert.match(pubblicoRiga(m), /Solo chi ha scelto il tema/);
  assert.doesNotMatch(pubblicoRiga(m), /donne|femmin|gravid/i);
});

test('a chi va il messaggio: principianti, chi pratica già, o chiunque abbia acconsentito', () => {
  const m = (pubblico: string) => righe([ev({ extra: { pubblico } })], OGGI).find((x) => x.fmt === 'messaggio') as Riga;
  assert.match(pubblicoRiga(m('principianti')), /sta iniziando/);
  assert.match(pubblicoRiga(m('avanzati')), /pratica già/);
  assert.match(pubblicoRiga(m('tutti')), /acconsentito/);
});

test('ogni passo ha il suo modello di contenuto: richiamo, ultimi posti, al completo, grazie, oggi', () => {
  const sem = ev({ liberi: 4 });
  const p = piano(righe([sem], '2026-11-24'), {}, '2026-11-24');
  const richiamo = modelloRiga(p.find((x) => x.f === 'post' && x.off === -14) as Riga, '2026-11-24');
  assert.equal(richiamo?.tipo, 'richiamo');
  assert.equal(richiamo?.campi.QUOTA, '60€');
  const posti = modelloRiga(p.find((x) => x.pochi) as Riga, '2026-11-24');
  assert.equal(posti?.tipo, 'posti');
  assert.equal(posti?.campi.POSTI, '4');
  assert.equal(modelloRiga(p.find((x) => x.fase === 'giorno') as Riga, '2026-11-24')?.tipo, 'oggi');
  assert.equal(modelloRiga(p.find((x) => x.fase === 'recap' && x.f === 'carosello') as Riga, '2026-11-24'), null, 'i caroselli hanno il loro generatore');
  const completo = piano(righe([ev({ completo: true })], OGGI), {}, OGGI).find((x) => x.fase === 'completo') as Riga;
  assert.equal(modelloRiga(completo, OGGI)?.tipo, 'completo');
  assert.equal(modelloRiga(p.find((x) => x.fase === 'annuncio' && x.f === 'storie') as Riga, OGGI)?.tipo, null, 'l\'annuncio usa il modello del suo tipo di evento');
});

test('le date di un evento a cavallo di due mesi si scrivono per intero: "dal 29 maggio al 3 giugno"', () => {
  const m = piano(righe([ritiro()], OGGI), {}, OGGI).find((x) => x.f === 'messaggio') as Riga;
  assert.match(didascalia(m, OGGI, '328 767 5966', '347 109 8694'), /dal 29 maggio al 3 giugno/);
  const stesso = piano(righe([ritiro({ id: 'r2', data: '2027-05-10', fine: '2027-05-14' })], OGGI), {}, OGGI).find((x) => x.f === 'messaggio') as Riga;
  assert.match(didascalia(stesso, OGGI, '328 767 5966', '347 109 8694'), /dal 10 al 14 maggio/);
});
