# Controllo prima del lancio · 1 novembre 2026

Domanda: dove può perdere soldi, dati, fiducia o clienti Yoga Tribù prima che l'app sia davvero pronta? Verificato sul codice e sul sito com'è oggi, non su quello che si ricordava.

## Stato dopo le correzioni (1 novembre, sera)

Ogni voce con la prova di come è stata verificata. Il lavoro è salvato nel ramo locale `lavoro/app-prototipo` (non spinto su GitHub, non pubblicato).

| # | Problema | Stato | Verifica |
|---|---|---|---|
| 1 | Lavoro solo su questo Mac | Salvato in un commit locale. **Manca il push**, perché da qui non so se il repository GitHub è privato. `.claude/skills` non è più ignorato | `git log`, `git status` |
| 2 | Testi eseguiti come codice | Corretto in due livelli: `<` e `>` diventano `‹` `›` appena si scrive; in più ogni HTML mostrato perde script, attributi `on*`, `javascript:` e iframe con `srcdoc` | Stesse prove di prima: contatore a 0 (con scrittura vera e con valore messo di nascosto, `onerror` rimosso) |
| 3 | Nota di salute senza consenso | Corretto: la nota resta una bozza fino al salvataggio con il consenso, e uscendo dalla pagina la bozza si cancella | Senza consenso lo studio non la vede; con consenso sì; bozza vuota dopo il rientro |
| 4a | Crediti | Corretto: un'unica funzione `muoviCrediti` per tutti i movimenti, ogni riga registra il saldo e non si può modificare | Registro "Uso dei crediti" con gli acquisti, le restituzioni e le prenotazioni |
| 4b | Lista d'attesa | Corretto: per entrare serve un credito; quando si libera un posto entra chi aspetta, solo se ha un credito (o illimitati); senza credito resta in lista e riceve un avviso | A zero crediti bloccata; "Si libera un posto" senza crediti: avviso; dopo +1 credito: prenotata dalla lista, credito scalato, registro aggiornato. **Regola da confermare** |
| 4c | Ora di Roma | Corretto: `when()` calcola sempre l'istante a Roma, con ora legale | Prova in 4 fusi (Roma, Tokyo, New York, Auckland) e su 2 cambi dell'ora legale: tutti giusti |
| 4d | Prenotare per posizione | Corretto: il pulsante porta anche la lezione attesa; se non corrisponde l'app dice "L'orario è cambiato" e non prenota. In più, non si prenota una lezione già iniziata | Prova con chiave manomessa |
| 5 | Registro dei consensi senza limite | Corretto: 30 richieste ogni 10 minuti per indirizzo (hash giornaliero, IP mai nel registro), poi 429. Se il contatore non risponde non si blocca nessuno | Stessa prova di prima: 5.000 richieste, 30 accettate, 4.970 bloccate. 10 test dell'API (4 nuovi) e 31 test del sito passano. **Da verificare ancora: che Redis sia collegato su Vercel** |
| 6 | Rapporto per l'AI | Corretto: fasce al posto dei numeri esatti; sotto le 30 persone niente riga per persona, solo conteggi; avviso nella finestra | Rapporto con 16 persone: tabella di conteggi, nessun P12 |
| 7 | Importazione e messaggi | Corretto: l'importazione avvisa, e scrivere a un contatto importato mostra l'avviso sul consenso. **Resta da decidere** WhatsApp (API e consenso) | Modale e compositore |
| 8 | Telefono ed email | Corretto: telefono con soli numeri e separatori, da 9 a 15 cifre; email con controllo di forma, in Nuova persona e Modifica dati | "ciao 1a2b…" e 19 cifre rifiutati; "non-una-email" rifiutata; "+39 347 555 0100" accettato |
| 9 | Accessibilità | **Non toccato**: il contrasto dei colori di marca va deciso da Andrea | |
| 10 | Dipendenze | `npm audit fix` senza rotture: da 16 a 7 vulnerabilità. Restano quelle che richiedono Astro 7 (cambio di versione maggiore): non raggiungibili in produzione perché il sito è statico | Build e 31 test passano |
| 10b | Carattere New York | **Non toccato**: da verificare la licenza e scegliere un'alternativa | |
| 11 | Pagina del prototipo | Corretto: in produzione `/app-demo/` reindirizza alla home, anche se il file arriva su `main`. Per provarla in locale basta `astro dev`, per un build di prova `ABILITA_APP_DEMO=1 astro build` | Build senza flag: 369 byte, nessuna email; con flag: pagina intera |

## Cosa esiste davvero

1. **Il sito pubblico** (Astro statico, su Vercel): pagine fisse, nessun modulo, nessun pagamento. L'unico pezzo con un server è `api/consent.js` (registro dei consensi dei cookie).
2. **L'app di prenotazioni** è `src/pages/app-demo.astro`: un prototipo cliccabile di quasi 4.000 righe, con dati finti. Non ha server, database, login vero né pagamenti. Tutto sta in un oggetto JavaScript del browser e si azzera a ogni ricarica. Non è online: `https://www.yogatribu.it/app-demo/` risponde 404.

