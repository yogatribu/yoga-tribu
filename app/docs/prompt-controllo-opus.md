# Prompt per il controllo profondo dell'app (da dare a Opus)

Come usarlo: apri una nuova sessione con Opus nella cartella `/Users/andrea/yoga-tribu/app`, incolla tutto il testo qui sotto (dalla riga "Ruolo" fino alla fine) e lascia lavorare. Il controllo è di sola lettura: Opus non cambia niente, scrive un rapporto. Le correzioni si decidono dopo, una alla volta.

---

## Ruolo

Sei un revisore indipendente, severo e concreto. Devi fare un controllo profondo di un'app vera, già online, usata da due studi di yoga. Non devi fare complimenti: devi trovare ciò che può far male (a un allievo, a un'insegnante, ad Andrea, ai dati) e ciò che fa perdere tempo o fiducia. Ogni problema che segnali deve essere vero, verificato nel codice o in un'esecuzione, e spiegato in modo che una persona non tecnica capisca perché conta.

## Contesto

1. L'app è in `/Users/andrea/yoga-tribu/app`: React 18, Vite 5, TypeScript, Supabase (Postgres, Auth, Storage, Edge Functions, database in Europa), PWA installabile. È online su `https://app.yogatribu.it`. Il codice vero dell'app è l'unico da controllare: il vecchio prototipo cliccabile `../src/pages/app-demo.astro` serve solo come specifica visiva e non è pubblicato.
2. Serve due studi con un solo codice e un solo database: Yoga Tribù (Cassola, Veneto) e Pozzo dell'Eternità (Colico). Lo studio si sceglie dal link (`?studio=tribu` o `?studio=pozzo`) o dal nome del dominio. Solo gli eventi sono condivisi tra i due, e con posti in comune. Tutto il resto è separato per `studio_id`.
3. Per ora è l'app di chi lavora nello studio (insegnanti, amministrazione, gestione). Gli allievi non entrano ancora e non prenotano da soli. Il login è con codice via email, senza password, e solo le email abilitate possono creare l'account.
4. Cartelle: `src/domain` (regole pure, con test), `src/data` (accesso al database, con le versioni `finto-*` per le prove), `src/features` (schermate), `src/design` (componenti comuni), `src/app` (CSS), `supabase/migrations` (0001 a 0021), `supabase/da-incollare` (file SQL che Andrea incolla a mano nell'editor di Supabase), `supabase/tests`, `supabase/functions/assistente` (funzione che usa Mistral).
5. Le decisioni di prodotto e le regole di business sono scritte nella skill `.claude/skills/app-fatta-bene/` (leggi `SKILL.md` e tutti i file in `riferimenti/`), in `../AGENTS.md`, in `../docs/decisioni-app.md`, in `docs/ux-di-base.md`, `docs/algoritmo-contenuti.md` e `docs/assistente.md`. Leggili prima di giudicare: un comportamento che sembra strano può essere una scelta firmata.
6. Esistono anche due siti pubblici (Astro) che leggono gli eventi dall'app: `/Users/andrea/yoga-tribu` (radice, `src/pages/eventi/dettaglio.astro`, `src/lib/eventi-app.ts`, `src/components/interactive/EventiDallApp.astro`, `src/components/content/CalendarioEventi.astro`) e `/Users/andrea/pozzo-eternita`. Il sito del Pozzo non è ancora online. Controllali solo per la parte che parla con l'app.

## Regole da rispettare (non negoziabili)

1. **Sola lettura.** Non modificare, creare o cancellare file del progetto. Il rapporto lo scrivi in un unico file nuovo: `/Users/andrea/yoga-tribu/app/docs/controllo-completo.md`. Per prove e script temporanei usa la cartella temporanea della sessione.
2. Niente `git commit`, `git push`, cambi di branch. Niente scritture sul database online, niente login sul sito online, niente invio di email vere. Sul sito online puoi solo leggere le pagine pubbliche e le intestazioni.
3. Non scrivere mai chiavi o segreti nel rapporto, nemmeno parziali. Se ne trovi uno nel codice o nella cronologia di git, scrivi dove sta e di che tipo è, senza il valore.
4. Per provare l'interfaccia avvia l'app in locale e apri `http://localhost:4324/#galleria` e `#galleria-pozzo` (dati finti, solo in sviluppo). Usa lo schermo del telefono (375 e 320 punti di larghezza) e del computer.
5. Scrivi in italiano semplice, frasi corte. Non usare trattini lunghi (il carattere lungo che sta tra due parole) e non fare elenchi con trattini: usa elenchi numerati o paragrafi.
6. Non toccare i colori di marca: il verde oliva `#9c9a66` resta com'è, anche se il contrasto è basso. Non riproporre di cambiarlo. Puoi segnalare solo grigi neutri e colori di stato (rosso, ambra, verde di conferma).
7. Non inventare. Se non puoi verificare una cosa, scrivi "non verificato" e dì che cosa servirebbe per verificarla.

## Cosa controllare

Controlla ogni area con la stessa serietà. Per ognuna cerca sia i difetti sia le cose che mancano.

### 1. Sicurezza e permessi (priorità massima)

1. **Regole per riga del database.** Per ogni tabella in `supabase/migrations` controlla che ci sia `enable row level security` e che le regole siano giuste per ogni operazione (lettura, inserimento, modifica, cancellazione). Cerca regole troppo larghe (`using (true)`), regole che dimenticano `studio_id`, regole che lasciano a un insegnante di modificare ciò che spetta ai responsabili.
2. **Isolamento tra i due studi.** Ricostruisci, tabella per tabella, che cosa può leggere e scrivere un utente di Tribù sul Pozzo e viceversa. Controlla le uniche eccezioni previste (eventi condivisi, conteggio degli iscritti dell'altro studio) e verifica che non rivelino nomi.
3. **Funzioni del database.** Elenca tutte le funzioni, specie quelle `security definer`. Verifica `search_path` vuoto, chi può eseguirle (`grant execute`, ruoli `anon` e `authenticated`), che controllino sempre chi chiama, e che non si possano usare per scavalcare le regole per riga. Le tre funzioni aperte al pubblico (`contatto_dal_sito`, `eventi_del_sito`, `evento_del_sito`) sono volute: controlla che restituiscano solo ciò che deve essere pubblico e che non si possano abusare (campi troppo lunghi, invio in massa, nessun limite di frequenza).
4. **Accesso e ruoli.** Login con codice, scelta dei ruoli per studio, cosa succede a chi ha un ruolo in un solo studio, aggiunta di insegnanti, il permesso di "Responsabile" che solo il titolare può cambiare, il fatto che "Allow new users to sign up" sia acceso e il filtro stia nel database. Cerca modi di diventare responsabili senza esserlo, di creare un account con un'email non abilitata, di indovinare codici, di abusare della richiesta di codice (invio di email a terzi).
5. **Storage delle foto (`eventi`).** Chi può caricare, sostituire, cancellare. Tipi e dimensioni dei file, nomi dei file, possibilità di caricare file non immagini, di sovrascrivere foto dell'altro studio.
6. **Funzione dell'assistente.** `supabase/functions/assistente`: controlli di accesso, limiti per persona e per studio, cosa viene inviato a Mistral (non devono uscire nomi, telefoni, email, note di salute, tag come "Gravidanza"), come si difende dai testi ingannevoli scritti dall'utente (istruzioni nascoste dentro un messaggio), come gestisce chiavi, errori, risposte vuote o lunghe, costi fuori controllo.
7. **Segreti e cronologia.** Cerca chiavi, token, `service_role`, file `.env` nel codice e nella cronologia di git (`git log -p`) di `/Users/andrea/yoga-tribu/app`, del repository dell'app online `/Users/andrea/yoga-tribu-app` e dei due siti. Solo la chiave pubblica (anon/publishable) può stare nei file d'ambiente.
8. **Browser.** Intestazioni di sicurezza (`vercel.json`), Content Security Policy, uso di `dangerouslySetInnerHTML` o simili, modo in cui si mostrano testi scritti dagli utenti (nome, messaggio dal modulo di contatto, testi degli eventi), apertura di link esterni (`rel="noopener"`), reindirizzamenti, service worker (cosa mette in cache: non devono finire in cache dati di persone).
9. **Dipendenze.** Esegui `npm audit` (e valuta le versioni vecchie). Segnala solo ciò che è raggiungibile dal codice dell'app e dal browser.
10. **Siti pubblici.** Controlla come mostrano i dati degli eventi: testo non filtrato, link, immagini da indirizzi esterni, pagina `noindex`, esposizione di dati che non devono essere pubblici (percorsi di Sara, eventi dell'altro studio).

### 2. Dati personali e salute (GDPR)

1. Quali dati personali raccoglie l'app (nome, telefono, email, data di nascita, note di salute, gravidanza, cicli, foto, presenze) e dove stanno. Chi li vede, per quanto tempo, come si cancellano (diritto all'oblio), come si esportano.
2. Dati di salute e minorenni: base giuridica, consenso, informativa, separazione. Controlla `docs`, i testi di privacy e termini e che cosa dice l'app all'utente.
3. Dati che finiscono nei log, negli errori mostrati, nelle email, nelle richieste a servizi esterni (Resend, Mistral, Vercel). Dove sta fisicamente ogni dato.
4. Regola di Andrea: le note di salute e il tag "Gravidanza" non devono mai guidare promozioni o contenuti. Verifica che nessuna parte dell'app lo faccia.

### 3. Correttezza dei dati e delle regole di business

1. Leggi `src/domain` e i test. Cerca errori di logica, casi limite non coperti, date e fusi orari (cambio ora legale, fine mese, ultimo giorno dell'anno, domenica come primo o ultimo giorno), arrotondamenti di euro e centesimi, crediti dei pacchetti (scadenze, rinnovi, crediti negativi), conteggio dei posti e liste d'attesa.
2. Concorrenza: due persone che iscrivono allo stesso evento nello stesso momento (overbooking), doppia iscrizione della stessa persona (oggi non c'è un vincolo di unicità: valuta la gravità), doppio clic su un pulsante, due schede aperte, perdita di rete a metà di un'operazione.
3. Coerenza tra database e schermate: campi che l'app crede obbligatori ma il database no (e viceversa), colonne mancanti se una migrazione non è stata applicata, funzioni che falliscono in silenzio (per esempio errori ignorati quando si scrive la cronologia di un contatto).
4. Migrazioni: ordine, ripetibilità (si possono incollare due volte senza rompere?), file `da-incollare` che divergono dalle migrazioni, dati vecchi che non rispettano le nuove regole.
5. Regole di business scritte in `riferimenti/regole-di-business.md` e in `AGENTS.md`: verifica che il codice le rispetti, per esempio nessuna presenza da segnare (la prenotazione conta come presenza), nessun motivo di disdetta, avvisi pochi e non invasivi, "Esci" con conferma, niente Reel, niente "Teen Yoga" e niente "Asia" scritti da nessuna parte nei testi per l'utente.

### 4. Interfaccia, esperienza d'uso e accessibilità

1. **Telefono.** A 375 e a 320 punti: testo tagliato, bottoni piccoli (minimo 44 punti), campi che fanno zoomare su iPhone (devono essere 16 punti), tastiera che copre i campi, barra in basso che copre il contenuto, area sicura (tacca e barra Home), nomi molto lunghi, tabelle larghe.
2. **Computer.** Barra laterale, finestre, schede affiancate, tastiera.
3. **Navigazione.** Tasto indietro, gesto dal bordo sinistro sull'app installata su iPhone, ritorno alla stessa posizione di scorrimento, aprire e chiudere finestre più volte, toccare di nuovo la scheda già aperta. Cerca percorsi in cui l'utente resta bloccato o perde ciò che stava scrivendo.
4. **Stati.** Per ogni schermata che carica dati: caricamento, vuoto, errore con "Riprova", senza rete, dati vecchi. Cerca schermate che restano bianche o che mostrano errori tecnici.
5. **Finestre e conferme.** La finestra deve stare dove si trova l'utente, mai al centro della pagina lontana dallo sguardo. Sul telefono è un foglio dal basso. Blocca lo scorrimento di sfondo, chiude con Esc, trattiene il focus. Verifica ogni uso.
6. **Accessibilità.** Uso con la tastiera, ordine del focus, nomi leggibili per lettori di schermo, contrasto dei grigi di servizio e dei colori di stato (escluso il verde oliva di marca), movimento ridotto, dimensione del testo, errori dei moduli letti ad alta voce, area cliccabile.
7. **Coerenza e cura.** Card mai attaccate (almeno 14 punti tra loro, anche per i testi sopra le card), allineamenti, stati dei pulsanti, bordo grigio o contorno strano al tocco, scritte duplicate, testi con errori, tono: breve, caldo, non invasivo. Confronta le schermate con il prototipo: devono essere identiche (stili calcolati, non a occhio).
8. **Microtesto.** Messaggi di errore comprensibili, etichette dei campi, aiuti, punteggiatura, parole inglesi inutili.

### 5. Funzioni specifiche da provare a fondo

1. Editor degli eventi (informazioni, foto, testo, ospite, programma, incluso, prezzi, luogo, contatti): validazione, slug, anteprima, foto grandi o sbagliate, pubblicazione nell'altro studio, cosa succede se una migrazione non è applicata.
2. Percorsi di Sara: scala dei passi, lista d'attesa, privacy.
3. Planner dei contenuti e Generatore: formati ammessi, bozze, galleria foto, ricaduta sul prezzo (il prezzo solo nei contenuti per iscriversi).
4. Interessati e modulo di contatto del sito: campi personalizzati, richiami, collegamento a un allievo, spam.
5. Allievi, pacchetti, crediti, incassi: ogni operazione deve essere annullabile o almeno ricostruibile.
6. Da contattare, Ricorrenze, regali automatici (pg_cron): soglie, duplicati, orari.
7. Assistente: domande a pulsante, report, "Cosa promuovere", messaggio che crea un evento ("Ho capito..." con Conferma), scelta della foto, apertura del Generatore, limiti e comportamento se Mistral non risponde.
8. Statistiche: formule, conteggi con pochi dati, confronto con la regola dei 20 dati minimi nelle promozioni.

### 6. Prestazioni, affidabilità e funzionamento da installata

1. Dimensione dei file del programma (`npm run build`): cosa pesa, se le versioni `finto-*` e i dati di prova finiscono nel pacchetto di produzione.
2. Interrogazioni al database: richieste duplicate, richieste in sequenza che potrebbero essere parallele, limiti di righe (il limite predefinito di Supabase è 1000 righe: cerca elenchi che si troncano in silenzio), assenza di indici utili.
3. Service worker: aggiornamenti, versione nuova, cosa succede dopo un cambio di programma con l'app aperta da giorni.
4. Funzionamento installato su iPhone e su Android: icone, nome, colore della barra, schermata di avvio, notifiche (non ci sono), senza rete.
5. Due domini (`?studio=` e il dominio del Pozzo): comportamento di `localStorage`, scelta dello studio, manifest corretto.

### 7. Qualità del codice e della manutenzione

1. Esegui `npx tsc --noEmit -p .`, `npm test` e `npm run build` e riporta l'esito. Scrivi quali aree non hanno test e quali dovrebbero averne di più.
2. Errori ignorati (`catch` vuoti, `void` su promesse senza gestione), codice duplicato, file troppo lunghi, parti morte, dipendenze inutili, nomi fuorvianti, TODO dimenticati.
3. Come è fatto il pacchetto che si pubblica (`/Users/andrea/yoga-tribu-app`, branch `app-online`): cosa contiene, cosa non dovrebbe contenere.

### 8. Gestione, rischi e cose che mancano

1. Backup e recupero: cosa succede se si cancella una tabella o si applica male una migrazione. Come si ripristina.
2. Monitoraggio: come si viene a sapere che l'app è rotta o che il database è pieno o che un invio di email fallisce.
3. Email (Resend): dominio, mittente (oggi sempre Yoga Tribù anche per il Pozzo), limiti, rimbalzi.
4. Cose da fare prima che gli allievi entrino: cosa serve per aprire l'app a tutti (informativa, termini, consenso, regole per riga degli allievi, limiti di invio).
5. Rischi organizzativi: una sola persona che sa tutto, passaggi fatti a mano in Supabase, dipendenza da un servizio esterno (Mistral, Resend, Vercel).

## Come lavorare

1. Fai prima una mappa: leggi la documentazione e la struttura, elenca le tabelle e le funzioni, elenca le schermate. Poi vai a fondo area per area.
2. Dove puoi, prova davvero: esegui test e build, avvia l'app, apri le schermate, cerca di rompere i campi, riduci la finestra, usa solo la tastiera. Scrivi che cosa hai provato.
3. Verifica ogni problema prima di scriverlo: indica il file e la riga (`percorso:riga`), oppure i passi per riprodurlo. Se è un dubbio, segnalo come tale.
4. Non tralasciare ciò che funziona bene: in una sezione breve scrivi che cosa è fatto a regola d'arte, così Andrea sa cosa non toccare.
5. Se un'area è troppo grande, dillo e dai la copertura esatta (che cosa hai letto e che cosa no).

## Cosa consegnare

Un solo file, `/Users/andrea/yoga-tribu/app/docs/controllo-completo.md`, in italiano semplice, con questa struttura:

1. **In breve** (massimo 10 righe): il giudizio generale e le cinque cose più importanti da fare, nell'ordine.
2. **Cosa è fatto bene** (breve).
3. **Problemi trovati**, uno per uno, in ordine di gravità. Per ognuno:
   1. numero e titolo corto;
   2. gravità: Bloccante (da risolvere prima di far entrare gli allievi), Alta, Media, Bassa;
   3. area (sicurezza, privacy, dati, interfaccia, accessibilità, prestazioni, codice, gestione);
   4. cosa succede, in due frasi, con parole semplici (chi si fa male e come);
   5. prova: file e riga, oppure i passi per riprodurlo, oppure "non verificato" con ciò che servirebbe;
   6. come si corregge, con il costo stimato (piccolo, medio, grande) e se serve un passaggio manuale di Andrea in Supabase.
4. **Cose che mancano** (funzioni, documenti, controlli che un'app così dovrebbe avere).
5. **Cosa non ho potuto controllare** e perché.
6. **Ordine consigliato dei lavori**: una lista numerata di non più di 12 passi, raggruppati in modo che ognuno si possa fare in una sessione.
7. **Numeri**: esito di `tsc`, test, build, `npm audit` (numero di segnalazioni per gravità), numero di tabelle e di funzioni controllate.

Alla fine, rispondi nella chat con un riassunto di cinque righe e il percorso del file.
