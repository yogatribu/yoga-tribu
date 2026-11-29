// Gli errori del database diventano frasi per chi usa l'app. Funzioni pure.
// Le funzioni del database (migrazione 0023) rispondono con una parola sola: completa, senza_crediti, non_piu_prenotata...

export type ErroreDb = { message?: string; code?: string } | null | undefined;

export const FILE_CREDITI = '1u-crediti-prenotazioni.sql';

const FRASI: Record<string, string> = {
  completa: 'La lezione o l\'evento è al completo.',
  posti_liberi: 'Ci sono ancora posti: prenota direttamente, senza lista.',
  senza_crediti: 'Non ha crediti: aggiungi prima un pacchetto.',
  gia_prenotata: 'È già prenotata a questa lezione.',
  lezione_iniziata: 'La lezione è già iniziata.',
  lezione_ferma: 'La lezione è annullata.',
  non_piu_prenotata: 'Questa prenotazione era già stata disdetta (forse da un\'altra scheda). Ho aggiornato l\'elenco: i crediti non sono stati toccati due volte.',
  non_tardiva: 'Il credito di questa lezione è già a posto.',
  non_autorizzato: 'Con questo accesso non puoi farlo.',
  non_trovato: 'Non trovo più questa voce. Ricarica la pagina.',
  non_valido: 'La richiesta non è valida. Ricarica la pagina e riprova.',
  periodo_non_valido: 'Il periodo scelto non è valido (al massimo 400 giorni).',
  non_ferma: 'Questa lezione non risulta ferma.',
  annullata: 'Questa vendita è già annullata.',
  gia_annullata: 'Questa vendita è già annullata.',
  incassato: 'La vendita è già incassata: prima annulla l\'incasso.',
  non_incassato: 'Questa vendita non risulta incassata.',
  crediti_gia_usati: 'La persona ha già usato una parte di questi crediti: correggili a mano, scrivendo il motivo.',
  '23505': 'Questa persona è già iscritta.',
};

/** Vero se il database non ha ancora la funzione o la colonna nuova: serve incollare il file in Supabase. */
export function databaseDaAggiornare(e: ErroreDb): boolean {
  return e?.code === 'PGRST202' || e?.code === '42883' || e?.code === '42703' || e?.code === 'PGRST204' || e?.code === '42P01';
}

export function messaggioDaAggiornare(file: string = FILE_CREDITI): string {
  return `Il database non è ancora aggiornato. Incolla in Supabase il file ${file} (SQL Editor, poi Run) e riprova.`;
}

/** La frase per un errore del database. Se il database è vecchio dice quale file incollare; se non conosce l'errore usa la frase generica. */
export function messaggioErroreDb(e: ErroreDb, generico: string, file: string = FILE_CREDITI): string {
  if (!e) return generico;
  if (databaseDaAggiornare(e)) return messaggioDaAggiornare(file);
  const parola = (e.message ?? '').trim();
  return FRASI[parola] ?? FRASI[e.code ?? ''] ?? generico;
}

/** Errori che significano "era già stato fatto": l'app ricarica l'elenco invece di far credere che sia andato storto. */
export function giaFatto(e: ErroreDb): boolean {
  const parola = (e?.message ?? '').trim();
  return parola === 'non_piu_prenotata' || parola === 'non_tardiva' || parola === 'gia_annullata';
}
