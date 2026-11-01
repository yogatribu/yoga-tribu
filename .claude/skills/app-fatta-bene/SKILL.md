---
name: app-fatta-bene
description: Guida e checklist per progettare, costruire e gestire bene l'app di prenotazioni e crediti di Yoga Tribù e del Pozzo dell'Eternità (web app installabile, due studi, allievi, insegnanti, pagamenti, notifiche). Usala quando si pianifica una funzione nuova, si rivede il prototipo, si sceglie un servizio, si prepara un lancio o si vuole sapere "cosa ci stiamo dimenticando". Non serve per modifiche di grafica minime sul sito.
---

# App fatta bene

Il titolare non ha mai fatto un'app. Il lavoro finora è stato un prototipo cliccabile (`src/pages/app-demo.astro`) costruito per tentativi. Questa skill serve a passare da "prove" a "prodotto", senza dimenticare le parti che non si vedono ma fanno la differenza: regole, sicurezza, privacy, soldi, errori, assistenza, manutenzione.

Parla in italiano semplice, senza gergo. Niente trattini lunghi. Telefono dello studio: 328 767 5966. Non inventare mai regole, prezzi, testi legali o dati: chiedi al titolare e scrivi la risposta in `riferimenti/regole-di-business.md`.

## Come lavorare (ordine che non si salta)

0. **Quadro generale**: questa skill + `riferimenti/design-e-componenti.md` (sistema di design) + `riferimenti/architettura-codice.md` (come è fatto il codice). Il prototipo `src/pages/app-demo.astro` è la specifica visiva, non la base del codice vero.
1. **Regole di business scritte** (file in `riferimenti/regole-di-business.md`). Se una funzione tocca soldi, crediti, orari, disdette o dati personali e la regola non è lì, prima si chiede e si scrive, poi si costruisce.
2. **Flussi** di ogni ruolo (allievo, insegnante, amministrazione, titolare): chi fa cosa, cosa vede, cosa succede se qualcosa va storto.
3. **Sistema di design** (token, componenti, galleria; vedi `riferimenti/design-e-componenti.md`) e regole di testo: un solo modo per ogni cosa.
4. **Dati e permessi** (chi può leggere e scrivere cosa, per studio).
4a. **Tutto modificabile dall'app** (vedi `riferimenti/modificabile-da-app.md`): ogni dato che può cambiare si cambia dall'app, dai responsabili, senza codice. Prima di usare un dato fisso in una funzione nuova, segnalo lì e prevedi dove si cambia.
4c. **Planner editoriale** (vedi `riferimenti/planner-editoriale.md`): cosa si pubblica e quando, stati bloccati, priorità, conferme di Andrea e Glenda.
4b. **Architettura e decisioni tecniche** (vedi `riferimenti/architettura-codice.md`): stack, cartelle, strati, tabelle, ambienti. Si scrivono come decisioni firmate dal titolare prima di costruire.
5. **Costruzione a fette**: una funzione intera alla volta, dal dato alla schermata, con test sulle regole.
6. **Prova con persone vere** (pochi allievi, un insegnante) prima del lancio.
7. **Lancio graduale**, monitoraggio, assistenza, manutenzione.

Prima di toccare il codice di una funzione nuova, rispondi per iscritto a: chi la usa, che problema risolve, come sapremo che funziona, cosa succede quando fallisce, cosa succede ai dati personali.

## Le aree da coprire (checklist)

### 1. Prodotto
- Ruoli e permessi: allievo, insegnante, amministrazione (Glenda, Mattia), titolare/gestione (Andrea).
- Cosa entra nella prima versione e cosa aspetta. Una cosa alla volta, con una definizione di "finita".
- Misure di successo semplici: allievi attivi, prenotazioni a settimana, lezioni piene, disdette last minute, tempo di assistenza.
- Migrazione da Bookyway: elenco allievi, crediti residui e scadenze, storico, cosa succede ai pacchetti in corso, periodo in cui girano in parallelo, data di passaggio, comunicazione agli allievi.

### 2. Regole di business (le più importanti)
Vedi `riferimenti/regole-di-business.md`. Se mancano: scadenza e congelamento dei pacchetti, no-show, lista d'attesa (promozione automatica? tempo per confermare?), disdetta tardiva, crediti regalo e omaggi, prova gratuita (una sola per persona), rimborsi, minorenni (Teen Yoga), famiglie, sospensione per infortunio, prezzi eventi e private, eventi condivisi tra i due studi.

