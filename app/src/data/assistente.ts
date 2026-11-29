import { supabase } from '@/services/supabase';
import type { StudioId } from '@/config/tema';
import type { PropostaRegistro, TipoRegistro } from '@/domain/assistente';

// Registro delle proposte dell'assistente (migrazione 0021). Le regole di accesso sono nel database: le vedono e le decidono solo i responsabili.
// I numeri dei report non passano da qui: li calcola l'app con i dati che già legge (Programma, Prenotazioni, Interessati, Eventi, Persone).

export type Esito = { ok: true } | { ok: false; motivo: string };

const ERRORE = 'Non sono riuscito a salvare. Controlla la connessione e riprova.';

function db() {
  if (!supabase) throw new Error('Supabase non collegato');
  return supabase;
}

/** Le proposte dello studio, le più recenti per prime. */
export async function elencaProposte(studio: StudioId): Promise<PropostaRegistro[] | null> {
  const { data, error } = await db().from('assistant_proposals').select('id, tipo, titolo, testo, perche, stato, creato_il, deciso_da, deciso_il').eq('studio_id', studio).order('creato_il', { ascending: false }).limit(40);
  if (error || !data) return null;
  const ids = [...new Set(data.map((r) => r.deciso_da).filter((x): x is string => Boolean(x)))];
  const nomi = new Map<string, string>();
  if (ids.length) {
    const { data: p } = await db().from('profiles').select('id, nome').in('id', ids);
    for (const r of p ?? []) nomi.set(r.id, r.nome ?? '');
  }
  return data.map((r) => ({
    id: r.id, tipo: r.tipo, titolo: r.titolo, testo: r.testo, perche: r.perche ?? '', stato: r.stato, creatoIl: r.creato_il,
    decisoDa: r.deciso_da ? (nomi.get(r.deciso_da) || 'Un collega') : null, decisoIl: r.deciso_il,
  }));
}

/** Conferma o scarta una proposta già salvata. Resta nel registro con chi ha deciso e quando. "Conferma" vuol dire "presa in carico". */
export async function decidiProposta(id: string, conferma: boolean): Promise<Esito> {
  const { data: utente } = await db().auth.getUser();
  if (!utente.user) return { ok: false, motivo: ERRORE };
  const { data, error } = await db().from('assistant_proposals').update({ stato: conferma ? 'confermata' : 'scartata', deciso_da: utente.user.id }).eq('id', id).eq('stato', 'attesa').select('id');
  if (error) return { ok: false, motivo: ERRORE };
  if (!data || data.length === 0) return { ok: false, motivo: 'Questa proposta è già stata decisa da qualcun altro.' };
  return { ok: true };
}

/** Un suggerimento nato dai numeri: si salva e subito si decide. Così resta nel registro anche se lo si scarta. */
export async function registraDecisione(studio: StudioId, s: { titolo: string; testo: string; perche: string; tipo?: TipoRegistro }, conferma: boolean): Promise<Esito> {
  const { data, error } = await db().from('assistant_proposals').insert({ studio_id: studio, tipo: s.tipo ?? 'suggerimento', titolo: s.titolo, testo: s.testo, perche: s.perche || null }).select('id').single();
  if (error || !data) return { ok: false, motivo: ERRORE };
  return decidiProposta(data.id, conferma);
}
