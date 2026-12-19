# Precaricamento delle pagine

Cosa fa il sito per rendere immediato il passaggio da una pagina all'altra, perché è fatto così e come è stato misurato.

## Com'era

Le pagine usano le View Transitions di Astro (`<ViewTransitions />` in `BaseLayout.astro`): al clic su un link interno il router di Astro blocca la navigazione normale, scarica la pagina con `fetch()` e scambia il contenuto. Le View Transitions accendono anche, da sole, il prefetch di Astro su **tutti** i link al passaggio del mouse.

Misurando sono venuti fuori tre problemi:

1. **Sui telefoni non serviva.** Il "passaggio del mouse" sui telefoni arriva insieme al tocco, quindi il prefetch partiva dopo il clic: una richiesta in più, nessun guadagno.
2. **Su iPhone scaricava la pagina due volte.** Safari non supporta `<link rel="prefetch">`, Astro ripiega su un `fetch()` che partiva in parallelo a quello del router.
3. **Anche su desktop risparmiava poco.** Vercel serve l'HTML con `Cache-Control: public, max-age=0, must-revalidate`: la copia precaricata andava comunque riconvalidata col server (risposta 304). Si risparmiava il trasferimento, non l'attesa, che su rete mobile è la parte grossa.

## Com'è ora

| Dove | Cosa | File |
|---|---|---|
| Pagine col router (tutte tranne `/links*`, `/regalo`) | Cache in memoria dell'HTML precaricato, che il router usa al posto di riscaricare la pagina | `src/components/layout/Prefetch.astro` |
| `/links` (link in bio Instagram, senza router) | Speculation Rules, solo prefetch | `src/pages/links.astro` |
| Prefetch automatico di Astro | Spento (`prefetch: false`) | `astro.config.mjs` |

**Quando si precarica** (pagine col router):

- **Appena il link compare a schermo**, solo per i link nel contenuto della pagina (`<main>`, non menu e footer) verso i percorsi della prenotazione: `/orari`, `/abbonamenti`, `/trova-la-tua-pratica`, `/pratiche/*`, `/eventi/ritiri/*`. Il link deve restare visibile 300 ms e al massimo 4 pagine per pagina visitata.
- **Al tocco** (dito sul link o pulsante del mouse premuto), per qualsiasi link interno: si guadagna il tempo fino al rilascio, senza sprechi.
- **Mouse sopra il link** per 80 ms o focus da tastiera, per qualsiasi link interno (solo mouse vero, non i telefoni).

La copia vale 5 minuti, poi si riscarica. Se il precaricamento fallisce o la pagina non è adatta, il router fa da sé come prima: nel caso peggiore il comportamento è quello di sempre.

**Perché il precaricamento a vista solo lì.** I dati di Analytics e Clarity (dicembre 2026, 9–41 utenti a settimana, troppo pochi per conclusioni forti) dicono che quasi tutti arrivano da Google sulla home e vedono circa 1,3 pagine. La prenotazione è su WhatsApp, quindi non c'è una pagina di prenotazione da precaricare: si precaricano le pagine dove stanno i pulsanti WhatsApp più specifici (pratiche, orari, abbonamenti, ritiri). Insegnanti, chi siamo, workshop, informative si precaricano solo al tocco o col mouse.

**Perché non Speculation Rules ovunque.** Con il router di Astro non funzionano: il router blocca il clic e scarica la pagina per conto suo, quindi una pagina prerenderizzata da Chrome non verrebbe mai usata. In più il prerender esegue gli script della pagina in background (Speed Insights, banner, reinvio del registro consensi, GA e Clarity se c'è consenso). Su `/links`, che non ha il router, funzionano e si usano, ma solo in modalità **prefetch** (scarica l'HTML, non esegue niente):

- le pagine del prossimo ritiro, `/trova-la-tua-pratica` e `/pratiche` subito (sono 3 HTML da ~15 KB compressi);
- gli altri link interni al tocco (`conservative`).

## Rischi e come sono coperti

