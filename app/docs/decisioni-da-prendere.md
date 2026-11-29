# Decisioni da prendere

Queste cose non si fanno da sole: servono tue risposte. Non ho implementato niente finché non rispondi. Sono in ordine di importanza.

## 1. Come scadono i pacchetti (problema 4)

Oggi i crediti di un pacchetto scaduto restano usabili per sempre, e "in scadenza" è sbagliato per chi ha avuto un pacchetto scaduto.

Opzioni:
1. Si consuma prima il pacchetto che scade prima. Alla scadenza i crediti rimasti si azzerano con una riga nel registro.
2. Come la 1, ma i crediti rimasti non si azzerano: lo studio decide caso per caso (per esempio una proroga).
3. I pacchetti non scadono mai. Si tolgono le scadenze dal listino.

Raccomandazione: la 2. È la più gentile e ti lascia il controllo; l'app avvisa quando un pacchetto è scaduto con crediti rimasti.
Serve da te: quale opzione, e se ci sono eccezioni (pacchetti congelati per infortunio o gravidanza).

## 2. Note di salute e consenso (problemi 5 e 18)

Le note di salute e i tag come Gravidanza si salvano senza registrare nessun consenso. Il consenso alle foto si cambia con un tocco, senza storico, e i minorenni non sono distinti.

Opzioni:
1. Consenso alla salute con data e versione del testo, nota di salute accettata solo se c'è il consenso, correzione e cancellazione delle note per i responsabili con traccia. Consenso foto con storico.
2. Solo le note scritte dagli insegnanti, senza dati di salute nell'app, e le informazioni di salute restano a voce.

Raccomandazione: la 1, dopo il parere di chi segue la privacy.
Serve da te: il nome del consulente privacy, il testo del consenso e la regola per i minorenni (consenso del genitore).

## 3. Cancellare ed esportare i dati di una persona (problema 6)

Oggi una persona si può solo disattivare. Non c'è nessuna esportazione.

Opzioni:
1. Un pulsante per i responsabili "Cancella i dati di questa persona" che toglie dati personali e note e tiene in forma anonima ciò che la legge chiede di conservare, più un file di esportazione dalla scheda.
2. Cancellazione fatta a mano da chi gestisce l'app su richiesta.

Raccomandazione: la 1.
Serve da te: dal commercialista, cosa va conservato e per quanto tempo (acquisti e incassi); dal consulente privacy, i testi.

## 4. Backup e controllo che l'app funzioni (problema 7)

Non c'è una procedura per tornare indietro se una migrazione rovina una tabella, né un avviso se l'app o le email non funzionano. Sul piano gratuito di Supabase non ci sono backup scaricabili.

Cosa fare, nei pannelli:
1. Passare al piano a pagamento di Supabase quando entrano gli allievi (backup giornalieri).
2. Provare un ripristino su un progetto di prova.
3. Un controllo gratuito esterno che apre l'app ogni pochi minuti.
4. Attivare gli avvisi email di Supabase e di Resend verso di te.

Raccomandazione: tutti e quattro, il primo prima di far entrare gli allievi.
Serve da te: l'ok alla spesa del piano e l'accesso ai pannelli.

## 5. Mittente delle email e rimbalzi (problema 31)

Supabase ha un solo modello di email per il codice: anche chi lavora al Pozzo lo riceve da "Yoga Tribù". Nessuno controlla le email rimbalzate o finite nello spam.

Opzioni:
1. Un mittente neutro con i due nomi (per esempio "App degli studi"), DMARC attivo e avviso dei rimbalzi da Resend verso di te.
2. Lasciare com'è.

Raccomandazione: la 1.
Serve da te: il nome del mittente e l'accesso a Supabase (Authentication) e a Resend.

## 6. Elenco di oggi senza rete (parte del problema 14)

L'avviso "Nuova versione, tocca per aggiornare" è fatto. Senza rete l'app non mostra le lezioni di oggi.

Opzioni:
1. Salvare sul telefono, solo per il giorno e cancellato all'uscita, l'elenco delle lezioni di oggi con i nomi.
2. Salvare solo orari e numero di prenotati, senza nomi.
3. Niente: in emergenza si usa la pagina Emergenza stampata.

Raccomandazione: la 2, che non tiene nomi sul telefono; la 1 solo dopo il parere del consulente privacy.
Serve da te: quale opzione.

## 7. Nomi degli iscritti agli eventi condivisi (problema 24)

Ho corretto la regola scritta per farla coincidere con il database: ogni studio vede i nomi dei propri iscritti e dell'altro studio solo il numero. Prima la regola diceva che si vedevano anche i nomi dell'altro studio (tua scelta di ottobre).
Serve da te: conferma che va bene così. Se vuoi i nomi dell'altro studio serve una modifica al database.

## 8. Anti robot sul modulo del sito (parte del problema 11)

Ho messo il limite per indirizzo nel database. Per fermare del tutto i programmi automatici serve una verifica gratuita tipo Cloudflare Turnstile.
Serve da te: aprire un account Cloudflare gratuito e darmi la chiave pubblica del sito (la chiave segreta si mette solo nei segreti di Supabase, mai in chat).