Quindi la domanda "l'app è pronta per clienti e pagamenti veri?" ha una risposta: no, perché l'app vera non è ancora stata costruita. Il prototipo è una specifica molto dettagliata, non un'app quasi finita.

## Problemi, in ordine di gravità

### 1. Il lavoro di due settimane esiste solo su questo Mac
- **Prova:** `git status -sb` mostra `main...origin/main` allineati all'ultimo commit del 18 ottobre; 31 file modificati o nuovi non sono nel repository, compreso `src/pages/app-demo.astro` (524 KB). `git check-ignore -v .claude/skills` risponde `.gitignore:22:.claude/`: anche le regole di business, le decisioni e la skill dell'app non sono mai state salvate altrove.
- **Rischio:** un guasto, un furto, un errore, e si perdono settimane di decisioni.
- **Cosa fare:** salvare tutto in un ramo non pubblicato (vedi la domanda), e togliere `.claude/skills/app-fatta-bene` dall'elenco ignorato o copiarlo in `docs/`.

### 2. Codice che esegue HTML scritto da altri (XSS) nel prototipo
- **Prova 1:** nel form "Nuovo contatto" ho scritto come nome `<img src=x onerror="window.__xss=...">`. Dopo "Salva" la pagina dello studio ha eseguito il codice (contatore a 1).
- **Prova 2, da persona a studio:** ho scritto la stessa cosa nelle "Note per l'insegnante" dell'allievo. Aprendo la scheda nello studio, il codice è stato eseguito (contatore a 10).
- **Perché conta:** quando i dati saranno veri, un cliente o un contatto con un nome malevolo potrebbe far girare codice nel browser di chi amministra, e leggere schede, note di salute e crediti.
- **Cosa fare:** nell'app vera ogni testo scritto da qualcuno va mostrato come testo, mai come HTML (un framework che lo fa di default, più un'intestazione CSP). Regola da scrivere subito per chi costruisce.

### 3. Una nota di salute arriva allo studio anche se il consenso è stato rifiutato
- **Prova:** in Profilo, "Note per l'insegnante", ho scritto una nota senza spuntare il consenso. L'app ha risposto "Per salvare serve il tuo consenso", ma la scheda dell'allievo nello studio mostrava già la nota (`notaVisibile: true`).
- **Perché conta:** sono dati sulla salute, categoria speciale. Nel prototipo il testo finisce nello stato mentre si scrive, prima del controllo del consenso.
- **Cosa fare:** bozza e dato salvato devono essere cose diverse. Nell'app vera il server rifiuta il salvataggio senza un consenso registrato (data, versione del testo).

### 4. Regole scritte ma non realizzate
- **Lista d'attesa:** il prototipo dice "Lista d'attesa automatica", ma nel codice `state.attesa` viene solo riempita e svuotata: nessuno viene promosso quando si libera un posto, e nessun credito scalato. Nessuna regola per chi è in lista con zero crediti.
- **Disdetta a 2 ore:** calcolata con l'orologio del dispositivo (`new Date()`); 0 occorrenze di `Europe/Rome` o di gestione dei fusi, 10 punti dove le date sono lette nell'ora locale del telefono. Chi cambia ora al telefono o è all'estero vede e decide cose diverse.
- **Crediti:** sono un numero (`state.crediti`) modificato in una decina di punti (`++`, `--`, `+=`), senza registro dei movimenti che non si possa riscrivere.
- **Prenotazione per posizione:** il pulsante usa la posizione nell'elenco (`data-book="2"`), non l'identificativo della lezione: se l'orario cambia mentre la persona ha la schermata aperta, prenota un'altra lezione. Verificato solo leggendo `book()` (`slotsFor(d)[i]`): non l'ho potuto provare, perché nel prototipo l'orario cambia solo se lo cambia lo studio.
- **Cosa fare:** nell'app vera, decisioni sul server con ora di Roma, posti e crediti dentro una transazione con blocco, identificativi, chiave contro il doppio invio, test di concorrenza.

### 5. Registro dei consensi dei cookie: nessun limite di richieste, e non è verificato che salvi davvero
- **Prova:** `node scratchpad/abuso.mjs` (prova locale con un finto database) manda 5.000 richieste con `Origin: https://www.yogatribu.it` falso: 5.000 su 5.000 accettate e 5.000 scritture. L'Origin non è un'autenticazione, lo scrive chi vuole.
- **Perché conta:** chiunque può riempire il registro (che serve come prova) e consumare il piano gratuito del database.
- **Da verificare:** `docs/consenso-cookie.md` dice che Redis va collegato a mano; senza, le scelte vanno solo nei log di Vercel, che durano poco. Non posso saperlo da qui.
- **Cosa fare:** limite di richieste per indirizzo, controllo su Vercel che le chiavi `KV_REST_API_*` esistano, una scelta di prova e verifica nel database.

