import { makeEquation, binOf } from "./daily.js?v=6";
import { isBadName, NAME_ERROR } from "./namefilter.js?v=1";

(() => {
  const $ = (id) => document.getElementById(id);
  // Relative on purpose: on thedailystation.com/equational/ this resolves to /equational/api/equation.
  const API = "api/equation";
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? Math.min(ms, 50) : ms));

  // ----- helpers -----
  const dayKey = () => new Date().toISOString().slice(0, 10);
  const fmt = (ms) => { ms = Math.max(0, Math.floor(ms)); const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000); return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`; };
  const today = dayKey();
  const eq = makeEquation(today);

  // ----- identity + saved state -----
  let pid = store.get("eq-pid");
  if (!pid) { pid = crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now().toString(16); store.set("eq-pid", pid); }
  let name = store.get("eq-name");
  if (!name || isBadName(name)) { name = "Player" + Math.floor(1000 + Math.random() * 9000); store.set("eq-name", name); } // a name saved before the filter existed is replaced
  let state = store.get("eq-state");
  if (!state || state.day !== today) state = { day: today };
  const save = () => store.set("eq-state", state);

  async function api(method, body, query = "") {
    const res = await fetch(API + query, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    if (!res.ok) { const e = new Error("api " + res.status); e.status = res.status; throw e; }
    return res.json();
  }

  // ----- playing -----
  let inputs = [], busy = false;
  function buildBoxes() {
    const wrap = $("boxes"); wrap.textContent = ""; inputs = [];
    eq.vars.forEach((v, i) => {
      const label = document.createElement("label"); label.className = "box";
      const s = document.createElement("span"); s.textContent = v + " =";
      const inp = document.createElement("input");
      inp.type = "text"; inp.inputMode = "numeric"; inp.pattern = "-?[0-9]*"; inp.autocomplete = "off";
      inp.setAttribute("aria-label", v); inp.enterKeyHint = i < eq.vars.length - 1 ? "next" : "go";
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && i < inputs.length - 1) { e.preventDefault(); inputs[i + 1].focus(); } });
      label.append(s, inp); wrap.append(label); inputs.push(inp);
    });
  }
  function fit() {
    const el = $("eq"), w = el.parentElement.clientWidth - 8, longest = Math.max(...eq.lines.map((l) => l.length));
    const cap = [120, 88, 72][eq.lines.length - 1];
    el.style.fontSize = Math.max(26, Math.min(cap, w / (longest * 0.64))) + "px";
  }
  addEventListener("resize", () => { if (!$("play-view").hidden) fit(); });
  function beginPlay() {
    if (!state.startedAt) { state.startedAt = Date.now(); save(); }
    const el = $("eq"); el.textContent = "";
    eq.lines.forEach((l) => { const d = document.createElement("div"); d.className = "line"; d.textContent = l; el.append(d); });
    buildBoxes();
    document.body.classList.remove("intro");
    $("start").hidden = true; $("play-view").hidden = false;
    fit(); inputs[0].focus();
  }
  $("play").addEventListener("click", beginPlay);

  async function lose() {
    busy = true;
    const body = document.body;
    body.style.transition = "background-color .1s";
    body.classList.add("lose"); $("play-view").classList.add("shake");   // red + shake
    inputs.forEach((i) => { i.value = ""; i.readOnly = true; });          // clear what they typed
    await wait(550);
    body.style.transition = "background-color .35s";
    body.classList.remove("lose"); $("play-view").classList.remove("shake");
    inputs.forEach((i) => { i.readOnly = false; });
    inputs[0].focus();
    setTimeout(() => { body.style.transition = ""; }, 400);
    busy = false;
  }
  $("answer-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy || state.ms != null) return;
    const vals = inputs.map((i) => i.value.trim()), empty = vals.findIndex((v) => !/^-?\d+$/.test(v));
    if (empty > -1) { inputs[empty].focus(); return; }
    if (vals.every((v, i) => Number(v) === eq.answers[i])) {
      busy = true;
      state.ms = Date.now() - state.startedAt; save();
      inputs.forEach((i) => { i.readOnly = true; });
      document.body.classList.add("win");          // screen goes green
      await wait(1100);
      $("play-view").hidden = true;
      document.body.classList.remove("win");       // ...and slowly fades back to white
      finish(true);
    } else lose();
  });

  // ----- end screen -----
  let result = null;
  function renderLeaderboard() {
    const ol = $("lb"); ol.textContent = "";
    const add = (cls, r, n, t) => {
      const li = document.createElement("li"); li.className = cls;
      const rank = document.createElement("span"); rank.className = "r"; rank.textContent = r;
      const who = document.createElement("span"); who.className = "n";
      const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = n; who.append(nm);
      if (cls === "you") { const yt = document.createElement("span"); yt.className = "yt"; yt.textContent = "(you)"; who.append(yt); }
      const time = document.createElement("span"); time.className = "t"; time.textContent = t;
      li.append(rank, who, time);
      ol.append(li);
    };
    if (!result) { add("you", "", name, fmt(state.ms)); return; }
    let youShown = false;
    result.top.forEach((row, i) => { if (row.you) youShown = true; add(row.you ? "you" : "", String(i + 1), row.you ? name : row.name, fmt(row.ms)); });
    if (!youShown && result.me) {
      const gap = document.createElement("li"); gap.className = "gap"; gap.textContent = "···"; ol.append(gap);
      add("you", String(result.me.rank), name, fmt(result.me.ms));
    }
  }
  function buildGraph() {
    const g = $("graph"); g.textContent = "";
    const mine = binOf(state.ms, eq.level), max = Math.max(1, ...result.hist);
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
    document.body.classList.remove("intro");
    document.body.classList.add("ended"); $("home").hidden = false;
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
  const nameErr = (msg) => { $("name-err").textContent = msg || ""; };
  $("name").addEventListener("input", () => nameErr(""));
  $("name-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const n = $("name").value.trim().slice(0, 16); if (!n) return;
    if (isBadName(n)) { nameErr(NAME_ERROR); return; } // nothing is saved
    nameErr("");
    const before = name;
    name = n; store.set("eq-name", n);
    $("name").blur();
    renderLeaderboard();
    const row = document.querySelector("#lb li.you"); if (row) { row.classList.add("flash"); row.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
    const sv = $("name-form").querySelector("button"); sv.textContent = "Saved"; setTimeout(() => { sv.textContent = "Save"; }, 1500);
    try { const r = await api("POST", { day: state.day, pid, name, rename: true }); if (r.me) result = r; }
    catch (ex) {
      if (ex.status === 400) { // the server refused the name: undo it
        name = before; store.set("eq-name", before); $("name").value = n; renderLeaderboard();
        sv.textContent = "Save"; nameErr(NAME_ERROR);
      }
    }
  });
  $("share").addEventListener("click", async () => {
    const pct = result && result.me ? ` · beat ${result.me.beaten}%` : "";
    const text = `Equational ${state.day} (${eq.level}): ${fmt(state.ms)}${pct}\n${location.origin}${location.pathname}`;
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
