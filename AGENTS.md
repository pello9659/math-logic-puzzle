# AGENTS.md

## Architettura
- `public/` — sito statico servito così com'è (publish dir in `netlify.toml`). Nessun bundler.
  - `index.html` — tutte le schermate (titolo, gioco, vittoria, classifica) come `<section class="screen">`; ne è visibile una alla volta (`.active`).
  - `js/sprites.js` — `window.Sprites`: sprite pixel art definiti come array di stringhe + palette (`.` = trasparente). `draw`, `blit`, `make`, `hydrate`, palette swap tramite `override`. Le canvas con `data-sprite` vengono idratate all'avvio; quelle con classe `torch` sono animate.
  - `js/rooms.js` — `window.Rooms`: array delle 8 stanze. Ogni stanza ha `kicker`, `title`, `story`, `hints` (esattamente 3, dal più vago alla soluzione) e `mount(el, api)`. `api.solve()`, `api.wrong(msg)` (+10s), `api.say(msg)`.
  - `js/main.js` — stato di gioco, timer, penalità, suggerimenti (+30s), mappa HUD, vittoria, invio/lettura classifica.
    Dopo ogni porta aperta `celebrate()` mostra l'overlay `#celebrate` (coriandoli + complimenti); dopo l'ultima porta mostra i crediti (Gianluca Pellini e Alessandro Quaranta) e il pulsante verso la vittoria.
  - `css/style.css` — tema pixel (font Press Start 2P + VT323, bordi a box-shadow, scanline).
- `netlify/functions/leaderboard.mjs` — `GET/POST /api/leaderboard`. GET: top 20 fughe + record per stanza (`unnest ... WITH ORDINALITY`). POST: valida nome/tempi e inserisce.
- `netlify/database/migrations/` — SQL scritto a mano (driver nativo `@netlify/database`, niente Drizzle). Tabella `runs(name, total_ms, hints, errors, room_times int[])`. Non modificare migrazioni già applicate: aggiungine di nuove.

## Convenzioni
- Gli enigmi sono pensati per ragazzi delle scuole medie: tienili semplici.
- Il codice è commentato in italiano in modo didattico (spiega cosa fa ogni parte): mantieni questo stile.
- Testo dell'interfaccia in italiano.
- Il numero di stanze è fissato a 8 sia nel client sia nella funzione (`ROOMS`): se aggiungi stanze aggiorna entrambi.
- `total_ms` è la somma di `room_times` (ogni tempo stanza include le sue penalità); il server lo verifica.
- Gli array Postgres vengono passati come literal `'{1,2,3}'::int[]` per non dipendere dalla serializzazione del driver.
