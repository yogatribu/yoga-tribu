# Controllo completo dell'app (8 novembre 2026)

Revisione di sola lettura del codice in `app/`, del pacchetto pubblicato (`yoga-tribu-app`, branch `app-online`) e della parte dei due siti che legge gli eventi dall'app. Ogni problema ha la sua prova: file e riga, oppure i passi per vederlo. Dove non ho potuto verificare lo scrivo.

## 1. In breve

L'app è costruita con cura sopra una base sicura: regole per riga su tutte le tabelle, funzioni chiuse a chi non è entrato, nessun segreto nel codice, test che passano. I problemi veri stanno in tre punti: chi può cambiare i ruoli, i crediti (si possono sbagliare e non sono protetti da errori di rete o da doppi tocchi) e i dati personali e di salute (non si correggono, non si cancellano, il consenso non è registrato). Finché nell'app ci sono solo insegnanti e poche prenotazioni il danno è contenuto; prima di far entrare gli allievi questi punti vanno chiusi.

Le cinque cose da fare, nell'ordine:

1. Chiudere la scrittura diretta dei ruoli (`memberships`): oggi un responsabile può togliere il ruolo di titolare ad Andrea (problema 1).
2. Spostare prenotazioni, disdette, vendite e restituzioni dei crediti in funzioni del database fatte in un passo solo, con il controllo dei posti (problema 2).
3. Far restituire i crediti quando lo studio ferma una lezione, e decidere come scadono i pacchetti (problemi 3 e 4).
4. Dare una base legale e pratica alle note di salute e ai dati personali: consenso, correzione, cancellazione, esportazione (problemi 5 e 6).
5. Mettere in piedi backup con prova di ripristino e un avviso quando l'app o le email non funzionano (problema 7).

## 2. Cosa è fatto bene (da non toccare)

1. Ogni tabella ha la sicurezza per riga attiva e le regole sono scritte per studio. Le funzioni `security definer` hanno tutte `search_path` vuoto e sono tolte a chi non è entrato (`0016_funzioni_chiuse.sql`).
2. La creazione degli account è filtrata dal database (`controlla_nuovo_utente`, `0008` e `0016`): chi non è in elenco non riesce a creare l'account, e gli indirizzi `.invalid` sono bloccati per il servizio di accesso.
3. Le tre funzioni pubbliche per i siti restituiscono solo campi pubblici, escludono sempre i percorsi di Sara e gli eventi riservati all'altro studio (`0019_contenuto_eventi.sql`).
4. La funzione dell'assistente è fatta bene: controlla login e ruolo, usa il login della persona e mai la chiave di servizio, manda a Mistral solo campi ripuliti, rifiuta telefoni ed email, scarta le risposte fuori regola e ha sempre una via di ripiego (`supabase/functions/assistente/index.ts`).
5. Nessun segreto nella cronologia di git dei tre repository controllati. I file d'ambiente locali contengono solo l'indirizzo e la chiave pubblica (publishable).
6. I dati finti (`finto-*`) e la galleria non finiscono nel pacchetto pubblicato: ho cercato i loro nomi nel file costruito e non ci sono.
7. Nessun testo scritto da una persona viene mostrato come HTML: React lo protegge, i siti usano `textContent`. I link esterni hanno `rel="noreferrer"` o `noopener`.
8. Le finestre sono fatte come da regola: foglio dal basso sul telefono con area sicura, centro sul computer, Esc chiude, il focus resta dentro e torna dov'era, lo sfondo non scorre (`src/design/Modale.tsx`). Ho provato: si apre, Esc la chiude, lo scorrimento torna libero.
9. Sul telefono tutti i campi sono a 16 punti (niente zoom su iPhone), le card non sono mai attaccate (controllo `controllo-spazi.js` passato su tutte le schermate per tre ruoli, zero segnalazioni).
10. "Esci" chiede conferma, non ci sono presenze da segnare né motivi di disdetta, non compaiono "Reel", "Teen Yoga" o "Asia" nei testi per l'utente, le note di salute e il tag Gravidanza sono esclusi dalle novità e dall'assistente.
11. Intestazioni di sicurezza presenti sull'app online (verificate con una richiesta alle intestazioni): HSTS, `X-Frame-Options: DENY`, `nosniff`, `noindex`, Permissions-Policy.

## 3. Problemi trovati, in ordine di gravità

### 1. Un responsabile può cambiare i ruoli a piacere, anche togliere il titolare

Gravità: Alta (Bloccante prima degli allievi). Area: sicurezza.

Cosa succede: la regola "solo il titolare cambia i responsabili" vale solo sull'interruttore delle Impostazioni. Chi ha il ruolo amministrazione (per esempio Glenda o Mattia) può scrivere direttamente nella tabella dei ruoli con la chiave pubblica e il proprio login: può dare il ruolo amministrazione a qualunque account e può abbassare il titolare a insegnante. Può anche cambiare l'email della riga di un insegnante con "Responsabile" acceso e così dare quel ruolo a un'altra persona.

Prova: `supabase/migrations/0001_studi_ruoli_contatti.sql:154-165`, regole `memberships_responsabile_inserimento` e `memberships_responsabile_modifica`: chiedono solo che chi scrive sia responsabile e che il ruolo nuovo non sia `gestione`. La modifica della riga del titolare (da `gestione` a `insegnante`) passa entrambi i controlli. Il trigger `solo_titolare_cambia_responsabili` (`0012_responsabili.sql`) controlla solo il campo `responsabile` e non l'email. Il test `supabase/tests/accesso-responsabili.sql` non prova la scrittura diretta su `memberships`. La guida `docs/avvio-supabase-resend.md`, passo 4, dice che "i responsabili possono assegnare gli altri dall'app": è proprio questa porta.

