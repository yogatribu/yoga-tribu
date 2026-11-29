# Algoritmo dei contenuti per pratica (proposta del 7 novembre 2026)

Idea di Andrea: contenuti che pubblicizzano una pratica sola (Ashtanga, Iyengar...) e un algoritmo che, in base a quante persone vanno, capisca quando spingere una e quando l'altra. In più: pensare a cose che non ha detto.

## Cosa sappiamo già dall'app, senza chiedere niente a nessuno

Le presenze non si segnano (regola di Andrea): contano le prenotazioni. Ogni lezione ha i suoi posti, la sua pratica (stile), il suo orario, il suo insegnante. Dal Programma e dalle Statistiche si ricavano già:

1. occupazione per pratica, per orario, per giorno, per insegnante (`perStile`, `perOrario`, `occupazione`);
2. posti liberi nelle prossime lezioni, liste d'attesa, disdette tardive;
3. quante persone nuove arrivano e cosa cercavano (Interessati: "cosa cerca", "come ci ha trovato", prova fatta, iscritti);
4. quando una pratica è stata promossa l'ultima volta (il planner), il tema del mese, gli eventi in arrivo, le chiusure (blocchi).

Ci vogliono solo conteggi, mai nomi.

## Come decide (regole semplici e spiegabili, niente scatole nere)

Ogni lunedì, per ogni pratica dello studio, l'app calcola un punteggio di bisogno da 0 a 100, con quattro ingredienti:

1. **Posti vuoti nelle prossime due settimane** (peso 40): più posti liberi, più bisogno.
2. **Calo** (peso 25): occupazione delle ultime 4 settimane rispetto alle 4 prima. Se scende, sale il bisogno.
3. **Da quanto non se ne parla** (peso 20): più giorni dall'ultimo post su quella pratica, più sale. Così nessuna pratica resta dimenticata.
4. **Domanda non raccolta** (peso 15): persone che hanno chiesto quella pratica negli ultimi 30 giorni e non hanno ancora fatto la prova. Se ce ne sono, serve spingere "la prima lezione", non farla conoscere.

Poi guarda la situazione e sceglie il tipo di contenuto, sempre con il formato giusto (mai Reel):

| Situazione | Contenuto proposto | Formato |
| --- | --- | --- |
| Tanti posti vuoti e poche richieste | Far conoscere: cos'è, per chi è, com'è una lezione | Carosello |
| Richieste ma poche prove fatte | Portare alla prima lezione (qui, e solo qui, il prezzo della prova) | Carosello o post |
| Occupazione buona e stabile | Mantenere: un consiglio di pratica, un dettaglio, un'insegnante | Post 4:5 |
| Pieno o lista d'attesa | **Non promuovere.** Meglio una storia "si libera un posto" e un suggerimento interno: valutare una lezione in più | Storie / avviso interno |

Prende la pratica col punteggio più alto, non più di un contenuto di pratica a settimana (massimo due) e mai più di un post nel feed al giorno. Ogni proposta arriva già con il **perché**, per esempio: "Ashtanga: 48% pieno nelle prossime due settimane, in calo di 9 punti rispetto al mese scorso, ultimo post 19 giorni fa." Lo conferma Andrea o Glenda: l'app propone, non pubblica e non sposta da sola (regola del planner).

## Altre idee che Andrea non ha detto

1. **Non solo la pratica: anche l'orario.** Se il giovedì delle 13:00 è vuoto e tutto il resto va bene, il contenuto parla di quella lezione ("pausa pranzo, 60 minuti").
2. **Promuovere dove c'è posto, non dove è pieno.** Se il Mysore delle 7:00 è sempre pieno, meglio parlare di quello delle 8:30 o proporre una lezione in più.
3. **Aspettare i risultati veri.** Dopo 14 giorni dal post, l'app confronta le richieste e le prove di quella pratica con prima e chiede "ha funzionato?". Ricorda cosa ha portato richieste (carosello o post, quale pratica) e lo usa per i pesi. Nessun apprendimento automatico: con poche lezioni sarebbe rumore.
4. **Da dove arrivano i contatti.** "Come ci ha trovato" = Instagram, per pratica cercata: si vede quale contenuto porta persone.
5. **Stagioni e calendario.** Settembre e gennaio spingono la prima lezione; agosto riposa; durante un ritiro o una chiusura non si promuove una lezione che non c'è. Si lega al tema del mese.
6. **Dopo la prova.** I contenuti per chi ha appena provato (come funzionano pacchetti e orari) sono messaggi interni, non post pubblici.
7. **Insegnanti.** Un contenuto che presenta un'insegnante, scelto per far conoscere, mai per "sistemare" chi ha meno persone. I confronti tra insegnanti restano interni.
8. **Controllo manuale.** "Questo mese voglio spingere Ashtanga": un peso in più che Andrea accende e spegne. Una lista "non promuovere" e un tetto ai post per pratica al mese.
9. **Pozzo.** Stessa idea, valori suoi (lezioni poche, numeri piccoli) e niente confronti con Yoga Tribù. Il planner oggi c'è solo per Yoga Tribù.

## Paletti (le regole già decise)

1. Mai Reel: carosello, post 4:5, storie.
2. Mai dati di una persona: niente nomi, note di salute, tag come "Gravidanza"; solo conteggi, e solo se ci sono almeno 20 prenotazioni nel periodo (sotto, vale solo la rotazione).
3. Prezzo solo nei contenuti per iscriversi.
4. Non invasivo: pochi suggerimenti (uno o due a settimana), con un pulsante solo.
5. Nessun testo che parli male di altre pratiche o di altri studi.

## Prima versione proposta

In Contenuti, Planner, sopra la tabella: un riquadro "Cosa promuovere questa settimana" con 1 o 2 proposte, il perché in una riga, e "Aggiungi al planner" (crea un post già proposto, con data e formato). Più, nelle Statistiche, una riga per pratica con il bisogno e il motivo, per capire come ragiona. Pesi e soglie in un unico punto del codice, da portare nelle Impostazioni.
