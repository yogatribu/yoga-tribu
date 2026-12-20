# Foto ridimensionate (srcset)

Le foto grandi in alto nelle pagine (ritiri, seminari, home, pratiche, eventi) e quelle
della pagina di un ritiro arrivano al telefono in una versione da 1024 px, e da tablet in su
nella misura più adatta allo schermo. Prima ogni dispositivo scaricava l'originale (le foto dei
ritiri sono 2000×1500, circa 600 KB): su rete mobile la foto principale arrivava in 1,7 s
contro i 30 ms del testo.

## Come funziona

- `scripts/foto-varianti.mjs` cerca in `src/` ogni percorso `/images/...` e, per ogni foto
  abbastanza larga, scrive `public/images/varianti/<percorso>-1024.webp` (qualità 75) e
  `-1600.webp` (qualità 78). Le varianti sono salvate nel repository. Lo script salta quelle che
  esistono già e gira da solo prima di `npm run build` (`prebuild`), così una foto nuova
  aggiunta ai contenuti ha le sue varianti anche se nessuno ha lanciato lo script.
- `src/components/ui/FotoResponsiva.astro` sostituisce `<img>`: stessi attributi (`src`,
  `alt`, `class`, `style`, `loading`, `fetchpriority`) più `sizes`, la larghezza che la foto
  occupa da 768 px in su (default `100vw`). Se la foto non ha varianti esce un `<img>` normale.
- Telefoni (finestra fino a 767 px): sempre la variante da 1024 px, tramite
  `<source media="(max-width: 767px)">`. Le foto in alto riempiono lo schermo con
  `object-cover`, quindi su un telefono in verticale sono ingrandite oltre la larghezza dello
  schermo: con un `srcset` normale un telefono a densità 3 sceglierebbe la versione più grande.
  A 1024 px la foto resta nitida sotto il velo scuro e pesa circa un quarto.
- Il `<picture>` ha `display: contents`: l'`<img>` resta figlio diretto del contenitore, quindi
  posizionamento assoluto, griglie e `md:col-span-2` funzionano come prima.

## Stessa foto, stessa versione

Se una foto compare in una scheda (home, Pratiche, Eventi, «scopri anche») e poi in cima alla
pagina a cui la scheda porta, deve passare da `FotoResponsiva` in entrambi i posti. Così il
telefono scarica la stessa versione da 1024 px una volta sola e, al tocco, la foto della pagina
nuova è già pronta. Con l'originale nella scheda e la variante in cima, la foto in cima veniva
riscaricata e compariva in ritardo (misurato: da Home a Marocco su iPhone 1,1 s invece di
0,04 s). Le schede piccole che non possono usare il componente (stili con scope, come
`MegaMenu`) usano direttamente `variantiFoto(src).telefono`.

## Cosa fare

- Foto nuova: basta usarla in `FotoResponsiva` (o in un contenuto che la pagina passa al
  componente). Per averne le varianti già in locale e salvarle nel repository: `npm run foto`.
- Foto sostituita tenendo lo stesso nome: `npm run foto -- --rifai`, altrimenti restano le
  varianti della foto vecchia.
- Larghezze diverse: cambiarle sia in `scripts/foto-varianti.mjs` sia in
  `src/lib/foto-responsive.ts`.
- Le immagini `og-*` (anteprime social) restano fuori: vanno servite intere.
