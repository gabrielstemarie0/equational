// The daily equation. Shared by the browser (game.js) and the leaderboard API (functions/api/equation.js).
// Short = 1 unknown, medium = 2, long = 3. Everything is sized for mental maths (nothing much over 100).
export const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export function rngFor(seed) {
  let a = hash(seed);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));

function shortOne(r) {
  const k = int(r, 0, 4);
  if (k === 0) { const x = int(r, 3, 20), b = int(r, 2, 20); return { lines: [`x + ${b} = ${x + b}`], answers: [x] }; }
  if (k === 1) { const a = int(r, 2, 9), x = int(r, 2, 12); return { lines: [`${a}x = ${a * x}`], answers: [x] }; }
  const a = int(r, 2, 6);
  if (k === 2) { const x = int(r, 2, 12), b = int(r, 1, 20); return { lines: [`${a}x + ${b} = ${a * x + b}`], answers: [x] }; }
  if (k === 3) { const x = int(r, 3, 12), b = int(r, 1, Math.min(20, a * x - 1)); return { lines: [`${a}x − ${b} = ${a * x - b}`], answers: [x] }; }
  const q = int(r, 2, 12), b = int(r, 1, 20); return { lines: [`x ÷ ${a} + ${b} = ${q + b}`], answers: [a * q] };
}
function mediumTwo(r) {
  const v = int(r, 0, 2);
  if (v === 0) { const x = int(r, 3, 12), b = int(r, 2, 15), k = int(r, 2, 5); return { lines: [`x + ${b} = ${x + b}`, `y = ${k}x`], answers: [x, k * x] }; }
  if (v === 1) { const a = int(r, 2, 4), x = int(r, 3, 12), d = int(r, 2, 15); return { lines: [`${a}x = ${a * x}`, `y = x + ${d}`], answers: [x, x + d] }; }
  const y = int(r, 2, 12), d = int(r, 2, 10), x = y + d; return { lines: [`x + y = ${x + y}`, `x − y = ${d}`], answers: [x, y] };
}
function longThree(r) {
  const v = int(r, 0, 2);
  if (v === 0) {
    const x = int(r, 3, 12), b = int(r, 2, 15), k = int(r, 2, 4), d = int(r, 1, 9), y = k * x + d, e = int(r, 1, Math.min(20, y - 1));
    return { lines: [`x + ${b} = ${x + b}`, `y = ${k}x + ${d}`, `z = y − ${e}`], answers: [x, y, y - e] };
  }
  if (v === 1) {
    const a = int(r, 2, 6), x = int(r, 2, 12), k = int(r, 2, 4), d = int(r, 1, Math.min(9, k * x - 1)), y = k * x - d;
    return { lines: [`${a}x = ${a * x}`, `y = ${k}x − ${d}`, `z = x + y`], answers: [x, y, x + y] };
  }
  const x = int(r, 2, 10), d = int(r, 1, 8);
  return { lines: [`x + y + z = ${4 * x + d}`, `y = 2x`, `z = x + ${d}`], answers: [x, 2 * x, x + d] };
}

export function makeEquation(day) {
  const r = rngFor("equational-" + day), roll = r();
  const level = roll < 1 / 3 ? "short" : roll < 2 / 3 ? "medium" : "long";
  const q = level === "short" ? shortOne(r) : level === "medium" ? mediumTwo(r) : longThree(r);
  return { level, lines: q.lines, answers: q.answers, vars: ["x", "y", "z"].slice(0, q.answers.length) };
}

// The 30 bots that play every day. They are the base of the percentile, so "you beat X%" means something from the first player on.
// 18 follow a lognormal around the day's typical time; 12 more are placed one per graph range, so every range
// always holds at least one bot and the graph tapers off instead of dropping to nothing.
export const BOT_COUNT = 30;
const RANGES = [[1500, 3000], [3000, 5000], [5000, 7000], [7000, 10000], [10000, 15000], [15000, 20000], [20000, 30000], [30000, 45000], [45000, 60000], [60000, 90000], [90000, 119000], [120000, 170000]]; // same ranges as the graph buckets
export function botTimes(day, level) {
  const r = rngFor("bots-" + day), median = { short: 6000, medium: 13000, long: 24000 }[level], out = [];
  for (let i = 0; i < BOT_COUNT - RANGES.length; i++) {
    const g = Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
    out.push(Math.min(119000, Math.max(1500, Math.round(median * Math.exp(0.4 * g)))));
  }
  RANGES.forEach(([lo, hi]) => out.push(Math.round(lo + r() * (hi - lo - 1))));
  return out;
}
