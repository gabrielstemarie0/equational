// Name filter for the leaderboard. ONE file, used by the browser (import "./namefilter.js") and by the Worker
// (src/equation.js), so a name is judged the same way in both places.
//
// It catches swear words and slurs written with spaces, punctuation, symbols, numbers, doubled letters, censor
// stars, full-width / look-alike letters from other alphabets, or hidden zero-width characters:
//   "a s s"  "b-itch"  "f.u.c.k"  "$h!t"  "@ss"  "a$$"  "b1tch"  "5hit"  "fuuuck"  "f**k"  "sh*t"  "ｆｕｃｋ"  "ѕһіt"
//
// TO EDIT THE LISTS: change STRONG / WEAK / ALLOW below, then run:  node scripts/check-names.mjs
//   STRONG  blocked anywhere inside a name ("xxbitchxx"). Only for words that almost never sit inside an innocent word.
//   WEAK    blocked only when it is the WHOLE word (optionally plural: "dicks"), or a spaced-out run of letters
//           ("a s s"). So "Cassie", "Hancock", "Dickens" and "Class" are fine, while "ass", "a$$" and "assss" are not.
//   ALLOW   innocent words that contain a STRONG word ("Scunthorpe", "Shiitake").
// Add new test cases to scripts/check-names.mjs whenever you change a list.

const STRONG = [
  "fuck", "fck", "fcuk", "fuxk", "fvck", "fking", "phuck", "phuk", "fuker", "fukker", "fuking", "fuked", "fukin",
  "shit", "shyt", "shiet", "sheeit", "bitch", "btch", "biatch", "biotch", "beyotch", "bytch", "bastard", "cunt", "cnut", "cvnt",
  "whore", "slut", "nigger", "nigga", "niggah", "niggur", "nigguh", "nibba", "nigra", "faggot", "fagot", "faggit", "retard",
  "dickhead", "dickface", "dickwad", "dicksucker", "dickweed", "asshole", "arsehole", "asshat", "asswipe", "assface", "assclown",
  "asslicker", "dumbass", "jackass", "fatass", "smartass", "kissass", "badass", "dumbarse", "cocksucker", "cocksuck", "cockhead",
  "cockface", "pussy", "wanker", "wanking", "wanky", "twat", "bollocks", "bollox", "jizz", "tranny", "trannie", "douchebag",
  "motherfuck", "goddamn", "bellend", "tosser", "knobhead", "wetback", "beaner", "raghead", "towelhead", "jigaboo", "lesbo",
  "shemale", "fudgepacker", "mongoloid", "dildo", "blowjob", "handjob", "rimjob", "bukkake", "cumshot", "creampie", "muffdiver",
  "pissed", "pisser", "pissing", "kyke", "lezzie", "poofter", "spastic", "hitler",
];
const WEAK = [
  "ass", "arse", "azz", "cock", "dick", "dik", "dikk", "tits", "cum", "piss", "prick", "douche", "fag", "dyke", "dike", "kike",
  "spic", "spick", "chink", "coon", "wtf", "stfu", "gtfo", "kys", "kms", "sht", "shite", "shet", "fuc", "fk", "fkn", "fkin", "fvk",
  "bch", "bich", "ahole", "fuk", "fuq", "cnt", "kunt", "wank", "mofo", "mf", "wop", "dago", "wog", "negro", "homo", "slag",
  "hoe", "crap", "anal", "anus", "clit", "jiz", "tard", "spaz", "nazi", "kkk", "paki", "gook", "darkie", "sambo", "skank",
  "bugger", "pedo", "rapist", "goddamnit", "foff",
];
// innocent words that contain a STRONG word
const ALLOW = [
  "scunthorpe", "shiitake", "shitake", "niggardly", "niggard", "retardant", "slutsky", "jizzakh", "bastardo", "pussycat",
  "pussyfoot", "cunthorpe", "mishit",
];

const LOOKALIKE = {
  // Cyrillic
  "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x", "і": "i", "ѕ": "s", "ј": "j", "ԁ": "d", "һ": "h",
  "ѵ": "v", "м": "m", "т": "t", "к": "k", "н": "h", "в": "b", "ғ": "f", "ո": "n", "ɡ": "g", "ƒ": "f",
  // Greek
  "ο": "o", "α": "a", "ε": "e", "ι": "i", "κ": "k", "ν": "v", "ρ": "p", "τ": "t", "υ": "u", "χ": "x", "β": "b", "η": "n",
  // small capitals
  "ꜰ": "f", "ᴜ": "u", "ᴄ": "c", "ᴋ": "k", "ɪ": "i", "ʜ": "h", "ᴛ": "t", "ꜱ": "s", "ɴ": "n", "ʙ": "b", "ᴀ": "a",
};
const LEET = { "@": "a", "4": "a", "3": "e", "€": "e", "1": "i", "!": "i", "|": "i", "0": "o", "$": "s", "5": "s", "7": "t", "+": "t", "8": "b" };

const MAX_LEN = 64; // names are 16 characters; this just stops a huge input from costing time

