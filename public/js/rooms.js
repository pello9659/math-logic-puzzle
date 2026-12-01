/* =====================================================================
   rooms.js — LE OTTO STANZE DEL DUNGEON
   ---------------------------------------------------------------------
   Questo file contiene tutti gli enigmi del gioco. Ogni stanza è un
   oggetto con questi campi:
     - kicker : la piccola scritta sopra il titolo (numero e argomento)
     - title  : il nome della stanza
     - story  : il racconto/domanda che il giocatore legge
     - hints  : 3 suggerimenti, dal più vago a quello che svela la soluzione
     - mount(el, api) : funzione che costruisce l'enigma dentro "el"
   L'oggetto "api" (arriva da main.js) serve a comunicare col gioco:
     - api.solve()    → enigma risolto: la porta si apre
     - api.wrong(msg) → risposta sbagliata: +10 secondi di penalità
     - api.say(msg)   → mostra un messaggio senza penalità
   Gli enigmi sono pensati per ragazzi delle scuole medie.
   ===================================================================== */
(function () {
  /* h() crea un elemento HTML in una riga sola.
     Esempio: h("button", { class: "btn" }, "Ciao") → <button class="btn">Ciao</button>
     Gli attributi che iniziano con "on" (onclick, onsubmit…) diventano eventi. */
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") el.className = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    kids.flat().forEach((c) => el.append(c instanceof Node ? c : document.createTextNode(c)));
    return el;
  };

  /* SERRATURA A RISPOSTA SCRITTA
     Mostra la domanda ("prompt"), una casella di testo e il pulsante "Prova".
     "check" è una funzione che riceve la risposta e dice se è giusta. */
  function answerLock(el, api, { prompt, check, placeholder = "?", inputmode = "numeric" }) {
    const input = h("input", { class: "answer-input", placeholder, inputmode, "aria-label": "Risposta", autocomplete: "off" });
    const form = h(
      "form",
      { class: "answer-form", onsubmit: (e) => { e.preventDefault(); submit(); } },
      input,
      h("button", { class: "btn btn-primary", type: "submit" }, "🔑 Prova")
    );
    function submit() {
      // Pulisce la risposta: toglie gli spazi, mette tutto minuscolo e accetta la virgola come punto.
      const v = input.value.trim().toLowerCase().replace(",", ".");
      if (!v) return api.say("Scrivi una risposta nella serratura.");
      if (check(v)) api.solve();
      else { api.wrong("La serratura non si muove…"); input.select(); }
    }
    el.append(prompt, form);
    setTimeout(() => input.focus(), 50); // mette subito il cursore nella casella
  }

  /* SERRATURA A SCELTA MULTIPLA
     Crea un pulsante per ogni opzione. "correct" è la posizione (da 0) di quella giusta.
     Un pulsante sbagliato si disattiva, così non si può ripetere lo stesso errore. */
  function choiceLock(el, api, { prompt, options, correct }) {
    const grid = h("div", { class: "choices" });
    options.forEach((opt, i) => {
      grid.append(
        h("button", {
          class: "btn btn-choice",
          onclick: (e) => {
            if (i === correct) api.solve();
            else { e.currentTarget.disabled = true; api.wrong("Una lama scatta dal muro! Scelta sbagliata."); }
          },
        }, opt)
      );
    });
    el.append(prompt, grid);
  }

  const rooms = [
    /* ---------------------------------------------------------------
       STANZA 1 — SEQUENZA NUMERICA
       Si mostrano dei numeri che crescono sempre della stessa quantità
       (+3). Bisogna scrivere il numero che manca: 14 + 3 = 17.
       --------------------------------------------------------------- */
    {
      kicker: "Stanza I · Sequenze",
      title: "Il Portone delle Rune",
      story: "Sul portone d'ingresso brillano rune numeriche. L'ultima è stata cancellata dal tempo: scrivi il numero mancante.",
      hints: [
        "Guarda di quanto cresce ogni runa rispetto a quella prima.",
        "Da una runa alla successiva si aggiunge sempre 3.",
        "L'ultima runa visibile è 14: 14 + 3 = 17.",
      ],
      mount(el, api) {
        // Crea le "rune" (quadratini con i numeri) e una runa con il punto di domanda.
        const seq = h("div", { class: "runes" }, ...[2, 5, 8, 11, 14].map((n) => h("span", { class: "rune" }, String(n))), h("span", { class: "rune rune-missing" }, "?"));
        answerLock(el, api, { prompt: seq, check: (v) => v === "17" });
      },
    },

    /* ---------------------------------------------------------------
       STANZA 2 — CRISTALLI (gioco "accendi tutto")
       Griglia 3×3. Toccando un cristallo cambia lui e i suoi vicini
       (sopra, sotto, sinistra, destra): acceso ↔ spento.
       All'inizio è "come se" qualcuno avesse toccato il centro una volta:
       per vincere basta toccare di nuovo il centro.
       --------------------------------------------------------------- */
    {
      kicker: "Stanza II · Logica",
      title: "La Cripta dei Cristalli",
      story: "Nove cristalli sono incastonati nel pavimento. Toccarne uno cambia lui e i suoi vicini (sopra, sotto, sinistra, destra): l'acceso si spegne e lo spento si accende. Accendili tutti!",
      hints: [
        "Guarda la forma dei cristalli spenti: ricorda qualcosa?",
        "I cristalli spenti formano una croce (+). Quale cristallo è al centro della croce?",
        "Tocca una sola volta il cristallo centrale.",
      ],
      mount(el, api) {
        const N = 3; // lato della griglia
        // press(): inverte il cristallo i e i suoi vicini nella lista "s".
        const press = (s, i) => {
          const r = Math.floor(i / N), c = i % N; // riga e colonna del cristallo
          [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
            const rr = r + dr, cc = c + dc;
            if (rr >= 0 && rr < N && cc >= 0 && cc < N) s[rr * N + cc] = !s[rr * N + cc];
          });
        };
        // Configurazione iniziale: tutti accesi, poi "premo" il centro (indice 4) → croce spenta.
        const initial = Array(9).fill(true);
        press(initial, 4);
        let state = initial.slice();
        let moves = 0;
        const grid = h("div", { class: "crystal-grid", role: "group", "aria-label": "Griglia di cristalli" });
        const counter = h("p", { class: "muted small" });
        // render(): ridisegna tutti i cristalli (colorati se accesi, grigi se spenti).
        const render = () => {
          grid.replaceChildren(
            ...state.map((on, i) => {
              const b = h("button", { class: "crystal-btn" + (on ? " on" : ""), "aria-label": `Cristallo ${i + 1} ${on ? "acceso" : "spento"}`, onclick: () => tap(i) });
              b.append(Sprites.make("crystal", 6, on ? null : { b: "#3a3350", c: "#5b5f6e" }));
              return b;
            })
          );
          counter.textContent = `Tocchi: ${moves}`;
        };
        // tap(): cosa succede quando il giocatore tocca un cristallo.
        const tap = (i) => {
          press(state, i);
          moves++;
          render();
          if (state.every(Boolean)) setTimeout(api.solve, 250); // tutti accesi → vinto!
        };
        const reset = h("button", { class: "btn btn-small btn-ghost", onclick: () => { state = initial.slice(); moves = 0; render(); } }, "↺ Ricomincia");
        render();
        el.append(grid, h("div", { class: "row-between" }, counter, reset));
      },
    },

    /* ---------------------------------------------------------------
       STANZA 3 — I DUE GUARDIANI (vero o falso)
       Uno dice sempre la verità, l'altro mente sempre.
       B dice «Siamo entrambi sinceri»: ma sappiamo che uno dei due mente,
       quindi la frase di B è falsa → B è il bugiardo, A è sincero.
       --------------------------------------------------------------- */
    {
      kicker: "Stanza III · Vero o falso",
      title: "I Due Guardiani",
      story: "Due guardiani sbarrano la strada. Uno dice SEMPRE la verità, l'altro mente SEMPRE. A dice: «B è il bugiardo». B dice: «Siamo tutti e due sinceri». Chi dice la verità?",
      hints: [
        "Sai già che uno dei due mente. Quale frase non può essere vera?",
        "B dice che sono tutti e due sinceri… ma uno dei due è sicuramente un bugiardo!",
        "La frase di B è falsa, quindi B mente. Allora è A a dire la verità.",
      ],
      mount(el, api) {
        // Disegna i due guardiani (B ha i colori cambiati) con i fumetti delle loro frasi.
        const scene = h("div", { class: "guards" },
          h("figure", {}, Sprites.make("guard", 6), h("figcaption", {}, "A")),
          h("div", { class: "speeches" },
            h("blockquote", { class: "speech" }, "A: «B è il bugiardo.»"),
            h("blockquote", { class: "speech" }, "B: «Siamo tutti e due sinceri.»")
          ),
          h("figure", {}, Sprites.make("guard", 6, { b: "#2c6e8c", d: "#1e4a66" }), h("figcaption", {}, "B"))
        );
        choiceLock(el, api, {
          prompt: scene,
          options: ["A dice la verità", "B dice la verità"],
          correct: 0, // la prima opzione (A) è quella giusta
        });
      },
    },

    /* ---------------------------------------------------------------
       STANZA 4 — IL PONTE SULLA LAVA (algoritmo / programmazione)
       Il giocatore scrive un piccolo "programma" di frecce: ogni freccia
       fa muovere il cavaliere di una casella e può ripetersi fino a 5 volte.
       Se tocca la lava o un muro, riparte. Soluzione: → ×3, ↓ ×3, → ×4.
       Legenda della mappa: S = partenza, . = pietra, # = muro,
                            ~ = lava, E = uscita (scala dorata).
       --------------------------------------------------------------- */
    {
      kicker: "Stanza IV · Algoritmi",
      title: "Il Ponte sulla Lava",
      story: "Il pavimento è un mare di lava. Programma il tuo cavaliere con le frecce: ogni freccia lo fa camminare di una casella. Clicca una freccia nel programma per farla ripetere più volte (fino a ×5), poi premi ▶ Esegui.",
      hints: [
        "Segui il sentiero grigio di pietra fino alla scala dorata. Ogni tratto dritto è una sola istruzione.",
        "Servono solo 3 istruzioni. La prima è → ×3.",
        "Programma: → ×3, poi ↓ ×3, poi → ×4.",
      ],
      mount(el, api) {
        const MAP = [
          "S...#~~#",
          "~#~.~#~~",
          "~~#.#~~#",
          "#~~....E",
          "~~#~~#~~",
          "~~~~~~~~",
        ];
        const W = 8, H = 6, T = 40; // larghezza, altezza (in caselle) e lato di una casella in pixel
        const MAX = 6;               // numero massimo di istruzioni nel programma
        const MAX_REPEAT = 5;        // quante volte al massimo si ripete un'istruzione
        const canvas = h("canvas", { class: "lava-grid", width: W * T, height: H * T, "aria-label": "Mappa del ponte sulla lava" });
        const ctx = canvas.getContext("2d");
        // Ogni direzione: [spostamento riga, spostamento colonna, simbolo]
        const DIRS = { R: [0, 1, "→"], D: [1, 0, "↓"], L: [0, -1, "←"], U: [-1, 0, "↑"] };
        let program = [];   // lista di istruzioni, es. [{ d: "R", n: 3 }]
        let running = false; // true mentre il cavaliere si sta muovendo
        let pos = [0, 0];    // posizione attuale [riga, colonna]
        let lavaTick = 0;    // contatore per animare le bolle di lava

        // tile(): che cosa c'è in una casella (fuori dalla mappa conta come muro).
        const tile = (r, c) => (r < 0 || r >= H || c < 0 || c >= W ? "#" : MAP[r][c]);
        // px(): disegna un rettangolo colorato (un "pixel grosso").
        const px = (x, y, w, hh, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, hh); };

        // drawMap(): disegna la mappa, la scia dei passi fatti e il cavaliere.
        function drawMap(trail = []) {
          for (let r = 0; r < H; r++)
            for (let c = 0; c < W; c++) {
              const x = c * T, y = r * T, t = MAP[r][c];
              if (t === "~") {
                // lava rossa con bolle arancioni che si spostano
                px(x, y, T, T, "#b8321f");
                for (let i = 0; i < 4; i++) px(x + ((i * 11 + lavaTick * 3 + r * 7) % 34), y + 6 + i * 9, 6, 3, i % 2 ? "#f28c28" : "#ffb347");
              } else if (t === "#") {
                // muro di mattoni scuri
                px(x, y, T, T, "#3a3350");
                px(x, y + 19, T, 2, "#241d33"); px(x + 19, y, 2, 19, "#241d33"); px(x + 8, y + 21, 2, 19, "#241d33");
                px(x, y, T, 2, "#524870");
              } else {
                // pietra grigia calpestabile
                px(x, y, T, T, "#6b6580");
                px(x + 1, y + 1, T - 2, T - 2, "#7d7794");
                px(x + 6, y + 8, 4, 4, "#6b6580"); px(x + 26, y + 24, 4, 4, "#6b6580");
                if (t === "E") {
                  // l'uscita: una scala dorata
                  for (let i = 0; i < 4; i++) px(x + 6 + i * 2, y + 8 + i * 7, T - 12 - i * 4, 6, ["#f2c14e", "#d9a630", "#b07d1a", "#7a5410"][i]);
                }
              }
            }
          trail.forEach(([r, c]) => px(c * T + 16, r * T + 16, 8, 8, "rgba(242,193,78,.55)"));
          Sprites.blit(ctx, "hero", pos[1] * T + 5, pos[0] * T + 2, 3);
        }

        // Le caselle del programma e i pulsanti con le frecce per aggiungere istruzioni.
        const progEl = h("ol", { class: "program", "aria-label": "Programma" });
        const palette = h("div", { class: "cmd-palette" },
          ...Object.entries(DIRS).map(([k, [, , sym]]) =>
            h("button", { class: "btn btn-cmd", "aria-label": `Aggiungi ${sym}`, onclick: () => { if (running) return; if (program.length >= MAX) return api.say(`Hai già usato tutte e ${MAX} le istruzioni.`); program.push({ d: k, n: 1 }); renderProg(); } }, sym)
          )
        );
        // renderProg(): mostra il programma. Cliccare un'istruzione cambia le ripetizioni (×1 → ×5 → ×1…).
        function renderProg() {
          progEl.replaceChildren(
            ...Array.from({ length: MAX }, (_, i) => {
              const step = program[i];
              if (!step) return h("li", { class: "slot empty" }, "·");
              return h("li", { class: "slot" },
                h("button", { class: "slot-btn", title: "Clicca per cambiare ripetizioni", onclick: () => { if (!running) { step.n = (step.n % MAX_REPEAT) + 1; renderProg(); } } },
                  h("span", { class: "slot-dir" }, DIRS[step.d][2]), h("span", { class: "slot-n" }, "×" + step.n)),
                h("button", { class: "slot-del", "aria-label": "Rimuovi istruzione", onclick: () => { if (!running) { program.splice(i, 1); renderProg(); } } }, "✕")
              );
            })
          );
        }
        // sleep(): aspetta un po' (serve per vedere il cavaliere camminare passo per passo).
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        // run(): esegue il programma un passo alla volta e controlla dove finisce il cavaliere.
        async function run() {
          if (running || !program.length) return api.say(program.length ? "" : "Il programma è vuoto: aggiungi delle frecce.");
          running = true;
          pos = [0, 0];
          const trail = [[0, 0]];
          drawMap(trail);
          for (const step of program) {
            for (let k = 0; k < step.n; k++) {
              await sleep(260);
              const [dr, dc] = DIRS[step.d];
              const next = [pos[0] + dr, pos[1] + dc];
              const t = tile(next[0], next[1]);
              if (t === "#") { running = false; drawMap(trail); return api.wrong("Bonk! Il cavaliere ha sbattuto contro un muro."); }
              pos = next; trail.push(next.slice()); drawMap(trail);
              if (t === "~") { running = false; await sleep(300); pos = [0, 0]; drawMap(); return api.wrong("Ahia! Il cavaliere è finito nella lava."); }
              if (t === "E") { running = false; return setTimeout(api.solve, 300); }
            }
          }
          running = false;
          api.wrong("Il programma è finito ma l'uscita è ancora lontana.");
        }
        const controls = h("div", { class: "row-between" },
          palette,
          h("div", { class: "btn-row" },
            h("button", { class: "btn btn-small btn-ghost", onclick: () => { if (!running) { program = []; pos = [0, 0]; renderProg(); drawMap(); } } }, "↺ Svuota"),
            h("button", { class: "btn btn-primary", onclick: run }, "▶ Esegui")
          )
        );
        // Anima la lava ogni 220 ms; si ferma da solo quando si cambia stanza.
        const anim = setInterval(() => { if (!document.body.contains(canvas)) return clearInterval(anim); lavaTick++; if (!running) drawMap(); }, 220);
        renderProg(); drawMap();
        el.append(h("div", { class: "lava-wrap" }, canvas), progEl, controls);
      },
    },

    /* ---------------------------------------------------------------
       STANZA 5 — LA BILANCIA (equazioni semplici)
       Due spade pesano 10 kg → una spada pesa 5 kg.
       Spada + scudo = 8 kg → lo scudo pesa 8 − 5 = 3 kg.
       --------------------------------------------------------------- */
    {
      kicker: "Stanza V · Algebra",
      title: "La Bilancia dell'Armeria",
      story: "Una bilancia magica pesa le armi della fortezza. Il cancello si apre solo se scrivi quanto pesa uno scudo.",
      hints: [
        "Comincia dalla prima riga: ci sono solo spade.",
        "Due spade pesano 10 kg, quindi una spada pesa 5 kg.",
        "Spada + scudo = 8 kg → 5 + scudo = 8 → lo scudo pesa 3 kg.",
      ],
      mount(el, api) {
        const sword = () => h("span", { class: "glyph sword" }, "🗡");
        const shield = () => h("span", { class: "glyph shield" }, "🛡");
        const eq = h("div", { class: "equations" },
          h("p", {}, sword(), " + ", sword(), " = ", h("strong", {}, "10 kg")),
          h("p", {}, sword(), " + ", shield(), " = ", h("strong", {}, "8 kg")),
          h("p", { class: "muted" }, "🛡 = ? kg")
        );
        answerLock(el, api, { prompt: eq, check: (v) => v === "3" || v === "3kg" || v === "3 kg" });
      },
    },

    /* ---------------------------------------------------------------
       STANZA 6 — IL SIGILLO (codice binario)
       4 gemme: sopra ognuna c'è il suo valore (8, 4, 2, 1).
       Bisogna accendere quelle che sommate fanno 13: 8 + 4 + 1.
       In binario 13 si scrive 1101.
       --------------------------------------------------------------- */
    {
      kicker: "Stanza VI · Codice binario",
      title: "Il Sigillo delle Gemme",
      story: "Quattro gemme sono allineate sopra la porta. Ogni gemma ha un valore scritto sopra. Accendi le gemme giuste in modo che la somma dei loro valori faccia 13, poi attiva il sigillo.",
      hints: [
        "Somma solo i valori delle gemme accese.",
        "Parti dalla gemma più grande: 8. Quanto manca per arrivare a 13?",
        "13 = 8 + 4 + 1 → accendi la 1ª, la 2ª e la 4ª gemma (1101 in binario).",
      ],
      mount(el, api) {
        const VALUES = [8, 4, 2, 1]; // valore di ogni gemma, da sinistra a destra
        const TARGET = 13;
        const bits = VALUES.map(() => false); // false = spenta, true = accesa
        const row = h("div", { class: "bit-row" });
        const sum = h("p", { class: "muted small center" });
        // render(): ridisegna le gemme e mostra la somma attuale.
        const render = () => {
          row.replaceChildren(
            ...bits.map((on, i) => {
              const b = h("button", { class: "bit" + (on ? " on" : ""), "aria-pressed": String(on), "aria-label": `Gemma da ${VALUES[i]}`, onclick: () => { bits[i] = !bits[i]; render(); } });
              b.append(
                h("span", { class: "bit-value" }, String(VALUES[i])),
                Sprites.make("crystal", 5, on ? { b: "#7dff9a", c: "#e8ffe8" } : { b: "#3a3350", c: "#5b5f6e" }),
                h("span", { class: "bit-label" }, on ? "1" : "0")
              );
              return b;
            })
          );
          sum.textContent = `Somma attuale: ${total()}`;
        };
        const total = () => bits.reduce((acc, on, i) => acc + (on ? VALUES[i] : 0), 0);
        render();
        const go = h("button", {
          class: "btn btn-primary",
          onclick: () => {
            if (total() === TARGET) api.solve();
            else api.wrong("Il sigillo resta spento…");
          },
        }, "✦ Attiva il sigillo");
        el.append(h("p", { class: "target" }, "Obiettivo: ", h("strong", {}, String(TARGET))), row, sum, h("div", { class: "center" }, go));
      },
    },

    /* ---------------------------------------------------------------
       STANZA 7 — LO SCAFFALE (ordinamento)
       4 pozioni da mettere in ordine di peso (dalla più leggera).
       Si possono scambiare solo due pozioni vicine. Ne bastano 3,
       ma il giocatore ha 6 scambi a disposizione.
       --------------------------------------------------------------- */
    {
      kicker: "Stanza VII · Ordinamento",
      title: "Lo Scaffale dell'Alchimista",
      story: "Quattro pozioni devono essere messe in ordine dalla più leggera alla più pesante (1, 2, 3, 4 kg). Puoi solo scambiare due pozioni vicine con il pulsante ⇄. Attento: lo scaffale crolla dopo 6 scambi!",
      hints: [
        "Scambia due pozioni solo se quella a sinistra è più pesante di quella a destra.",
        "Comincia portando la pozione da 1 kg tutta a sinistra.",
        "Scambia la 1ª con la 2ª, poi la 3ª con la 4ª, poi la 2ª con la 3ª. Bastano 3 scambi.",
      ],
      mount(el, api) {
        const start = [3, 1, 4, 2]; // ordine iniziale dei pesi
        const MAX_SWAPS = 6;
        const colors = { 1: "#7dff9a", 2: "#5ee6ff", 3: "#f2c14e", 4: "#e84a3c" }; // colore di ogni pozione
        let arr = start.slice();
        let left = MAX_SWAPS; // scambi rimasti
        const shelf = h("div", { class: "shelf" });
        const info = h("p", { class: "muted small" });
        // render(): disegna le pozioni con un pulsante ⇄ fra una e l'altra.
        const render = () => {
          const kids = [];
          arr.forEach((v, i) => {
            kids.push(h("div", { class: "potion" }, Sprites.make("potion", 6, { c: colors[v] }), h("span", { class: "potion-w" }, v + " kg")));
            if (i < arr.length - 1)
              kids.push(h("button", { class: "swap", "aria-label": `Scambia pozioni ${i + 1} e ${i + 2}`, onclick: () => swap(i) }, "⇄"));
          });
          shelf.replaceChildren(...kids);
          info.textContent = `Scambi rimasti: ${left}`;
        };
        const reset = () => { arr = start.slice(); left = MAX_SWAPS; render(); };
        // swap(): scambia la pozione i con quella alla sua destra e controlla se sono in ordine.
        const swap = (i) => {
          if (left <= 0) return;
          [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
          left--;
          render();
          if (arr.every((v, k) => k === 0 || arr[k - 1] <= v)) return setTimeout(api.solve, 250); // in ordine → vinto
          if (left === 0) {
            api.wrong("Crack! Lo scaffale cede e le pozioni tornano al loro posto.");
            setTimeout(reset, 700);
          }
        };
        render();
        el.append(shelf, h("div", { class: "row-between" }, info, h("button", { class: "btn btn-small btn-ghost", onclick: reset }, "↺ Rimetti a posto")));
      },
    },

    /* ---------------------------------------------------------------
       STANZA 8 — L'ENIGMA DEL DRAGO (equazione)
       «Moltiplicami per 3, aggiungi 5 e ottieni 26»:
       3 × ? + 5 = 26 → 3 × ? = 21 → ? = 7.
       --------------------------------------------------------------- */
    {
      kicker: "Stanza VIII · Enigma finale",
      title: "Il Cancello del Drago",
      story: "Il drago custode apre un occhio e sussurra: «Sono un numero misterioso. Se mi moltiplichi per 3 e poi aggiungi 5, ottieni 26. Chi sono?»",
      hints: [
        "Prova a fare le operazioni al contrario, partendo da 26.",
        "Togli prima il 5: 26 − 5 = 21.",
        "Poi dividi per 3: 21 ÷ 3 = 7.",
      ],
      mount(el, api) {
        const scene = h("div", { class: "dragon-scroll" }, "3 × ? + 5 = 26");
        answerLock(el, api, { prompt: scene, check: (v) => v === "7" });
      },
    },
  ];

  // Rende le stanze disponibili a main.js
  window.Rooms = rooms;
})();
