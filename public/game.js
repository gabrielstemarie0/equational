(() => {
  const $ = (id) => document.getElementById(id);
  const API = "/api/equation";
  const EDGES = [0, 3000, 5000, 7000, 10000, 15000, 20000, 30000, 45000, 60000, 90000, 120000]; // must match functions/api/equation.js
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? Math.min(ms, 50) : ms));

  // ----- daily equation (same for everyone, picked by UTC date) -----
  const dayKey = () => new Date().toISOString().slice(0, 10);
  const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  function rngFor(seed) {
    let a = hash(seed);
    return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  // Everything is built so it can be done in your head: small times tables (up to 12), small
  // additions, and nothing bigger than about 100 anywhere in the equation.
  function makeEquation(day) {
    const r = rngFor("equational-" + day), roll = r();
    const level = roll < 0.3 ? "easy" : roll < 0.7 ? "medium" : "hard";
    if (level === "easy") {
      if (r() < 0.5) { const x = int(r, 3, 20), b = int(r, 2, 20); return { level, text: `x + ${b} = ${x + b}`, answer: x }; }
      const a = int(r, 2, 9), x = int(r, 2, 12); return { level, text: `${a}x = ${a * x}`, answer: x };
    }
    if (level === "medium") {
      const k = int(r, 0, 2), a = int(r, 2, 6);
      if (k === 0) { const x = int(r, 2, 12), b = int(r, 1, 20); return { level, text: `${a}x + ${b} = ${a * x + b}`, answer: x }; }
      if (k === 1) { const x = int(r, 3, 12), b = int(r, 1, Math.min(20, a * x - 1)); return { level, text: `${a}x − ${b} = ${a * x - b}`, answer: x }; }
      const q = int(r, 2, 12), b = int(r, 1, 20); return { level, text: `x ÷ ${a} + ${b} = ${q + b}`, answer: a * q };
    }
    if (r() < 0.5) { const c = int(r, 1, 4), d = int(r, 1, 3), x = int(r, 2, 12), b = int(r, 1, 15); return { level, text: `${c + d}x + ${b} = ${c === 1 ? "" : c}x + ${b + d * x}`, answer: x }; }
    const a = int(r, 2, 5), b = int(r, 1, 9), x = int(r, 2, 12); return { level, text: `${a}(x + ${b}) = ${a * (x + b)}`, answer: x };
  }

  // ----- helpers -----
  const fmt = (ms) => { ms = Math.max(0, Math.floor(ms)); const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000); return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`; };
  const bucketOf = (ms) => { let i = 0; while (i + 1 < EDGES.length && ms >= EDGES[i + 1]) i++; return i; };
  const today = dayKey();
  const eq = makeEquation(today);

  // ----- identity + saved state -----
  let pid = store.get("eq-pid");
  if (!pid) { pid = crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now().toString(16); store.set("eq-pid", pid); }
  let name = store.get("eq-name") || "Player" + Math.floor(1000 + Math.random() * 9000);
  let state = store.get("eq-state");
  if (!state || state.day !== today) state = { day: today };
  const save = () => store.set("eq-state", state);

  async function api(method, body, query = "") {
    const res = await fetch(API + query, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    if (!res.ok) throw new Error("api " + res.status);
    return res.json();
  }

  // ----- playing -----
  function fit() {
    const el = $("eq"), w = el.parentElement.clientWidth - 8;
    el.style.fontSize = Math.max(28, Math.min(120, w / (el.textContent.length * 0.64))) + "px";
  }
  addEventListener("resize", () => { if (!$("play-view").hidden) fit(); });
  function beginPlay() {
    if (!state.startedAt) { state.startedAt = Date.now(); save(); }
    $("eq").textContent = eq.text;
    $("start").hidden = true; $("play-view").hidden = false;
    fit(); $("answer").focus();
  }
  $("play").addEventListener("click", beginPlay);
  $("answer-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const inp = $("answer"), v = inp.value.trim();
    if (!/^-?\d+$/.test(v) || state.ms != null) return;
    if (Number(v) === eq.answer) {
      state.ms = Date.now() - state.startedAt; save();
      inp.classList.remove("wrong"); inp.disabled = true;
      document.body.classList.add("win");          // screen goes green
      await wait(1100);
      $("play-view").hidden = true;
      document.body.classList.remove("win");       // ...and slowly fades back to white
      finish(true);
    } else {
      inp.classList.remove("wrong"); void inp.offsetWidth; inp.classList.add("wrong");
      inp.select();
    }
  });

  // ----- end screen -----
  let result = null;
  function renderLeaderboard() {
    const ol = $("lb"); ol.textContent = "";
    const add = (cls, r, n, t) => {
      const li = document.createElement("li"); li.className = cls;
      for (const [c, v] of [["r", r], ["n", n], ["t", t]]) { const s = document.createElement("span"); s.className = c; s.textContent = v; li.append(s); }
      ol.append(li);
    };
    if (!result) { add("you", "", name, fmt(state.ms)); return; }
    let youShown = false;
    result.top.forEach((row, i) => { if (row.you) youShown = true; add(row.you ? "you" : "", String(i + 1), row.you ? "You" : row.name, fmt(row.ms)); });
    if (!youShown && result.me) {
      const gap = document.createElement("li"); gap.className = "gap"; gap.textContent = "···"; ol.append(gap);
      add("you", String(result.me.rank), "You", fmt(result.me.ms));
    }
  }
  function buildGraph() {
    const g = $("graph"); g.textContent = "";
    const mine = bucketOf(state.ms), max = Math.max(1, ...result.hist);
    result.hist.forEach((n, i) => {
      const b = document.createElement("i");
      b.className = i === mine ? "you" : i > mine ? "slower" : "";
      b.dataset.h = Math.max(n ? 4 : 2, Math.round((n / max) * 118));
      b.style.transitionDelay = (i * 60) + "ms";
      g.append(b);
    });
    g.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => g.querySelectorAll("i").forEach((b) => { b.style.height = b.dataset.h + "px"; })));
  }
  function countUp(el, to, ms, f) {
    return new Promise((res) => {
      if (reduced) { el.textContent = f(to); return res(); }
      const t0 = performance.now();
      (function step(t) {
        const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
        el.textContent = f(to * e);
        k < 1 ? requestAnimationFrame(step) : (el.textContent = f(to), res());
      })(t0);
    });
  }
  async function finish(animated) {
    $("end").hidden = false;
    $("name").value = name;
    const fetched = (async () => {
      try {
        result = state.submitted ? await api("GET", null, `?pid=${encodeURIComponent(pid)}`)
          : await api("POST", { day: state.day, pid, name, ms: state.ms });
        if (!state.submitted && result.me) { state.submitted = true; save(); }
        if (!result.me) result = null;
      } catch { result = null; }
    })();
    const end = $("end");
    // time builds up to the final value
    if (animated) await Promise.all([countUp($("final"), state.ms, 2000, (v) => fmt(v)), fetched]);
    else { $("final").textContent = fmt(state.ms); await fetched; }
    renderLeaderboard();
    if (result) {
      $("beat").hidden = false; end.classList.add("t2");
      await wait(500); $("pct").textContent = "0";
      buildGraph(); end.classList.add("t3");
      await countUp($("pct"), result.me.beaten, 1100, (v) => String(Math.round(v)));
      await wait(300);
    }
    end.classList.add("t4");
  }
  $("name-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const n = $("name").value.trim().slice(0, 16); if (!n) return;
    name = n; store.set("eq-name", n);
    try { const r = await api("POST", { day: state.day, pid, name, rename: true }); if (r.me) result = r; } catch {}
    renderLeaderboard();
  });
  $("share").addEventListener("click", async () => {
    const pct = result && result.me ? ` · beat ${result.me.beaten}%` : "";
    const text = `Equational ${state.day}: ${fmt(state.ms)}${pct}\n${location.origin}${location.pathname}`;
    try { await navigator.clipboard.writeText(text); $("share").textContent = "Copied"; } catch { $("share").textContent = "Copy failed"; }
    setTimeout(() => { $("share").textContent = "Share"; }, 1800);
  });

  // ----- countdown to the next equation (midnight UTC) -----
  function countdown() {
    const n = new Date(), next = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1);
    const s = Math.max(0, Math.floor((next - n) / 1000)), p = (v) => String(v).padStart(2, "0");
    $("countdown").textContent = `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
    if (s === 0) location.reload();
  }
  setInterval(countdown, 1000); countdown();

  // ----- boot -----
  $("level").textContent = eq.level;
  if (state.ms != null) { $("start").hidden = true; finish(false); }
  else if (state.startedAt) beginPlay(); // reloading never resets the clock
})();