- **Analytics e script.** Si scarica solo il testo HTML: nessuno script della pagina di arrivo viene eseguito prima della navigazione vera. Verificato con consenso accettato (WebKit e Chromium): durante lo scorrimento della home partono solo le richieste HTML precaricate, nessuna richiesta esterna, nessun evento `astro:page-load`, nessuna voce nuova nel `dataLayer`; GA, Clarity e registro consensi si muovono solo al tocco vero, come prima. Nei log di Vercel le richieste precaricate compaiono come accessi (hanno l'intestazione `x-yt-prefetch: 1`): non sono visite.
- **Connessioni lente o con dati limitati.** Con Risparmio dati attivo o rete 2G (`navigator.connection`, Chrome su Android) non si precarica a vista né col mouse, resta solo il precaricamento al tocco. Chrome salta da solo le Speculation Rules con Risparmio dati e Risparmio energetico. Safari non dice al sito se la connessione è lenta né se è attiva la Modalità dati ridotti: lì si precarica sempre, con il tetto di 4 pagine HTML (circa 60 KB compressi) per pagina visitata.
- **Browser senza supporto.** Il blocco `speculationrules` viene ignorato da Safari e Firefox. La cache in memoria usa solo `fetch`, `IntersectionObserver` e gli eventi del router di Astro, presenti ovunque; se manca qualcosa, il router scarica la pagina come prima.
- **Contenuti vecchi.** Una copia precaricata dura al massimo 5 minuti.

## Misure

Server locale che imita le intestazioni di Vercel, rete mobile simulata (150 ms di latenza a richiesta, 1,6 Mbit/s), Playwright con iPhone 13 (WebKit), Pixel 7 (Chromium) e desktop (Chromium). Per ogni percorso: la persona apre la pagina, legge 1,5 s, scorre fino al link, aspetta 1,5 s e tocca. Si misura il tempo dal tocco al nuovo contenuto a schermo (mediana di 3 prove).

| Percorso | iPhone (WebKit) | Android (Chromium) | Desktop (Chromium) |
|---|---|---|---|
| Home → Iyengar | 284 → 51 ms | 269 → 23 ms | 163 → 23 ms |
| Home → Ashtanga | 289 → 54 ms | 264 → 31 ms | 163 → 25 ms |
| Home → Trova la tua pratica | 233 → 19 ms | 227 → 28 ms | 163 → 22 ms |
| Home → Ritiro Marrakech (testo) | 226 → 36 ms | 175 → 25 ms | 175 → 25 ms |
| Iyengar → Orari | 251 → 33 ms | 244 → 27 ms | 172 → 25 ms |
| Ashtanga → Orari | 239 → 24 ms | 246 → 32 ms | 167 → 25 ms |
| /links → Pratiche (navigazione piena) | invariato (Safari non supporta le Speculation Rules) | 431 → 225 ms | 424 → 224 ms |

Prima del cambio, dopo il tocco partivano una o due richieste per la pagina (su iPhone spesso due download completi); dopo, nessuna: la pagina arriva dalla copia in memoria. Il link da Orari ad Abbonamenti non è stato misurato perché nel contenuto della pagina orari non è visibile né su telefono né su desktop.

Limiti: rete simulata, non un telefono vero su rete vera (dove la latenza è spesso più alta e il guadagno maggiore). Le foto non sono precaricate: sulle pagine dei ritiri la foto grande in alto (circa 600 KB) arriva dopo come prima.

## Effetto collaterale trovato e corretto: il tocco fuori dal banner su iPhone

Spegnendo il prefetch di Astro, `tests/mobile.test.mjs` è diventato rosso su iPhone 13: il tocco fuori dal pannello preferenze del banner non tornava più al primo livello. Safari su iPhone genera il `click` toccando un elemento non cliccabile solo se c'è un ascoltatore `mousedown` sul body, e quell'ascoltatore lo metteva per caso il prefetch di Astro. Ora è esplicito in `BaseLayout.astro` (e viene rimesso dopo ogni cambio pagina, cosa che prima non succedeva). Con il codice originale il test passava, con la correzione passano tutti (27 test di consenso, 7 con Clarity).

## Come rifare la prova

In breve: `astro build`, un server statico che risponde come Vercel (`Cache-Control: public, max-age=0, must-revalidate` sull'HTML, `immutable` su `/_astro/`) con un ritardo per richiesta, Playwright che apre la pagina, scorre fino al link, lo tocca e cronometra fino a `astro:after-swap`. Per vedere il precaricamento in un browser: strumenti per sviluppatori, scheda Rete, filtro `Fetch/XHR`; le richieste precaricate hanno l'intestazione `x-yt-prefetch: 1`. Su `/links` in Chrome: scheda Applicazione, sezione Speculative loads.
