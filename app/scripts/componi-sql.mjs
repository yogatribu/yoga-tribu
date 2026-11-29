// Prepara i file SQL da incollare in Supabase partendo dalle migrazioni:
// un file per ogni migrazione nuova (1t, 1u, ...) e un solo "tutto-in-ordine-2.sql" con tutte, nell'ordine giusto.
// Si lancia con: node scripts/componi-sql.mjs
import fs from 'node:fs';
import path from 'node:path';

const radice = path.resolve(import.meta.dirname, '..', 'supabase');
const NUOVE = [
  ['0022_ruoli_permessi_foto_limiti.sql', '1t-ruoli-permessi-foto-limiti.sql', 'Ruoli, permessi, foto per studio, modulo del sito e assistente (migrazione 0022)', '2t-controllo-ruoli-permessi.sql'],
  ['0023_crediti_prenotazioni_in_un_passo.sql', '1u-crediti-prenotazioni.sql', 'Prenotazioni, crediti, vendite, lezioni ferme e iscrizioni agli eventi in un passo solo (migrazione 0023)', '2u-controllo-crediti-prenotazioni.sql'],
  ['0024_regali_anni_non_bisestili.sql', '1v-regali-anni-non-bisestili.sql', 'Regali automatici negli anni non bisestili (migrazione 0024)', '2v-controllo-regali-bisestili.sql'],
  ['0025_aggiorna_contatto.sql', '1w-aggiorna-contatto.sql', 'Contatto e cronologia aggiornati insieme (migrazione 0025)', '2w-controllo-aggiorna-contatto.sql'],
  ['0026_regali.sql', '1x-regali.sql', 'Regali con codice e biglietti (migrazione 0026)', '2x-controllo-regali.sql'],
  ['0027_regali_scadenza_eventi.sql', '1y-regali-scadenza-eventi.sql', 'Scadenza dei regali: un anno per le lezioni, fino alla fine dell\'evento per un posto (migrazione 0027)', '2y-controllo-regali-scadenza.sql'],
];

const pezzi = [];
for (const [migrazione, nome, titolo, controllo] of NUOVE) {
  // le prime due righe della migrazione (titolo e "si incolla DOPO...") sono sostituite da un'intestazione per Andrea
  const senzaIntestazione = fs.readFileSync(path.join(radice, 'migrations', migrazione), 'utf8').split('\n').slice(2).join('\n');
  const intestazione = `-- ${titolo}. Si incolla nell'SQL Editor di Supabase e si preme Run. Si può rilanciare senza danni.\n-- Poi si incolla ${controllo}.\n`;
  const contenuto = `${intestazione}${senzaIntestazione}`;
  fs.writeFileSync(path.join(radice, 'da-incollare', nome), contenuto);
  pezzi.push([nome, contenuto]);
}

const sigle = NUOVE.map(([, nome]) => nome.split('-')[0]);
const controlli = NUOVE.map(([, , , c]) => c.split('-')[0]);
let tutto = `-- TUTTO IN ORDINE 2: ${sigle.join(', ')}. Si incolla nell'SQL Editor di Supabase e si preme Run una volta sola.\n`;
tutto += `-- Si può rilanciare senza danni: quello che c'è già non si duplica. Prima di questo file servono già incollati tutto-in-ordine.sql e quello che c'era prima.\n`;
tutto += `-- Dopo, si incollano uno alla volta i controlli: ${controlli.join(', ')} e per ultimo 3-controllo-sicurezza.\n`;
for (const [nome, contenuto] of pezzi) {
  tutto += `\n\n-- ============================================================\n-- ${nome}\n-- ============================================================\n\n${contenuto}`;
}
fs.writeFileSync(path.join(radice, 'da-incollare', 'tutto-in-ordine-2.sql'), tutto);
console.log(`Scritti ${pezzi.length} file e tutto-in-ordine-2.sql`);
