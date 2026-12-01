/* =====================================================================
   sprites.js — I DISEGNI IN PIXEL ART
   ---------------------------------------------------------------------
   Ogni disegno (sprite) è una lista di righe di testo: ogni lettera è un
   pixel e la "palette" dice di che colore è ogni lettera.
   Il punto "." è un pixel trasparente (non viene disegnato).
   Esempio: "..aa.." con a = giallo → due pixel gialli al centro.
   ===================================================================== */
(function () {
  // Tutti i disegni del gioco: cavaliere, porta, chiave, forziere, fiaccola, cristallo, pozione, guardiano.
  const defs = {
    hero: {
      palette: { a: "#8b93a8", b: "#f2c9a0", c: "#1a1226", d: "#3d6fd1", e: "#2a4a94", f: "#c7cbd6", g: "#4a2e1f", h: "#f2c14e" },
      rows: [
        "...aaaa...",
        "..afaaaa..",
        "..abbbba..",
        "..acbbca..",
        "..abbbba..",
        "...dhhd...",
        ".edddddde.",
        ".eddhhdde.",
        "..dddddd..",
        "..ee..ee..",
        "..ee..ee..",
        ".ggg..ggg.",
      ],
    },
    door: {
      palette: { a: "#3a3350", b: "#7a4a2a", c: "#4f2e19", d: "#5b5f6e", e: "#f2c14e", k: "#1a1226" },
      rows: [
        "....aaaaaa....",
        "..aabbbbbbaa..",
        ".abbcbbbbcbba.",
        ".abbcbbbbcbba.",
        "abbbcbbbbcbbba",
        "abbbcbbbbcbbba",
        "adddddddddddda",
        "abbbcbbbbcbbba",
        "abbbcbeebcbbba",
        "abbbcbekecbbba",
        "abbbcbeeecbbba",
        "abbbcbbbbcbbba",
        "adddddddddddda",
        "abbbcbbbbcbbba",
        "abbbcbbbbcbbba",
        "abbbcbbbbcbbba",
        "abbbcbbbbcbbba",
        "aaaaaaaaaaaaaa",
      ],
    },
    key: {
      palette: { a: "#f2c14e", b: "#b07d1a" },
      rows: [
        ".aaa........",
        "abbba.......",
        "ab.baaaaaaaa",
        "abbba...a.a.",
        ".aaa....a.a.",
      ],
    },
    chest: {
      palette: { a: "#2b1a12", b: "#9a5b2c", c: "#f2c14e", d: "#ffe08a", e: "#1a1226" },
      rows: [
        ".aaaaaaaaaa.",
        "abbbbbbbbbba",
        "abbbbbbbbbba",
        "acccccccccca",
        "aaaaaddaaaaa",
        "abbbbdedbbba",
        "abbbbbbbbbba",
        "abbbbbbbbbba",
        "acccccccccca",
        "aaaaaaaaaaaa",
      ],
    },
    torch: {
      frames: [
        ["..a...", ".aba..", ".bccb.", "..cc..", "..dd..", ".dddd.", "..ee..", "..ee..", "..ee..", "..ee.."],
        ["...a..", "..aba.", ".bcbb.", "..cc..", "..dd..", ".dddd.", "..ee..", "..ee..", "..ee..", "..ee.."],
        ["..a...", ".abba.", ".bccb.", ".bcc..", "..dd..", ".dddd.", "..ee..", "..ee..", "..ee..", "..ee.."],
      ],
      palette: { a: "#e84a3c", b: "#f28c28", c: "#ffe08a", d: "#5b5f6e", e: "#6b3f22" },
    },
    crystal: {
      palette: { a: "#1a1226", b: "#5ee6ff", c: "#d8fbff" },
      rows: ["...a...", "..aba..", ".abcba.", "abbcbba", "abbbbba", "abbbbba", ".abbba.", "..aba..", "...a..."],
    },
    potion: {
      palette: { a: "#1a1226", b: "#c7cbd6", c: "#e84a3c", d: "#8b5a2b" },
      rows: ["..ddd..", "..aba..", "..aba..", ".aabaa.", "abbbbba", "accccca", "accccca", "accccca", ".accca.", "..aaa.."],
    },
    guard: {
      palette: { a: "#1a1226", b: "#6a2c8c", c: "#ffe08a", d: "#4a1e66", e: "#c7cbd6" },
      rows: [
        "...aaaa...",
        "..abbbba..",
        ".abbbbbba.",
        ".abaaaaba.",
        ".abacacba.",
        ".abaaaaba.",
        "..abbbba.e",
        ".abbbbbbae",
        "abdbbbbdae",
        "abdbbbbdbe",
        ".abbbbbba.",
        ".aaaaaaaa.",
      ],
    },
  };

  /* draw(): disegna lo sprite "name" su una <canvas>.
     - scale: quanto è grande ogni pixel (5 = ogni pixel diventa un quadrato 5×5)
     - override: colori da sostituire (es. per fare un guardiano blu invece che viola)
     - frame: per gli sprite animati (la fiaccola) quale fotogramma disegnare */
  function draw(canvas, name, scale, override, frame = 0) {
    const def = defs[name];
    if (!def) return;
    const rows = def.frames ? def.frames[frame % def.frames.length] : def.rows;
    const pal = Object.assign({}, def.palette, override || {});
    const w = Math.max(...rows.map((r) => r.length));
    const h = rows.length;
    scale = scale || 4;
    if (canvas.width !== w * scale) canvas.width = w * scale;
    if (canvas.height !== h * scale) canvas.height = h * scale;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch === "." || !pal[ch]) return;
        ctx.fillStyle = pal[ch];
        ctx.fillRect(x * scale, y * scale, scale, scale);
      });
    });
  }

  /* Disegna uno sprite dentro un contesto esistente (usato dalla griglia del robot) */
  function blit(ctx, name, px, py, scale, override) {
    const def = defs[name];
    const rows = def.frames ? def.frames[0] : def.rows;
    const pal = Object.assign({}, def.palette, override || {});
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch === "." || !pal[ch]) return;
        ctx.fillStyle = pal[ch];
        ctx.fillRect(px + x * scale, py + y * scale, scale, scale);
      })
    );
  }

  // make(): crea una nuova <canvas> già disegnata, pronta da inserire nella pagina.
  function make(name, scale, override) {
    const c = document.createElement("canvas");
    c.className = "sprite";
    draw(c, name, scale, override);
    return c;
  }

  // hydrate(): disegna tutte le <canvas data-sprite="..."> scritte nell'HTML.
  function hydrate(root = document) {
    root.querySelectorAll("canvas[data-sprite]").forEach((c) => {
      draw(c, c.dataset.sprite, Number(c.dataset.scale) || 4);
    });
  }

  // Colori della porta aperta: il legno diventa nero (il passaggio) e resta la cornice dorata.
  const OPEN_DOOR = { b: "#0d0a14", c: "#0d0a14", d: "#0d0a14", e: "#f2c14e", k: "#f2c14e" };

  // Fiaccole animate: ogni 180 ms si disegna il fotogramma successivo della fiamma.
  let tick = 0;
  setInterval(() => {
    tick++;
    document.querySelectorAll("canvas.torch").forEach((c, i) => {
      draw(c, "torch", Number(c.dataset.scale) || 4, null, tick + i);
    });
  }, 180);

  // Rende queste funzioni disponibili agli altri file (rooms.js e main.js).
  window.Sprites = { defs, draw, blit, make, hydrate, OPEN_DOOR };
})();
