# Lancio dell'app (insegnanti di Yoga Tribù e del Pozzo)

Stato al 4 novembre 2026. Si lancia solo agli insegnanti: gli allievi non possono ancora creare un account (lo blocca il database).

## Controllo fatto (audit)

| Area | Esito |
|---|---|
| Chiavi e segreti nel codice | Nessuno. La chiave pubblica sta solo in `app/.env.local` (non è nel repository). Nessuna chiave riservata (`service_role`) nell'app. |
| Dipendenze | `npm audit`: 0 problemi (tolto `react-router-dom`, che non si usava). |
| Codice | Nessun `eval`, nessun HTML inserito da testi scritti dagli utenti. L'unico `dangerouslySetInnerHTML` disegna le icone fisse. |
| Regole del database | 30 tabelle, tutte con regole di accesso; chi non è entrato non legge nulla. Migrazione 0016 chiude anche le funzioni. |
| Chi può entrare | Solo email in Impostazioni (insegnanti) o in `accessi_extra`. Il database rifiuta le altre. Indirizzi `.invalid` (usati dai controlli) esclusi dal servizio di accesso. |
| Cosa vede ogni insegnante | Solo i suoi allievi: lo decide il database (migrazione 0015), non solo le schermate. |
| Versione pubblicata | La galleria con dati finti non è più nel pacchetto. Manifest e icone ci sono, il service worker non salva dati degli utenti. |
| Intestazioni | Niente indicizzazione, niente incorniciamento, HTTPS forzato, niente fotocamera/microfono/posizione. |
| Telefono | Controllato a 375 px su tutte le schermate dei ruoli: niente scorrimenti laterali né schede attaccate. |

## Limiti noti (accettati o da decidere)

- **Elenco email:** la schermata di accesso dice "Questa email non è abilitata": chi prova può scoprire quali email sono di insegnanti. Rischio basso, utile all'insegnante che sbaglia indirizzo.
- **Dispositivo perso:** l'accesso resta aperto sul dispositivo. La scadenza automatica delle sessioni è solo nei piani a pagamento di Supabase. Chi perde il telefono lo dice subito e si toglie l'insegnante dall'elenco.
- **Copie di sicurezza:** il piano gratuito di Supabase non fa copie automatiche. Prima di inserire dati veri serve il piano Pro (copie giornaliere), oppure un'esportazione settimanale.
- **Bozze dei volantini:** restano nel browser di chi le salva.
- **Colore verde oliva su bianco per i testi piccoli:** sotto il contrasto consigliato per l'accessibilità. È il colore di marca, non si cambia senza chiedere.
- **Privacy:** prima di inserire dati di salute (note, Salute Femminile) servono: informativa, accordi con chi tratta i dati (Supabase, Resend, Vercel) e un impegno di riservatezza firmato dagli insegnanti. Va visto con chi segue la privacy.
- **Percorsi di Sara:** non seguono i pacchetti. Da sistemare con lei appena dà un parere.

## Cosa fa chi gestisce (in ordine)

1. Supabase, SQL Editor: incollare ed eseguire `app/supabase/da-incollare/1k-responsabili-regali-contatti.sql`, poi `2k-controlli-g-h-i-j.sql`, poi `3-controllo-sicurezza.sql`.
2. Supabase, Authentication: Site URL `https://app.yogatribu.it`; modelli email "Confirm signup" e "Magic Link" con `{{ .Token }}`; durata del codice 600 secondi; accessi solo con email; "Allow new users to sign up" acceso.
3. Impostazioni dell'app: email vera di ogni insegnante e interruttore "Responsabile" per Glenda e Mattia.
4. Vercel: nuovo progetto, cartella `app`, variabili `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. Ramo di produzione `lavoro/app-prototipo` finché non si decide altro (il ramo `main` pubblica il sito).
5. Aruba: record CNAME `app` verso l'indirizzo che dà Vercel.
6. Prova con un insegnante: accesso da computer e da telefono, "Aggiungi a schermata Home".
7. Copie di sicurezza (piano Pro) prima dei dati veri.
