import { ICONE } from '@/design/icone.generated';

// Icone Phosphor (MIT), scelte per assomigliare a quelle di Apple: a contorno, e piene per la voce attiva (scripts/genera-icone.mjs).
// Le SF Symbols di Apple non si possono usare nelle app web: la licenza le permette solo su piattaforme Apple.
export type NomeIcona = keyof typeof ICONE;

export function Icona({ nome, piena = false }: { nome: NomeIcona; piena?: boolean }) {
  return <svg className="ri ph" viewBox="0 0 256 256" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONE[nome][piena ? 'piena' : 'contorno'] }} />;
}
