# L'assistente (progetto del 7 novembre 2026, rifatto l'8 novembre)

Un assistente dentro l'app. La funzione principale: **Andrea o Glenda gli scrivono un messaggio (o lo dettano con il microfono della tastiera del telefono) e lui prepara l'evento e il contenuto.** In più conosce i numeri dello studio e risponde con pulsanti. Non fa mai niente da solo: ogni passo che cambia qualcosa passa dalla Conferma, e si pubblica a mano su Instagram (l'app non pubblica).

## Cosa è cambiato e perché

La prima idea era una chat libera con Claude (Anthropic). Andrea l'ha scartata l'8 novembre: modello sprecato per cose semplici e ripetitive, troppo costoso, uso molto basso. Ora:

1. **Domande e report: solo codice.** Nessun modello, nessun costo, risposta istantanea, nessun dato esce dall'app, nessuna invenzione.
2. **Il modello serve solo a due cose**, sempre per chi gestisce lo studio: capire il messaggio che descrive un evento e scrivere la bozza di una didascalia. Fornitore: **Mistral** (società europea), piano gratuito.
3. **Rete di sicurezza:** se Mistral non risponde o il gratuito è finito, la bozza è quella standard che il Planner già scrive a codice (funzione `didascalia`); per l'evento si compila un modulo semplice (data, ora, titolo...) già precompilato con quello che il codice ha capito. L'app non resta mai senza.

## Decisioni di Andrea (7 e 8 novembre 2026)

1. **Lo usano tutti gli insegnanti**, ma ognuno vede solo ciò che l'app già gli fa vedere: un insegnante le sue lezioni e i suoi allievi, Andrea e Glenda tutto lo studio. Mai dati dell'altro studio. Le letture passano dal database con il login della persona (regole di accesso già esistenti), mai con una chiave di servizio.
2. **Risponde e propone, tu confermi.** Ogni suggerimento confermato o scartato finisce in un registro (chi, quando, cosa).
3. **Verso il servizio esterno partono solo informazioni pubbliche.** Mai nomi, telefoni, email, note, note di salute, date di nascita, tag come Gravidanza, foto.
4. **Costo praticamente zero.**

## Il flusso principale: dal messaggio all'evento (solo Andrea e Glenda)

Nella schermata Assistente, scheda "Scrivigli un messaggio": campo di testo (si può dettare con il microfono della tastiera del telefono: l'audio non va a nessun servizio). Sotto il campo: "Scrivi solo i dati dell'evento: niente nomi di allievi né telefoni".

1. **Capire.** Il messaggio ("c'è un nuovo approfondimento domenica 22 novembre alle 9 a Colico, 40 euro, 30 per chi è iscritto, con Glenda e Mattia") va a Mistral, che restituisce dati grezzi: tipo, titolo, data, ora, luogo, prezzo, prezzo per gli iscritti, insegnanti, posti, "anche all'altro studio".
2. **Controllare (il codice, mai il modello).** Le date relative ("domenica 22", "il 15", "domani") si risolvono con la data di oggi in Italia; si rifiutano se passate, impossibili o se il giorno non torna con la data. Luogo predefinito: lo studio di chi scrive ("Colico" e "Cassola" diventano il luogo come scritto nel Programma). Prezzo e posti solo se detti (senza prezzo: "su richiesta"; senza posti: quelli di partenza, dichiarati nel riepilogo). "Anche all'altro studio" solo se detto.
3. **Una domanda alla volta.** Se manca qualcosa: prima il tipo ("Che cosa è: un approfondimento, un seminario, un incontro o un ritiro?"), poi il giorno ("Che giorno è?"), poi l'ora ("A che ora comincia?"), per i ritiri quando finiscono. Mai un interrogatorio.
4. **Conferma.** "Ho capito: Approfondimento, domenica 22 novembre, 9:00, Colico, 40 euro (30 per chi è iscritto), con Glenda e Mattia. Giusto?" Solo con il pulsante Conferma crea l'evento, come fa il Programma. Gli eventi li creano solo i responsabili (regola già nel database): gli insegnanti non vedono questo flusso.
5. **Il Planner** genera già da solo i post dell'evento nuovo: l'assistente non li rifà.
6. **La foto.** Prima una ricerca a codice nella galleria del Generatore (foto del sito) per parole chiave: tipo, titolo, luogo, insegnanti. Se una corrisponde chiaramente la usa e lo dice; altrimenti propone fino a 3 con anteprima; se nessuna va bene "Mandami la foto" (campo file, la foto resta nel browser).
7. **Il Generatore già compilato** ("Apri il Generatore"): dati dell'evento e foto, per fare post 4:5, carosello o storie come oggi. La bozza della didascalia nasce come prevista: Mistral, con la bozza standard di ripiego.
8. **Registro.** Evento creato, foto scelta e bozza scritta restano nel registro delle azioni (chi, quando, cosa).

Limiti: 10 messaggi al giorno a persona e 20 per studio. Frase al limite: "Per oggi hai finito i messaggi all'assistente. Questa volta compila tu i campi." Un messaggio con un telefono o un'email non parte ("Scrivi solo i dati dell'evento: niente nomi di allievi né telefoni.").

## I pulsanti (numeri e domande pronte)

Pulsanti nella schermata Assistente (menù su computer, su telefono da Home, "Altro"):

1. **Cosa è importante questa settimana**: al massimo cinque righe (occupazione degli ultimi 7 giorni, posti liberi nei prossimi 7, contatti nuovi, prossimo evento, e per i responsabili un suggerimento da valutare).
2. **Com'è l'occupazione?** Ultimi 30 giorni, confronto con i 30 prima, pratiche con abbastanza dati, orario più pieno e più vuoto.
3. **Quanti posti liberi?** Prossimi 7 giorni: liberi, lezioni più vuote, lezioni al completo con lista d'attesa.
4. **Interessati nuovi**: ultimi 7 giorni, da dove arrivano, a che punto sono, persone nuove iscritte.
5. **Prossimi eventi**: iscritti e posti (mai i Percorsi).
6. **Cosa promuovere questa settimana** (solo Andrea e Glenda): l'algoritmo di `algoritmo-contenuti.md` con punteggio per pratica, il perché in una riga e al massimo due suggerimenti con Conferma o Scarta.
7. **Scrivi una bozza con l'assistente** (Planner e Generatore, solo Andrea e Glenda): una didascalia scritta da Mistral, da rileggere. Arrivando dal flusso dell'evento parte da sola.

Ogni risposta dice da quali numeri arriva. Quando ci sono meno di 20 prenotazioni nel periodo lo dice ("pochi dati") e non trae conclusioni.

### Come ragiona "Cosa promuovere"

Per ogni pratica un bisogno da 0 a 100: posti vuoti nelle prossime due settimane (peso 40), calo dell'occupazione tra le ultime 4 settimane e le 4 prima (25), richieste senza prova fatta negli ultimi 30 giorni (15), normalizzato su 80. Il quarto ingrediente dell'algoritmo, "da quanto non se ne parla" (20), non c'è ancora: l'app non registra i post per pratica. Poi sceglie il contenuto:

1. pratica piena o con lista d'attesa: **non promuovere**, un suggerimento interno ("valuta una lezione in più") e una storia "si libera un posto";
2. richieste senza prova fatta: portare alla prima lezione (carosello o post; qui, e solo qui, il prezzo della prova);
3. occupazione buona e stabile: un post 4:5 con un consiglio di pratica;
4. posti vuoti e poche richieste: un carosello per far conoscere la pratica.

Mai Reel, nessun confronto con altre pratiche o altri studi, niente classifiche nei testi, nessuna proposta per le pratiche con meno di 20 prenotazioni. Un suggerimento già registrato nell'ultima settimana non torna. Pesi e soglie sono in un unico punto (`assistente-report.ts`), da portare nelle Impostazioni.

## Cosa non fa

1. Non vede nomi né persone. Quello resta nelle schermate dell'app (Allievi, Da contattare).
2. Non scrive messaggi agli allievi, non pubblica, non prenota, non tocca crediti o incassi. "Conferma" vuol dire "presa in carico": resta nel registro.
3. Non guarda i soldi (incassi, da incassare): restano nelle Statistiche.
4. Nessuna chat libera su altri argomenti: il campo di testo serve solo a descrivere un evento.
5. Non scrive bozze per Salute femminile e Percorsi: per quelle la bozza è sempre quella standard, da rileggere con attenzione.

## Chi vede cosa

1. **Andrea e Glenda**: tutti i numeri dello studio, i suggerimenti, il registro, le bozze.
2. **Un insegnante**: i numeri delle sue lezioni (il suo nome nell'orario), le prenotazioni, gli interessati e le persone che l'app già gli mostra; i report, non le proposte né le bozze.
3. **Altro studio**: mai. Lo studio arriva dall'indirizzo con cui si è aperta l'app e il database controlla che la persona ne faccia parte.

## Dati che escono (verso Mistral)

**Per capire un messaggio:** il testo scritto o dettato (non può avere telefoni né email), la data di oggi e i dati dell'evento già capiti (tipo, titolo, date, ora, luogo, prezzi, posti, nomi degli insegnanti che tengono l'evento, perché li ha scritti chi invia). Non serve altro. L'audio non parte mai.

**Per una bozza**, a ogni richiesta:

1. Le istruzioni fisse (regole di marca e di tono). Nessun dato.
2. Il formato (carosello, post, storie) e lo scopo del post ("annunciare", "ricordare"...).
3. Titolo, tipo, date e luogo dell'evento (sono già pubblici sul sito) e l'obiettivo del post.
4. La quota in euro, **solo** nei contenuti per iscriversi.
5. Al massimo il nome di una pratica e due numeri (occupazione, posti liberi), se serviranno.

**Non partono mai**: nomi di persone (allievi, interessati, insegnanti), telefoni, email, note, salute, tag, foto, importi di persone, identificativi. Non parte nemmeno chi tiene l'evento. Il numero di telefono e gli hashtag li aggiunge il codice dalla bozza standard: il modello non li scrive.

La funzione rifiuta richieste con email o telefoni e non parte per Salute femminile e Percorsi. La bozza di ritorno è controllata dal codice: scartata (e si usa la standard) se parla di Reel, contiene telefoni, email, link, hashtag, gravidanza, un prezzo non previsto, o (per il Pozzo) nomina Yoga Tribù. Trattini lunghi, grassetto ed elenchi si tolgono.

Da fare prima di usarla con tutti: spegnere l'addestramento nella console di Mistral e aggiornare l'informativa privacy (vedi i passi).

## Costi e limiti

1. **Report e domande: zero**, girano nell'app.
2. **Bozze: piano gratuito Mistral ("Experiment")**, costo previsto zero. I limiti del piano (richieste al minuto e al mese) li vede Andrea nella console: non ho potuto verificarli sulle pagine pubbliche.
3. **Limiti nostri**: bozze 5 a persona e 10 a studio al giorno; messaggi 10 a persona e 20 a studio al giorno. Si cambiano in `studio_settings`, chiave `assistente_limiti`, valore `{"bozza": {"persona": 5, "studio": 10}, "messaggio": {"persona": 10, "studio": 20}}`. Al limite: "Per oggi hai finito le bozze (o i messaggi) con l'assistente", con la bozza standard o il modulo da compilare.
4. Ogni bozza è registrata in `assistant_usage` (chi, studio, giorno, parole in entrata e in uscita).
5. Il modello è un'unica costante (`MODELLO_BOZZE`, oggi `mistral-small-latest`: il nome che Mistral tiene sul suo modello piccolo; la pagina dei modelli non dice a quale versione punta oggi, la versione fissa più recente elencata è `mistral-small-2603`, Mistral Small 4). Per bloccare una versione si scrive l'id fisso. Il supporto dell'italiano non è dichiarato nelle pagine di Mistral: la qualità si giudica con le prime bozze, che comunque rilegge una persona.

## Rischi e come li evitiamo

1. **Un dato personale finisce a Mistral.** Per le bozze partono solo campi fissi ripuliti dal codice; per i messaggi il testo libero: la scritta sotto il campo lo vieta e il codice blocca telefoni ed email (sia nell'app sia nella funzione). Salute femminile e Percorsi non partono. Rischio residuo: un nome di persona scritto nel messaggio senza altri indizi.
1b. **L'assistente fa una cosa sbagliata.** Il modello non decide mai: capisce le parole, il codice controlla e risolve le date, e l'evento nasce solo dopo "Giusto?" e Conferma. Una data ambigua, passata o incoerente non passa mai.
2. **L'addestramento sui dati.** Nel piano gratuito Mistral può usare i dati per migliorare i modelli salvo opt-out: si spegne nell'Admin Console (Privacy, "Anonymous improvement data"). Passo di Andrea, da fare prima del primo uso. Anche così partono solo informazioni pubbliche.
3. **Una bozza sbagliata o fuori tono.** È sempre una bozza: si vede con "rileggila", la usa chi conferma. Il codice scarta le bozze che rompono le regole.
4. **L'assistente vede più del dovuto.** I report usano le stesse letture dell'app, con il login della persona: valgono le regole di accesso. Il controllo `2s` prova che un insegnante non legge né scrive le proposte, che uno studio non usa l'altro, che nessuna tabella è aperta a chi non è entrato.
5. **Si finisce senza bozza.** Se Mistral non risponde o il gratuito è finito, resta la bozza standard con una frase chiara.
6. **La chiave finisce dove non deve.** È un segreto della funzione su Supabase (`MISTRAL_API_KEY`), mai nel codice, nell'app, nei file o in chat. Prima di ogni pubblicazione si cerca nel diff.
7. **Qualcuno chiama la funzione senza essere entrato.** La funzione controlla il login e il ruolo prima di chiamare Mistral.

## Passi per Andrea (uno alla volta, ti guido io)

1. Incollare in Supabase `app/supabase/da-incollare/1s-assistente.sql`, poi `2s-controllo-assistente.sql` (deve finire con un messaggio rosso voluto e righe che iniziano con OK).
2. Creare l'account gratuito su Mistral (piano "Experiment").
3. Spegnere l'addestramento: Admin Console, Privacy, "Anonymous improvement data".
4. Creare una chiave API dedicata.
5. Metterla come segreto in Supabase (Edge Functions, Secrets, nome `MISTRAL_API_KEY`). Mai in chat.
6. Creare la funzione `assistente` in Supabase (Edge Functions, "Via editor", nome esatto `assistente`) incollando `app/supabase/functions/assistente/index.ts`; togliere la spunta a "Verify JWT" (il login lo controlla la funzione).
7. Pubblico io l'app dopo che hai visto il risultato.
8. Prova con un messaggio vero (un evento di prova, poi lo togli dal Programma) e con una bozza dal Planner; dopo una settimana guardare l'uso in `assistant_usage` e i limiti nella console di Mistral.
9. Informativa privacy: aggiungere Mistral tra i fornitori che ricevono informazioni pubbliche degli eventi per scrivere le bozze. Da far vedere a chi segue la privacy.

## Come si prova senza spendere

1. Pagina di prova (`#galleria`, solo sviluppo): schermata Assistente con prenotazioni dimostrative; messaggi capiti dal ripiego a codice al posto del modello (un messaggio con "errore" mostra il modulo da compilare); bozze con risposta finta (un titolo con "errore" mostra la bozza standard).
2. `npm test`: i report con numeri noti, l'algoritmo, le date ("domenica 22", "il 15", passate, incoerenti), le domande una alla volta, la ricerca della foto, e la funzione con un Mistral finto (limiti, privacy, regole, errori).
3. File `2s-controllo-assistente.sql`: prova nel database vero ruoli, limiti e registro; non lascia nulla.

## Dopo la prima versione

1. "Cosa promuovere": aggiungere il ritmo dei post per pratica (il quarto ingrediente) e il pulsante "Scrivi la bozza" direttamente dal suggerimento.
2. Conferma che crea davvero il post nel planner, una azione alla volta, ognuna con il suo controllo.
3. Limiti e pesi modificabili dalle Impostazioni.
4. Solo se Andrea lo decide, con informativa e accordo con il fornitore: nomi e dettagli. Va deciso a parte.
