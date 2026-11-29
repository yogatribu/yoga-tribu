# Le cose di base che mancano nell'app (controllo del 6 novembre 2026)

Controllo fatto confrontando l'app con le regole delle app Apple (Human Interface Guidelines), le app per studi come Mindbody e le regole delle app web installate (web.dev, WebKit). Per ogni voce: cosa dice la regola, cosa c'è nell'app oggi, cosa fare.

Fonti: Apple, [Feedback](https://developer.apple.com/design/human-interface-guidelines/feedback), [Loading](https://developer.apple.com/design/human-interface-guidelines/patterns/loading/), [Undo and redo](https://developer.apple.com/design/human-interface-guidelines/patterns/undo-and-redo/); [5 mobile web papercuts](https://blog.openreplay.com/5-mobile-web-papercuts-fixes/) (zoom dei campi, area sicura, scorrimento dentro le finestre); [PWA su iOS](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide) (notifiche, badge, installazione); web.dev [checklist PWA](https://web.dev/articles/pwa-checklist) e [pagina senza rete](https://web.dev/articles/offline-fallback-page); [Mindbody Business app](https://www.mindbodyonline.com/en-gb/business/business-app).

## Gruppo 1: ritocchi veloci, grande effetto (FATTO il 6 novembre 2026, pubblicato)

1. **Lo schermo zooma quando tocchi un campo (iPhone).** Safari zooma sui campi con testo sotto i 16 punti. Oggi i campi sono a 14 e 15 punti e la pagina permette lo zoom. Nell'app installata resta ingrandita finché non tocchi due volte. Soluzione: campi a 16 punti sul telefono.
2. **Doppio tocco che ingrandisce.** Manca `touch-action: manipulation`. Soluzione: una riga di stile.
3. **Toccare la scheda già aperta non fa niente.** Convenzione iOS: toccare di nuovo "Home" riporta in cima, e fuori da un dettaglio torna all'elenco.
4. **Errori senza via d'uscita.** In 16 punti l'app scrive "Non riesco a caricare… Riprova tra poco" senza un pulsante. Soluzione: pulsante "Riprova" e un avviso "Sei senza connessione".
5. **Dati vecchi.** I dati si caricano solo quando apri una schermata. Se lasci l'app aperta o torni dopo ore, vedi prenotazioni e richieste vecchie. Soluzione: aggiornamento quando l'app torna in primo piano, tirare giù per aggiornare, scritta "Aggiornato alle 18:42".
6. **Versione nuova poco visibile.** L'app si aggiorna in silenzio e serve riaprirla due volte. Soluzione: all'avvio successivo carica la nuova, oppure un avviso "Nuova versione, tocca per aggiornare".
7. **Caricamento con la scritta "Carico…"** in 17 punti. Le linee guida Apple dicono che il caricamento non deve farsi notare: meglio gli scheletri grigi (nell'app esistono già come stile, non usati).

## Gruppo 2: gesti e comfort

8. **Annulla dopo un'azione.** Oggi solo conferme prima. Apple e le app moderne danno anche "Fatto · Annulla" per 6 secondi (rimuovere un evento, segnare incassato, togliere un'iscrizione).
9. **Tastiera giusta.** Il tasto "Invio" non dice cosa fa (`enterKeyHint` 0 volte), poche scorciatoie di compilazione automatica, correzione automatica nei nomi.
10. **Azioni rapide sulle righe.** Scorrere una riga per chiamare, scrivere su WhatsApp o segnare fatto (come Mail e Messaggi). Oggi serve aprire la scheda.
11. **Cerca ovunque.** Esiste in Allievi e nei Dati. Manca in Interessati, Programma e in una ricerca unica dalla Home.
12. **Foto e testi lunghi:** indicazione visiva quando una riga di chip scorre di lato (oggi si capisce solo provando).

## Gruppo 3: da decidere con te

13. **Modalità scura.** Oggi l'app è solo chiara. Molti iPhone sono in modalità scura. Tocca i colori di marca: va decisa con te.
14. **Testo più grande.** Le app iOS seguono la dimensione del testo del telefono; l'app web no. Si può offrire un'impostazione "Testo grande".
15. **Badge sull'icona e notifiche.** Da iOS 16.4 le app installate possono mostrare il numero rosso sull'icona e mandare notifiche (serve un consenso con un tocco). Utile per richieste di lezioni e disdette tardive. Va deciso quante, vista la regola "non invasivo".
16. **Schermata di avvio.** Mancano le immagini di avvio: all'apertura si vede un lampo bianco.

## Cosa non si può fare sul web

Le vibrazioni (haptics) non funzionano su iPhone dal web; il gesto "indietro" non esiste da solo nell'app installata (l'ho aggiunto io); le notifiche richiedono l'app installata e il consenso.

## Altri controlli del 6 novembre 2026 (dopo il gruppo 1)

Fatto: grigi di servizio e colore ambra con il contrasto giusto, pallino rosso dei numeri un po' più scuro, nomi molto lunghi che andavano a capo male su schermo da 320 punti, cronologia "indietro" resa a prova di chiusure e aperture ravvicinate.

Da decidere con Andrea (colori di marca): il bianco sul verde oliva dei pulsanti pieni e dei chip acceso ha contrasto 2,9 a 1 (serve 4,5), e il testo piccolo in verde oliva (le scritte sopra i titoli) 2,7-2,9 a 1. Esiste già una sfumatura più scura dello stesso verde (`--t-pd`, `--t-pdd`) che passerebbe.

Non ancora fatto: errori ignorati in silenzio quando si scrive la cronologia di un contatto (`lead_events` in `data/leads.ts`); nessun vincolo che impedisca di iscrivere due volte la stessa persona allo stesso evento (servirebbe una migrazione); intestazioni di sicurezza e titoli dei due siti corretti ma non ancora pubblicati.
