# Architettura del codice

## 1. Dove siamo: il prototipo è un disegno, non una base

`src/pages/app-demo.astro` oggi: circa 2.800 righe e 350 KB in un solo file, circa 240 funzioni, 360 classi di stile, uno stato globale unico, schermate costruite incollando testo HTML, eventi gestiti con un unico ascoltatore generale, dati finti dentro il file.

È perfetto per quello che serve: far vedere, provare e decidere. Non è adatto a diventare l'app vera, per questi motivi:
- niente tipi: un errore di nome si scopre solo cliccando;
- le regole di business (disdetta, crediti, posti) sono mescolate alle schermate e non si possono provare da sole;
- non c'è un database: tutto si azzera al ricaricamento;
- ogni modifica rischia di rompere altro, perché tutto è collegato a tutto;
- nessun test, nessun controllo automatico dello stile, nessuna separazione tra studio e allievo;
- più persone (o più sessioni di Claude) che lavorano insieme si pestano i piedi.

**Cosa ne facciamo:** il prototipo diventa la **specifica visiva** (come deve apparire e comportarsi). Il codice vero si scrive a parte, riusando: i dati di configurazione per studio (`src/config/studi.ts`), i token di colore, i template dei volantini, i testi, le regole scritte in `regole-di-business.md`.

## 2. Come è fatta una app vera, a strati

```
Schermate        cosa vede l'utente, usano solo componenti del sistema di design
Funzioni         prenotazioni, crediti, private, eventi, notifiche, profilo, statistiche
Regole (dominio) funzioni pure, senza schermata né database: finestra di disdetta, crediti,
                 lista d'attesa, posti condivisi, orari. È il cuore: si prova con test.
Accesso ai dati  tutte le letture e scritture passano da qui, mai dalle schermate
Servizi          database e login, pagamenti, email, notifiche, memoria offline
```

Regola: ogni strato conosce solo quello sotto. Le schermate non contengono regole; le regole non conoscono il database.

## 3. Scelte tecniche (da confermare, con proposta)

| Tema | Proposta | Perché |
|---|---|---|
| Linguaggio | TypeScript | Gli errori si vedono prima di eseguire; Claude lo scrive bene |
| App | Progetto a parte da `app.yogatribu.it` (e dominio del Pozzo), con un framework a componenti (React o Svelte) e Vite, installabile (PWA) | Il sito pubblico resta Astro, l'app ha esigenze diverse (stato, offline, login) |
| Stile | Tailwind con i token come variabili, un tema per studio | Coerenza e velocità; già usato nel sito |
| Dati e login | Supabase in UE (Postgres, accesso, regole di sicurezza per riga, funzioni, archivio file) | Un solo servizio, costi bassi, regole sui dati nel database |
| Pagamenti | Prima versione: nessun pagamento online, solo registro "da incassare" e "incassato" in studio. Dopo, eventualmente Stripe con webhook e codici unici | Nessun dato di carta nostro, meno costi e meno rischi all'inizio |
| Email | Resend (dominio autenticato) | Ricevute, promemoria, avvisi |
| Notifiche | Web push come aggiunta, email sempre | Vedi regole |
| Lavori programmati | Funzioni pianificate (promemoria, copia dell'elenco lezione un'ora prima, scadenze) | Non dipendono dall'app aperta |
| Test | Test sulle regole, sulle regole di accesso del database, e percorsi con browser automatico (Playwright, già presente) | Tutto ciò che tocca soldi si prova da solo |

Una scelta sbagliata qui costa caro dopo: va decisa con un breve documento di decisione (vedi §8), non in corsa.

## 4. Organizzazione delle cartelle (proposta)

```
app/
  src/
    config/          studi, temi, parole fisse, regole modificabili (orari, prezzi)
    design/          token, componenti (Button, Chip, Sheet...), galleria
    domain/          regole pure: cancellation.ts, credits.ts, waitlist.ts, privateSlots.ts ... + test
    data/            accesso al database: lezioni, prenotazioni, crediti, eventi, private
    features/
      booking/       schermate e logica della prenotazione
      packages/      pacchetti e acquisto
      privates/      lezioni private (allievo e insegnante)
      events/        eventi condivisi
      profile/       profilo, notifiche, privacy
      studio/        vista studio: agenda, presenze, programma, incasso
      content/       post e storie (solo computer)
    services/        pagamenti, email, notifiche, offline
    app/             avvio, routing, permessi per ruolo
  supabase/          migrazioni del database, regole di sicurezza, funzioni
  tests/             domain, regole di accesso, percorsi
  docs/              architettura, decisioni, avvio, emergenze
```