### 6. Il rapporto "per l'AI" è pseudonimo, non anonimo
- **Prova:** nel rapporto la riga `P12 | Regolare | 60 e più | 4,3 mesi | illimitati | Passaparola` è una sola persona in uno studio di 16: chi lo studio lo conosce la riconosce.
- **Perché conta:** mandarlo a un'AI esterna è una comunicazione di dati personali a un fornitore. Serve la base giuridica e i patti con chi tratta i dati.
- **Cosa fare:** per i gruppi piccoli solo numeri aggregati, oppure far approvare l'uso a chi segue la privacy e scegliere un servizio con accordo di trattamento dei dati.

### 7. Importare contatti e scrivere loro
- L'importazione da elenco (per esempio Bookyway) crea contatti senza registrare da dove vengono e su quale base si scrive loro. Scrivere promozioni a chi non l'ha chiesto, o passare a messaggi automatici su WhatsApp, richiede consenso e l'API ufficiale (WhatsApp Business). Decisione ancora aperta.

### 8. Dati accettati senza controllo
- **Prova:** in "Modifica dati" ho salvato come telefono `ciao 1a2b3c4d5e6f7g8h9` e come email `non-una-email`: entrambi accettati. La regola è "almeno 9 cifre, qualsiasi altro carattere" (`telOk`).
- **Cosa fare:** controllo sul server e numeri in formato internazionale (E.164). Il controllo dei doppioni nell'importazione già confronta le ultime 9 cifre: +39 347…, 0039 347… e 347-… risultano lo stesso numero.

### 9. Accessibilità
- **Contrasto:** bianco su verde oliva dei pulsanti 2,91:1; testo verde sul fondo 2,68:1; grigio chiaro 2,56:1. La soglia di riferimento è 4,5:1 (3:1 per testo grande). Il colore di marca non si cambia senza una decisione di Andrea.
- **Tocco:** i giorni del calendario sono larghi 35 px: sopra il minimo di WCAG 2.2 AA (24 px) ma sotto i 44 px consigliati da Apple. Non è un errore di conformità.
- **Cose a posto:** nessuno scorrimento orizzontale a 375 px, testo non sotto 12 px, struttura leggibile.

### 10. Sito pubblico: poco rischio, con qualche pulizia
- **Bene:** HSTS attivo, nessun modulo, Google Analytics, Clarity e mappe bloccati fino al consenso, `/.env` 404, tutti e 6 i test del registro dei consensi passano.
- **Dipendenze:** `npm audit` segnala 16 vulnerabilità (1 critica: Astro `X-Forwarded-Host`). Il sito è statico, senza adattatore server (`astro.config.mjs`), quindi la critica non è raggiungibile in produzione. Restano un rischio per il computer e per il deploy. Si sistema con un aggiornamento di Astro in un ramo a parte.
- **Font:** `public/fonts/NewYork.woff2` è pubblicato. New York è un carattere di Apple concesso per le piattaforme Apple: da verificare la licenza o sostituire con un carattere con licenza web. Resta aperta anche la licenza di Optima.

### 11. Il prototipo, se mai pubblicato
- La pagina contiene le email del personale (`andrea@`, `glenda@`, `victor@yogatribu.it`) e tutte le regole interne. Ha `noindex` ed è fuori dalla mappa del sito, ma non sarebbe protetta. Oggi non è online perché non è stata pubblicata: è importante non pubblicarla in questo stato.

## Cosa non ho potuto verificare
- Pagamenti reali e concorrenza sul server: non esistono. Non ho potuto provare "due persone sull'ultimo posto" perché non c'è un server dove succeda.
- Se Redis è collegato su Vercel e se l'azione notturna di GitHub gira.
- Picchi di traffico dell'app: non c'è ancora. Il sito è statico e regge senza problemi; l'unico punto dinamico è `/api/consent`.

## Prima di dire "pronta", servono almeno
1. Server e database con regole di accesso per riga, login con codice via email, ruoli controllati dal server.
2. Tutte le regole (posti, crediti, disdetta, lista d'attesa) sul server, con ora di Roma e transazioni.
3. Testo mostrato sempre come testo, intestazione CSP, limiti di richieste, registro delle azioni.
4. Consensi registrati (cookie, privacy, salute, foto) con data e versione, e testi approvati da chi segue la privacy.
5. Accordi di trattamento dei dati con ogni servizio che tocca dati dei clienti, copie di sicurezza, conservazione e cancellazione decise.
6. Test di concorrenza e prova generale con persone vere.
7. Decisioni aperte: WhatsApp (API e consenso), minorenni, licenze dei caratteri, contrasto dei colori.
