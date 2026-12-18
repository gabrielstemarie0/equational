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
// The result graph has 12 equal-width bars. How wide a bar is depends on the equation's length, and the bots are spread
// so every bar holds at least one: short days skew right (most players quick), medium days are balanced, long days skew left.
export const BOT_COUNT = 30;
export const BINS = 12;
export const BIN_MS = { short: 3000, medium: 3000, long: 3500 };
const SHAPES = {
  short:  [4, 7, 6, 3, 2, 2, 1, 1, 1, 1, 1, 1],
  medium: [1, 1, 2, 4, 5, 5, 4, 3, 2, 1, 1, 1],
  long:   [1, 1, 1, 1, 1, 1, 2, 2, 3, 6, 7, 4],
};
// Which graph bar a time falls in; anything past the last bar's start lands in the last bar.
export const binOf = (ms, level) => Math.min(BINS - 1, Math.max(0, Math.floor(ms / BIN_MS[level])));
export function botTimes(day, level) {
  const r = rngFor("bots-" + day), w = BIN_MS[level], counts = SHAPES[level].slice(), out = [];
  // a little day-to-day variety: nudge a few bots into a neighbouring bar (never emptying one)
  for (let k = 0; k < 3; k++) {
    const i = Math.floor(r() * BINS), j = i + (r() < 0.5 ? -1 : 1);
    if (j >= 0 && j < BINS && counts[i] > 1) { counts[i]--; counts[j]++; }
  }
  counts.forEach((n, i) => {
    const lo = Math.max(i * w, 1500), hi = i === BINS - 1 ? lo + w * 1.5 : (i + 1) * w;
    for (let c = 0; c < n; c++) out.push(Math.round(lo + r() * (hi - lo - 1)));
  });
  return out;
}
