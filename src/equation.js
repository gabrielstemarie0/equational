// Equational leaderboard API. Needs a Cloudflare D1 database bound as DB (schema: schema.sql).
// GET  /api/equation?pid=...           time histogram (30 daily bots + real players), real top 5, and your rank
// POST /api/equation {day,pid,name,ms} submit a score (first one per player per day wins)
// POST /api/equation {day,pid,name,rename:true} change your leaderboard name
import { makeEquation, botTimes, binOf, BOT_COUNT, BINS, BIN_MS } from "../public/daily.js";
import { isBadName, shownName, NAME_ERROR } from "../public/namefilter.js"; // the same file the browser uses

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const utcDay = (offset = 0) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);
// Result graph: 12 equal-width time bars whose width depends on the day's level (see daily.js).
const histSql = (w) => Array.from({ length: BINS }, (_, i) => `COALESCE(SUM(ms >= ${i * w}${i + 1 < BINS ? ` AND ms < ${(i + 1) * w}` : ""}), 0) AS b${i}`).join(", ");
const MAX_POSTS_PER_IP_PER_DAY = 15; // a few tries, renames and shared networks, but not a flood
async function overLimit(db, request, day) {
  // Behind The Daily Station every request arrives from the Station, so use the player IP it forwards.
  const viaStation = request.headers.get("x-daily-station") === "1";
  const ip = (viaStation && request.headers.get("x-station-client-ip")) || request.headers.get("CF-Connecting-IP") || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("equational:" + ip));
  const key = [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join(""); // hashed, so no raw IPs are stored
  await db.prepare("DELETE FROM rate_limits WHERE day < ?").bind(utcDay(-1)).run();
  const row = await db.prepare("INSERT INTO rate_limits (key, day, count) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET count = count + 1 RETURNING count").bind(key, day).first();
  return row.count > MAX_POSTS_PER_IP_PER_DAY;
}
const cleanName = (s) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 16);

// Percentile pool = the day's 30 bots + every real player. The leaderboard shows real players only.
async function summary(db, day, pid) {
  const level = makeEquation(day).level, bots = botTimes(day, level);
  const agg = await db.prepare("SELECT COUNT(*) AS total, MIN(ms) AS best FROM scores WHERE day = ?").bind(day).first();
  const h = await db.prepare(`SELECT ${histSql(BIN_MS[level])} FROM scores WHERE day = ?`).bind(day).first();
  const { results } = await db.prepare("SELECT name, ms, pid FROM scores WHERE day = ? ORDER BY ms ASC, created ASC LIMIT 5").bind(day).all();
  const hist = Array.from({ length: BINS }, (_, i) => h["b" + i]);
  bots.forEach((t) => { hist[binOf(t, level)]++; });
  const out = { day, total: agg.total + BOT_COUNT, best: agg.best, top: results.map((r) => ({ name: shownName(r.name), ms: r.ms, you: r.pid === pid })), me: null, hist };
  if (pid) {
    const mine = await db.prepare("SELECT name, ms FROM scores WHERE day = ? AND pid = ?").bind(day, pid).first();
    if (mine) {
      const faster = (await db.prepare("SELECT COUNT(*) AS c FROM scores WHERE day = ? AND ms < ?").bind(day, mine.ms).first()).c;
      const slower = (await db.prepare("SELECT COUNT(*) AS c FROM scores WHERE day = ? AND ms > ?").bind(day, mine.ms).first()).c;
      const slowerAll = slower + bots.filter((t) => t > mine.ms).length;
      out.me = { name: shownName(mine.name), ms: mine.ms, rank: faster + 1, beaten: Math.max(5, Math.round((slowerAll / out.total) * 100)) };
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

  if (await overLimit(env.DB, request, utcDay())) return json({ error: "too many requests" }, 429);
  let b; try { b = await request.json(); } catch { return json({ error: "bad json" }, 400); }
  const day = b.day, cleaned = cleanName(b.name);
  if (!pidOk(b.pid)) return json({ error: "bad pid" }, 400);
  if (day !== utcDay() && day !== utcDay(-1)) return json({ error: "that day is closed" }, 400);

  if (b.rename) {
    // a bad name is rejected here too, so skipping the browser check gets nobody anywhere
    if (!cleaned || isBadName(cleaned)) return json({ error: NAME_ERROR }, 400);
    const name = cleaned;
    await env.DB.prepare("UPDATE scores SET name = ? WHERE day = ? AND pid = ?").bind(name, day, b.pid).run();
  } else {
    const name = cleaned && !isBadName(cleaned) ? cleaned : "Player"; // a bad name never loses the score, it is saved as "Player"
    const ms = b.ms;
    if (!Number.isInteger(ms) || ms < 800 || ms > 3600000) return json({ error: "bad time" }, 400);
    await env.DB.prepare("INSERT OR IGNORE INTO scores (day, pid, name, ms, created) VALUES (?, ?, ?, ?, ?)").bind(day, b.pid, name, ms, Date.now()).run();
  }
  return json(await summary(env.DB, day, b.pid));
}
