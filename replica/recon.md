# Ricostruzione: prenotazioni e CRM per uno studio di yoga

Metodo: replica-recon (skill replica-skill, MIT), in stile "clean-room": solo fonti pubbliche, nessun account, nessun codice copiato.
Data: 4 novembre 2026. Per: l'app di Yoga Tribù e del Pozzo dell'Eternità (studio con due sedi, insegnanti, allievi, percorsi, eventi).
Non è un parere legale. Le idee si possono studiare e riprendere; il codice, la grafica e i testi degli altri no.

## Fonti lette (con il grado di fiducia)

| # | fonte | cosa ha dato | fiducia |
| --- | --- | --- | --- |
| 1 | Momence, documentazione API OpenAPI (api.docs.momence.com: terminology, sessioni, prenotazioni, abbonamenti acquistati, lista d'attesa, checkout, webhook) | modello dati e stati reali | alta |
| 2 | Cal.com, documentazione API v2 e schema del database pubblico (prisma/schema.prisma, licenza MIT) | prenotazione con posti, regole, stati | alta (alcune parti troncate: da ricontrollare) |
| 3 | Mindbody, documentazione API pubblica V6 (tutorial: prenotare, togliere da una lezione, comprare un pacchetto, comprare un contratto) | percorsi e regole di disdetta | media (letti solo i tutorial, non i modelli) |
| 4 | Pipedrive, HubSpot, Twenty: documentazione API e guide | modello CRM | alta per Pipedrive e Twenty, media per HubSpot |
| 5 | Pagine di presentazione di Momence, Mindbody, Glofox, Cal.com, Pipedrive, HubSpot, Attio, Twenty | elenco funzioni | solo marketing |
| 6 | Recensioni pubbliche (Trustpilot su Mindbody) | lamentele ricorrenti | media (un solo sito) |

Non raggiunto: API di Glofox (portale a pagina dinamica), WellnessLiving (403), G2 e Capterra (403), centro assistenza Momence (404).
Su Mindbody, i modelli dei dati ("Structures", "Enumerations") non sono stati letti.

## Cuore del prodotto

Una persona trova una lezione con posti liberi, la prenota con un pacchetto o un abbonamento che ha già, e se non può venire disdice nei tempi: il sistema tiene i conti dei crediti e dei posti, e chi gestisce vede chi è venuto.

## Percorsi (con il numero di passaggi del caso migliore)

```
F01 Allievo prenota una lezione
    elenco lezioni -> scelta -> (pagamento o pacchetto abbinato in automatico) -> conferma
    Momence: il pacchetto adatto si sceglie da solo ("best matching membership")
    Cal.com: elenco posti -> prenotazione (2 chiamate)
    Mindbody (lato staff): trova cliente -> trova lezione -> aggiungi; i limiti di pagamento e di prenotazione si saltano
F02 Allievo compra un pacchetto
    Mindbody: lezione -> servizi che possono pagarla -> carrello -> acquisto. Le lezioni dicono quali pacchetti le pagano.
    Momence: prezzo -> checkout con metodo salvato
F03 Disdetta
    Mindbody: fallisce se fuori dalla finestra di disdetta fissata dallo studio (per esempio 24 ore)
    Momence: tre scelte nel gesto: restituire il credito (sì/no), avvisare (sì/no), segnare come "tardiva" (sì/no)
    Cal.com: motivo della disdetta e chi ha disdetto
F04 Lista d'attesa
    Momence: si entra in lista; errori noti: lista piena, già in lista, non permessa; sceglie da solo l'abbonamento
F05 Check-in e assenza
    Momence: presenza segnata; l'assenza scatta da sola circa 2 ore dopo la fine della lezione
F06 Interessato che diventa allievo (CRM)
    Pipedrive: contatto in arrivo -> (conversione) trattativa -> vinto o perso, con motivo; ogni trattativa ha una "prossima attività"
```

## Modello dei dati dedotto (e confronto con il nostro)

```
Lezione (Momence Session)   tipo, sala, insegnante, sede, inizio, fine, capienza, durata
                            nostro: lesson_templates (orario fisso) + date calcolate. Manca: tipo di lezione (privata, corso...) ma lo abbiamo altrove.
Prenotazione                Momence: presente (checkedIn), annullata il (cancelledAt), ricorrente, posto scelto, biglietti
                            Cal.com: stato (accettata, in attesa, rifiutata, annullata), motivo annullamento, chi ha annullato,
                                     "no show" sul partecipante, riprogrammata da/verso, idempotenza
                            nostro: bookings con stato (prenotata, lista, annullata, tardiva, restituita), disdetta_il, minuti_prima
                            MANCANO: presenza vera, assenza (no show) distinta dall'annullata, motivo e autore della disdetta, ripianificazione
Pacchetto/abbonamento venduto   Momence: tipo (abbonamento, a consumo, pacchetto di lezioni, pacchetto in denaro), crediti totali e residui,
                                durata e scadenza, attivazione al primo uso, termine entro cui attivarlo, prova gratuita, limiti d'uso
                                (per settimana o mese) con rinnovo, congelamento (ora, programmato, prima del rinnovo) con minuti residui,
                                rinnovo rifiutato
                            nostro: packages, purchases (prezzo, crediti, scadenza, incassato), credit_ledger (registro)
                            MANCANO: attivazione al primo uso, limite di lezioni a settimana, congelamento del pacchetto
Regole di prenotazione      Cal.com: avviso minimo (default 120 minuti), tempo tra eventi, limiti per giorno/settimana, finestra di apertura
                                     (giorni lavorativi, di calendario o intervallo), massimo di prenotazioni attive per persona,
                                     ricorrenti fino a 32 volte, posti con numero visibile
                            nostro: solo la regola delle 2 ore per la disdetta
                            MANCANO (per l'app degli allievi): avviso minimo, finestra di apertura, massimo di prenotazioni attive, prenotazione ricorrente
Contatto (CRM)              Pipedrive: persona, prossima attività, conteggi (aperte, vinte, perse), etichette, visibilità
                            Lead: titolo, valore, data prevista, archiviato con motivo
                            Pipeline: fasi ordinate, probabilità, giorni dopo i quali una trattativa è "ferma"
                            Twenty: oggetti e campi personalizzati, viste (tabella, kanban, calendario), viste personali o condivise
                            nostro: leads con fasi, richiamo_il (la prossima azione), motivo di chiusura, campi su misura, lead_events (cronologia)
                            MANCANO: cronologia unica che continua dopo l'iscrizione, avviso "ferma da troppo tempo" visibile, filtri salvati e condivisi
```

Rapporti tra le entità: Persona 1-n Prenotazione; Lezione 1-n Prenotazione; Persona 1-n Pacchetto venduto; Pacchetto venduto 1-n Movimento di crediti; Contatto 0-1 Persona (quando si iscrive); Contatto 1-n Evento di cronologia.

## Lamentele pubbliche (Trustpilot, Mindbody, 2.370 recensioni, 4,4 su 5)

Interfaccia complicata e lenta; "15-20 clic" per prenotare una lezione; supporto che rimanda ad altri; dati non trasferiti dall'integrazione con ClassPass. Un solo sito letto: indicativo.

## Cosa non si copia

Contenuti e dati degli altri, le loro reti di clienti (il marketplace di Mindbody), i pagamenti in carta con commissioni, l'hardware (porte, kiosk), la pubblicità automatica a pagamento, l'intelligenza artificiale di Attio.

## Dimensione di ciò che conviene portare da noi

Presenza e assenza, disdetta con motivo, regole del pacchetto (primo uso, limite settimanale, congelamento), cronologia unica, prossima azione evidenziata: piccola o media (S-M). App per gli allievi con regole di prenotazione e lista d'attesa automatica: grande (L).