Convenzioni: nomi in inglese nel codice e testi in italiano da un solo file di stringhe; ogni file fa una cosa; niente stile scritto a mano nelle schermate; niente funzione più lunga di una schermata.

## 4b. Cosa diventa il prototipo, pezzo per pezzo

| Parte del prototipo | Diventa |
|---|---|
| Orari, lezioni, pacchetti, faq per studio | `config/` e tabelle del database |
| Calcolo disdetta, crediti, restituzione | `domain/` con test |
| Posti condivisi, disponibilità delle private | `domain/` con test |
| Viste allievo | `features/*` con componenti di `design/` |
| Vista studio | `features/studio/` con permessi per ruolo |
| Generatore di contenuti | `features/content/`, esportazione sul server |
| Stati finti (allievi, crediti, richieste) | dati di prova (seed) e database |

## 5. Dati: le tabelle principali

Ogni tabella ha lo studio; ogni modifica ai crediti passa dal registro.

- `studios`, `profiles` (persona), `memberships` (ruolo della persona in uno studio).
- `lesson_templates` (orari settimanali), `lesson_instances` (una data reale, con eccezioni: spostata, bloccata, sostituzione), `bookings`, `waitlist`.
- `packages`, `purchases`, `payments`, `credit_ledger` (registro che si può solo aggiungere: ogni credito dato o tolto, con motivo e autore).
- `events` (condivisi), `event_registrations` (con studio di provenienza).
- `private_availability` (settimanale e per data), `private_bookings`.
- `leads` (contatti prima dell'iscrizione: nome, telefono, fonte, cosa cerca, fase, prova, esito, motivo, collegamento al profilo quando si iscrivono) e `lead_events` (cronologia).
- `notifications`, `push_subscriptions`, `consents`, `audit_log`, `late_cancellations`.

Regole di sicurezza per riga: ognuno legge e scrive solo il proprio; gli insegnanti il proprio studio e le proprie lezioni; gli eventi condivisi mostrano all'altro studio solo i numeri. Si provano con test.

## 6. Qualità automatica

- **Test delle regole** (`domain/`): veloci, centinaia, girano a ogni modifica.
- **Test delle regole di accesso**: un utente dello studio A non legge nulla dello studio B.
- **Test dei percorsi** con browser automatico: prenota, disdici (prima e dopo le 2 ore), acquista, lista d'attesa, privata, nei due studi, su telefono e computer.
- **Controlli automatici** a ogni modifica: tipi, formattazione, tolti i colori scritti a mano, build.
- **Confronto di immagini** della galleria dei componenti.

## 5b. Ambienti e pubblicazione

Sviluppo (il tuo computer), prova (dati finti, link riservato), produzione. Una modifica passa dalla prova prima di arrivare agli allievi. Aggiornamenti in orari morti, ritorno alla versione precedente in un clic, migrazioni del database sempre con copia di sicurezza. Le chiavi stanno in un archivio dei segreti, mai nel codice.

## 7. Osservabilità

Registro degli errori (senza dati personali), controllo che l'app risponda, avviso a chi è responsabile, registro delle azioni importanti (crediti, disdette, modifiche agli orari).

## 8. Documentazione e decisioni

- `README` che dice come si avvia in cinque minuti.
- Documento di architettura (questo, aggiornato).
- **Registro delle decisioni**: una pagina per ogni scelta importante (cosa, perché, alternative scartate, data).
- Manuale di emergenza (cosa fare se l'app non risponde).
- Elenco degli account e di chi li possiede (titolare).
- Registro delle modifiche per versione.

## 9. Come si arriva lì senza ricominciare da zero

1. Chiudere le regole di business aperte.
2. Scrivere il documento delle decisioni tecniche (proposta qui sopra, da firmare).
3. Preparare lo scheletro: progetto, token, galleria dei componenti, database con le tabelle e le regole di accesso, login.
4. Costruire a fette complete: prenotare e disdire con crediti, poi pacchetti e pagamenti, poi lezioni private, poi eventi condivisi, poi vista studio, poi notifiche, poi contenuti.
5. Ogni fetta: regole con test, schermate dal sistema di design, regole di accesso con test, prova con persone vere.
6. Migrazione da Bookyway e lancio graduale.
