// Due stati di base che ogni schermata deve avere: sto caricando, non sono riuscito a caricare.
// Caricamento: scheletri grigi al posto della scritta, e solo se ci mette più di un quarto di secondo (le linee guida Apple: il caricamento non deve farsi notare).
// Errore: dice cosa è successo e dà un pulsante per riprovare, mai un vicolo cieco.

export function Caricamento({ testo = 'Carico…' }: { testo?: string }) {
  return (
    <div className="sk-w sk-attesa" role="status" aria-live="polite" aria-busy="true">
      <span className="vh">{testo}</span>
      <i className="sk sk-t"></i>
      <i className="sk sk-c"></i>
      <i className="sk sk-r"></i>
      <i className="sk sk-r"></i>
    </div>
  );
}

/** "Riprova" rinnova i dati della schermata (se l'app ascolta l'evento "rinnova-dati"), altrimenti ricarica la pagina. */
export function ErroreCaricamento({ testo }: { testo: string }) {
  const riprova = () => {
    const e = new Event('rinnova-dati', { cancelable: true });
    if (window.dispatchEvent(e)) window.location.reload();
  };
  return (
    <div className="stato-errore" role="alert">
      <p className="muted">{testo} Controlla la connessione e riprova.</p>
      <button type="button" className="btn sm" onClick={riprova}>Riprova</button>
    </div>
  );
}
