# Decisioni tecniche dell'app — firmate dal titolare

Data: 2 novembre 2026. Vedi anche `regole-di-business.md` e `architettura-codice.md` nella skill `app-fatta-bene`.

## Stack (deciso)

| Tema | Scelta |
|---|---|
| Linguaggio | TypeScript |
| App | Progetto a parte in `app/` di questo repository, pubblicato su `app.yogatribu.it` (e un indirizzo equivalente per il Pozzo, es. `app.pozzodelleternita.it` o lo stesso dominio con lo studio scelto all'accesso). React + Vite, installabile come PWA. |
| Stile | Tailwind, token per studio come in `src/config/studi.ts` |
| Dati e login | Supabase (regione UE), Postgres, accesso via codice email, regole di sicurezza per riga |
| Pagamenti | Nessuno online nella prima versione: solo registro "da incassare / incassato" |
| Email | Resend, dominio autenticato |
| Hosting | Vercel (stesso account già usato per il sito) o Cloudflare |

## Ordine di lancio (deciso, novembre 2026)

Prima **tutti gli insegnanti** dei due studi insieme (non un pilota con un solo insegnante): imparano l'app e iniziano a usare da subito CRM Interessati, Programma, Allievi. Solo dopo, apertura a tutti gli allievi. Vedi `regole-di-business.md`.

## Prima fetta da costruire (deciso)

Nell'ordine, pensata per essere utile agli insegnanti dal primo giorno:
1. Login e ruoli (allievo/insegnante/amministrazione/gestione), separazione dei due studi
2. CRM Interessati: contatti, fasi, promemoria di richiamo, importazione
3. Programma / Agenda delle lezioni, vista Allievi
4. (dopo il pilota insegnanti) Prenotazioni, crediti, pacchetti, private, eventi condivisi

## Cosa serve dal titolare per iniziare

Due account, intestati al titolare (Andrea), email del progetto:
1. **Supabase** → supabase.com → progetto nuovo, regione "EU (Frankfurt)" o altra regione UE, piano gratuito per iniziare.
2. **Resend** → resend.com → account gratuito (fino a 3.000 email/mese), poi verifica del dominio `yogatribu.it` per mittenti autenticati.

Le chiavi di questi due servizi vanno messe in un file `app/.env.local` (mai nel codice, mai committate): preparo io il file di esempio (`.env.example`) con i nomi delle variabili, tu copi le chiavi vere dai pannelli di Supabase e Resend.