Come si corregge: togliere le regole di inserimento e modifica su `memberships` (i ruoli li assegnano già i trigger partendo da `teachers` e `accessi_extra`); nel trigger dei responsabili bloccare anche il cambio di email di una riga con `responsabile` acceso se chi scrive non è il titolare; aggiungere due controlli al test SQL. Costo: piccolo. Serve un file SQL da incollare in Supabase.

Stato: corretto in locale (migrazione 0022, controllo 2t). Da incollare 1t.

### 2. I crediti si possono sbagliare: operazioni a metà, doppie e senza controllo dei posti

Gravità: Bloccante (prima di usare le prenotazioni con gli allievi). Area: dati.

Cosa succede: prenotare, disdire, vendere un pacchetto e restituire un credito sono due scritture separate fatte dal telefono. Se la rete cade a metà, resta la prenotazione senza il credito tolto, o il pacchetto senza i crediti. Se la stessa disdetta parte due volte (due schede aperte, due persone, o il tasto "Disdici" che resta visibile finché la lista non si ricarica), il credito torna due volte e chi era in lista paga due crediti. Il database non controlla i posti: due responsabili possono riempire lo stesso ultimo posto.

Prova: `src/data/prenotazioni.ts:45-52` (prenotazione e poi credito, se il credito fallisce resta la prenotazione), `:65-83` (la disdetta aggiorna per `id` senza controllare che sia ancora "prenotata", il risultato della restituzione del credito alla riga 72 non è controllato, il primo in lista viene scelto da dati già caricati sul telefono), `:86-90` (stessa cosa per la restituzione), `src/data/persone.ts:138-149` (acquisto e crediti in due passi), `src/features/allievi/Allievi.tsx:187` (l'esito della vendita è ignorato). In `supabase/migrations/0007_prenotazioni.sql` non c'è nessun controllo dei posti. Per gli eventi condivisi manca anche un vincolo che impedisca di iscrivere due volte la stessa persona (`0005_eventi.sql`, tabella `event_registrations`), e il controllo "al completo" è fatto solo sul telefono (`src/features/percorsi/Percorsi.tsx:159`).

Come si corregge: quattro funzioni nel database (prenota, disdici, vendi pacchetto, restituisci) che fanno tutto in un passo, bloccano la lezione mentre contano i posti, cambiano lo stato solo se è ancora quello atteso (`where stato = 'prenotata'`) e scrivono il registro dei crediti nella stessa transazione. Un indice unico su `event_registrations (event_id, person_id)` per le iscrizioni attive. Costo: medio. Serve un file SQL da incollare.

Stato: corretto in locale (migrazione 0023, controllo 2u, funzioni in `data/prenotazioni.ts` e `data/persone.ts`). Provato un passo dopo l'altro nel banco di prova; il blocco tra richieste contemporanee è nel disegno ma non provato in parallelo.

### 3. Fermare una lezione non restituisce i crediti

Gravità: Alta. Area: dati.

Cosa succede: la regola scritta dice che una lezione annullata dallo studio restituisce il credito. Oggi "Ferma" registra solo il blocco: le prenotazioni restano "prenotate", i crediti restano tolti e il pulsante "Disdici" sparisce proprio sulle lezioni ferme. Un insegnante può fermare la propria lezione ma non ha il permesso di restituire crediti. La pagina Emergenza promette "i crediti si sistemano dopo, da qui" ma non ha nessun pulsante per farlo, e l'elenco di oggi non resta disponibile senza rete (si può solo stampare).

Prova: `src/data/programma.ts:50-63` (`bloccaPeriodo` scrive solo `lesson_blocks`), `src/features/home/HomeStudio.tsx:190` (`!fermata` nasconde Disdici), `src/features/home/HomeStudio.tsx:328-345` (Emergenza senza restituzione). Le prenotazioni di una lezione ferma contano poi come lezioni fatte nelle statistiche (`src/domain/prenotazioni.ts:77-79`).

Come si corregge: una funzione nel database che, quando si ferma una lezione con iscritti, annulla le prenotazioni e restituisce i crediti in un passo (anche se a fermare è l'insegnante), e nella pagina Emergenza il pulsante "Restituisci i crediti di questa lezione" con conferma, come da regola. Costo: medio. Serve SQL da incollare.

Stato: corretto in locale (`ferma_lezioni`, `restituisci_crediti_lezione`, pulsante in Emergenza).

### 4. Le scadenze dei pacchetti non funzionano e "in scadenza" è sbagliato

Gravità: Alta. Area: dati.

Cosa succede: i crediti di un pacchetto scaduto restano usabili per sempre, perché il saldo è la somma di tutto il registro. In più, quando si prenota, il credito tolto non è legato al pacchetto: per l'app ogni pacchetto resta "pieno". Chi ha avuto un pacchetto ormai scaduto e ha ancora crediti risulta "in scadenza" per sempre, in Allievi, in Da contattare e negli avvisi a un gruppo.

Prova: `src/data/prenotazioni.ts:35-40` (`muoviCredito` non scrive `purchase_id`), `src/domain/persone.ts:62-64` e `:78-96` (`residuoAcquisto` conta solo le righe con l'id del pacchetto, quindi non scende mai; `prossimaScadenza` prende la data più vecchia anche se già passata). I test passano perché i dati finti scrivono l'id del pacchetto anche sui consumi (`src/data/finto-persone.ts:28-30`), cosa che i dati veri non fanno.

Come si corregge: Andrea decide la regola (proposta: si consuma prima il pacchetto che scade prima; alla scadenza i crediti restanti si azzerano con una riga nel registro, salvo accordo con lo studio). Poi il consumo scrive il `purchase_id` giusto, il saldo valido esclude i pacchetti scaduti e un test usa dati come quelli veri. Costo: medio. Serve una decisione e SQL da incollare.

Stato: Da decidere (vedi `docs/decisioni-da-prendere.md`, punto 1).

### 5. Note di salute senza consenso, senza correzione e alla vista di molti

Gravità: Bloccante (prima degli allievi, e già oggi per gli allievi veri inseriti dagli insegnanti). Area: privacy.

Cosa succede: le note di salute e i tag come Gravidanza si salvano senza registrare nessun consenso, anche se la regola dice "la nota di salute arriva allo studio solo dopo il salvataggio con il consenso registrato". Una nota sbagliata non si può più correggere né cancellare, nemmeno dal titolare, se non da SQL. Il modulo "Nuovo contatto" suggerisce di scrivere un dato di salute ("Per esempio: ha mal di schiena") in una nota che vedono tutti gli insegnanti dello studio, su persone che non hanno ancora dato nessun consenso; lo stesso vale per il messaggio libero che arriva dal modulo del sito.

Prova: `supabase/migrations/0003_persone_pacchetti_crediti.sql:121-125` (per `person_notes` ci sono solo lettura e inserimento), `src/data/persone.ts:129-134` (nessun controllo di consenso), `src/features/allievi/Allievi.tsx:424` e `:445` (tag e nota di salute in un tocco), `src/features/leads/Interessati.tsx:251` (il suggerimento nella nota), `0001_studi_ruoli_contatti.sql`, regola `leads_lettura` (tutto lo staff vede tutte le note dei contatti).

Come si corregge: con chi segue la privacy decidere la base giuridica; poi un campo di consenso alla salute con data e versione del testo, la nota di salute accettata dal database solo se c'è il consenso, modifica e cancellazione delle note per i responsabili (con traccia), un suggerimento neutro nella nota dei contatti ("Per esempio: preferisce la sera"). Costo: medio. Serve SQL e il parere del consulente privacy.

Stato: Da decidere (decisioni, punto 2).

### 6. Nessun modo di cancellare o esportare i dati di una persona

Gravità: Bloccante (prima degli allievi). Area: privacy.

Cosa succede: la regola scritta dice che accesso e cancellazione dei dati si fanno dal Profilo in automatico. Oggi una persona si può solo disattivare: nome, telefono, data di nascita, note di salute, acquisti, prenotazioni e cronologia restano per sempre. Non c'è un'esportazione dei dati di una persona.

Prova: `0003_persone_pacchetti_crediti.sql:115-120` (nessuna regola di cancellazione per `people`), nessuna funzione di cancellazione o esportazione in `src/data/persone.ts`. Anche le foto caricate negli eventi probabilmente non si cancellano (problema 12).

Come si corregge: una funzione per i responsabili "Cancella i dati di questa persona" che toglie i dati personali e le note, e tiene solo ciò che la legge chiede di conservare (da chiedere al commercialista e al consulente privacy) in forma anonima; un'esportazione in un file dalla scheda. Costo: medio. Serve SQL e una decisione su cosa conservare.

Stato: Da decidere (decisioni, punto 3).

### 7. Backup, ripristino e monitoraggio: non c'è un piano

Gravità: Alta. Area: gestione.

Cosa succede: se una migrazione incollata male cancella o rovina una tabella, oggi non c'è una procedura scritta per tornare indietro, né una prova di ripristino. Nessuno viene avvisato se l'app non risponde, se le email del codice non partono o se il database si riempie: lo si scopre quando qualcuno non riesce a entrare.

Prova: nessun documento su backup o monitoraggio in `app/docs` né in `app/README.md` (cercato "backup", "ripristin", "monitor"). Il piano di Supabase in uso non è verificato: sul piano gratuito i progetti si sospendono dopo un periodo senza uso e non ci sono backup scaricabili.

Come si corregge: passare al piano a pagamento di Supabase quando entrano gli allievi (backup giornalieri), oppure un'esportazione automatica notturna; provare un ripristino su un progetto di prova; un controllo esterno gratuito che apre l'app ogni pochi minuti; gli avvisi email di Supabase e di Resend attivi verso Andrea; una pagina "cosa fare se l'app non va". Costo: piccolo. Passaggi manuali di Andrea nei pannelli.

Stato: Da decidere (decisioni, punto 4).

### 8. Errori ignorati: l'app dice "fatto" anche quando non ha salvato

Gravità: Media. Area: dati.

Cosa succede: aggiungere una nota a un contatto, registrare la risposta o il messaggio inviato restituiscono sempre "fatto", anche se la scrittura è fallita. La persona crede di aver salvato e la nota non c'è. Lo stesso succede con la restituzione del credito nella disdetta e con la vendita del pacchetto in "Nuova persona".

Prova: `src/data/leads.ts:143-147` (`scriviEvento` non guarda l'errore), usata da `aggiungiNota` (`:267`), `registraRisposta` (`:221`), `registraMessaggio` e dai cambi di fase dopo l'aggiornamento del contatto; `src/data/leads.ts:170-184` (importazione: la nota "Importato da un elenco" non viene controllata); `src/data/prenotazioni.ts:72`; `src/features/allievi/Allievi.tsx:187-192`.

Come si corregge: `scriviEvento` restituisce l'esito e chi la chiama lo mostra; per i cambi di fase meglio una funzione del database che aggiorna contatto e cronologia insieme. Costo: piccolo.

Stato: corretto in locale (migrazione 0025, `data/leads.ts`, Interessati, Allievi).

### 9. Mancano le conferme e il modo di annullare su soldi e crediti

Gravità: Media. Area: dati.

Cosa succede: la regola dice che le scelte importanti non si fanno in un tocco. Oggi "Crediti illimitati", "Segna incassato" e i pulsanti più e meno dei crediti agiscono subito. "Togli il percorso" pure (sullo schermo compare solo se non ci sono iscritti). Un incasso segnato per errore non si può annullare, e una vendita sbagliata non si può togliere: resta "da incassare" per sempre, a meno di segnarla incassata (un incasso falso).

Prova: `src/features/allievi/Allievi.tsx:333` (interruttore illimitati), `:346` (Segna incassato), `:304` e `:306` (meno e più), `src/features/percorsi/Percorsi.tsx:180`. In `0003_persone_pacchetti_crediti.sql` non ci sono campi per annullare un acquisto né chi ha segnato l'incasso.

Come si corregge: usare `Conferma` come per le disdette; aggiungere "Annulla vendita" (stato annullato più riga nel registro che toglie i crediti) e "Annulla incasso", con chi e quando. Costo: piccolo, con una colonna nuova da incollare in SQL.

Stato: corretto in locale (conferme, Annulla incasso e Annulla vendita, migrazione 0023).

### 10. Un insegnante può fare via dati cose che lo schermo non gli permette

Gravità: Media. Area: sicurezza.

Cosa succede: lo schermo nasconde queste azioni, ma il database le accetta da qualunque insegnante dello studio: cancellare un percorso di Sara con tutte le iscrizioni (che sono dati legati alla gravidanza), renderlo visibile anche al Pozzo, accendere i crediti illimitati ai propri allievi, cancellare iscrizioni agli eventi normali, cambiare lo stato dei contenuti del planner.

Prova: `supabase/migrations/0005_eventi.sql:83-87` (per i percorsi basta `e_staff`, e il controllo `solo_studio = studio_origine` c'è solo all'inserimento), cancellazione a cascata delle iscrizioni (`0005`, `event_registrations.event_id ... on delete cascade`), `0015_miei_allievi_e_richieste.sql:72` (la modifica delle persone non limita le colonne), `0005_eventi.sql`, regola `registrations_eliminazione`, `0006_planner.sql`, regole `posts_*`.

Come si corregge: percorsi solo a chi ha `fa_percorsi` e ai responsabili; nella modifica degli eventi richiedere `solo_studio = studio_origine` per i percorsi; un trigger che rifiuta il cambio di `crediti_illimitati` da chi non è responsabile. Costo: piccolo. SQL da incollare.

Stato: corretto in locale (migrazione 0022).

### 11. Il modulo di contatto del sito si può riempire di messaggi falsi

Gravità: Media. Area: sicurezza.

Cosa succede: la funzione è pubblica e si può chiamare senza passare dal sito, quindi il campo trappola non ferma un programma. Il limite è di 20 contatti nuovi all'ora per studio: un programma può creare circa 480 contatti finti al giorno e, peggio, raggiunto il limite le persone vere ricevono "troppi" e il loro messaggio si perde. Chi conosce il telefono di un contatto esistente può aggiungere note alla sua cronologia e riaprirlo.

Prova: `supabase/migrations/0017_contatto_dal_sito.sql:32` (trappola), `:44-63` (aggiunta di note a un contatto trovato per telefono), `:67-69` (limite per studio).

Come si corregge: far passare il modulo da una piccola funzione sul server con una verifica anti robot gratuita (per esempio Cloudflare Turnstile) e un limite per indirizzo; tenere il limite per studio solo come freno di emergenza con un avviso ad Andrea. Costo: medio.

Stato: corretto in parte (limite per indirizzo, migrazione 0022). L'anti robot aspetta una decisione (decisioni, punto 8).

### 12. Foto degli eventi: niente separazione tra studi e cancellazione che probabilmente non funziona

Gravità: Media. Area: sicurezza.

Cosa succede: un responsabile di un solo studio può sostituire o cancellare le foto degli eventi dell'altro studio, perché la regola non guarda la cartella dello studio. Quando si toglie una foto dall'app, l'errore non viene guardato; e siccome l'archivio non ha una regola di lettura per chi è entrato, con ogni probabilità la cancellazione non avviene e la foto resta pubblica al suo indirizzo. Conta per il consenso alle foto: chi lo ritira si aspetta che la foto sparisca.

Prova: `supabase/migrations/0019_contenuto_eventi.sql:29-35` (regole che controllano solo il nome dell'archivio), `src/data/foto-eventi.ts:47` (`remove` senza controllo dell'esito). Non verificato in esecuzione: serve provare una cancellazione nel progetto vero e vedere se il file sparisce dal pannello Storage.

Come si corregge: regole con `(storage.foldername(name))[1]` uguale a uno studio di cui si è responsabili, una regola di lettura per i responsabili sul proprio studio, esito della cancellazione mostrato. Costo: piccolo. SQL da incollare.

Stato: corretto in locale (migrazione 0022, esito della cancellazione mostrato). Da provare nel progetto vero.

### 13. Link e foto degli eventi accettano qualunque indirizzo sul sito pubblico

Gravità: Media. Area: sicurezza.

Cosa succede: il campo "Link" della struttura e i percorsi delle foto accettano qualsiasi testo. Sul sito diventano un link e un'immagine senza controllo: un indirizzo che comincia con `javascript:` o un'immagine presa da un altro sito (che vede chi visita la pagina) finiscono online. Serve un account responsabile, quindi il rischio vero è un account rubato o un errore di incolla.

Prova: `src/domain/contenuto-evento.ts:80` (il link passa solo da `trim`), `:111-113` (qualunque `http` è accettato come foto), sito `src/pages/eventi/dettaglio.astro:71-76` e `:275` (il link diventa `a.href`), identico nel sito del Pozzo (`src/pages/eventi/dettaglio.astro:276`).

Come si corregge: accettare solo `https://` per i link e solo foto del sito o dell'archivio dell'app, sia in `pulisciContenuto` sia nei siti. Costo: piccolo.

Stato: corretto in locale (app e due siti, `linkSicuro` e `fotoAmmessa`). I siti vanno ripubblicati.

### 14. Funzionamento senza rete e versione vecchia

Gravità: Media. Area: prestazioni.

Cosa succede: la regola dice che senza rete si vedono le prenotazioni. Il service worker mette in memoria solo i file del programma, nessun dato: senza rete compaiono solo errori. Inoltre l'app installata e lasciata aperta per giorni continua a usare la versione vecchia finché non viene chiusa del tutto, senza avvisi.

Prova: `dist/sw.js` costruito (solo `index.html`, il JS e il CSS in memoria), `vite.config.ts` (`registerType: 'autoUpdate'` senza ricarica né avviso), `src/design/aggiornamento.ts:19` (controlla l'aggiornamento ma non lo applica).

Come si corregge: salvare sul telefono, cifrato o almeno solo per il giorno, l'elenco delle lezioni di oggi con i nomi (decidere con il consulente privacy), e mostrare "Nuova versione, tocca per aggiornare" quando il service worker cambia. Costo: medio.

Stato: corretto in parte (avviso di nuova versione). L'elenco senza rete è da decidere (decisioni, punto 6).

### 15. Elenchi tagliati a 1000 righe senza dirlo

Gravità: Media (diventa Alta appena le prenotazioni sono in uso). Area: dati.

Cosa succede: Supabase restituisce al massimo 1000 righe per richiesta. Statistiche, Allievi, Da contattare e avvisi a un gruppo chiedono le prenotazioni di 400 o 740 giorni e tutto il registro dei crediti in una volta. Con un centinaio di prenotazioni a settimana il limite arriva in pochi mesi: i numeri, gli allievi "a rischio" e le scadenze diventano sbagliati senza nessun avviso.

Prova: `src/data/prenotazioni.ts:29-33`, `src/data/persone.ts:59-63`, `src/data/leads.ts:228-233`; chiamate con 400 e 740 giorni in `src/features/allievi/Allievi.tsx:48`, `src/features/contattare/DaContattare.tsx:32`, `src/features/home/AvvisiGruppo.tsx:39`, `src/features/statistiche/Statistiche.tsx:102`.

Come si corregge: per i conti usare viste o funzioni nel database che restituiscono già i totali (saldo, ultima lezione, lezioni per mese); dove servono le righe, leggerle a pagine con `range`. Costo: medio.

Stato: corretto in locale (lettura a pagine in `data/paginato.ts`).

### 16. Ricorrenze e Impostazioni escono dallo schermo del telefono

Gravità: Media. Area: interfaccia.

Cosa succede: a 375 punti il calendario delle Ricorrenze è largo 393 punti: la colonna della domenica e la freccia del mese dopo sono tagliate e la pagina scorre di lato. A 320 punti succede anche alle card delle Impostazioni (336 punti). La regola dice che Ricorrenze e Impostazioni sono funzioni da computer, ma sul telefono sono nella barra.

Prova: galleria `#galleria`, telefono 375 per 812, scheda Date: `document.documentElement.scrollWidth` vale 393; a 320, scheda Impostazioni: 336. Visto anche in `#galleria-pozzo`.

Come si corregge: griglia del calendario con colonne `minmax(0, 1fr)` e pulsanti più stretti; card delle Impostazioni con `min-width: 0`; oppure togliere le due schede dalla barra del telefono come dice la regola. Costo: piccolo.

Stato: corretto in locale (provato a 375 e 320 punti).

### 17. Ora della disdetta e "oggi" seguono il fuso del telefono

Gravità: Bassa. Area: dati.

Cosa succede: la regola dice che l'ora delle lezioni è sempre quella di Roma. Il calcolo delle 2 ore e la data di oggi usano invece il fuso del telefono: chi gestisce lo studio da un altro paese (per esempio durante il ritiro in Marocco, un'ora indietro) vede disdette tardive come in tempo e il giorno sbagliato vicino alla mezzanotte.

Prova: `src/domain/prenotazioni.ts:16-20` (`new Date(a, m - 1, g, h, mi)` nel fuso del telefono), `src/domain/date.ts:10-14`.

Come si corregge: calcolare con `Intl.DateTimeFormat` e `timeZone: 'Europe/Rome'`, come già fa la funzione dell'assistente (`oggiRoma`), e aggiungere un test con un fuso diverso. Costo: piccolo.

Stato: corretto in locale (`domain/date.ts`, ora di Roma, test con fusi diversi).

### 18. Consenso alle foto: un tocco, senza storico, minorenni non distinti

Gravità: Media. Area: privacy.

Cosa succede: la regola chiede di registrare chi, quando, da dove e quale versione del testo, con ogni cambio nella cronologia, e per i minorenni solo il consenso del genitore. Oggi c'è solo un valore sì, no, da chiedere, che si cambia con un tocco senza conferma e senza traccia.

Prova: `0003_persone_pacchetti_crediti.sql` (colonna `consenso_foto` sola), `src/features/allievi/Allievi.tsx:399`.

Come si corregge: tabella dei consensi che si può solo aggiungere (persona, tipo, valore, versione, chi, quando, da dove, firmato dal genitore sì o no), conferma prima del cambio. Costo: medio.

Stato: Da decidere (decisioni, punto 2).

### 19. Assenza di una Content Security Policy e anteprima del Generatore senza recinto

Gravità: Bassa. Area: sicurezza.

Cosa succede: l'app non dice al browser da dove può caricare script. Se un giorno un testo passasse senza protezione, uno script potrebbe leggere il login salvato nel browser. L'anteprima del Generatore è una pagina interna con gli stessi permessi dell'app; i testi sono protetti (`esc`), ma le virgolette no.

Prova: `vercel.json` (nessuna `Content-Security-Policy`, confermato sulle intestazioni di app.yogatribu.it), `src/features/contenuti/Generatore.tsx:48-50` e `:333` (iframe senza `sandbox`), `src/domain/volantini.ts:60` (`esc` non protegge le virgolette).

Come si corregge: una CSP che permetta solo l'app, Supabase e i font locali (lo script in `index.html` va spostato in un file o autorizzato con il suo hash); `esc` che protegge anche `"` e `'`. Costo: piccolo.

Stato: corretto in locale (CSP in `vercel.json` provata sull'app costruita, nessuno script in `index.html`, anteprima del Generatore senza script). `esc` non protegge ancora le virgolette: lasciato, gli apostrofi servono a riconoscere le parti fisse dei template.

### 20. Login: dettagli tecnici a schermo e indirizzi abilitati riconoscibili

Gravità: Bassa. Area: sicurezza.

Cosa succede: quando l'invio del codice fallisce, la schermata mostra il messaggio tecnico di Supabase. Chi prova un indirizzo capisce se è abilitato ("Questa email non è abilitata") e può far arrivare codici non richiesti alle email degli insegnanti, nei limiti di Supabase.

Prova: `src/features/auth/Accesso.tsx:79`, `src/data/sessione.ts:14-22`. Limiti di invio, scadenza del codice e tentativi non verificati: sono nel pannello Authentication di Supabase.

Come si corregge: togliere il dettaglio tecnico (salvarlo solo nella console), controllare nel pannello scadenza del codice (consiglio 10 minuti) e limiti di invio e di verifica. Costo: piccolo. Passaggio manuale nel pannello.

Stato: corretto in parte (messaggio uguale per ogni errore). Scadenza del codice e limiti si controllano nel pannello di Supabase.

### 21. Limiti dell'assistente aggirabili da chi conosce i dati

Gravità: Bassa. Area: sicurezza.

Cosa succede: chi è entrato può chiamare a mano `ass_chiudi_uso` con zero parole e poi `ass_rilascia` sulle proprie righe: la bozza o il messaggio non contano più e il limite giornaliero non vale. Il costo resta quello del piano gratuito, ma il freno salta. Il controllo dei telefoni nei messaggi non riconosce i numeri scritti con trattini o punti.

Prova: `supabase/migrations/0021_assistente.sql`, funzioni `ass_chiudi_uso` e `ass_rilascia` (concesse a `authenticated`), `supabase/functions/assistente/index.ts:65`.

Come si corregge: chiudere e rilasciare solo dalla funzione (con un campo "chiuso" che non torna indietro, o togliendo il permesso a `authenticated` e usando un ruolo dedicato); espressione dei telefoni che ignora spazi, punti e trattini. Costo: piccolo.

Stato: corretto in locale (migrazione 0022 e `index.ts` della funzione, da pubblicare di nuovo).

### 22. Contrasto dei colori di stato e di un grigio

Gravità: Bassa. Area: accessibilità.

Cosa succede: alcune scritte piccole si leggono male con poca luce. Escluso il verde oliva di marca.

Prova: misurato sulle schermate della galleria: rosso `#c95a4a` su bianco 4,16 a 1 (pulsanti "Disdici", "Togli dagli insegnanti", numero rosso sulla barra), rosso su rosa chiaro 3,90 a 1 ("Da sistemare"), ambra `#8f6513` su beige 4,02 a 1 a 11 punti ("Da confermare"), grigio `#6b6b6b` su `#efe9df` 4,41 a 1 (chip "Blocca", "Generatore"). Serve 4,5 a 1.

Come si corregge: rosso un po' più scuro (circa `#b44a3c`), ambra `#7d5810`, grigio `#5f5f5f`. Costo: piccolo.

Stato: corretto in locale (colori scuriti, test di contrasto).

### 23. Aree di tocco piccole

Gravità: Bassa. Area: accessibilità.

Cosa succede: gli interruttori (promemoria, compleanni, privati, responsabile) sono alti 28 punti, le barre dei numeri nelle Statistiche sono larghe 9 punti. Con il pollice si sbaglia facilmente.

Prova: misura in galleria a 375 punti: `button.sw` 46 per 28, `button.kvb` 9 per 22, `button.hb` alto 32.

Come si corregge: area cliccabile di 44 punti attorno all'elemento (padding o pseudo elemento), senza cambiare il disegno. Costo: piccolo.

Stato: corretto in locale (area di tocco a 44 punti, misurata).

### 24. Eventi condivisi: regola scritta e database non coincidono

Gravità: Bassa. Area: gestione.

Cosa succede: le regole di business dicono che ogni studio vede i nomi di tutti gli iscritti, anche dell'altro studio. Il database fa il contrario e mostra all'altro studio solo il numero. È la scelta più prudente, ma una delle due va corretta perché chi legge la regola si aspetta altro.

Prova: `.claude/skills/app-fatta-bene/riferimenti/regole-di-business.md`, riga "Eventi condivisi"; `0015_miei_allievi_e_richieste.sql:87-91`.

Come si corregge: Andrea sceglie; consiglio di tenere il database com'è e correggere la regola. Costo: piccolo.

Stato: corretto in locale (regola riscritta come il database). Da confermare (decisioni, punto 7).

### 25. Guida di avvio superata

Gravità: Bassa. Area: gestione.

Cosa succede: la guida dice di spegnere "Allow new users to sign up", mentre l'app chiede `shouldCreateUser: true` e il filtro sta nel database: chi segue la guida blocca il primo accesso degli insegnanti nuovi. Dice anche che i responsabili assegnano i ruoli dall'app (problema 1).

Prova: `app/docs/avvio-supabase-resend.md`, passo 3 punto 5 e passo 4; `src/data/sessione.ts:15-18`.

Come si corregge: aggiornare la guida. Costo: piccolo.

Stato: corretto in locale (`docs/avvio-supabase-resend.md`).

### 26. Tag di salute usabili in un "Avviso importante"

Gravità: Bassa. Area: privacy.

Cosa succede: il gruppo "Gravidanza" è bloccato per le novità ma è libero per gli avvisi importanti, che hanno un testo libero. Nulla impedisce di usarlo per una proposta scritta come avviso importante. La regola di Andrea è rispettata dal codice nelle novità, nell'assistente e nelle bozze; qui resta affidata alla buona volontà.

Prova: `src/domain/avvisi.ts:58-60` (`gruppoConsentito` blocca solo `novita`).

Come si corregge: per i tag di salute mostrare solo i messaggi pronti di tipo importante (cambio di orario) o chiedere una conferma con la frase della regola. Costo: piccolo.

Stato: corretto in locale (`avvisoConsentito`).

### 27. Regali automatici: due casi limite

Gravità: Bassa. Area: dati.

Cosa succede: chi è nato il 29 febbraio non riceve mai il regalo automatico negli anni non bisestili. Chi arriverà da Bookyway avrà come data di iscrizione il giorno dell'importazione, quindi l'anniversario sarà sbagliato.

Prova: `supabase/migrations/0013_regali_automatici.sql` (confronto `MM-DD` esatto), `0003_persone_pacchetti_crediti.sql` (`iscritto_il default current_date`).

Come si corregge: il 28 febbraio negli anni non bisestili; nell'importazione da Bookyway portare la data di iscrizione vera. Costo: piccolo.

Stato: corretto in locale (migrazione 0024, `iscrittoIl` nella creazione persona). Non esiste ancora l'importazione degli allievi da Bookyway: quando ci sarà dovrà passare la data vera.

### 28. Statistiche: le disdette tardive contano come lezioni fatte

Gravità: Bassa (dubbio). Area: dati.

Cosa succede: tra le lezioni fatte ci sono anche le disdette tardive e quelle con credito restituito. Una persona che disdice sempre tardi risulta "Regolare". Se è voluto (il credito è stato usato) va scritto nella regola.

Prova: `src/domain/prenotazioni.ts:77-79`.

Come si corregge: contare solo `prenotata` per frequenza e stato, e tenere le tardive per i conti dei crediti. Costo: piccolo.

Stato: corretto in locale (`lezioniFatte` conta solo le prenotate).

### 29. Pulizia del codice e del pacchetto

Gravità: Bassa. Area: codice.

Cosa succede: niente di pericoloso, ma rende il lavoro più lento.

Prova e correzione, uno per uno:

1. Il programma è un solo file da 849 KB (232 KB compresso): Generatore, modelli dei volantini (64 KB) e `html-to-image` si scaricano anche sul telefono di chi non li usa. Caricarli solo quando si apre Contenuti (`lazy`).
2. `@phosphor-icons/core` è tra le dipendenze del programma ma serve solo allo script delle icone: spostarlo nelle dipendenze di sviluppo.
3. Cartelle vuote in `src/features` (`booking`, `content`, `events`, `packages`, `privates`, `profile`): toglierle.
4. Nel repository principale sono pronti per il commit `app/.vite/deps` (cache di Vite) e nel pacchetto pubblicato è tracciato `app/tsconfig.tsbuildinfo`: aggiungerli a `.gitignore`.
5. Le migrazioni da 0001 a 0016 non si possono incollare due volte (`create table` senza `if not exists`); i dati degli eventi di partenza stanno solo in `da-incollare/1q-eventi-confermati.sql`. Lo stato del database online non è ricostruibile solo dalle migrazioni.
6. File lunghi da dividere quando si torna a lavorarci: `Generatore.tsx` 526 righe, `Interessati.tsx` 482, `HomeStudio.tsx` 471, `Allievi.tsx` 460.

Stato: corretto in parte (Contenuti caricato solo quando serve, icone tra le dipendenze di sviluppo, cartelle vuote tolte, `.vite` e `tsbuildinfo` ignorati). Migrazioni vecchie e file lunghi non toccati.

### 30. Dipendenze con avvisi di sicurezza (solo strumenti di sviluppo)

Gravità: Bassa. Area: codice.

Cosa succede: `npm audit` segnala 8 avvisi (1 alto, 5 medi, 2 bassi), tutti in Vite, esbuild e negli strumenti che costruiscono il service worker. Riguardano il server di sviluppo sul computer di chi lavora, non l'app pubblicata: `npm audit --omit=dev` dà zero.

Prova: esecuzione di `npm audit` in una copia dell'app (sezione 7).

Come si corregge: passare a una versione di Vite e di vite-plugin-pwa supportate in una sessione dedicata, con prova completa. Nel frattempo non lasciare il server di sviluppo aperto su reti pubbliche. Costo: medio.

Stato: Non corretto, motivo: passare a Vite e vite-plugin-pwa nuovi cambia gli strumenti di costruzione e va fatto in una sessione dedicata con prova completa. Riguarda solo gli strumenti di sviluppo.

### 31. Email: mittente unico e nessun controllo dei rimbalzi

Gravità: Bassa. Area: gestione.

Cosa succede: Supabase ha un solo modello di email per il codice, quindi anche chi lavora al Pozzo riceve il codice da "Yoga Tribù". Nessuno controlla le email rimbalzate o finite nello spam.

Prova: non verificato: serve vedere in Supabase (Authentication, SMTP Settings e Email Templates) e in Resend (Domains, Logs) mittente, SPF, DKIM, DMARC e rimbalzi.

Come si corregge: un mittente neutro e firmato con i due nomi (per esempio "App degli studi"), DMARC attivo, notifica dei rimbalzi da Resend ad Andrea. Costo: piccolo. Passaggi nei pannelli.

Stato: Da decidere (decisioni, punto 5).

## 4. Cose che mancano

1. Un registro delle azioni importanti (chi ha cambiato ruoli, crediti, incassi, consensi, persone), separato dalle tabelle.
2. Le funzioni del database per crediti e prenotazioni descritte nel problema 2, con test SQL di concorrenza.
3. Test automatici con il browser dei percorsi principali (prenota, disdici, vendi, incassa, nuova persona) nei due studi.
4. Test per le schermate e per lo strato dati: oggi i 191 test coprono solo `src/domain` e la funzione dell'assistente; nessun test guarda `src/data` (dove stanno i problemi 2, 4, 8 e 15).
5. Informativa privacy e termini scritti, versione del testo registrata, consenso alla salute, gestione dei minorenni con genitore.
6. Piano guasti di una pagina, elenco degli account e di come si recuperano se Andrea non c'è (la regola dice "nessuno sostituisce Andrea", ma serve almeno un accesso di emergenza scritto e custodito).
7. Ambiente di prova separato dal database vero, per incollare le migrazioni prima lì.
8. Monitoraggio degli errori del browser senza dati personali.
9. Per l'apertura agli allievi: regole per riga per il ruolo allievo (oggi nessuna tabella le prevede, quindi un allievo non vedrebbe nulla), limite di invio dei codici, iscrizione con informativa e termini, protezione dei dati di chi si iscrive da solo (`people.user_id` oggi si può scrivere liberamente dallo staff).

## 5. Cosa non ho potuto controllare e perché

1. Lo stato del database online: quali file SQL sono stati incollati davvero, i ruoli assegnati, le impostazioni di Auth (scadenza del codice, limiti, "Allow new users to sign up"). Serve aprire il pannello di Supabase o lanciare `3-controllo-sicurezza.sql`.
2. Il comportamento reale dello Storage alla cancellazione di una foto (problema 12): serve una prova nel progetto vero.
3. Resend, Mistral (addestramento spento, limiti del piano) e Vercel: servono i pannelli.
4. Il piano di Supabase e i backup.
5. L'app installata su un iPhone e su un Android veri: icona, schermata di avvio, gesto dal bordo, tastiera che copre i campi, blocco dello scorrimento dietro le finestre su Safari. Ho provato solo nel browser con le misure del telefono.
6. Il confronto completo con il prototipo tramite stili calcolati: ho controllato misure, spazi, campi, contrasto e sbordamenti, non ogni stile riga per riga.
7. Copertura della lettura: ho letto per intero tutte le migrazioni, la funzione dell'assistente, lo strato dati di persone, prenotazioni, contatti, eventi, foto e sessione, le regole in `src/domain` su persone, prenotazioni, date, contenuto degli eventi e avvisi, e le parti dei siti che parlano con l'app. Ho letto solo in parte le schermate (Allievi, HomeStudio, Programma, Accesso, Generatore) e non ho letto a fondo `Planner`, `Statistiche` (formule), `evento-assistente.ts`, `assistente-report.ts`, `volantini.ts`, `private.ts`, `ciclo.ts`.

## 6. Ordine consigliato dei lavori

1. Ruoli: chiudere `memberships` all'app, proteggere l'email dei responsabili, aggiungere i controlli al test SQL (problema 1).
2. Crediti in un passo: funzioni del database per prenotare, disdire, vendere, restituire, con controllo dei posti e vincolo sulle iscrizioni agli eventi (problema 2).
3. Lezioni ferme e Emergenza: restituzione dei crediti automatica e pulsante di emergenza (problema 3).
4. Scadenze dei pacchetti: decisione di Andrea, consumo legato al pacchetto, test con dati veri (problema 4).
5. Errori e conferme: esiti controllati, conferme su incassi e crediti, annulla vendita e annulla incasso (problemi 8 e 9).
6. Permessi fini: percorsi solo a Sara e ai responsabili, crediti illimitati solo ai responsabili, foto per studio (problemi 10 e 12).
7. Privacy, prima parte: consenso alla salute, correzione e cancellazione delle note, consenso foto con storico, suggerimenti neutri (problemi 5, 18 e 26).
8. Privacy, seconda parte: cancellazione ed esportazione dei dati di una persona, informativa, parere del consulente (problema 6).
9. Gestione: backup e prova di ripristino, controllo che l'app risponda, avvisi di Supabase e Resend, pagina guasti, guida di avvio aggiornata (problemi 7, 25 e 31).
10. Elenchi lunghi: conti nel database e lettura a pagine (problema 15).
11. Sito e browser: link e foto solo sicuri, anti robot sul modulo, CSP (problemi 11, 13 e 19).
12. Interfaccia e pulizia: Ricorrenze e Impostazioni sul telefono, contrasti, aree di tocco, fuso di Roma, avviso di nuova versione, pacchetto più leggero, dipendenze (problemi 14, 16, 17, 20, 22, 23, 29 e 30).

## 7. Numeri

1. TypeScript (`npx tsc --noEmit -p .`): nessun errore.
2. Test (`npm test`): 191 test, 191 passati, 0 falliti.
3. Build (`npm run build`): riuscita. JS 848,58 KB (232,06 KB compresso), CSS 113,82 KB (22,76 KB compresso), avviso di Vite per il file sopra i 500 KB. Service worker con 4 file in memoria (943 KB).
4. `npm audit`: 8 segnalazioni, 0 critiche, 1 alta, 5 medie, 2 basse, tutte in strumenti di sviluppo. `npm audit --omit=dev`: 0.
5. Tabelle controllate: 32, più la vista `person_totals` e l'archivio `eventi` dello Storage. Tutte con sicurezza per riga attiva.
6. Funzioni del database controllate: 31 (27 `security definer`, tutte con `search_path` vuoto), più la funzione `assistente` su Supabase.
7. Schermate provate in galleria: 11 schede per Yoga Tribù con tre ruoli (titolare, insegnante, Sara) e il Pozzo, a 375, 320 e 1280 punti di larghezza.
8. Segreti trovati nel codice o nella cronologia di git: nessuno.

Le prove sono state fatte su una copia dell'app nella cartella temporanea della sessione, per non toccare i file del progetto. L'unico file scritto è questo.
