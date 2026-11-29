# Regole di business dell'app

Documento vivo. Ogni regola ha uno stato: **deciso** (detto dal titolare, e dove), **proposta** (idea nostra da confermare) o **aperto** (manca la risposta). Quando una regola cambia si aggiorna qui, non solo nel codice.

Aggiornato dal lavoro sul prototipo `src/pages/app-demo.astro`. I valori sono quelli dei dati finti: prima del lancio vanno confermati con i listini veri.

## Decise

| Area | Regola |
|---|---|
| Studi | Un'app e un database per Yoga Tribù (Cassola) e Pozzo dell'Eternità (Colico). Dati, orari, pacchetti e allievi separati per studio. Nessun allievo frequenta entrambi. |
| Eventi condivisi | Approfondimenti, ritiri e seminari sono in comune, con un solo numero di posti. Ogni studio vede i nomi delle iscritte e degli iscritti delle proprie persone; dell'altro studio vede solo il numero dei posti presi, mai nomi né contatti (è così che lavora il database, scelta più prudente per la privacy). Corretto l'8 novembre 2026: prima questa riga diceva che si vedevano anche i nomi dell'altro studio (decisione di ottobre 2026) ma il database non l'ha mai fatto. Se il titolare vuole i nomi anche dell'altro studio, serve una modifica al database e una scelta scritta qui. |
| Pagamenti | Nella prima versione si paga solo in studio, come oggi (contanti o POS). Nessun pagamento online, nessuna carta nell'app; eventualmente si aggiunge dopo. Dall'app si tocca "Conferma": crediti o posto sono subito attivi e il pagamento risulta "da incassare" in studio. Chi viene per la prima volta non parte dall'app: scrive su WhatsApp, prenota la prova e paga in studio. Nessuno è ancora iscritto all'app. |
| Rimborsi | Proposta accettata ("non ha molto senso ma si può"): lezione annullata dallo studio = il credito torna. Pacchetto mai usato entro 14 giorni = rimborso gestito dallo studio. Pacchetto già iniziato = nessun rimborso in denaro. Senza pagamenti online il rimborso in denaro lo fa lo studio a mano. |
| Responsabile e dati personali | Parte pratica: Andrea. Parte legale: ogni studio per i propri allievi. Richieste di accesso o cancellazione dei dati: l'app deve permetterle in automatico dal Profilo (da costruire), quindi di norma non c'è nulla da fare a mano. Con consulente privacy da verificare cosa si deve conservare per legge. |
| Notifiche e orari di silenzio | Avvisi su una lezione imminente (annullata, spostata, posto liberato) arrivano sempre, anche presto la mattina. Tutto il resto: niente notifiche push dalle 21 alle 8, resta l'email. Promemoria di una lezione presto: la sera prima. |
| Scadenza dei pacchetti | Come scritto nel sito: se c'è un problema serio (infortunio, salute) l'allievo scrive allo studio e ci si accorda. Nessuna estensione automatica. |
| Ricevute e fatture | Se ne occupa lo studio, fuori dall'app. L'app non emette nulla. |
| Incasso sugli eventi condivisi | Incassa lo studio che organizza l'evento. |
| Minorenni | Oggi c'è un solo minorenne, sopra i 14 anni. Nessun percorso speciale per ora. |
| Tesseramento, assicurazione, certificato | Non servono. |
| Famiglie e coppie | Un account per persona, nessun pacchetto condiviso. |
| Passaggio da Bookyway | Tutti scaricano l'app. Finché non l'hanno tutti si usa ancora Bookyway. Quando tutti ce l'hanno, la migrazione si fa in un weekend. Si importano allievi, crediti residui e scadenze (non lo storico). |
| Ordine di lancio (novembre 2026) | Prima tutti gli insegnanti dei due studi (non uno solo): imparano l'app e iniziano a usare le funzioni di gestione (Interessati/CRM, Programma, Allievi). Solo dopo si apre agli allievi. Rafforza il pilota della sezione 11 della skill, con più insegnanti insieme da subito invece di uno solo. |
| Disdetta di una privata confermata | L'allievo può disdire con una conferma in due passi, anche l'insegnante o l'amministrazione. L'altra parte viene avvisata e l'orario torna libero. Nessun credito in gioco (le private si pagano in studio). Resta aperta la regola per le disdette last minute delle private. |
| Errori e rete | Senza rete: banner "Sei senza rete", si vedono le prenotazioni, non si può prenotare né disdire. Errore: "Qualcosa è andato storto", crediti e prenotazioni al sicuro, un solo pulsante Riprova, nessun WhatsApp. Caricamento: blocchi grigi che brillano piano e fanno intravedere la forma della pagina (titolo, due riquadri, due righe). Niente cerchio che respira né parole "Inspira" ed "Espira": provate e tolte il 1 novembre 2026. |
| Emergenza (amministrazione) | Pagina con: elenco di oggi salvato sul telefono, restituzione dei crediti agli iscritti di una lezione (una volta per lezione, con conferma), avviso a chi è prenotato, telefono dello studio. Principio: la lezione si fa lo stesso, chi si presenta entra. |
| Presenze | Gli insegnanti non segnano le presenze una per una (troppo lavoro). Vedono l'elenco dei prenotati e toccando un nome aprono il profilo della persona, con un pulsante per tornare alla lezione. Le statistiche contano le prenotazioni, non le presenze. |
| Secondo controllo | Le scelte importanti non si fanno mai in un tocco: si apre una conferma che dice cosa succede, con "Annulla" sempre disponibile. Oggi: crediti illimitati (attivare e togliere), app assistita, incasso, restituzione di un credito, avviso a tutti gli iscritti, conferma automatica delle private, riattivare un blocco, rifiutare una richiesta di privata, disdetta di una privata, restituzione crediti d'emergenza, elimina account, blocco lezioni. Da valutare: correzione manuale dei crediti con + e −. |
| Data di nascita | Nella scheda della persona si vede la data di nascita con l'età, al posto del solo compleanno. Va raccolta all'iscrizione e modificabile dal profilo (da costruire; oggi nel prototipo è un dato finto). Per i minorenni serve il consenso di chi ne ha la responsabilità. |
| Lezione di prova e contatti | Chi chiede la prova scrive su WhatsApp, si concorda il giorno, fa la lezione in studio e paga lì. Non è iscritto all'app né quando prenota né quando fa la prova. Ogni contatto e ogni prova si segnano in "Interessati", in pochi tocchi (basta il nome), da Home o dal telefono. Dati registrati: nome, telefono, come ci ha trovato, cosa cerca, nota, data del primo contatto, prova (giorno, ora, lezione), esito. |
| Fasi dei contatti (proposta) | Interessato, Prova fissata, Prova fatta, Iscritto, Non prosegue. Dopo "prova fatta" e dopo ogni messaggio il sistema ricorda di richiamare dopo 2 giorni; si può rimandare a domani, 3 giorni o una settimana. Se la persona non si presenta, la prova torna da fissare e si richiama il giorno dopo. Motivi di chiusura (proposta): troppo lontano, prezzo, orari non adatti, non risponde, altro. |
| Iscrizione di un contatto | Si passa dal contatto alla creazione della persona con nome e telefono già compilati, e il contatto diventa "Iscritto" collegato al suo profilo. |
| Statistiche dei contatti | Indicatori con confronto col periodo precedente di pari durata: contatto → prova, presenza alla prova, prova → iscrizione (il più importante), contatto → iscritto, nuovi iscritti, tempo fino all'iscrizione. Si contano solo le persone che hanno già deciso (chi è in corso non pesa). Inoltre: percorso con i numeri per fase, fonti che portano iscritti, motivi per cui non proseguono, dove si perdono più persone (prima della prova, assenti, dopo la prova) con un suggerimento, e fidelizzazione (attivi, in pausa, a rischio, pacchetti in scadenza, permanenza media, lezioni al mese a persona). |
| Storico nelle statistiche | Ogni dato delle statistiche (numeri in alto, barre, percentuali, gruppi di persone, fonti, motivi, eventi) si apre sulla sua storia completa: totali, andamento nel tempo (per mese, o per settimana per i contatti) e l'elenco di tutto quello che lo compone, con ricerca. Si può andare più a fondo (da un grafico al mese) e tornare indietro passo passo. Dalle righe con una persona si apre il suo profilo e si torna alla statistica. |
| Avvisi a un gruppo | Gli insegnanti e l'amministrazione mandano notifiche a un gruppo. I gruppi sono i tag che lo studio mette sulle persone (anche nuovi, per esempio Schiena e Cervicali), più chi ha frequentato una lezione di recente e chi è in una situazione (in prova, in scadenza, a rischio, in pausa, dati da completare). Più gruppi insieme: chi è in più gruppi riceve una volta sola. Due tipi: "Novità e proposte" arriva solo a chi ha accettato le comunicazioni dello studio; "Avviso importante" (cambi di orario, cose da sapere) arriva a tutto il gruppo e non si usa per promuovere. Prima di inviare c'è sempre una conferma con il numero di persone, si vede chi la riceve e chi resta fuori, e resta uno storico degli inviati. I tag che riguardano la salute (Infortunio, Gravidanza, Schiena, Cervicali) servono per scegliere il gruppo, ma nel testo non si scrive mai la condizione della persona. Gli insegnanti vedono solo i gruppi delle proprie lezioni. Da verificare con il consulente privacy l'uso dei tag di salute per i messaggi. |
| Raccolta dei dati personali | Il momento c'è e dipende da come arriva la persona. 1) Primo contatto su WhatsApp: lo studio segna nome, telefono, come ci ha trovato, cosa cerca (in Interessati). 2) Prova in studio: niente da aggiungere. 3) Iscrizione fatta dallo studio (da contatto o da "Nuova persona"): data di nascita, come ci ha conosciuto (già riportato dal contatto), consegna dell'informativa privacy, consenso facoltativo alle novità. 4) Primo accesso all'app: nome, cognome, telefono, data di nascita (obbligatoria), come ci ha conosciuto (facoltativo), informativa e termini obbligatori, novità facoltative. 5) Dopo: la card "Completa il tuo profilo" in Home finché mancano dati. 6) Lo studio vede in ogni scheda cosa manca ("Dati da completare"), può chiederlo alla persona con un messaggio, o inserirlo a mano quando lo raccoglie a voce. Il gruppo "Dati da completare" si può anche usare per mandare un avviso. Proposta da confermare: sotto i 14 anni non ci si iscrive da soli ma serve un genitore; tra 14 e 18 il consenso di un genitore si raccoglie in studio. |
| Avvisi ricevuti | L'allievo ritrova nel Profilo tutti gli avvisi dello studio, con i nuovi in evidenza. |
| Statistiche e cookie nell'app | Nessun cookie pubblicitario né registrazione dello schermo. Statistiche anonime facoltative, attivabili dal Profilo. |
| Tema del mese | Per ora solo Yoga Tribù. Al Pozzo è nascosto, insieme alla scheda Ciclo del Programma. |
| Titolo della pagina | "Yoga Tribù · App" oppure "Pozzo dell'Eternità · App", in base allo studio. |
| Approfondimenti | 30 euro per chiunque abbia l'app. Nessun prezzo diverso per chi ha un abbonamento. |
| Disdetta | Più di 2 ore prima: conferma in due passi, il credito torna subito. Meno di 2 ore: si può disdire, il credito non torna e lo studio viene avvisato. Lo studio può restituire il credito se l'imprevisto è vero. |
| Lezione spostata dallo studio | Gli iscritti sono avvisati e possono disdire anche all'ultimo, con il credito che torna. Se cambia il giorno, le prenotazioni saltano e i crediti tornano. |
| Lezioni private | Ogni insegnante decide quando è disponibile (ogni settimana e per singole date). L'allievo vede solo quegli orari. Conferma automatica per default, spegnibile dall'insegnante. Le private non usano i crediti del pacchetto. |
| Prove | Lezione di prova a Yoga Tribù: 10 euro. Prima lezione al Pozzo: gratuita, iscrizione 20 euro una sola volta. |
| Pacchetti Yoga Tribù | Singola 20 euro, 10 lezioni 150 euro (3 mesi), 20 lezioni 240 euro (4 mesi), 25 lezioni 250 euro (2 mesi). |
| Pacchetti Pozzo | 4 lezioni 60, 8 lezioni 90, 12 lezioni 150, 24 lezioni 240 euro. Senza scadenza. Private individuale 40 euro; duo, trio e gruppo su richiesta. |
| Accesso | Codice via email, Apple, Google. Nessuna password. Allievi assistiti: la persona in studio fa il setup. |
| Ruoli | Allievo; insegnante (vede e gestisce le proprie lezioni); amministrazione (Glenda, Mattia: tutto il proprio studio); gestione (Andrea: anche statistiche e Wrapped). |
| Telefono e computer | Telefono: solo l'essenziale. Funzioni complesse (ciclo editoriale, contenuti, ricorrenze) solo su computer. Le statistiche ci sono anche sul telefono. |
| Notifiche | Email sempre, push in aggiunta. Niente messaggi WhatsApp automatici. Se le notifiche sono spente, si spiega come attivarle (non si può aprire le impostazioni dall'app). |
| Privacy allievi | Un allievo non vede chi altro ha prenotato una lezione, né nomi né cognomi. |
| Contenuti social | Post, storie e caroselli si generano dai template di `contenuti/template`, solo da computer, per Andrea, Glenda e Mattia. |

## Proposte da confermare

- Lista d'attesa: quando si libera un posto, avviso al primo in lista con 30 minuti per confermare, poi passa al successivo. Nelle ultime 2 ore il posto si offre a tutti.
- No-show (prenotato e non presentato): si perde il credito come per la disdetta tardiva.
- Prova gratuita o a 10 euro: una sola per persona, riconosciuta da email e telefono.
- Telefono obbligatorio all'iscrizione, per avvisi urgenti.
- Congelamento del pacchetto per infortunio o gravidanza, con certificato, deciso dall'amministrazione.
- Crediti regalo (compleanno, anniversario): scadono come il pacchetto.

## Aperte (servono decisioni del titolare)

1. Come si avvisano gli allievi della migrazione da Bookyway (cosa si importa e il metodo sono decisi).
2. Nessuna persona che sostituisce Andrea (deciso). Resta da decidere a quale email e carta intestare gli account dei servizi, e un accesso di emergenza.
6. Regola per le disdette last minute delle lezioni private (oggi nessun limite).
3. Tema del mese e ciclo delle stagioni al Pozzo: il titolare ci deve pensare.
4. Colore della primavera (verde o giallo): rimandato.
5. Licenza del font Optima del Pozzo: rimandato, da controllare prima del lancio.

## Contatti: fasi, richiamo, importazione (deciso, novembre 2026)

Confermate come proposto, per sbloccare la prima fetta dell'app (CRM Interessati):
- **Fasi**: Interessato, Prova fissata, Prova fatta, Iscritto, Non prosegue.
- **Richiamo**: 2 giorni dopo "prova fatta" e dopo ogni messaggio senza risposta; rimandabile a domani, 3 giorni o una settimana.
- **Motivi di chiusura**: troppo lontano, prezzo, orari non adatti, non risponde, altro.
- **Importazione**: i contatti non si importano da Bookyway (non li gestisce) né da WhatsApp in automatico (nessuna API collegata all'inizio). Si parte da zero nell'app; i contatti già aperti su WhatsApp li inserisce lo studio a mano nelle prime settimane, quando ha tempo, con l'importazione da elenco/csv già prevista.
- **Vecchie fasce**: "In prova" tra gli allievi e "Prove da seguire" in Da contattare si chiudono e si spiegano agli insegnanti nella formazione: da ora in poi tutto passa da Interessati.

## CRM Interessati: promemoria, messaggi, importazione, campi su misura (ottobre 2026)

1. **Promemoria da soli.** Quattro regole che si accendono e spengono da "Cosa ti ricordiamo da soli" in Interessati: il giorno prima della prova (messaggio già scritto, "Da avvisare" in Home e nella scheda), due giorni dopo la prova, dopo due giorni senza risposta, il giorno dopo un'assenza. I giorni sono fissi nel codice per ora. Nel prototipo il messaggio non parte davvero: lo studio lo controlla e lo invia con un tocco. Nell'app vera l'invio automatico via WhatsApp richiede l'API ufficiale (WhatsApp Business) e il consenso di chi riceve: decisione da prendere.
2. **Messaggi nella scheda del contatto.** Ogni messaggio inviato resta nello storico (con il testo). "Ha risposto" registra la risposta e rimette il contatto da richiamare oggi. La scheda mostra "Hai scritto 2 giorni fa, senza risposta" o "Ha scritto ieri: tocca a te". Per ora la risposta si segna a mano, perché WhatsApp non è collegato.
3. **Importazione.** Si incolla un elenco (o si carica un .csv) e prima di aggiungere si controllano i doppioni per telefono e per nome, anche tra gli allievi. Non si aggiungono le righe già presenti, ripetute, senza nome o con telefono incompleto. I contatti importati non creano richiami.
4. **Campi su misura.** Le domande sui contatti (obiettivo, esperienza, orario preferito, ...) si aggiungono e si tolgono da Impostazioni, Campi dei contatti (solo computer, solo responsabili). Tipi: scelta tra risposte, testo libero, sì o no. Non si chiedono dati sulla salute in questi campi senza consenso. I valori finiscono nel rapporto per l'AI.

## Consenso a foto e video (ottobre 2026)

1. **Dove si chiede.** Al primo accesso (facoltativo, scelta "Va bene" o "No, grazie", mai preselezionata), da una card in Home se non ha risposto, e in Profilo, Privacy e dati, dove si cambia o si ritira in ogni momento (il ritiro chiede conferma). Rispondere no non toglie niente all'allievo: viene alle lezioni come tutti.
2. **Cosa registra l'app.** Chi, quando, da dove (app o studio) e quale versione del testo (`IMM_VER`). Ogni cambio finisce nella cronologia della persona.
3. **Chi non ha l'app** (prova, ospiti di eventi e ritiri) non ha consenso: negli elenchi risulta "No foto". Lo studio può registrare il consenso firmato su carta dalla scheda, "Foto e video", "Da chiedere".
4. **Minorenni.** Per chi ha meno di 18 anni vale solo il consenso firmato da un genitore, registrato dallo studio con la casella dedicata. La risposta data nell'app non basta.
5. **Per chi fotografa.** Nella pagina di ogni lezione compare "Se fai foto o video: non fotografare ...", e negli elenchi i nomi senza consenso hanno "No foto". In Allievi c'è il filtro "No foto".
6. **Contenuti.** Nella bozza della didascalia del planner c'è il promemoria di controllare il consenso di chi è in foto. Il rapporto per l'AI ha la colonna "Consenso foto" e il gruppo "No foto", senza nomi.
7. **Il testo è un segnaposto** ("Testo di prova, da far approvare allo studio"). Durata, usi, revoca e eventuale informativa dedicata vanno scritti da chi segue la privacy dello studio. Non è un parere legale.
8. **Da decidere:** come raccogliere il consenso degli ospiti degli eventi, cosa fare delle foto già pubblicate di chi ritira il consenso, e se serve un consenso diverso per sito, Instagram e stampa.

**Regola di testo sulla data di nascita (novembre 2026):** nell'app non si promette mai un regalo. Il motivo scritto è solo "per farti gli auguri di compleanno e per sapere se sei maggiorenne". La lezione in omaggio la decide lo studio caso per caso dalla pagina Ricorrenze; l'allievo la vede solo quando arriva.

## Decisioni prese dal prototipo dopo il controllo del 1 novembre 2026 (da confermare)

1. **Lista d'attesa:** per entrare serve almeno un credito (o crediti illimitati). Quando si libera un posto entra automaticamente chi aspetta, e il credito si scala allora. Se non ha un credito, resta in lista e riceve un avviso una volta. Da decidere ancora: tempo massimo per confermare, ordine con più persone in lista, cosa succede se l'orario è troppo vicino.
2. **Ora delle lezioni:** è sempre l'ora di Roma, per tutti, anche con il telefono in un altro fuso.
3. **Crediti:** ogni movimento passa da un'unica funzione e lascia una riga nel registro con il saldo, che non si riscrive. Nell'app vera è una tabella che si può solo aggiungere (`credit_ledger`).
4. **Testi scritti dalle persone** non si mostrano mai come HTML. Nell'app vera lo garantisce il framework, più una CSP sul server.
5. **Nota di salute:** arriva allo studio solo dopo il salvataggio con il consenso registrato.
6. **Pagina del prototipo:** non si pubblica in produzione (`ABILITA_APP_DEMO=1` per un build di prova).

## Percorsi di Sara (novembre 2026, prototipo, da confermare)

Sara Zampierin, ostetrica, tiene a Yoga Tribù serie da 4 incontri, una volta ogni tanto. Sono eventi di tipo `percorso` con un passo: gravidanza, neonatale, post parto, per tutti. Date, orari e testi vengono dai volantini in `contenuti/sorgenti`.

1. **Solo Yoga Tribù.** Il campo `solo: 'tribu'` li nasconde nell'app del Pozzo.
2. **Posti: 15 per ora, da confermare con Sara.** Il prezzo non c'è sui volantini: ci si iscrive scrivendo a Sara (`suRichiesta: true`). Quando c'è un prezzo si toglie il flag e l'iscrizione passa dal pagamento normale.
3. **Al completo** significa posti finiti oppure iscrizioni chiuse a mano da Sara o dai responsabili (`evCompleto`). Chi arriva dopo può mettersi in lista; Sara vede quante persone sono in lista.
4. **La scala dei passi** è: gravidanza, poi neonatale e post parto, poi per tutti, poi le lezioni dello studio. Chi ha finito un passo vede nella Home "E adesso?" con i passi successivi; se non c'è un'edizione aperta può chiedere "Avvisami".
5. **Sara ha la barra degli altri insegnanti più Percorsi.** Home è su misura per lei (richieste da confermare, persone a cui proporre il passo dopo), il resto è come per gli altri insegnanti: Allievi, Interessati, Programma, Da contattare. I responsabili vedono la stessa scheda Percorsi insieme al resto.
6. **Il passo successivo si propone a mano.** Sara vede chi ha finito un percorso e un messaggio già scritto da modificare e copiare. Il messaggio parte solo se la persona ha accettato gli avvisi. Niente invii automatici finché non c'è l'API ufficiale di WhatsApp.
7. **Cosa ti interessa lo sceglie la persona** (Profilo, Notifiche): pavimento pelvico, gravidanza e dopo il parto, massaggio neonatale. Le novità di Sara compaiono solo per i temi scelti. Mai spuntato in anticipo.
8. **Regola ferma:** l'etichetta "Gravidanza" e le note di salute servono solo all'insegnante per adattare la lezione. Non guidano mai un messaggio promozionale, e non si sceglie nessuno per genere. "Per tutti" vale per tutti: si propone a chi ha scelto il tema.
9. **Numero di Sara:** 347 109 8694, come sui volantini. È l'unica eccezione al numero dello studio e vale solo per i percorsi.
10. **Da decidere:** costo dei percorsi, numero di posti per ogni passo, tempo per accettare un posto liberato dalla lista, e quali lezioni dello studio proporre dopo "per tutti".

## Opzione aperta: messaggistica nell'app (novembre 2026, da decidere più avanti)

Non è nel prototipo. Due livelli: avvisi dallo studio all'allievo (app, notifiche, email di ripiego) e chat a due vie. Costo mensile in più stimato quasi nullo (Resend gratuito fino a 3.000 email, messaggi in tempo reale già compresi in Supabase Pro); WhatsApp automatico costerebbe a messaggio e va approvato da Meta. Costi veri: tempo di costruzione, revisione della privacy (messaggi con Sara su gravidanza e salute) e orari di risposta. WhatsApp resta comunque per chi non ha l'app e per i contatti nuovi. Prezzi da riverificare prima di decidere.

## Posti finiti: cosa vedono i responsabili e cosa vede chi si iscrive (novembre 2026)

1. **Per i responsabili (Andrea, Glenda; al Pozzo anche Mattia).** In Home compare "Appena al completo" per ogni evento con i posti finiti o con iscrizioni chiuse a mano: percorsi, workshop, seminari, ritiri. Accanto a Home c'è un numero con quanti ancora non sono stati visti. "Ho visto" lo toglie dal numero, ma l'evento resta nell'elenco "Posti degli eventi" finché non riparte. Ogni riga dice quante persone sono in lista e, per Yoga Tribù, quanti contenuti del planner vanno tolti. Da ogni riga si possono chiudere o riaprire le iscrizioni.
2. **Nell'app vera** lo stesso evento deve anche mandare un avviso al telefono e un'email ai responsabili nel momento in cui i posti finiscono.
3. **Percorsi di Sara: richiesta e conferma.** Chi chiede di iscriversi è "In attesa di conferma": il posto è tenuto, ma l'app non dice "iscritto". Sara vede la richiesta in cima a Percorsi (e in Home) e la conferma dopo aver concordato il costo. Quando c'è un prezzo e il pagamento è dall'app, la conferma coincide con il pagamento.
4. **La scheda di un percorso** mostra giorno e ora, i quattro incontri come date, il luogo, chi lo conduce (con la qualifica dei volantini) e se il posto è libero, tenuto o al completo.
