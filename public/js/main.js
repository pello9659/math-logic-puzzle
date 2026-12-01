/* =====================================================================
   main.js — IL "CERVELLO" DEL GIOCO
   ---------------------------------------------------------------------
   Gestisce: il passaggio tra le schermate, il cronometro, le penalità,
   i suggerimenti, l'animazione di complimenti quando apri una porta,
   la schermata di vittoria e la classifica (che parla con il server).
   ===================================================================== */
(function () {
  // Penalità in millisecondi: 30 secondi per ogni indizio, 10 per ogni errore.
  const HINT_PENALTY = 30_000;
  const WRONG_PENALTY = 10_000;
  // $() è una scorciatoia per trovare un elemento della pagina, es. $("#hud-time").
  const $ = (s) => document.querySelector(s);

  // "state" tiene in memoria tutto quello che succede durante la partita.

  const state = {
    name: "",
    room: 0,
    startedAt: 0,
    roomStartedAt: 0,
    penaltyTotal: 0,
    roomPenalty: 0,
    hintsShown: 0,
    hints: 0,
    errors: 0,
    roomTimes: [],
    timer: null,
    solved: false,
    submitted: false,
  };

  /* ---------- utilità ---------- */
  // fmt(): trasforma i millisecondi in un tempo leggibile "mm:ss.d" (es. 01:23.4).
  const fmt = (ms) => {
    const t = Math.max(0, ms);
    const m = Math.floor(t / 60000);
    const s = Math.floor((t % 60000) / 1000);
    const d = Math.floor((t % 1000) / 100);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${d}`;
  };
  // esc(): rende sicuro un testo prima di inserirlo nella pagina (evita codice "malevolo" nei nomi).
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // show(): mostra una sola schermata (titolo, gioco, vittoria o classifica) e nasconde le altre.
  function show(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === "screen-" + id));
    window.scrollTo({ top: 0 });
    if (id === "leaderboard") loadLeaderboard();
  }
  // I pulsanti con data-goto="..." portano alla schermata indicata.
  document.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => {
    stopTimer();
    show(b.dataset.goto);
  }));

  // now(): l'ora attuale in millisecondi. elapsed(): tempo di gioco totale + penalità.
  const now = () => performance.now();
  const elapsed = () => now() - state.startedAt + state.penaltyTotal;

  // Il cronometro in alto aggiorna il tempo ogni decimo di secondo.
  function startTimer() {
    stopTimer();
    state.timer = setInterval(() => ($("#hud-time").textContent = fmt(elapsed())), 100);
  }
  function stopTimer() {
    clearInterval(state.timer);
    state.timer = null;
  }

  // flashPenalty(): fa comparire per un attimo la scritta rossa "+10s" o "+30s".
  function flashPenalty(ms) {
    const el = $("#hud-penalty");
    el.textContent = `+${ms / 1000}s`;
    el.hidden = false;
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
    clearTimeout(flashPenalty.t);
    flashPenalty.t = setTimeout(() => (el.hidden = true), 1200);
  }

  // addPenalty(): aggiunge secondi di penalità al tempo totale e a quello della stanza.
  function addPenalty(ms) {
    state.penaltyTotal += ms;
    state.roomPenalty += ms;
    flashPenalty(ms);
    $("#hud-time").textContent = fmt(elapsed());
  }

  /* ---------- gioco ---------- */
  // Quando il giocatore scrive il nome e preme "Entra", la partita riparte da zero.
  $("#start-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#player-name").value.trim();
    if (!name) return;
    state.name = name.slice(0, 16);
    localStorage.setItem("mcq-name", state.name);
    Object.assign(state, { room: 0, penaltyTotal: 0, hints: 0, errors: 0, roomTimes: [], submitted: false });
    state.startedAt = now();
    show("game");
    startTimer();
    enterRoom(0);
  });
  // Ricorda l'ultimo nome usato su questo computer.
  $("#player-name").value = localStorage.getItem("mcq-name") || "";

  // renderMap(): disegna la mappa in alto (✓ = stanza superata, evidenziata = stanza attuale).
  function renderMap() {
    $("#hud-map").replaceChildren(
      ...Rooms.map((_, i) => {
        const li = document.createElement("li");
        li.className = i < state.room ? "done" : i === state.room ? "current" : "";
        li.title = `Stanza ${i + 1}`;
        li.textContent = i < state.room ? "✓" : i + 1;
        return li;
      })
    );
    $("#hud-room").textContent = `${state.room + 1}/${Rooms.length}`;
  }

  // enterRoom(): prepara la stanza numero i (testi, porta chiusa, indizi azzerati) e monta l'enigma.
  function enterRoom(i) {
    const room = Rooms[i];
    state.room = i;
    state.roomStartedAt = now();
    state.roomPenalty = 0;
    state.hintsShown = 0;
    state.solved = false;
    renderMap();
    $("#room-kicker").textContent = room.kicker;
    $("#room-title").textContent = room.title;
    $("#room-story").textContent = room.story;
    setFeedback("", "");
    $("#hint-list").replaceChildren();
    $("#hint-empty").hidden = false;
    updateHintBtn();
    Sprites.draw($("#room-door"), "door", 5);
    $("#room-door").classList.remove("opening");
    const el = $("#puzzle");
    el.replaceChildren();
    const panel = $(".puzzle-panel");
    panel.classList.remove("enter");
    void panel.offsetWidth;
    panel.classList.add("enter");
    room.mount(el, api);
  }

  // setFeedback(): scrive il messaggio sotto l'enigma (verde se giusto, rosso se sbagliato).
  function setFeedback(msg, kind) {
    const f = $("#feedback");
    f.textContent = msg;
    f.className = "feedback" + (kind ? " " + kind : "");
  }

  // "api" è ciò che le stanze (rooms.js) possono usare per dire al gioco cosa è successo.
  const api = {
    say: (msg) => setFeedback(msg, ""),
    wrong(msg) {
      if (state.solved) return;
      state.errors++;
      addPenalty(WRONG_PENALTY);
      setFeedback(`${msg} (+10s)`, "bad");
      const p = $(".puzzle-panel");
      p.classList.remove("shake");
      void p.offsetWidth;
      p.classList.add("shake");
    },
    // solve(): enigma risolto! Salva il tempo, apre la porta e mostra i complimenti.
    solve() {
      if (state.solved) return;
      state.solved = true;
      const roomMs = Math.round(now() - state.roomStartedAt + state.roomPenalty);
      state.roomTimes.push(roomMs);
      setFeedback(`Clack! La porta si apre. Stanza superata in ${fmt(roomMs)}`, "good");
      Sprites.draw($("#room-door"), "door", 5, Sprites.OPEN_DOOR);
      $("#room-door").classList.add("opening");
      $("#puzzle").querySelectorAll("button, input").forEach((b) => (b.disabled = true));
      const last = state.room + 1 >= Rooms.length;
      if (last) stopTimer();
      // Dopo che la porta si è aperta parte l'animazione di complimenti.
      setTimeout(() => celebrate(last), 900);
    },
  };

  /* ---------- animazione di complimenti ---------- */
  // Frasi scelte a caso ogni volta che si apre una porta.
  const PRAISES = [
    "Ottimo lavoro!",
    "Sei un genio!",
    "Grande, avventuriero!",
    "Mente brillante!",
    "Fantastico!",
    "Che ragionamento!",
    "Così si fa!",
    "Bravissimo!",
  ];
  const CONFETTI_COLORS = ["#f2c14e", "#e84a3c", "#5ee6ff", "#7dff9a", "#f28c28", "#ece6f5"];

  // confetti(): crea tanti quadratini colorati che cadono dall'alto (pixel art).
  function confetti(count) {
    const box = $("#confetti");
    box.replaceChildren(
      ...Array.from({ length: count }, () => {
        const c = document.createElement("span");
        c.style.left = Math.random() * 100 + "%";
        c.style.background = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
        c.style.animationDelay = Math.random() * 0.6 + "s";
        c.style.animationDuration = 1.2 + Math.random() * 1.2 + "s";
        return c;
      })
    );
  }

  // celebrate(): mostra la finestra "BRAVO!" sopra il gioco.
  //  - stanze normali: si chiude da sola e si passa alla stanza successiva;
  //  - ultima porta: grande festa con i crediti e il pulsante per vedere i risultati.
  function celebrate(last) {
    const box = $("#celebrate");
    const roomMs = state.roomTimes[state.roomTimes.length - 1];
    $("#celebrate-title").textContent = last ? "COMPLIMENTI!" : "BRAVO!";
    $("#celebrate-msg").textContent = last
      ? "Hai aperto l'ultima porta e sei fuggito dal dungeon!"
      : `${PRAISES[Math.floor(Math.random() * PRAISES.length)]} Stanza ${state.room + 1} superata in ${fmt(roomMs)}.`;
    $("#celebrate-credits").hidden = !last;
    $("#celebrate-next").hidden = !last;
    box.classList.toggle("final", last);
    confetti(last ? 80 : 36);
    box.hidden = false;
    box.classList.remove("show");
    void box.offsetWidth; // trucco per far ripartire l'animazione CSS
    box.classList.add("show");
    if (last) {
      $("#celebrate-next").focus();
    } else {
      setTimeout(() => {
        box.hidden = true;
        enterRoom(state.room + 1);
      }, 1700);
    }
  }
  // Pulsante "Vedi i risultati" dell'ultima porta → schermata di vittoria.
  $("#celebrate-next").addEventListener("click", () => {
    $("#celebrate").hidden = true;
    win();
  });

  /* ---------- suggerimenti progressivi ---------- */
  // updateHintBtn(): aggiorna il testo del pulsante (quanti indizi restano).
  function updateHintBtn() {
    const left = Rooms[state.room].hints.length - state.hintsShown;
    const btn = $("#hint-btn");
    btn.disabled = left <= 0;
    btn.textContent = left > 0 ? `Leggi l'indizio ${state.hintsShown + 1}/3 (+30s)` : "Nessun altro indizio";
  }
  // Clic su "Leggi l'indizio": mostra il prossimo indizio e aggiunge 30 secondi.
  $("#hint-btn").addEventListener("click", () => {
    const room = Rooms[state.room];
    if (state.solved || state.hintsShown >= room.hints.length) return;
    const li = document.createElement("li");
    li.className = "hint-item";
    li.innerHTML = `<span class="hint-level">${["Sussurro", "Indizio", "Rivelazione"][state.hintsShown]}</span>${esc(room.hints[state.hintsShown])}`;
    $("#hint-list").append(li);
    $("#hint-empty").hidden = true;
    state.hintsShown++;
    state.hints++;
    addPenalty(HINT_PENALTY);
    updateHintBtn();
  });

  /* ---------- vittoria ---------- */
  // win(): ferma il tempo e mostra il riepilogo (tempo totale, indizi, errori, tempi per stanza).
  function win() {
    stopTimer();
    const total = state.roomTimes.reduce((a, b) => a + b, 0);
    state.finalMs = total;
    $("#win-time").textContent = fmt(total);
    $("#win-hints").textContent = state.hints;
    $("#win-errors").textContent = state.errors;
    $("#win-splits").innerHTML = Rooms.map(
      (r, i) => `<tr><td>${i + 1}</td><td>${esc(r.title)}</td><td>${fmt(state.roomTimes[i])}</td></tr>`
    ).join("");
    $("#submit-status").textContent = "";
    $("#submit-status").className = "feedback";
    $("#submit-score").disabled = false;
    show("win");
  }

  // "Registra in classifica": invia il risultato al server (netlify/functions/leaderboard.mjs).
  $("#submit-score").addEventListener("click", async () => {
    if (state.submitted) return show("leaderboard");
    const btn = $("#submit-score");
    const status = $("#submit-status");
    btn.disabled = true;
    status.textContent = "Il cronista incide il tuo nome…";
    try {
      const res = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: state.name, totalMs: state.finalMs, hints: state.hints, errors: state.errors, roomTimes: state.roomTimes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      state.submitted = true;
      status.textContent = `Registrato! Sei al ${data.rank}° posto.`;
      status.className = "feedback good";
      btn.textContent = "🏆 Vedi la classifica";
      btn.disabled = false;
    } catch (err) {
      status.textContent = `Impossibile registrare il tempo: ${err.message}`;
      status.className = "feedback bad";
      btn.disabled = false;
    }
  });

  /* ---------- classifica ---------- */
  // loadLeaderboard(): chiede al server le 20 fughe più veloci e il record di ogni stanza.
  async function loadLeaderboard() {
    const runsEl = $("#lb-runs");
    const roomsEl = $("#lb-rooms");
    try {
      const res = await fetch("/api/leaderboard");
      if (!res.ok) throw new Error();
      const { runs, roomRecords } = await res.json();
      const me = state.submitted ? state.name : null;
      runsEl.innerHTML = runs.length
        ? runs
            .map((r, i) => {
              const medal = ["🥇", "🥈", "🥉"][i] || i + 1;
              return `<tr class="${me && r.name === me && r.total_ms === state.finalMs ? "me" : ""}"><td>${medal}</td><td>${esc(r.name)}</td><td>${fmt(r.total_ms)}</td><td>${r.hints}</td></tr>`;
            })
            .join("")
        : `<tr><td colspan="4" class="muted">Nessuno è ancora fuggito. Sii il primo!</td></tr>`;
      const byRoom = Object.fromEntries(roomRecords.map((r) => [r.room, r]));
      roomsEl.innerHTML = Rooms.map((room, i) => {
        const rec = byRoom[i + 1];
        return `<tr><td>${i + 1}. ${esc(room.title)}</td><td>${rec ? esc(rec.name) : "—"}</td><td>${rec ? fmt(rec.ms) : "—"}</td></tr>`;
      }).join("");
    } catch {
      runsEl.innerHTML = `<tr><td colspan="4" class="muted">La classifica non è raggiungibile in questo momento.</td></tr>`;
      roomsEl.innerHTML = `<tr><td colspan="3" class="muted">—</td></tr>`;
    }
  }

  // Disegna tutti gli sprite pixel art presenti nella pagina.
  Sprites.hydrate();
})();
