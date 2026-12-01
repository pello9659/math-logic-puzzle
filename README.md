# Math & Code Quest — Il Dungeon della Matematica e Logica

Un gioco web in pixel art: otto stanze di una fortezza fantasy sono chiuse a chiave e ognuna si apre solo risolvendo un enigma di matematica, logica o algoritmi. Chi si blocca può sbloccare suggerimenti progressivi (vago → chiaro → rivelazione) al costo di una penalità di tempo, e i tempi migliori finiscono in una classifica condivisa.

## Le stanze
1. **Il Portone delle Rune** — completare una sequenza numerica
2. **La Cripta dei Cristalli** — puzzle "lights out" 3×3
3. **I Due Guardiani** — cavalieri e furfanti (logica proposizionale)
4. **Il Ponte sulla Lava** — programmare un cavaliere con 6 istruzioni ripetibili (algoritmo visivo)
5. **La Bilancia dell'Armeria** — sistema di due equazioni
6. **Il Sigillo a Sei Gemme** — scrivere 45 in binario
7. **Lo Scaffale dell'Alchimista** — ordinamento con scambi adiacenti (bubble sort, numero minimo di scambi)
8. **Il Cancello del Drago** — enigma finale sulle cifre

Punteggio: tempo reale + 30s per ogni suggerimento + 10s per ogni errore.

## Tecnologie
- HTML, CSS e JavaScript puri (nessun framework, nessuna build) in `public/`
- Sprite pixel art disegnati su `<canvas>` da griglie di caratteri (`public/js/sprites.js`)
- Netlify Functions (`netlify/functions/leaderboard.mjs`) per l'API della classifica
- Netlify Database (Postgres gestito) tramite `@netlify/database`

## Avvio in locale
```bash
npm install
netlify dev
```
Poi apri l'URL mostrato dalla CLI. La classifica richiede `netlify dev` (funzione + database); le stanze funzionano anche aprendo i file statici.
