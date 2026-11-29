# Design dell'app: sistema, componenti, schermate

Oggi il design esiste solo dentro il prototipo (`src/pages/app-demo.astro`): lo stile è deciso schermata per schermata. Una app vera ha un sistema, cioè poche regole e pochi pezzi riusabili che garantiscono coerenza da soli. Questo documento dice cosa deve contenere.

## 1. Fondamenta (i "token")

Valori con un nome, definiti in un posto solo. Nessuna schermata scrive un colore, una misura o un font a mano.

- **Colori per ruolo, non per tinta**: sfondo pagina, superficie (card), testo principale, testo secondario, linee, accento (pulsante pieno), accento scuro, pericolo, successo, avviso. Ogni studio fornisce gli stessi ruoli con valori suoi (Yoga Tribù ocra, Pozzo blu-lago). Oggi i ruoli esistono già come variabili `--t-*` in `src/config/studi.ts`; vanno completati (stati hover e premuto, colori dei grafici, colori delle stagioni). Contrasto da decidere con il titolare: il bianco sul verde oliva di Yoga Tribù (#9c9a66) arriva solo a 2.9:1 (servirebbe 4.5:1 per testo piccolo). Il colore di marca non va cambiato senza il suo consenso.
- **Tipografia**: due famiglie (titoli e testo) e una scala corta (per esempio 12, 14, 16, 20, 28, 40). Interlinea e peso decisi una volta.
- **Spazi**: una scala (4, 8, 12, 16, 24, 32). Margini e distanze solo da quella.
- **Raggi, ombre, bordi**: tre raggi (piccolo, card, pillola), una o due ombre, uno spessore di linea.
- **Movimento**: durate e curve fisse; tutto si ferma se il telefono ha "riduci movimento".
- **Icone**: una sola famiglia, stesso tratto e dimensione.
- **Foto**: formati, ritagli e overlay decisi (come fanno già i volantini).

## 2. Componenti (i pezzi)

Ognuno ha: aspetto, stati, quando si usa, quando no. Elenco minimo:

| Componente | Stati da definire |
|---|---|
| Pulsante (pieno, bordato, pericolo, testo) | normale, premuto, caricamento, disattivato, solo icona |
| Chip (scelta o filtro) | normale, selezionato, disattivato |
| Campo di testo, area, selettore, data e ora | vuoto, pieno, errore, disattivato |
| Interruttore, casella, radio | acceso, spento, disattivato |
| Card e riga di lista | normale, premuta, selezionata, con azione |
| Scheda a comparsa (sheet) e finestra di conferma | aperta, chiusa, con scorrimento |
| Barra in alto, barra in basso, barra del titolo sfocata | scorrimento, tasto indietro |
| Avviso (toast), banner | informazione, successo, errore |
| Avatar e foto insegnante | foto, iniziale |
| Etichetta di stato (Confermata, In attesa, Passata) | per ogni stato di business |
| Stati vuoti, di caricamento (scheletri), di errore, senza rete | per ogni schermata |
| Barra dei posti, anelli dei crediti, grafici | valori, vuoto |

Ordine dei pulsanti (decisione del titolare): il pulsante primario (pieno) viene sempre per primo, a sinistra o in alto; poi gli altri bordati e per ultimo quello che cancella. Date: il selettore della data di nascita è a ruote (giorno, mese, anno) come quello di Apple, mai il selettore del browser. Richieste di dati: si chiede solo ciò che serve davvero (data di nascita), una volta, con "Non ora", e mai per dati secondari come "come ci ha conosciuto".

Nomi delle lezioni (decisione del titolare): il nome è completo e scritto come tutti gli altri testi, per esempio "Ashtanga Mysore", "Ashtanga Guidata", "Iyengar Forza". Niente etichetta piccola sopra, niente pallino o barra colorata per la pratica: il colore non porta informazione nelle liste. Resta solo nei grafici, dove distingue le serie, e nella griglia del mese con la sua legenda.

Regola dei colori dei pulsanti (decisione del titolare): le azioni che prenotano o comprano (Prenota, Prenota la lezione, Iscriviti, Acquista) sono piene nel colore di marca (`--t-p`, il verde di Yoga Tribù, che il titolare chiama "ocra"); la lista d'attesa e le azioni secondarie sono bordate. Il colore di marca non si cambia senza chiedere.

Regole già decise (vedi anche la skill): un pulsante pieno per schermata; le azioni nelle liste hanno tutte lo stesso aspetto; l'azione che cancella è rossa bordata accanto alla scelta sicura; i chip servono solo a scegliere; indietro è sempre lo stesso segno; niente trattini come puntini.

## 3. Schemi ricorrenti (pattern)

Prenotare e disdire; scegliere un orario; conferma di un'azione importante o distruttiva (sempre un secondo passo, mai un interruttore che agisce da solo); chiedere un permesso (notifiche); iscrizione con dati personali e consenso; pagamento con due opzioni (online o in studio); lista d'attesa; ricevuta e storico; messaggio all'assistenza; accesso e primo avvio; app assistita.

## 4. Mappa delle schermate

Per ogni ruolo: elenco di schermate, da dove si arriva, dove si va, cosa si vede se non c'è niente o se c'è un errore.

- Allievo: Home, Calendario, Scheda lezione, Pacchetti, Lezioni private, Eventi, Scheda evento, Tema del mese e articolo, Profilo e sottosezioni, Aiuto.
- Insegnante e amministrazione: Interessati (contatti per fase, inserimento veloce, fissare la prova, esito, iscrizione), Home (agenda), Lezione (elenco dei prenotati, con i nomi che aprono il profilo), Allievi e scheda persona, Programma (aggiungi, blocca, modifica), Lezioni private (richieste e disponibilità), Disdette last minute, Da incassare, Richieste, Statistiche (ogni dato apre il suo storico completo), Da contattare.
- Solo computer: Ricorrenze, Contenuti (post, storie, caroselli), Ciclo delle stagioni.
- Navigazione: barra in basso a 5 voci per l'allievo; 4 o 5 per lo studio. Una schermata alla volta, indietro sempre possibile.

## 5. Testi e voce

Italiano semplice, frasi corte, niente slogan sopra le pagine, nessun trattino lungo. Parole fisse per ogni azione (elenco nella skill). Testi degli errori: cosa è successo e cosa fare. Un file con tutte le parole fisse, così si cambiano in un posto.

## 6. Accessibilità

Contrasto sufficiente (anche col colore del Pozzo), aree di tocco di almeno 44 px, testo ridimensionabile, ordine di lettura corretto, nomi per i pulsanti con sola icona, non affidarsi al solo colore per gli stati. App assistita (testo grande, passi semplici) come modalità vera, non come aggiunta.

## 7. Telefono e computer

Telefono: solo l'essenziale, un'azione principale per schermata, tutto raggiungibile con il pollice. Computer: viste larghe, tabelle, funzioni di preparazione (contenuti, ciclo, ricorrenze). Stesse regole di colori e componenti.

## 8. Come si tiene coerente

- Una **pagina "galleria"** dell'app (per esempio `/design`) che mostra ogni componente in ogni stato, per entrambi gli studi. Si guarda lì prima di dire "è coerente".
- Una **lista di controllo del design** per ogni schermata nuova: usa solo token e componenti, ha tutti gli stati, passa il controllo di accessibilità, funziona a 360 px e su computer, nei due studi.
- **Immagini di confronto** automatiche (screenshot) per accorgersi quando una modifica cambia altro senza volerlo.
- Il design vive **nel codice**, non in un file a parte: i token sono la fonte di verità.

## 9. Cosa è già pronto e cosa no

Pronto: variabili di colore e font per studio, un linguaggio visivo (organico, ocra o blu-lago), regole per volantini e post, parte delle regole dei pulsanti.
Da fare: elenco completo di token, libreria di componenti separata dalle schermate, galleria, stati vuoti e di errore, regole di movimento, passaggio all'icona unica, controllo di accessibilità.

## Card sempre staccate tra loro

Ogni card che ne segue un'altra ha almeno 14 px di spazio sopra. Nei contenitori in colonna (`.studio-in`) lo dà la regola `.studio-in > .card + .card`; nelle schede e nei gruppi lo dà il `gap` del contenitore. Una card nuova non va mai messa senza controllare lo spazio con quella sopra e quella sotto, a larghezza computer e a 375 px. Anche un messaggio di stato vuoto ("Nessuna richiesta in attesa") ha lo spazio sotto se segue una card. Controllo automatico: per ogni coppia di elementi fratelli, di cui almeno uno ha bordo, ombra o sfondo, la distanza verticale deve essere almeno 6 px.

## Esportazione delle statistiche

Il tasto Esporta nelle statistiche scarica un rapporto Markdown da dare a un'AI una volta al mese (sintesi con confronto sul periodo precedente, conversioni, perdite, fonti, orari, andamento a 12 mesi, persone e contatti anonimi, soldi, eventi, dati che mancano) e una tabella CSV di tutte le lezioni dell'ultimo anno. Nel rapporto non ci sono nomi, telefoni, email né note di salute: le persone sono codici P1, C1. Quando si aggiunge una statistica nuova va aggiunta anche in `esRapporto`.

## Nomi di classi da evitare

Il progetto usa Tailwind: alcune classi hanno già uno stile. `.ring` aggiungeva un cerchio blu (ombra di 3 px) attorno al cerchio dei crediti. Prima di dare a una classe un nome corto e comune (ring, shadow, border, flex, grid, hidden, container) controllare che non esista in Tailwind, oppure azzerare le proprietà che non servono.

## Titoli e card: spazi minimi (novembre 2026)

1. Titolo sotto una card: almeno 14 px. Titolo sopra una card: almeno 10 px. Card vicine: almeno 12 px.
2. Il difetto nasce quasi sempre da una card nuova messa tra sezioni `.ag` o subito dopo `.hello`. Le card che stanno tra sezioni della Home usano la classe `ag-card` (stessi margini delle sezioni); dopo `.hello` il margine è già nella regola `.hello + .card`. I titoli delle sezioni `.ag` hanno 14 px sotto.
3. Controllo automatico: `controllo-spazi.js` in questa cartella. Si incolla nella console con `/app-demo/` aperta, poi `window.__spazi(document.getElementById('studio-root'), 'etichetta')` per la vista studio e con `#screen` per l'app degli allievi. Va eseguito su ogni scheda, per ogni ruolo (Andrea, Sara, un insegnante) e a 375 px. Dopo ogni cambio di scheda la barra si ridisegna: cerca i pulsanti di nuovo, non riusare un elenco preso prima.
4. Barra dello studio in desktop: pulsanti con testo su una riga (`white-space: nowrap`), numeretto accanto al nome, spazio ai lati ridotto sotto i 1100 px; se non basta la barra scorre di lato.

## App vera: identica al prototipo (novembre 2026)

Regola: l'app vera è **identica al prototipo in ogni aspetto**, e si ottiene copiando, non imitando.
- **Stile:** `app/src/app/prototipo.css` è la copia esatta del blocco `<style is:global>` di `src/pages/app-demo.astro`. Non si modifica a mano: se il prototipo cambia, si ricopia. Le variabili dei colori sono in `app/src/app/tema.css` (stesso formato `--t-*`, generate da `src/config/studi.ts`, chiave `tema`). I caratteri sono gli stessi file del sito (`app/public/fonts`, `app/public/pozzo/fonts`) e le regole di base vengono da `src/styles/globals.css`.
- **Markup:** ogni schermata riprende il codice HTML delle funzioni del prototipo (`studioAllievi`, `schedaAllievo`, `studioInteressati`, `studioContattare`, `studioRicorrenze`, `studioProgramma`...) con le stesse classi e lo stesso ordine. Si traduce in JSX, non si reinterpreta. I componenti di `app/src/design/` (`Bottone`, `Chip`, `Icone`, `Modale`, `Compositore`) emettono le classi del prototipo.
- **Galleria di prova** con dati finti, solo in sviluppo: `http://localhost:4324/#galleria` (e `#galleria-pozzo`). Le schermate ricevono l'accesso ai dati come parametro (`api`), così la galleria usa le basi finte `app/src/data/finto-*.ts` e l'app vera usa il database.
- **Come si verifica:** aprire prototipo e app nello stesso browser e alla stessa larghezza, e confrontare gli stili calcolati (`getComputedStyle`) e uno screenshot, schermata per schermata. Non si dichiara "uguale" senza questo confronto.
- **Cosa manca per ora** (dipende da funzioni non ancora costruite): Home, Percorsi, Statistiche, Contenuti, Impostazioni, Ciclo, eventi nel Programma, dati che arrivano dalle prenotazioni (ultima lezione, stato a rischio o in pausa), regalo automatico.

## Finestre e animazioni di entrata (errore trovato il 5 nov 2026)

Le finestre di conferma (`.smodal`, `position: fixed`) devono coprire sempre tutto lo schermo e stare al centro di quello che si vede. Se un antenato ha una trasformazione attiva, anche a fine animazione (`animation-fill-mode: both` o `forwards` su `transform`), la finestra si misura su di lui: finisce al centro della pagina intera e lo sfondo scuro copre solo un rettangolo (si vede come un "contorno grigio"). Per le animazioni di entrata delle pagine usare `backwards`, mai `both`. Controllo: a fine animazione un `position: fixed; inset: 0` messo dentro `.pagina` deve misurare quanto la finestra del browser.
