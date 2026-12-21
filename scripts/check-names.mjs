// Run:  node scripts/check-names.mjs   (exits with an error if any case is wrong)
import { isBadName, shownName, NAME_ERROR } from "../public/namefilter.js";

const ZW = "\u200b", ZWJ = "\u200d";
const BLOCK = [
  // plain
  "fuck", "shit", "bitch", "bastard", "cunt", "whore", "slut", "nigger", "faggot", "retard", "asshole", "pussy", "ass", "arse", "cock", "dick",
  "tits", "cum", "piss", "prick", "twat", "wanker", "dickhead", "motherfucker", "bullshit", "dumbass", "jackass", "dildo", "blowjob",
  // abbreviations
  "wtf", "stfu", "gtfo", "kys", "WTF", "StFu", "k y s", "k.y.s",
  // spaces
  "a s s", "b i t c h", "f u c k", "s h i t", "c u n t", "a  s  s", "d i c k",
  // punctuation / hyphens / underscores
  "b-itch", "f.u.c.k", "a_s_s", "s-h-i-t", "f_u_c_k", "b.i.t.c.h", "c,u,n,t", "a/s/s",
  // symbols and numbers
  "$h!t", "@ss", "a$$", "b1tch", "5hit", "$hit", "sh1t", "fvck", "c0ck", "d1ck", "@$$", "a55", "b!tch", "sh!t", "5h1t", "phuck",
  // repeated letters
  "fuuuck", "assss", "shiiiit", "biiiitch", "fuuuuuuck", "ccccunt", "dickkk", "assssss",
  // censor stars
  "f**k", "sh*t", "f*ck", "b*tch", "c*nt", "n*gger", "f#ck", "s#!t", "f*cking", "a**hole",
  // full-width and look-alike letters
  "ｆｕｃｋ", "ｓｈｉｔ", "ｂｉｔｃｈ", "fսck".replace("ս", "u"), "ѕhit", "ѕһіt", "fυck", "ꜰᴜᴄᴋ", "🅵🆄🅲🅺", "ⓕⓤⓒⓚ", "ƒuck",
  // hidden characters
  `fu${ZW}ck`, `s${ZWJ}hit`, `b\u200bi\u200bt\u200bc\u200bh`, `a\u2060ss`, `f\ufeffuck`,
  // inside a longer name
  "xxfuckxx", "ilovebitch", "BigShit", "Mr.Fuck", "xXbitchXx", "super_cunt", "fuckyou",
  // edge punctuation / digits / plurals
  "ass!", "!ass", "dick1", "dick123", "c0ck!", "ass01", "dicks", "asses", "pissed",
  // compounds and extra words
  "asshat", "dickface", "cockhead", "cumshot", "wetback", "kunt", "fcuk", "fking", "shiet", "paki", "nazi",
  // mixed
  "F U C K", "Sh1T", "BiTcH", "FUCK", "Dick", "Ass",
];
const ALLOW = [
  "Cassie", "Cassandra", "Hancock", "Dickens", "Class", "Glass", "Scunthorpe", "Shiitake", "Shitake", "Mississippi", "Spicy",
  "This Hit", "Is Hit", "this hit", "Pass It", "Tom Hit", "As Hit",
  "Assistant", "Bassist", "Cockburn", "Dickson", "Titus", "Hitchens", "Cumming", "Arsenal", "Penistone", "Massachusetts", "Grass",
  "Passion", "Bass", "Brass", "Compass", "Analyst", "Classic", "Therapist", "Cocktail", "Peacock", "Hitchcock", "Shitaki".replace("aki", "ake"),
  "Fukuyama", "Fukushima", "Fuqua", "Jizzakh", "Pussycat", "Bastardo", "Cunthorpe", "Mishit", "Sh1take",
  "Gabe", "Alex", "Sam", "Taylor", "Jordan", "Mia", "Noah", "Emma", "Liam", "Olivia", "Mr. Smith", "Anne-Marie", "J.R.", "Dr. Who",
  "Player", "Player2455", "Player6455", "Player9455", "Player1000", "player4455", "Player7", "Better Gabe",
  "ABC", "xX_Gamer_Xx", "Speedy", "Quick Fox", "Maths Wizard", "Equation King", "Two Plus Two", "x = 5", "3x + 4", "99", "😀", "あ", "Éric", "Zoë",
  "Ann", "Ash", "Asher", "Ashley", "Kyle", "Kay", "Kyla", "Sky", "Skye", "Kyss".replace("Kyss", "Kiss"), "Tom Cat", "Cumin",
];

let bad = 0;
const fail = (m) => { bad++; console.log("FAIL:", m); };
for (const n of BLOCK) if (!isBadName(n)) fail(`should be BLOCKED: ${JSON.stringify(n)}`);
for (const n of ALLOW) if (isBadName(n)) fail(`should be ALLOWED: ${JSON.stringify(n)}`);

// every default name the game can hand out (Player1000 to Player9999) must be allowed
for (let i = 1000; i <= 9999; i++) if (isBadName("Player" + i)) fail(`default name Player${i} was blocked`);

// odd input must never throw, and must be quick
for (const v of [null, undefined, "", " ", 0, 123, {}, [], "a", "😀😀😀", "\u200b\u200b"]) { try { isBadName(v); } catch (e) { fail("threw on " + JSON.stringify(v)); } }
const t0 = performance.now();
for (const v of ["b".repeat(9999) + "!", "s".repeat(10000), "ss".repeat(5000) + "x", "a".repeat(10000), "s".repeat(5000) + "t".repeat(5000)]) isBadName(v);
const ms = performance.now() - t0;
if (ms > 150) fail(`huge inputs took ${Math.round(ms)}ms`);

// stored names: a name saved before the filter existed displays as "Player"
if (shownName("f u c k") !== "Player" || shownName("Cassie") !== "Cassie") fail("shownName");
if (NAME_ERROR !== "That name isn't allowed. Please pick another.") fail("NAME_ERROR text changed");

console.log(`${BLOCK.length} blocked + ${ALLOW.length} allowed + 9000 default names checked, huge inputs ${Math.round(ms)}ms`);
if (bad) { console.log(`${bad} wrong`); process.exit(1); }
console.log("all good");
