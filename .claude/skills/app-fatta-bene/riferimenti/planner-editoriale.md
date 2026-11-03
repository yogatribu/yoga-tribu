# Planner editoriale (solo Yoga Tribù)

Fonte: "Planner Editoriale, Spec" (PDF dell'altra chat) e skill `smm-yoga-tribu`. Un solo account Instagram, un solo studio. Si trova in Contenuti, scheda Planner. Il Generatore resta accanto: ogni riga si apre nel generatore già compilata.

## Cosa fa
Dato un evento (titolo, tipo, data, luogo, quota, posti, insegnante, scadenza iscrizione, pubblico, link, tema del mese) l'app genera la tabella di tutto ciò che va pubblicato: data, ora, formato, evento, tipo, fase, obiettivo, stato. Gli eventi aggiunti dal Programma compaiono da soli. Ci sono sempre anche: tema del mese (reel il 2, quattro caroselli il mercoledì, teaser il 26), cambio stagione, lezione di prova (reel un lunedì ogni due settimane), Wrapped (teaser il 13 dicembre, recap il 20).

## Come si presenta (parole semplici)
Vista predefinita "Giorno per giorno": un riquadro per post, con ora, formato, cosa pubblicare, a che punto è e un solo pulsante per andare avanti. La tabella completa con le colonne dello spec è l'altra vista. Gli stati si chiamano: Da confermare (proposto), Da preparare (confermato), Da pubblicare (creato), Pubblicato, Non lo faccio (annullato). I pulsanti sono "Va bene, conferma", "Ho preparato il contenuto", "L'ho pubblicato", "Apri e crea". Niente riquadro di spiegazione (non serve). In alto c'è il conto delle cose da fare nei prossimi sette giorni. L'elenco degli eventi è un riquadro che si apre come le domande frequenti, senza freccia. Le fasi si chiamano Annuncio, Promemoria, Ultimi giorni, Il giorno, Dopo l'evento. Niente gergo (countdown, recap, facoltativo) nelle schermate.

## Regole
1. Nove tipi: approfondimento, ritiro, seminario, conferenza, incontro, corso, salute femminile, lezione speciale, avviso. Ognuno ha i suoi passi (fase, giorni prima o dopo la data, formato, obiettivo, facoltativo) in `PL_TIPI`.
2. Massimo 1 post nel feed al giorno (carosello, reel, post 4:5) e 6 storie al giorno. I fogli A4 non contano.
3. Priorità = peso del tipo x urgenza (ritiro e seminario 5, corso 4, approfondimento e salute femminile 3, conferenza e lezione speciale 2, incontro e avviso 1; i passi facoltativi valgono la metà). Tra due post "proposti" vince il punteggio più alto, l'altro va al primo giorno libero successivo della stessa settimana, mai prima e mai dopo l'evento.
4. Se non c'è posto, l'app segnala "Da sistemare", propone (sposta al giorno dopo, o fai una storia) e non sposta da sola. Lo applicano Andrea o Glenda.
5. Stati: proposto, confermato, creato, pubblicato, annullato (a mano). Da "confermato" in poi data e formato sono bloccati: l'algoritmo non li tocca mai. Aggiungere eventi non sposta i post confermati.
6. Chi conferma: solo Andrea e Glenda. Mattia vede il planner, prepara e segna "creato" e "pubblicato", ma non conferma né aggiunge eventi.
7. Evento tolto o con data cambiata dopo la conferma: nessuna modifica automatica, il post ha l'avviso "Evento modificato, verifica" e "Ho verificato" lo toglie.
8. Didascalia: bozza generata dall'app (gancio nella prima riga, dati dell'evento, invito a prenotare con WhatsApp 328 767 5966 quando serve convertire, hashtag italiani più uno o due internazionali). Si apre nel generatore. I Reel non hanno generatore: si apre la bozza della didascalia. Salute femminile: la bozza chiede una rilettura attenta.
9. Risultati a mano per ogni post pubblicato: persone raggiunte, salvataggi, richieste ricevute, note. La priorità delle metriche è: prenotazioni, salvataggi, condivisioni, tempo di visione, commenti, follower, like.
10. **Prezzo**: va mostrato solo nei post di conversione, cioè quelli con invito esplicito a iscriversi, da 1-2 settimane prima di seminario, ritiro o corso (promemoria e ultimi giorni, `plConversione`). Mai negli annunci, né nei contenuti educativi o ricorrenti (tema del mese, approfondimento, salute femminile, lezione di prova, Wrapped). Motivo: a intento basso, scorrendo il feed prima che ci sia valore, il prezzo scoraggia anche chi avrebbe comprato; a intento alto evita il "chiedi un preventivo" e filtra senza intasare i messaggi. Il sito e il Programma sono la fonte: il prezzo si legge dal campo prezzo dell'evento ogni volta che si crea il contenuto o la didascalia, mai scritto a mano, così resta sincronizzato se cambia. Se nell'evento il prezzo manca, il planner lo segnala e non scrive niente.
11. Orari consigliati: pranzo (12:30) per i Reel, sera (19:00) per carosello e post, mattina (9:00) per le storie. Sono nel codice (`PL_ORA`) e da portare nelle impostazioni.

## Da fare quando diventa l'app vera
Schemi, pesi, limiti e orari devono essere modificabili dalle Impostazioni (solo computer, solo responsabili). Tabelle: `editorial_events`, `editorial_posts` (con stato, data, formato bloccati, risultati), `editorial_rules`.

## Quando un evento è al completo (novembre 2026)

Vale per ogni evento con posti, in particolare i percorsi di Sara (`PL_TIPI.percorso`, 4 contenuti più "Al completo").

1. Al completo i contenuti di promemoria e ultimi giorni (`chiuso: true`) non si propongono più. Quelli solo proposti spariscono dal piano.
2. Quelli già confermati o preparati restano dove sono e compaiono in "Da sistemare" con "Sì, toglilo". Niente di confermato si toglie da solo.
3. Compare un solo post nuovo, "Al completo", che invita a mettersi in lista per la prossima volta (`~completo`, formato post, data di oggi).
4. Nei percorsi il prezzo non compare mai (non c'è) e la didascalia usa il numero di Sara. In fondo c'è il promemoria di rileggere con attenzione, come per la salute femminile.
