# Planner editoriale (solo Yoga Tribù)

Fonte: "Planner Editoriale, Spec" (PDF dell'altra chat) e skill `smm-yoga-tribu`. Un solo account Instagram, un solo studio. Si trova in Contenuti, scheda Planner. Il Generatore resta accanto: ogni riga si apre nel generatore già compilata.

## Cosa fa
Dato un evento (titolo, tipo, data, luogo, quota, posti, insegnante, scadenza iscrizione, pubblico, link, tema del mese) l'app genera la tabella di tutto ciò che va pubblicato: data, ora, formato, evento, tipo, fase, obiettivo, stato. Gli eventi aggiunti dal Programma compaiono da soli. Ci sono sempre anche: tema del mese (carosello di presentazione il 2, quattro caroselli il mercoledì, teaser il 26), cambio stagione, lezione di prova (reel un lunedì ogni due settimane), Wrapped (teaser il 13 dicembre, recap il 20).

## Come si presenta (parole semplici)
Vista predefinita "Giorno per giorno": un riquadro per post, con ora, formato, cosa pubblicare, a che punto è e un solo pulsante per andare avanti. La tabella completa con le colonne dello spec è l'altra vista. Gli stati si chiamano: Da confermare (proposto), Da preparare (confermato), Da pubblicare (creato), Pubblicato, Non lo faccio (annullato). I pulsanti sono "Va bene, conferma", "Ho preparato il contenuto", "L'ho pubblicato", "Apri e crea". Niente riquadro di spiegazione (non serve). In alto c'è il conto delle cose da fare nei prossimi sette giorni. L'elenco degli eventi è un riquadro che si apre come le domande frequenti, senza freccia. Le fasi si chiamano Annuncio, Promemoria, Ultimi giorni, Il giorno, Dopo l'evento. Niente gergo (countdown, recap, facoltativo) nelle schermate.

## Regole
1. Nove tipi: approfondimento, ritiro, seminario, conferenza, incontro, corso, salute femminile, lezione speciale, avviso. Ognuno ha i suoi passi in `PL_TIPI` (fase, giorni prima o dopo la data, formato, obiettivo, facoltativo e le condizioni: `rif`, `pochi`, `salta`, `dopo`, `evid`). I formati sono carosello, post, storie, foglio A4, **messaggio alla Tribù** e **storie in evidenza** (togliere l'annuncio dopo l'evento). Vedi "Calendario di pubblicazione" più sotto.
2. Massimo 1 post nel feed al giorno (carosello o post 4:5) e 6 storie al giorno. I fogli A4 non contano. Yoga Tribù e il Pozzo NON fanno Reel (deciso il 6 nov 2026): dove prima c'era un Reel c'è un carosello (cose da spiegare passo per passo, per esempio la prima lezione o il ritiro) o un post 4:5 (teaser, promemoria che convertono). Non proporre mai Reel, nemmeno come opzione.
3. Priorità = peso del tipo x urgenza (ritiro e seminario 5, corso 4, approfondimento e salute femminile 3, conferenza e lezione speciale 2, incontro e avviso 1; i passi facoltativi valgono la metà). Tra due post "proposti" vince il punteggio più alto, l'altro va al primo giorno libero successivo della stessa settimana, mai prima e mai dopo l'evento.
4. Se non c'è posto, l'app segnala "Da sistemare", propone (sposta al giorno dopo, o fai una storia) e non sposta da sola. Lo applicano Andrea o Glenda.
5. Stati: proposto, confermato, creato, pubblicato, annullato (a mano). Da "confermato" in poi data e formato sono bloccati: l'algoritmo non li tocca mai. Aggiungere eventi non sposta i post confermati.
6. Chi conferma: solo Andrea e Glenda. Mattia vede il planner, prepara e segna "creato" e "pubblicato", ma non conferma né aggiunge eventi.
7. Evento tolto o con data cambiata dopo la conferma: nessuna modifica automatica, il post ha l'avviso "Evento modificato, verifica" e "Ho verificato" lo toglie.
8. Didascalia: bozza generata dall'app (gancio nella prima riga, dati dell'evento, invito a prenotare con WhatsApp 328 767 5966 quando serve convertire, hashtag italiani più uno o due internazionali). Si apre nel generatore. Salute femminile: la bozza chiede una rilettura attenta.
9. Risultati a mano per ogni post pubblicato: persone raggiunte, salvataggi, richieste ricevute, note. La priorità delle metriche è: prenotazioni, salvataggi, condivisioni, tempo di visione, commenti, follower, like.
10. **Prezzo**: va mostrato solo nei contenuti di conversione, cioè quelli con invito esplicito a iscriversi: da 2 settimane prima per seminario e corso, **da 3 mesi prima per il ritiro** (si decide con i voli; cambiato l'11 novembre 2026), promemoria e ultimi giorni (`eConversione`). Mai nei messaggi alla Tribù. Mai negli annunci, né nei contenuti educativi o ricorrenti (tema del mese, approfondimento, salute femminile, lezione di prova, Wrapped). Motivo: a intento basso, scorrendo il feed prima che ci sia valore, il prezzo scoraggia anche chi avrebbe comprato; a intento alto evita il "chiedi un preventivo" e filtra senza intasare i messaggi. Il sito e il Programma sono la fonte: il prezzo si legge dal campo prezzo dell'evento ogni volta che si crea il contenuto o la didascalia, mai scritto a mano, così resta sincronizzato se cambia. Se nell'evento il prezzo manca, il planner lo segnala e non scrive niente.
11. Orari consigliati: sera (19:00) per carosello e post, mattina (9:00) per le storie. Sono nel codice (`PL_ORA`) e da portare nelle impostazioni.

## Da fare quando diventa l'app vera
Schemi, pesi, limiti e orari devono essere modificabili dalle Impostazioni (solo computer, solo responsabili). Tabelle: `editorial_events`, `editorial_posts` (con stato, data, formato bloccati, risultati), `editorial_rules`.

## Quando un evento è al completo (novembre 2026)

Vale per ogni evento con posti, in particolare i percorsi di Sara (`PL_TIPI.percorso`, 4 contenuti più "Al completo").

1. Al completo i contenuti di promemoria e ultimi giorni (`chiuso: true`) non si propongono più. Quelli solo proposti spariscono dal piano.
2. Quelli già confermati o preparati restano dove sono e compaiono in "Da sistemare" con "Sì, toglilo". Niente di confermato si toglie da solo.
3. Compare un solo post nuovo, "Al completo", che invita a mettersi in lista per la prossima volta (`~completo`, formato post, data di oggi).
4. Nei percorsi il prezzo non compare mai (non c'è) e la didascalia usa il numero di Sara. In fondo c'è il promemoria di rileggere con attenzione, come per la salute femminile.

## Calendario di pubblicazione (11 novembre 2026)

Deciso con Andrea. Prima di cambiare i numeri, rileggere questa sezione.

**Tre voci, in quest'ordine:** Tribù (gli allievi attuali, un messaggio che manda una persona dello studio), poi sito e app (la fonte: data, prezzo e come iscriversi sempre giusti), poi Instagram (post, caroselli, storie) almeno una settimana dopo. Nessuno scopre dal feed una cosa dello studio.

**Anticipi** (giorni prima dell'inizio; `PL_TIPI`):

| Tipo | Messaggio alla Tribù | Annuncio su Instagram | Con il prezzo | Ultimi giorni (solo posti pochi) |
|---|---|---|---|---|
| Ritiro | appena sono fissati data e prezzo (365) | 358, poi una tappa ogni due mesi (270, 210, 150) | 60 | storie da 5 giorni prima |
| Seminario | 70 | 63 | 14 | storie da 5 giorni prima |
| Corso | 42 | 35 | 14 | storie da 3 giorni prima |
| Approfondimento | 21 | 10 | nessuno | nessuno |
| Salute femminile | 21 | 14 | nessuno | nessuno |
| Percorso di Sara | 28 | 21 | nessuno | storie da 3 giorni prima |
| Conferenza | 21 | 14 | nessuno | nessuno |
| Lezione speciale | 10 | 7 | nessuno | nessuno |
| Incontro | 10 | 7 (storia) | nessuno | nessuno |
| Avviso | 7 | 2 | nessuno | nessuno |

Il ritiro parte presto perché la gente decide con i voli: il 10 novembre 2026 un posto del ritiro di Pantelleria (ottobre 2027) è stato comprato come regalo il giorno dopo l'annuncio alla Tribù. Un ritiro già vicino recupera subito l'annuncio (Tribù oggi, Instagram dopo 7 giorni) e salta le tappe larghe già passate (`salta`).

**Messaggi alla Tribù** (formato `messaggio`, `didascalia()` scrive la bozza):
1. Ogni tipo può averne uno, ma ha un **pubblico**: solo chi ha acconsentito alle comunicazioni; i percorsi e la salute femminile solo a chi ha scelto il tema in "Cosa ti interessa"; "per chi inizia" e "chi pratica già" dal campo dell'evento. Mai per genere, mai per condizione di salute (`pubblicoRiga`). Chi si è già iscritto non lo riceve.
2. **Un messaggio alla settimana al massimo**: il secondo va in "Da sistemare" con "Lo sposto alla settimana dopo". Il conto per persona (e "meno messaggi" dal profilo) è da costruire con gli Interessati: oggi il planner conta per studio.
3. Un secondo messaggio per evento solo se c'è la scadenza dell'iscrizione o dell'early bird (`rif: 'scadenza'`, 7 giorni prima). Senza scadenza scritta, non c'è.
4. Mai prezzo, mai conto alla rovescia, mai hashtag. Il messaggio lo scrive e lo manda una persona dello studio (stati: "Ho scritto il messaggio", "L'ho mandato").
5. Gli eventi piccoli (approfondimento, conferenza, lezione speciale, incontro) e i percorsi non recuperano un messaggio in ritardo: se il momento è passato, non c'è (`salta`).

**Contro l'hype:**
- "Ultimi posti" (e le storie di conto alla rovescia, al massimo tre in una settimana) solo se i posti liberi sono al massimo il 30% e almeno uno (`pochiPosti`, usa `liberi` dell'evento). Se non si sa quanti sono, non si dice.
- Un lancio grosso alla volta: due annunci su Instagram di ritiro, seminario o corso a meno di 10 giorni uno dall'altro finiscono in "Da sistemare".
- "Al completo" resta com'è (un solo post, bottone lista d'attesa).

**Storie e storie in evidenza.** La storia di annuncio (con titolo, data, luogo, quota e come prenotare) è l'unica che va in evidenza, nella raccolta del suo tipo (Ritiri, Seminari, Approfondimenti, Incontri, Conferenze, Lezioni speciali, Corsi, Salute femminile; `PL_TIPI[tipo].evid`). Dopo l'evento il planner propone "Togli dalle evidenza". Richiami, ultimi posti, storie dal vivo e grazie durano 24 ore. I nomi delle raccolte sono quelli proposti: da confermare con i nomi veri del profilo Instagram.

**Un modello per ogni passo** (`modelloRiga`, `caroselloDiRiga`; design: `contenuti/DESIGN-SYSTEM.md` sezione 14): annuncio = modello del tipo di evento; promemoria e ultimi giorni = `richiamo`; posti pochi = `posti`; il giorno = `oggi`; dopo = `grazie`; al completo = `completo`; teaser = `teaser`; copertine delle raccolte = `evidenza`. Caroselli del ritiro: `annuncio`, `ritiro-posto`, `ritiro-giornate`, `ritiro-gruppo`; altri: `tema`, `passo-passo` (lezione di prova), `recap`. **La copertina di ogni carosello dice di cosa parla** ("Una giornata tipo.", "Il posto.", "Con chi si parte.") con il titolo dell'evento sotto, non sempre il titolo dell'evento; la giornata tipo ha un momento per slide (colazione, pratica, brunch, pomeriggio, cena). Ogni slide dei caroselli segue la forma del carosello del Marocco fatto a mano (riga piccola, titolo, paragrafo; copertina con luogo, insegnanti e date; chiusura "Prenota"): i modelli danno righe e titoli, i paragrafi si scrivono a mano dal sito (`occhiello`, `sopra`, `quando` in `Carosello`).

**Ancora aperto:** conto dei messaggi per persona e scelta dei destinatari dentro gli Interessati e gli Allievi; i nomi delle raccolte in evidenza; messaggi da mandare anche per il Pozzo (il planner oggi è solo Yoga Tribù); Tema del mese e Cambio stagione nell'app vera (nel prototipo ci sono); regole modificabili dalle Impostazioni (`editorial_rules`).

**Foto dei caroselli e dei post** (dalla skill `smm-yoga-tribu`, adattata alle regole di Andrea: niente Reel, niente hype):
1. **La prima slide decide.** È l'unica che si vede nel feed: foto forte, titolo che dice subito di cosa si parla. Mai una foto di ripiego.
2. **Persone e momenti veri**, non solo pose perfette e luoghi vuoti: le persone scelgono l'insegnante prima dello studio. Gli insegnanti si presentano in una slide sola, con due card affiancate e un po' oblique (`persone` in `SlideCarosello`, foto da `FOTO_INSEGNANTI`).
3. **Mai la stessa foto due volte nello stesso carosello, nemmeno copertina e chiusura** (regola di Andrea, 11 novembre 2026). Il Generatore avvisa e non esporta finché due slide hanno la stessa foto (`fotoRipetute`); i modelli partono già con una foto diversa per slide, scelte tra le foto del luogo dell'evento (`fotoPerEvento`). Copertina diversa anche tra i caroselli dello stesso evento (annuncio, il posto, le giornate, il gruppo).
4. **Il testo non copre il soggetto.** Se il soggetto sta a destra, il testo va a sinistra (la chiusura "Prenota"), altrimenti si cambia foto.
5. **Colore e varietà.** Una serie di foto tutte beige o tutte grigie sembra spenta: in un carosello almeno due foto vive (cielo blu, fiori, piscina, cibo, tramonto) e al massimo una beige. Per scegliere in fretta si può misurare la saturazione media (le foto vive stanno sopra 0,30 e hanno almeno 8 tinte diverse; le beige stanno sotto 0,25). Esempio dal ritiro di Marrakech: la casa con le bouganville, il piatto di cibo e il tramonto sulle montagne funzionano, la sala vuota, la camera e il terrazzo velato no.
6. **Foto di terzi** (per esempio quelle di Bab Zouina per Marrakech): chiedere il permesso e meglio gli originali in alta risoluzione; stanno in `contenuti/foto/`, fuori dal sito e da git, finché non c'è risposta.