// each letter may be repeated: "fuuuck", "assss". A single "s" is not enough for "ass", so "as" stays allowed.
const rep = (w) => [...w].map((c) => c + "+").join("");
const strongRe = new RegExp(STRONG.map(rep).join("|"), "g");
const weakRe = new RegExp("^(?:" + WEAK.map(rep).join("|") + ")(?:s|es)?$");

// Turn the name into tokens of letters. Each token remembers which of its letters were typed as a symbol or number
// ("$" -> s), because "ass!" and "dick1" are the swear plus punctuation, while "Player455" is not a swear.
function prepare(input) {
  const s = String(input ?? "").normalize("NFKC").replace(/[\u200B-\u200F\u2060\uFEFF\u00AD\u202A-\u202E]/g, "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().slice(0, MAX_LEN);
  const chars = []; // {c, leet}
  for (const raw of s) {
    let l = LOOKALIKE[raw] || raw;
    const cp = l.codePointAt(0); // squared / negative-squared capital letters
    if ((cp >= 0x1f130 && cp <= 0x1f149) || (cp >= 0x1f170 && cp <= 0x1f189)) l = String.fromCharCode(97 + ((cp - 0x1f130) % 0x40) % 26);
    if (/[a-z]/.test(l)) chars.push({ c: l, leet: false });
    else if (LEET[l]) chars.push({ c: LEET[l], leet: true, digit: /\d/.test(l) });
    else chars.push({ c: l, leet: false, sep: true });
  }
  return chars;
}
function squeeze(t) { return t.replace(/(.)\1{2,}/g, "$1$1"); } // "fuuuuck" -> "fuuck", so a long run can't slow the matching

function tokenList(chars, trimEdges) {
  const out = []; let cur = [];
  const flush = () => {
    let a = 0, b = cur.length;
    if (trimEdges) { while (a < b && cur[a].leet) a++; while (b > a && cur[b - 1].leet) b--; }
    const part = cur.slice(a, b);
    if (part.length) out.push({ t: squeeze(part.map((x) => x.c).join("")), real: part.some((x) => !x.leet || !x.digit) });
    cur = [];
  };
  for (const ch of chars) { if (ch.sep) flush(); else cur.push(ch); }
  flush();
  return out.map((o) => ({ ...o, t: ALLOW.reduce((acc, a) => acc.split(a).join("~"), o.t) })); // "~" breaks an allowed word so it can't match
}

function checkTokens(tk) {
  const bounds = (a, b) => { const o = [0]; let n = 0; for (let k = a; k <= b; k++) { n += tk[k].t.length; o.push(n); } return o; };
  for (let i = 0; i < tk.length; i++) {
    for (let j = i; j < Math.min(tk.length, i + 8); j++) {
      const win = tk.slice(i, j + 1);
      if (j > i && !win.some((x) => x.t.length <= 2)) continue; // joining whole words ("this hit") is a false alarm; only join fragments
      const joined = win.map((x) => x.t).join("");
      // a word made only of digits ("455" -> "ass") is not a swear; symbols ("@$$") still count
      if (win.some((x) => x.real) && weakRe.test(joined)) return true;
      const b = bounds(i, j);
      strongRe.lastIndex = 0;
      for (let m; (m = strongRe.exec(joined)); ) {
        // inside one token it can sit anywhere; across tokens it must start and end on a token edge ("Is Hit" is fine, "S H I T" is not)
        if (j === i || (b.includes(m.index) && b.includes(m.index + m[0].length))) return true;
        if (m[0].length === 0) strongRe.lastIndex++;
      }
    }
  }
  return false;
}

// censor stars: "f**k", "sh*t", "c*nt", "n*gger" (a star stands for any one letter)
function checkStars(chars) {
  let run = "";
  const runs = [];
  for (const ch of chars) {
    if (!ch.sep) run += ch.c;
    else if (ch.c === "*" || ch.c === "#") run += "*";
    else { if (run) runs.push(run); run = ""; }
  }
  if (run) runs.push(run);
  for (const r0 of runs) {
    if (!r0.includes("*")) continue;
    const r = squeeze(r0.replace(/\*{3,}/g, "**"));
    for (const w of STRONG) {
      if (w.length < 4 || w.length > r.length) continue;
      for (let i = 0; i + w.length <= r.length; i++) {
        let lit = 0, ok = true;
        for (let k = 0; k < w.length; k++) { const c = r[i + k]; if (c === "*") continue; if (c !== w[k]) { ok = false; break; } lit++; }
        if (ok && lit >= 2 && lit < w.length) return true;
      }
    }
  }
  return false;
}

export function isBadName(input) {
  const raw = String(input ?? "").trim();
  if (/^player\d{4}$/i.test(raw)) return false; // the default names the game hands out
  const chars = prepare(raw);
  return checkTokens(tokenList(chars, false)) || checkTokens(tokenList(chars, true)) || checkStars(chars);
}
export const NAME_ERROR = "That name isn't allowed. Please pick another.";
// What to show for a name already stored: names saved before the filter existed (or that slipped through) read "Player".
export const shownName = (n) => (isBadName(n) ? "Player" : n);
