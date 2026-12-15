// Daily Equation leaderboard. Needs a Cloudflare D1 database bound as DB (schema: schema.sql).
// GET  /api/equation?pid=...           today's totals, time histogram, top 5 and (if pid has played) your rank
// POST /api/equation {day,pid,name,ms} submit a score (first one per player per day wins)
// POST /api/equation {day,pid,name,rename:true} change your leaderboard name
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const utcDay = (offset = 0) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);
// Time buckets (ms) for the result graph. Keep in sync with EDGES in game.js.
const EDGES = [0, 3000, 5000, 7000, 10000, 15000, 20000, 30000, 45000, 60000, 90000, 120000];
const HIST_SQL = EDGES.map((lo, i) => `COALESCE(SUM(ms >= ${lo}${i + 1 < EDGES.length ? ` AND ms < ${EDGES[i + 1]}` : ""}), 0) AS b${i}`).join(", ");
const cleanName = (s) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 16);

async function summary(db, day, pid) {
  const agg = await db.prepare("SELECT COUNT(*) AS total, MIN(ms) AS best FROM scores WHERE day = ?").bind(day).first();
  const h = await db.prepare(`SELECT ${HIST_SQL} FROM scores WHERE day = ?`).bind(day).first();
  const { results } = await db.prepare("SELECT name, ms, pid FROM scores WHERE day = ? ORDER BY ms ASC, created ASC LIMIT 5").bind(day).all();
  const out = { day, total: agg.total, best: agg.best, top: results.map((r) => ({ name: r.name, ms: r.ms, you: r.pid === pid })), me: null, hist: EDGES.map((_, i) => h["b" + i]) };
  if (pid) {
    const mine = await db.prepare("SELECT name, ms FROM scores WHERE day = ? AND pid = ?").bind(day, pid).first();
    if (mine) {
      const faster = (await db.prepare("SELECT COUNT(*) AS c FROM scores WHERE day = ? AND ms < ?").bind(day, mine.ms).first()).c;
      const slower = (await db.prepare("SELECT COUNT(*) AS c FROM scores WHERE day = ? AND ms > ?").bind(day, mine.ms).first()).c;
      out.me = { name: mine.name, ms: mine.ms, rank: faster + 1, beaten: Math.round((slower / agg.total) * 100) };
    }
  }
  return out;
}

export async function onRequest({ request, env }) {
  if (!env.DB) return json({ error: "leaderboard not configured" }, 503);
  const url = new URL(request.url);
  const pidOk = (p) => typeof p === "string" && /^[0-9a-zA-Z-]{8,64}$/.test(p);

  if (request.method === "GET") {
    const pid = url.searchParams.get("pid");
    return json(await summary(env.DB, utcDay(), pidOk(pid) ? pid : null));
  }
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405);

  let b; try { b = await request.json(); } catch { return json({ error: "bad json" }, 400); }
  const day = b.day, name = cleanName(b.name) || "Player";
  if (!pidOk(b.pid)) return json({ error: "bad pid" }, 400);
  if (day !== utcDay() && day !== utcDay(-1)) return json({ error: "that day is closed" }, 400);

  if (b.rename) {
    await env.DB.prepare("UPDATE scores SET name = ? WHERE day = ? AND pid = ?").bind(name, day, b.pid).run();
  } else {
    const ms = b.ms;
    if (!Number.isInteger(ms) || ms < 800 || ms > 3600000) return json({ error: "bad time" }, 400);
    await env.DB.prepare("INSERT OR IGNORE INTO scores (day, pid, name, ms, created) VALUES (?, ?, ?, ?, ?)").bind(day, b.pid, name, ms, Date.now()).run();
  }
  return json(await summary(env.DB, day, b.pid));
}
