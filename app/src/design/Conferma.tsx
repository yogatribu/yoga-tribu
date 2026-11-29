import { Modale } from '@/design/Modale';

// Conferma con due pulsanti uno sotto l'altro. Il pulsante pieno è sempre quello sicuro (Annulla se l'azione è pericolosa),
// quello rosso con il solo bordo è l'azione da confermare.
export function Conferma({
  riga, titolo, testo, ok, pericolo = false, onOk, onAnnulla,
}: { riga: string; titolo: string; testo: string; ok: string; pericolo?: boolean; onOk: () => void; onAnnulla: () => void }) {
  return (
    <Modale riga={riga} titolo={titolo} onChiudi={onAnnulla}>
      <p className="muted mdl-testo">{testo}</p>
      <div className="mdl-azioni">
        {pericolo ? (
          <>
            <button type="button" className="btn wide" onClick={onAnnulla}>Annulla</button>
            <button type="button" className="btn-del" onClick={onOk}>{ok}</button>
          </>
        ) : (
          <>
            <button type="button" className="btn wide" onClick={onOk}>{ok}</button>
            <button type="button" className="btn ghost wide" onClick={onAnnulla}>Annulla</button>
          </>
        )}
      </div>
    </Modale>
  );
}
