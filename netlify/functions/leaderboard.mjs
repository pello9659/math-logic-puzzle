/* =====================================================================
   leaderboard.mjs — LA CLASSIFICA (gira sul server di Netlify)
   ---------------------------------------------------------------------
   Indirizzo: /api/leaderboard
   - GET  → restituisce le 20 fughe più veloci e il record di ogni stanza
   - POST → salva una nuova partita nel database, dopo aver controllato
            che i dati siano credibili (niente tempi impossibili)
   ===================================================================== */
import { getDatabase } from "@netlify/database";

const ROOMS = 8; // numero di stanze del gioco (deve essere uguale a quelle in rooms.js)
const MIN_MS = 15_000; // nessuno fugge dal dungeon in meno di 15 secondi
const MAX_MS = 6 * 60 * 60 * 1000; // tempo massimo accettato: 6 ore

// json(): prepara una risposta in formato JSON da mandare al browser.
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

// cleanName(): tiene solo lettere, numeri e pochi simboli, massimo 16 caratteri.
const cleanName = (raw) =>
  String(raw ?? "")
    .replace(/[^\p{L}\p{N} _\-.!]/gu, "")
    .trim()
    .slice(0, 16);

export default async (req) => {
  const db = getDatabase();

  // Lettura della classifica
  if (req.method === "GET") {
    const runs = await db.sql`
      SELECT name, total_ms, hints, errors, created_at
      FROM runs
      ORDER BY total_ms ASC, created_at ASC
      LIMIT 20
    `;
    // Per ogni stanza prende il tempo più basso mai registrato e chi l'ha fatto.
    const roomRecords = await db.sql`
      SELECT DISTINCT ON (r.room) r.room::int AS room, runs.name, r.ms
      FROM runs, unnest(runs.room_times) WITH ORDINALITY AS r(ms, room)
      ORDER BY r.room, r.ms ASC, runs.created_at ASC
    `;
    return json({ runs, roomRecords });
  }

  // Salvataggio di una nuova partita
  if (req.method === "POST") {
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: "JSON non valido" }, 400);
    }

    const name = cleanName(body.name);
    const totalMs = Math.round(Number(body.totalMs));
    const hints = Math.round(Number(body.hints));
    const errors = Math.round(Number(body.errors));
    const roomTimes = Array.isArray(body.roomTimes) ? body.roomTimes.map((n) => Math.round(Number(n))) : [];

    // Controlli: se qualcosa non torna, il punteggio viene rifiutato.
    if (!name) return json({ error: "Inserisci un nome da avventuriero" }, 400);
    if (!Number.isFinite(totalMs) || totalMs < MIN_MS || totalMs > MAX_MS)
      return json({ error: "Tempo non valido" }, 400);
    if (!Number.isFinite(hints) || hints < 0 || hints > ROOMS * 3) return json({ error: "Suggerimenti non validi" }, 400);
    if (!Number.isFinite(errors) || errors < 0 || errors > 10_000) return json({ error: "Errori non validi" }, 400);
    if (roomTimes.length !== ROOMS || roomTimes.some((t) => !Number.isFinite(t) || t < 500 || t > MAX_MS))
      return json({ error: "Tempi delle stanze non validi" }, 400);
    const sum = roomTimes.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - totalMs) > 2000) return json({ error: "I tempi non tornano" }, 400);

    // Salva la partita nella tabella "runs" e calcola la posizione in classifica.
    const [row] = await db.sql`
      INSERT INTO runs (name, total_ms, hints, errors, room_times)
      VALUES (${name}, ${totalMs}, ${hints}, ${errors}, ${`{${roomTimes.join(",")}}`}::int[])
      RETURNING id, name, total_ms
    `;
    const [{ rank }] = await db.sql`SELECT COUNT(*)::int + 1 AS rank FROM runs WHERE total_ms < ${totalMs}`;
    return json({ ...row, rank }, 201);
  }

  return json({ error: "Metodo non consentito" }, 405);
};

export const config = { path: "/api/leaderboard" };