### 3. Soldi e fisco
- Prima versione: si paga solo in studio (contanti o POS), l'app registra "da incassare" e "incassato". Nessun pagamento online. Se un giorno si aggiunge, con Stripe (l'app non vede mai i dati della carta).
- Ricevute e fatture: cosa serve davvero per due realtà con partita IVA diverse. Chiedere al commercialista prima di costruire.
- Rimborsi, pagamenti falliti, doppio addebito (codice unico per ogni pagamento), contestazioni.
- Commissioni dei servizi e chi le sostiene.

### 4. Privacy e legale
- Titolare del trattamento: ogni studio per i propri allievi. Contratti con i fornitori (Supabase, Stripe, email) e server in UE.
- Dati sulla salute (note su infortuni e gravidanza): consenso esplicito, accesso minimo, cancellazione.
- Informativa, termini, cookie policy rivisti da chi segue la privacy. Diritto di accesso, correzione e cancellazione dell'account.
- Minorenni: consenso di chi ha la responsabilità.
- Cookie e statistiche: nell'area loggata niente pixel pubblicitari né registrazione delle sessioni. Statistiche senza cookie. Il sito pubblico ha già un banner (`docs/consenso-cookie.md`).
- Foto di persone, font e immagini: diritti d'uso. Il font Optima del Pozzo è "di prova": verificare la licenza.
- Eventuali tesseramenti, assicurazione, liberatorie: chiedere.

