# Decisioni tecniche dell'app — firmate dal titolare

Data: 2 novembre 2026. Vedi anche `regole-di-business.md` e `architettura-codice.md` nella skill `app-fatta-bene`.

## Stack (deciso)

| Tema | Scelta |
|---|---|
| Linguaggio | TypeScript |
| App | Progetto a parte in `app/` di questo repository, pubblicato su `app.yogatribu.it` (e un indirizzo equivalente per il Pozzo, es. `app.pozzodelleternita.it` o lo stesso dominio con lo studio scelto all'accesso). React + Vite, installabile come PWA. |
| Stile | Tailwind, token per studio come in `src/config/studi.ts` |
| Dati e login | Supabase (regione UE), Postgres, accesso via codice email, regole di sicurezza per riga |
| Pagamenti | Nessuno online nella prima versione: solo registro "da incassare / incassato" |
| Email | Resend, dominio autenticato |
| Hosting | Vercel (stesso account già usato per il sito) o Cloudflare |

## Ordine di lancio (deciso, novembre 2026)

Prima **tutti gli insegnanti** dei due studi insieme (non un pilota con un solo insegnante): imparano l'app e iniziano a usare da subito CRM Interessati, Programma, Allievi. Solo dopo, apertura a tutti gli allievi. Vedi `regole-di-business.md`.

## Prima fetta da costruire (deciso)

Nell'ordine, pensata per essere utile agli insegnanti dal primo giorno:
1. Login e ruoli (allievo/insegnante/amministrazione/gestione), separazione dei due studi
2. CRM Interessati: contatti, fasi, promemoria di richiamo, importazione
3. Programma / Agenda delle lezioni, vista Allievi
4. (dopo il pilota insegnanti) Prenotazioni, crediti, pacchetti, private, eventi condivisi

## Cosa serve dal titolare per iniziare

Due account, intestati al titolare (Andrea), email del progetto:
1. **Supabase** → supabase.com → progetto nuovo, regione "EU (Frankfurt)" o altra regione UE, piano gratuito per iniziare.
2. **Resend** → resend.com → account gratuito (fino a 3.000 email/mese), poi verifica del dominio `yogatribu.it` per mittenti autenticati.

Le chiavi di questi due servizi vanno messe in un file `app/.env.local` (mai nel codice, mai committate): preparo io il file di esempio (`.env.example`) con i nomi delle variabili, tu copi le chiavi vere dai pannelli di Supabase e Resend.

## Regali (deciso il 9 novembre 2026, prototipo fatto, app vera da costruire)

Si regala con un invito e un codice. Il prototipo è in `src/pages/app-demo.astro` (sezione "Regali"). Nell'app vera (`app/`) non esiste ancora: servono una tabella `gifts` e funzioni del database, come per i crediti.

Regole decise:
1. **Si paga in studio.** L'invito è pronto subito da mandare, ma il regalo si attiva solo quando lo studio segna l'incasso. Va in "Da incassare" come ogni altro acquisto. Nell'app non si promette mai un regalo prima dell'incasso: chi riceve il codice di un regalo non ancora attivo vede che si attiva quando lo studio segna il pagamento.
2. **Cosa si regala:** pacchetti di lezioni, eventi (approfondimenti, seminari, incontri, ritiri) con prezzo, e un buono con importo a scelta (da 10 a 500 euro). I percorsi di Sara restano fuori: sono su richiesta e senza prezzo.
3. **Il codice** ha la forma `TRI-K7M-4QX` (prefisso dello studio, due gruppi da tre caratteri, senza 0, O, 1, I, L). Si usa nell'app oppure si dice in studio, così funziona anche per chi non ha l'app. Il codice si riscatta una volta sola.
4. **L'invito è un biglietto, e la forma cambia con il regalo** (deciso il 9 novembre 2026): ritiro = biglietto aereo solo nell'aspetto (non è un vero biglietto e non dice da dove a dove): la foto del posto sempre nitida, vivida e a colori, grande, che sfuma nel bianco solo in basso (poco bianco); in basso, in nero, il titolo del ritiro (per esempio Ritiro Iyengar a Marrakech) e sotto per chi, dal e al, sulla parte dove la foto si dissolve nel bianco con una sfumatura lunga e graduale; poi il codice a barre con il codice nella parte staccabile; seminario = biglietto del cinema ("Un posto", sala, data); approfondimento = biglietto d'ingresso con i bordi a dentini; incontro = tagliando con gli angoli tagliati; lezioni = tessera con un cerchio per lezione; buono = biglietto aperto, "destinazione a tua scelta". Ogni forma ha la sua frase (lezioni "Un po' di tempo sul tappetino", approfondimento "Una mattina per andare più a fondo", seminario "Un fine settimana di pratica", incontro "Un pomeriggio da vivere insieme", ritiro "Un viaggio da fare insieme", buono "Un regalo a tua scelta") e un colore di marca. A regalo usato compare un timbro "Usato il…". Il biglietto è una metafora: non promette voli.
5. **L'invito non contiene mai note di salute.** Ha solo il nome di chi regala, il nome di chi riceve (facoltativo), un messaggio breve (facoltativo, massimo 140 caratteri) e il codice. Il testo avvisa di non scrivere cose sulla salute di nessuno.
6. **Il buono** si toglie dal prezzo del prossimo acquisto, anche per gli eventi. Se non basta, il resto va in "Da incassare".
7. **Scadenza**: un anno dalla creazione (da confermare con il commercialista, vedi sotto).
8. **Tentativi sul codice**: dopo cinque codici sbagliati di fila l'app aspetta qualche minuto. Nella versione vera il limite sta nel database.
9. **Studio:** una sezione "Regali" con l'elenco (da incassare, attivi, usati), la ricerca di un codice detto a voce e "Segna come usato" per chi lo usa in studio. Possono usarla anche gli insegnanti. L'incasso lo vede e lo segna chi ha già accesso a "Da incassare".

Ancora da decidere prima di costruire la versione vera:
1. **Evento al completo** quando chi riceve usa il codice. Oggi, nel prototipo, il regalo resta valido e l'app dice che lo studio scrive. Alternativa: riservare il posto quando lo studio segna l'incasso.
2. **Annullare un regalo dopo l'incasso**: come per le vendite, solo finché non è stato usato.
3. **Buono con importo libero**: è un valore in denaro. Per le regole fiscali dei buoni regalo (servizio preciso oppure spendibile su più cose) serve il parere del commercialista prima di venderli.
4. **Regali venduti in studio da chi lavora** (senza passare dall'app dell'allievo): per ora non previsti.
5. **Codice**: va generato dal database, riscattato in un solo passo e protetto da tentativi ripetuti, come le prenotazioni (`0023_crediti_prenotazioni_in_un_passo.sql`).

### Come lo riceve chi lo riceve (prototipo del 10 novembre 2026)

Provabile nella demo (Vista allievo, gruppo "Regalo ricevuto": "Dal messaggio" e "Dalla Home").
1. **Il messaggio.** Chi regala manda un link dal telefono (WhatsApp o altro). Il messaggio e l'anteprima del link non dicono cosa c'è dentro: solo "Un regalo per te, da Marta".
2. **La scatola chiusa.** Si apre dal link (su una pagina del sito, anche senza l'app) oppure dalla card in Home ("Marta ha pensato a te", pulsante "Aprilo"). La card in Home non rivela il contenuto.
3. **L'apertura.** Si tocca la scatola: dondola, il coperchio si alza e svanisce, il biglietto esce dalla scatola e il titolo cambia nella frase del regalo. Dura circa tre secondi. Con "riduci movimento" attivo non c'è animazione. Niente suoni e niente vibrazioni.
4. **Il biglietto** con il messaggio di chi regala, e tre azioni: "Usa il regalo", "Aggiungi al calendario" (solo per gli eventi) e "Dì grazie a Marta".
5. **Usare il regalo.** Se è un evento, la persona risulta iscritta. Se sono lezioni, i crediti si aggiungono. Se è un buono, resta come credito per il prossimo acquisto. Chi non ha l'app mostra il codice in studio.
6. **La fine, calda.** "Ti aspettiamo!" e il biglietto resta nel profilo, in Regali, con il timbro "Usato il…" come ricordo. Nessuna notifica in più.

Da costruire nell'app vera: la pagina pubblica del sito che mostra la scatola partendo dal link (serve una funzione del database di sola lettura, con limite di tentativi, che restituisce solo ciò che serve a mostrare il biglietto), la card in Home per chi ha l'account, e il riscatto in un solo passo nel database.

### Nell'app vera (11 novembre 2026): regali dati dallo studio

Costruito in `app/`: migrazione `0026_regali.sql` (file da incollare `1x-regali.sql`, controllo `2x-controllo-regali.sql`), schermata "Regali" nella Home dello studio, pulsante "Manda il regalo" sui compleanni e sugli anniversari in "Da contattare", pagina pubblica del biglietto con la scatola (`?regalo=CODICE`).
1. **Chi dà un regalo**: insegnanti e responsabili. **Chi lo annulla**: solo i responsabili, e solo se non è ancora usato. Chi lo usa in studio: insegnanti e responsabili.
2. **Cosa si regala, per ora**: lezioni (da 1 a 20) o un posto a un evento che deve ancora arrivare (non i percorsi di Sara). Il buono in denaro aspetta il parere del commercialista; i regali venduti agli allievi (con il pagamento in studio) arrivano con l'app per gli allievi.
3. **Scadenza**: un anno. **Evento al completo**: il regalo resta valido e l'app dice di trovare una soluzione con la persona.
4. **Il biglietto** si apre dal link senza account. Il link non dice cosa c'è dentro. La pagina riceve dal database solo ciò che serve a disegnare il biglietto (nessun identificativo, nessun telefono) e c'è un limite di 40 aperture all'ora per indirizzo.
5. **Usare il regalo** è un passo solo nel database: crediti (o iscrizione) e "usato" insieme, oppure niente. Un regalo non si usa due volte. Se la persona non è sul regalo, la si sceglie al momento dell'uso.
6. **Compleanni**: il database già mette la lezione nei crediti la mattina del compleanno (se la funzione è accesa). Il biglietto del compleanno la comunica soltanto ("già nei crediti"), così non si regala due volte.
7. Prima di pubblicare l'app serve incollare `1x-regali.sql` in Supabase e poi `2x-controllo-regali.sql`; il controllo di sicurezza (`3`) accetta ora anche `regalo_del_codice` tra le funzioni aperte.

## Calendario di pubblicazione (11 novembre 2026)

Deciso con Andrea. Regole complete in `planner-editoriale.md` (skill `app-fatta-bene`), modelli grafici in `contenuti/DESIGN-SYSTEM.md` sezione 14.
1. **Prima la Tribù, poi sito e app, poi Instagram**, almeno una settimana dopo. Il ritiro parte appena sono fissati data e prezzo (esempio: Pantelleria, ottobre 2027, un posto comprato come regalo il giorno dopo l'avviso). Gli altri tipi hanno anticipi da 7 a 70 giorni.
2. **L'app non è un pretesto per spammare.** Messaggi alla Tribù solo per i tipi che ne hanno bisogno, a un pubblico scelto (chi ha acconsentito; i temi di Sara solo a chi li ha scelti; mai per genere o salute), al massimo uno a settimana a persona, mai con prezzo, scadenze finte o conto alla rovescia. Chi si è già iscritto non li riceve. Niente messaggio sul regalo.
3. **"Ultimi posti" solo se i posti liberi sono al massimo il 30%.** Un lancio grosso alla volta (almeno 10 giorni tra due annunci grandi).
4. **Storie:** solo l'annuncio resta nelle storie in evidenza; i richiami durano 24 ore; dopo l'evento si toglie dall'evidenza.
5. **Prezzo:** nei ritiri compare da 3 mesi prima (prima erano 2 settimane), mai nei messaggi.
6. **Modelli grafici per ogni passo** (richiamo, ultimi posti, al completo, grazie, storia dal vivo, teaser, copertine delle evidenza, slide dei caroselli del ritiro): nuovi in `contenuti/template/`, collegati al Generatore e al planner (prototipo e app vera).
Da fare: conto per persona e scelta dei destinatari negli Interessati/Allievi; nomi veri delle raccolte in evidenza; messaggi per il Pozzo; allineare i bottoni vecchi dei template degli eventi alla regola "Scrivici su WhatsApp".
