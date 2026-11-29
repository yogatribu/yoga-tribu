# Tutto deve essere modificabile dall'app, senza toccare il codice

Regola del titolare: nella versione vera dello studio ogni dato che può cambiare si cambia dall'app, da chi ne ha il diritto, senza chiedere a chi scrive il codice. Nel prototipo molti dati vivono ancora nel file di configurazione `src/config/studi.ts` o in costanti dentro `app-demo.astro`. Questo elenco dice cosa è già modificabile e cosa no. Quando una funzione nuova usa un dato che può cambiare, va aggiunta qui e va prevista la schermata per cambiarlo.

Chi può: **responsabili** = amministrazione dello studio e titolare (`admins`). **Insegnanti** = solo i propri dati e le proprie disponibilità. **Titolare** = solo Andrea.

## Già modificabile dall'app

| Cosa | Chi | Dove |
|---|---|---|
| Aggiungere lezioni, eventi, ritiri | responsabili | Programma, Aggiungi |
| Bloccare o riattivare lezioni, sostituzioni | responsabili e insegnanti per le proprie | Programma, Blocca |
| Modificare o annullare una lezione | responsabili e insegnanti | scheda lezione |
| Disponibilità per le private (settimanale e per data) | ogni insegnante, i responsabili per tutti | Home, Lezioni private |
| Conferma automatica delle private | ogni insegnante | Home, Lezioni private |
| Tag e gruppi di persone | studio | scheda persona |
| Persone, crediti, pacchetto, note | studio | Allievi |
| Contatti e prove | studio | Interessati |
| Volantini, post, caroselli | Andrea, Glenda, Mattia | Contenuti |
| Wrapped di fine anno (pubblicazione) | titolare | Statistiche |
| Insegnanti: aggiungere, togliere, stili che insegnano, private sì o no | responsabili | Impostazioni (solo computer) |
| Responsabili | titolare | Impostazioni (solo computer) |
| Campi dei contatti (domande su chi chiede informazioni) | responsabili | Impostazioni (solo computer) |
| Quali promemoria dei contatti sono attivi | responsabili e insegnanti | Interessati |
| Importare contatti da un elenco | studio | Interessati |

Gli stili e gli insegnanti proposti per le private si ricavano da soli dalle disponibilità: chi insegna quello stile e ha dato almeno un orario nei prossimi 14 giorni compare, chi toglie tutti gli orari sparisce.

## Oggi solo nel codice (da portare nell'app)

Priorità alta, cambiano spesso:
1. **Insegnanti**: fatto in Impostazioni (aggiungere, togliere, stili, private). Manca la foto.
2. **Ruoli e permessi**: fatto per i responsabili. Manca scegliere chi vede le statistiche.
3. **Pacchetti e prezzi**: nomi, prezzi, crediti, validità, lezione di prova, listino private, quota approfondimenti. Solo responsabili.
4. **Orari settimanali**: le lezioni di base non si creano né si tolgono dall'app, si possono solo aggiungere lezioni extra, bloccare o modificare una singola data. Serve poter cambiare il programma di una stagione.
5. **Stili e pratiche**: nome, colore, descrizione, capienza di default, durata.
6. **Dati dello studio**: nome, indirizzo, telefono WhatsApp, email, orari di apertura, logo, colori (con avviso: i colori di marca non si cambiano senza decisione del titolare).

Priorità media:
7. **Regole**: finestra di disdetta (oggi 2 ore), orari di silenzio notifiche (21-8), capienza, giorni di scadenza, soglia "a rischio" e "in pausa", promemoria.
8. **Testi**: domande frequenti, messaggi WhatsApp preconfezionati, testi delle notifiche, descrizioni delle lezioni.
9. **Elenchi di scelta**: come ci hanno conosciuto, motivi per cui non proseguono, tipi di nota, motivi di blocco, tag (si aggiungono ma non si tolgono né si rinominano).
10. **Stagioni e tema del mese**: date, nomi, temi, seminari collegati.
11. **Eventi condivisi**: oggi quelli base vengono dal file; solo quelli aggiunti dall'app si possono cambiare.
12. **Telefoni e indirizzi dei volantini** (oggi costanti nel generatore).
13. **Planner editoriale**: schemi dei nove tipi di evento, pesi di priorità, limiti (1 post e 6 storie al giorno), orari consigliati, rubriche fisse. Oggi nel codice (`PL_TIPI`, `PL_ORA`). Vedi `planner-editoriale.md`.
14. **Assistente**: limiti di bozze al giorno (5 per persona, 10 per studio: oggi in `studio_settings`, chiave `assistente_limiti`, dal SQL Editor), soglia "pochi dati" (20 prenotazioni) e pesi di "Cosa promuovere" (in `src/domain/assistente-report.ts`), istruzioni e tono delle bozze e modello di Mistral (in `supabase/functions/bozza/index.ts`). Da portare nelle Impostazioni, solo responsabili. Vedi `app/docs/assistente.md`.

## Regola: le cose che si fanno di rado stanno solo sul computer

La pagina Impostazioni e tutto ciò che si cambia raramente (insegnanti, prezzi, stili, regole, testi) si vede solo da computer e solo ai responsabili. Su telefono restano le cose di ogni giorno. La voce ha la classe `desk` nella barra dello studio.

## Come si costruisce

Una pagina "Impostazioni" nella vista studio, con sezioni: Insegnanti, Pacchetti e prezzi, Orari, Stili, Dati dello studio, Regole, Testi, Elenchi. Ogni modifica chiede una seconda conferma se è importante, è registrata (chi, quando, cosa) e, quando tocca persone già prenotate, le avvisa. Nel database ognuna diventa una tabella per studio. I permessi si controllano nel database, non solo nella schermata.

## Percorsi di Sara

Da app, per Sara e per i responsabili: pubblicare un nuovo percorso (passo, primo incontro, numero di incontri, posti), chiudere o riaprire le iscrizioni, vedere persone e lista. Sono impostazioni rare: il modulo "Nuovo percorso" si vede solo da computer. Da portare nelle Impostazioni: elenco dei passi e quale segue quale (oggi in `PASSI`), testi dei messaggi (`PC_FRASE`), numero di posti predefinito.