### 5. Sicurezza
- Accesso con codice via email (scadenza, limite di tentativi), Apple e Google. Nessuna password da gestire.
- Regole dei dati nel database (non solo nell'interfaccia): ogni riga ha lo studio; ognuno vede solo il suo. Eventi condivisi: all'altro studio solo i numeri, non nomi né contatti.
- Test automatici per le regole di accesso, soprattutto tra i due studi.
- Segreti e chiavi fuori dal codice, account dei servizi intestati al titolare, autenticazione a due fattori sugli account di amministrazione.
- Protezione dagli abusi: limiti di richieste, protezione dai bot, registro delle azioni (chi ha fatto cosa).
- Aggiornamenti delle librerie, controllo delle vulnerabilità.

### 6. Affidabilità (ogni errore costa soldi)
- La lezione non dipende dall'app: elenco della lezione salvato sul telefono dell'insegnante, copia automatica per email un'ora prima, regola "nel dubbio chi si è presentato entra".
- Operazioni sui crediti tutte insieme o per niente (transazioni), codici unici per i pagamenti, registro di ogni movimento di credito.
- Due ambienti (prova e vero), aggiornamenti solo in orari morti, ritorno alla versione precedente in un clic, backup con prova di ripristino.
- Controllo che l'app risponda ogni minuto, registrazione degli errori senza dati personali, avviso immediato a chi è responsabile.
- Piano scritto per i guasti: chi avvisare, cosa dire agli allievi, come sistemare i crediti dopo. Una pagina, con numeri di emergenza.
- Fuso orario Europe/Rome e ora legale: ogni orario salvato in modo univoco.

### 7. Notifiche
- Email (conferme, promemoria, ricevute) sempre; notifiche push solo come aggiunta (su iPhone funzionano solo con l'app sulla schermata Home e il permesso dato).
- Non si può aprire le impostazioni del telefono da una web app: spiegare i passi, riconoscere iPhone o Android, controllare di nuovo il permesso.
- Avvisi che non si possono spegnere (lezione annullata) e avvisi facoltativi. Orari di silenzio. Nessun messaggio automatico su WhatsApp (costo e account a pagamento).
- Email che arrivano davvero: dominio autenticato (SPF, DKIM, DMARC), mittente riconoscibile.

### 8. Design e testi
Dettagli completi (token, componenti, schemi, mappa schermate, accessibilità, galleria) in `riferimenti/design-e-componenti.md`.
- Un solo modo per ogni cosa. Pulsante pieno una volta per schermata, azioni secondarie bordate, azioni che cancellano in rosso bordato accanto alla scelta sicura. Chip solo per scegliere o filtrare. Indietro sempre con lo stesso segno.
- Parole fisse: "Prenota" (liste) e "Prenota la lezione" (scheda); "Scrivici su WhatsApp"; "Ho capito" per chiudere un avviso; "Annulla"; "Disdici la lezione"; "Salva".
- Niente frasi di slogan sopra le pagine, niente trattini come puntini negli elenchi.
- Stati di ogni schermata: caricamento, vuoto, errore, senza rete. Testi degli errori: cosa è successo e cosa fare.
- Telefono: solo l'essenziale. Funzioni macchinose (ciclo editoriale, post e caroselli, ricorrenze) solo su computer.
- Accessibilità: testo grande, contrasto, aree di tocco di almeno 44 px, lettura con screen reader, app assistita per chi non è pratico.
- Un file con i valori (colori, font, distanze, raggi) per studio. Nessun colore scritto a mano nelle schermate.

### 9. Tecnica
Dettagli completi (strati, cartelle, tabelle, test, ambienti, documentazione, passaggio dal prototipo) in `riferimenti/architettura-codice.md`.
- Web app installabile (PWA): niente store per ora. Se un giorno serviranno gli store, si può impacchettare la stessa app.
- Una sola app e un solo database per i due studi, con tema e dati separati. Servizi consigliati e costi contenuti (Supabase UE, Vercel o Cloudflare, Resend, Stripe).
- Il prototipo è un file solo con dati finti. La versione vera si divide in moduli, ha il database vero e test.
- Funzionamento senza rete per l'elenco delle lezioni e le prenotazioni già fatte.
- Prestazioni: schermate leggere, immagini ottimizzate, apertura rapida su un telefono vecchio.
- Documentazione del progetto: come si avvia, come si pubblica, dove sono gli account, cosa fare se non ci sono io.

### 10. Qualità
- Test automatici per le regole che toccano soldi e crediti: finestra di disdetta di 2 ore, restituzione dei crediti, lista d'attesa, posti condivisi tra studi, fusi orari.
- Test dei percorsi principali (prenota, disdici, acquista, lista d'attesa) con un browser automatico.
- Prova con persone vere, anche non pratiche: osservarle senza aiutarle.
- Lista di controllo a ogni pubblicazione. Segnalazioni di errore dall'app (pulsante aiuto) in un posto solo.

### 11. Lancio e gestione
- Pilota con pochi allievi e un insegnante, poi apertura a gruppi.
- Formazione degli insegnanti, messaggio agli allievi su come installare l'app (video o passi con schermate), una persona in studio per aiutare chi non ce la fa.
- Assistenza: dove arrivano le domande, chi risponde, in quanto tempo.
- Aggiornamenti regolari, registro delle modifiche, decisioni scritte (`riferimenti/regole-di-business.md`).
- Chi se ne occupa dopo il lancio e chi lo sostituisce: documentazione e accessi.
- Costi mensili e annuali chiari, con un piccolo budget per gli imprevisti.

## Come usare questa skill

- **Prima di una funzione nuova**: passa dalle aree sopra, segna cosa è già deciso, chiedi le decisioni che mancano (una domanda alla volta, con una proposta tua), scrivi le risposte in `riferimenti/regole-di-business.md`, poi costruisci.
- **Rivedere il prototipo**: fai un controllo per area e scrivi un elenco di cosa manca, in ordine di rischio (soldi e dati prima della grafica).
- **Prima del lancio**: percorri tutta la lista e non partire finché soldi, privacy, sicurezza e piano guasti non sono chiusi.
- **Dopo una modifica**: aggiorna le regole se sono cambiate, e controlla coerenza di pulsanti e parole con la sezione "Design e testi".

## Prompt da incollare per partire

> Agisci come product manager e responsabile tecnico dell'app di prenotazioni di Yoga Tribù e del Pozzo dell'Eternità. Io non ho mai fatto un'app, quindi spiegami tutto in italiano semplice. Usa la skill `app-fatta-bene`. Per prima cosa leggi `riferimenti/regole-di-business.md`, il prototipo `src/pages/app-demo.astro` e `src/config/studi.ts`. Poi: 1) elenca le decisioni di business che mancano, in ordine di rischio, con una proposta per ciascuna; 2) elenca cosa non stiamo considerando in sicurezza, privacy, soldi, errori, assistenza e migrazione da Bookyway; 3) proponi un piano a fette con costi mensili e tempi realistici. Non scrivere codice finché non ho risposto alle domande aperte.
