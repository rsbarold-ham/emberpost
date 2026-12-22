import * as W from "./world.js";
{
  const S = globalThis.Sim, A = window.Sound, $ = (id) => document.getElementById(id), N = S.C.LANDS;
  const canvas = $("view");
  W.opt.low = matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency || 8) <= 4;
  const bar = (p) => { $("loadBar").style.transform = `scaleX(${p})`; };
  try { await W.init(canvas, (p) => bar(p * 0.3)); await W.warm((p) => bar(0.3 + p * 0.7)); }
  catch (e) { console.error(e); $("loading").hidden = true; $("nogl").hidden = false; throw e; }
  $("loading").hidden = true;

  // --- saved progress (this browser only) --------------------------------------
  const KEY = "emberpost.v1";
  const ORDERS = [
    { k: "sparks", base: 40, inc: 20, text: (n) => `Gather ${n} sparks in one run` },
    { k: "dist", base: 700, inc: 350, text: (n) => `Travel ${n} metres in one go` },
    { k: "jumps", base: 12, inc: 6, text: (n) => `Jump ${n} times in one run` },
    { k: "ducks", base: 5, inc: 4, text: (n) => `Duck ${n} times in one run` },
    { k: "tricks", base: 1, inc: 1, text: (n) => n === 1 ? "Land a ramp spin" : `Land ${n} ramp spins in one run` },
    { k: "picked", base: 2, inc: 1, text: (n) => `Pick up ${n} rewards in one run` },
    { k: "shaves", base: 2, inc: 2, text: (n) => `Get ${n} close calls in one run` },
    { k: "beacons", base: 2, inc: 1, text: (n) => `Light ${n} beacons in one run` },
    { k: "golds", base: 1, inc: 1, text: (n) => n === 1 ? "Finish a delivery without a crash" : `Finish ${n} deliveries without a crash in one run` },
  ];
  const RANKS = ["Errand runner", "Lamplighter", "Night courier", "Ember carrier", "Beacon keeper", "Dusk rider", "Postmaster"];
  const CARDS = ["The bear says sorry about the shouting.", "Lost: one left glove. Found: forty left gloves.", "The waves here only break for people who wave back.", "Snow this deep has its own opinions.", "The caribou voted. You may pass.", "From up here every town is a single spark.", "The river has been cutting this corner for six million years.", "Buried the picnic. Will find it next century.", "Warm welcome. Very warm. Too warm."];
  const fresh = () => ({ v: 1, bank: 0, best: 0, bestScore: 0, day: "", dayBest: 0, stamps: Array(N).fill(0), cards: Array(N).fill(0), top: [], dayTop: [], initials: "", filled: 0, orders: [], flames: [0], flame: 0, taught: false,
    set: { music: 0.6, sfx: 0.8, pace: 1, markers: true, contrast: false, reduced: matchMedia("(prefers-reduced-motion: reduce)").matches, padsOn: false } });
  const num = (v, lo, hi, d) => (typeof v === "number" && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
  function load() {
    const d = fresh(); let r;
    try { r = JSON.parse(localStorage.getItem(KEY)); } catch { return d; }
    if (!r || typeof r !== "object") return d;
    for (const k of ["bank", "best", "bestScore", "dayBest", "filled"]) d[k] = Math.floor(num(r[k], 0, 1e9, 0));
    if (typeof r.day === "string") d.day = r.day;
    if (Array.isArray(r.stamps)) d.stamps = d.stamps.map((_, i) => num(r.stamps[i], 0, 2, 0));
    if (Array.isArray(r.cards)) d.cards = d.cards.map((_, i) => Math.floor(num(r.cards[i], 0, 999, 0)));
    if (Array.isArray(r.flames)) d.flames = [...new Set([0, ...r.flames.filter((i) => W.FLAMES[i])])];
    if (d.flames.includes(r.flame)) d.flame = r.flame;
    if (typeof r.dayTopOf === "string") d.dayTopOf = r.dayTopOf;
    if (Array.isArray(r.orders)) d.orders = r.orders.filter((o) => o && ORDERS.some((q) => q.k === o.k) && o.n > 0).slice(0, 3).map((o) => ({ k: o.k, n: o.n }));
    const list = (a) => (Array.isArray(a) ? a.filter((e) => e && /^[A-Z]{3}$/.test(e.n) && e.s > 0 && isFinite(e.s)).slice(0, 10).map((e) => ({ n: e.n, s: Math.floor(e.s) })) : []);
    d.top = list(r.top); d.dayTop = list(r.dayTop); if (/^[A-Z]{3}$/.test(r.initials)) d.initials = r.initials;
    d.taught = r.taught === true;
    const s = r.set || {};
    d.set.music = num(s.music, 0, 1, 0.6); d.set.sfx = num(s.sfx, 0, 1, 0.8); d.set.pace = [1, 0.85, 0.7].includes(s.pace) ? s.pace : 1;
    for (const k of ["markers", "contrast", "reduced", "padsOn"]) if (typeof s[k] === "boolean") d.set[k] = s[k];
    return d;
  }
  let save = load(), canSave = true;
  function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); canSave = true; } catch { canSave = false; } }
  function fillOrders() {
    while (save.orders.length < 3) {
      const open = ORDERS.filter((q) => !save.orders.some((o) => o.k === q.k)), q = open[Math.floor(Math.random() * open.length)];
      save.orders.push({ k: q.k, n: q.base + q.inc * Math.min(9, Math.floor(save.filled / 3)) });
    }
  }
  const orderText = (o) => ORDERS.find((q) => q.k === o.k).text(o.n);
  const today = () => { return new Date().toISOString().slice(0, 10); }; // UTC, so everyone shares the same daily route
  fillOrders();

  // --- state --------------------------------------------------------------------
  let mode = "title", log = [], dare = null, place = -1, run = null, daily = false, prev = null, acc = 0, last = 0, clock = 0, countdown = 0, lessonStep = 0, chain = 0, chainT = 0, back = "title", overAt = 0, touchUser = false;
  const ui = { time: 0, dt: 0, flameId: save.flame, phase: 0, lean: 0, shake: 0, portrait: false };
  const demoRun = () => { run = S.create(20 + Math.floor(Math.random() * 900)); while (run.dist < 120) demoStep(); run.events.length = 0; snap(); W.clear(); };
  const demoStep = () => { for (const a of S.pilot(run)) S.act(run, a); S.step(run); };
  const snap = () => { prev = { dist: run.dist, x: run.x, y: run.y }; };

  function show(name) {
    for (const s of document.querySelectorAll(".screen")) s.hidden = s.id !== name;
    const live = mode === "play" || mode === "count";
    $("hud").hidden = !live; $("pads").hidden = !(live && save.set.padsOn);
    if (name) { const f = $(name).querySelector(".primary"); if (f) f.focus({ preventScroll: true }); $(name).scrollTop = 0; } else if (document.activeElement) document.activeElement.blur();
  }
  function toTitle() {
    mode = "title"; daily = false; demoRun(); A.setPlaying(false); $("lesson").hidden = true; $("count").textContent = "";
    const d = save.day === today() && save.dayBest ? ` · Today's route ${save.dayBest} m` : "";
    $("record").textContent = save.best ? `High score ${save.bestScore.toLocaleString()} · best run ${save.best} m${d}` : ""; $("lessonBtn").hidden = !save.taught;
    show("title");
  }
  function begin(opts = {}) {
    A.start(); daily = !!opts.daily;
    const tutorial = !!opts.lesson || (!save.taught && !daily && !opts.seed);
    log = []; const seed = opts.seed ? opts.seed : daily ? Number(today().replace(/-/g, "")) : 1 + Math.floor(Math.random() * 999998);
    run = S.create(seed, { tutorial }); snap(); W.clear();
    lessonStep = tutorial ? 1 : 0; acc = 0; chain = 0; ui.shake = 0; ui.flameId = save.flame; mode = "play";
    A.setLand(0); A.setPlaying(true); show(null); toast(daily ? "Today's route: Whisperwood" : "Run: Whisperwood"); lessonText();
  }
  function pause() { if (mode !== "play" && mode !== "count") return; mode = "pause"; letGo(); $("count").textContent = ""; $("lesson").hidden = true; A.setPlaying(false); show("pause"); }
  function resume() { mode = "count"; countdown = 1.5; A.setPlaying(true); show(null); lessonText(); }

  let toastT = 0;
  function toast(text) { const t = $("toast"); t.textContent = text; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 1500); }

  // --- lesson: time slows until the right move is made, so it cannot be failed --
  function lessonText() {
    const el = $("lesson"), T = touchUser || matchMedia("(pointer: coarse)").matches;
    const msg = [null,
      ["Steer", T ? "Hold and drag left or right to swerve around it." : "Hold ← or → to swerve around it."],
      ["Jump", T ? "Flick up to leap the log." : "Press ↑ or Space to leap the log."],
      ["Duck", T ? "Flick down to slip under." : "Press ↓ to slip under."],
      ["Feed the flame", "Sparks keep it burning. Let it die, or crash three times, and the run is over."]][lessonStep];
    el.hidden = !msg || !run || !run.tutorial || run.leg > 0;
    if (msg) { el.textContent = msg[0]; const s = document.createElement("small"); s.textContent = msg[1]; el.append(s); }
  }
  function lessonScale() {
    if (!run.tutorial || run.leg > 0 || lessonStep < 1 || lessonStep > 3) return 1;
    const o = run.layout.things[lessonStep - 1], t = (o.z - run.dist) / run.speed;
    if (t < -0.1) { lessonStep++; lessonText(); return 1; }
    if (lessonStep === 1) return Math.abs(run.x) > 2.1 || run.steer || t > 0.9 ? 1 : t > 0.6 ? 0.12 : 0;
    const ready = lessonStep === 2 ? run.air > 0 && (run.airLen - run.air) / 60 > t + 0.1 : run.duck / 60 > t + 0.06;
    return ready || t > 0.42 ? 1 : t > 0.2 ? 0.1 : 0;
  }

  function finish() {
    mode = "over"; overAt = clock; A.setPlaying(false); A.play("over"); $("lesson").hidden = true;
    const dist = Math.floor(run.dist), score = S.score(run), got = S.earned(run), notes = [];
    const stat = { ...run, dist };
    if (dist > save.best) { if (save.best) notes.push("New best distance!"); save.best = dist; }
    const was = save.bestScore; if (score > save.bestScore) save.bestScore = score;
    if (daily) { if (save.day !== today()) { save.day = today(); save.dayBest = 0; } if (dist > save.dayBest) { save.dayBest = dist; notes.push(`Best on today's route: ${dist} m`); } }
    let bonus = 0; const rankWas = Math.floor(save.filled / 3), rows = [];
    for (const o of save.orders) {
      const done = stat[o.k] >= o.n, pay = 25 + 10 * rankWas; if (done) { bonus += pay; save.filled++; }
      rows.push(orderRow(o, stat[o.k], done ? `Done, +${pay}` : `${Math.min(stat[o.k], o.n)} / ${o.n}`, done));
    }
    save.orders = save.orders.filter((o) => stat[o.k] < o.n); fillOrders();
    if (Math.floor(save.filled / 3) > rankWas) notes.push(`Promoted to ${rankName()}!`);
    save.bank += got + bonus; store();
    if (!canSave) notes.push("This browser is blocking saves, so progress will be lost when you close the page.");
    const why = run.cause && (CAUSE[W.LANDS[run.leg % N].key] || [])[run.cause.type]; $("overTitle").textContent = why ? `Wiped out by ${why}` : "The flame went out";
    if (score > was && was) notes.unshift("New high score!"); if (dare) notes.unshift(score > dare.s ? `You beat ${dare.n}'s ${dare.s.toLocaleString()}!` : `${(dare.s - score + 1).toLocaleString()} short of beating ${dare.n}.`);
    if (daily && save.dayTopOf !== today()) { save.dayTopOf = today(); save.dayTop = []; }
    place = -1; const b = daily ? save.dayTop : save.top; $("nameForm").hidden = !(score > 0 && (b.length < 10 || score > b[9].s)); $("initials").value = save.initials; showBoard();
    $("oDist").textContent = dist; $("oScore").textContent = score.toLocaleString(); $("oSparks").textContent = got + bonus; $("oNote").textContent = notes.join(" ");
    $("oOrders").replaceChildren(...rows);
    setTimeout(() => { if (mode === "over") show("over"); }, 900);
  }
  // Hazard names by type: low, high, ramp, tall, mover, vent
  const CAUSE = { forest: [, "a log", "a low branch", , "a tree", "a bear"], city: [, "a heap of bin bags", "scaffolding", , "city traffic", "someone late for a train"], surf: [, "driftwood", "a finish banner", , "a rock", "a shark"], ski: [, "a snowy log", "a banner", , "a pine", "another rider"], tundra: [, "pack ice", "an icicle arch", , "an ice pillar", "a caribou"], peak: [, "loose scree", "an overhang", , "a boulder", "a rockfall"], river: [, "a floating log", "a low bridge", , "a rock", "a crocodile"], dunes: [, "sandstone", "a stone arch", , "a rock", "a tumbleweed"], volcano: [, "a lava crack", "a basalt arch", , "basalt columns", , "a lava vent"] };
  function fillBoard(el, list, mine) {
    el.replaceChildren(...(list.length ? list : [null]).map((e, i) => { const li = document.createElement("li"); if (!e) { li.textContent = "No scores yet"; li.className = "none"; return li; } const a = document.createElement("b"), b = document.createElement("span"); a.textContent = e.n; b.textContent = e.s.toLocaleString(); li.append(a, b); if (i === mine) li.className = "me"; return li; }));
  }
  const ONLINE = window.EMBERPOST_BOARD || "";
  async function showBoard(remote) {
    const which = daily ? "Today's route" : "All runs"; $("boardTitle").textContent = `${which} · this device`; fillBoard($("board"), daily ? save.dayTop : save.top, place);
    if (!ONLINE) return;
    try { const r = remote || await (await fetch(`${ONLINE}/top?board=${daily ? today() : "all"}`)).json(); $("boardTitle").textContent = `${which} · everyone`; fillBoard($("board"), r.top, r.place ?? -1); } catch { /* offline: the local board stays up */ }
  }
  $("nameForm").onsubmit = async (e) => {
    e.preventDefault(); const n = $("initials").value.toUpperCase(); if (!/^[A-Z]{3}$/.test(n)) return;
    const mine = { n, s: S.score(run) }, key = daily ? "dayTop" : "top"; save.initials = n; save[key] = [...save[key], mine].sort((a, b) => b.s - a.s).slice(0, 10); place = save[key].indexOf(mine); store(); $("nameForm").hidden = true; showBoard(); $("againBtn").focus();
    if (ONLINE && save.set.pace === 1 && !run.tutorial) try { const r = await fetch(`${ONLINE}/score`, { method: "POST", body: JSON.stringify({ board: daily ? today() : "all", seed: run.seed, name: n, ticks: run.tick, log }) }); if (r.ok) showBoard(await r.json()); } catch { /* saved locally already */ }
  };
  $("shareBtn").onclick = async () => {
    const u = new URL(location.href.split(/[?#]/)[0]); u.search = new URLSearchParams({ r: run.seed, s: S.score(run), n: save.initials || "ABC" }); const text = `I scored ${S.score(run).toLocaleString()} on Emberpost. Same route, your turn:`;
    try { if (navigator.share && touchUser) await navigator.share({ text, url: u.href }); else { await navigator.clipboard.writeText(`${text} ${u.href}`); $("shareBtn").textContent = "Link copied"; setTimeout(() => { $("shareBtn").textContent = "Challenge a friend"; }, 2000); } } catch { /* cancelled */ }
  };
  { const q = new URLSearchParams(location.search), r = Number(q.get("r")), s = Number(q.get("s")), n = String(q.get("n")).toUpperCase(); if (Number.isInteger(r) && r > 0 && r < 1e8 && Number.isInteger(s) && s > 0 && s < 1e9 && /^[A-Z]{3}$/.test(n)) dare = { r, s, n }; }
  function orderRow(o, have, label, done) {
    const li = document.createElement("li"), a = document.createElement("span"), b = document.createElement("span"), bar = document.createElement("span"), i = document.createElement("i");
    a.textContent = orderText(o); b.textContent = label; if (done) li.className = "done"; bar.className = "bar"; i.style.width = Math.min(100, (100 * have) / o.n) + "%"; bar.append(i); li.append(a, b, bar); return li;
  }
  const rankName = () => RANKS[Math.min(RANKS.length - 1, Math.floor(save.filled / 3))];

  // --- postbook ------------------------------------------------------------------
  const css = (c) => `rgb(${c.map((v) => Math.round(Math.min(1, v) * 255)).join()})`;
  function stampSvg(i, tier) {
    const holes = []; for (let k = 0; k <= 8; k++) holes.push([k * 10, 0], [k * 10, 100]); for (let k = 1; k < 10; k++) holes.push([0, k * 10], [80, k * 10]);
    return `<svg viewBox="-4 -4 88 108" aria-hidden="true"><rect width="80" height="100" fill="${tier === 2 ? "#ffd23f" : "#fff"}" stroke="#2a1740" stroke-opacity=".25"/><image href="assets/stamp/${W.LANDS[i].key}.jpg" x="7" y="8" width="66" height="80" preserveAspectRatio="xMidYMid slice"/><text x="40" y="96.5" text-anchor="middle" font-size="7.5" font-weight="700" fill="#2a1740">EMBERPOST</text>${holes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff"/>`).join("")}</svg>`;
  }
  function drawBook() {
    const left = 3 - (save.filled % 3);
    $("rank").textContent = `${rankName()} · ${save.filled} orders filled · ${left} more to the next rank`;
    $("stamps").innerHTML = W.LANDS.map((L, i) => `<figure class="stamp ${save.stamps[i] ? "" : "none"}">${stampSvg(i, save.stamps[i])}${L.name}<br>${["Not yet", "Delivered", "Gold"][save.stamps[i]]}</figure>`).join("");
    const have = save.cards.filter(Boolean).length;
    $("cards").replaceChildren(...(have ? W.LANDS.flatMap((L, i) => { if (!save.cards[i]) return []; const li = document.createElement("li"), b = document.createElement("b"); b.textContent = L.name; li.append(b, " ", CARDS[i]); return [li]; }) : [Object.assign(document.createElement("li"), { textContent: "None yet. Look for the green postcard pickup." })]));
    $("cardCount").textContent = `${have} of ${N}`;
    $("bOrders").replaceChildren(...save.orders.map((o) => orderRow(o, 0, "", false)));
    $("bank").textContent = save.bank; fillBoard($("bookBoard"), save.top, -1);
    $("shop").replaceChildren(...W.FLAMES.map((f, i) => {
      const b = document.createElement("button"), dot = document.createElement("i"), own = save.flames.includes(i);
      dot.style.background = f.c ? css(f.c) : "linear-gradient(120deg,#4ff0c0,#a77bff,#ff8ac0)"; b.append(dot, f.name, document.createElement("br"));
      const s = document.createElement("small"); s.textContent = own ? (save.flame === i ? "Lit" : "Use") : `${f.price} sparks`; b.append(s);
      b.setAttribute("aria-pressed", String(save.flame === i)); b.disabled = !own && save.bank < f.price;
      b.onclick = () => { if (!own) { save.bank -= f.price; save.flames.push(i); } save.flame = ui.flameId = i; store(); A.play("ui"); drawBook(); $("shop").children[i].focus(); };
      return b;
    }));
  }

  // --- settings ------------------------------------------------------------------
  function applySettings() {
    const s = save.set; A.setVolumes(s.music, s.sfx); W.opt.markers = s.markers; W.opt.contrast = s.contrast; W.opt.reduced = s.reduced; document.body.classList.toggle("calm", s.reduced); W.rebuild();
  }
  for (const id of ["music", "sfx", "pace", "markers", "contrast", "reduced", "padsOn"]) {
    const el = $(id), box = el.type === "checkbox"; if (box) el.checked = save.set[id]; else el.value = save.set[id];
    el.addEventListener("input", () => { save.set[id] = box ? el.checked : Number(el.value); applySettings(); store(); if (id === "sfx") { A.start(); A.play("spark", 2); } });
  }
  applySettings();
  let wipeArmed = 0;
  $("wipe").onclick = () => {
    if (!wipeArmed) { $("wipe").textContent = "Tap again to erase everything"; wipeArmed = setTimeout(() => { wipeArmed = 0; $("wipe").textContent = "Erase progress"; }, 4000); return; }
    clearTimeout(wipeArmed); wipeArmed = 0; const set = save.set; save = fresh(); save.set = set; fillOrders(); store(); ui.flameId = 0; $("wipe").textContent = "Progress erased"; back = "title";
  };

  // --- buttons and input -----------------------------------------------------------
  if (dare) { $("dare").hidden = false; $("dare").textContent = `${dare.n} scored ${dare.s.toLocaleString()} on this route. Beat it.`; $("playBtn").textContent = "Take the challenge"; }
  $("playBtn").onclick = () => begin(dare ? { seed: dare.r } : {}); $("dailyBtn").onclick = () => begin({ daily: true }); $("lessonBtn").onclick = () => begin({ lesson: true });
  $("againBtn").onclick = () => begin({ daily, seed: dare && !daily ? dare.r : 0 }); $("homeBtn").onclick = $("quitBtn").onclick = toTitle;
  $("pauseBtn").onclick = pause; $("resumeBtn").onclick = resume; $("restartBtn").onclick = () => begin({ daily, seed: dare && !daily ? dare.r : 0, lesson: run.tutorial && run.leg === 0 });
  for (const b of document.querySelectorAll("[data-go]")) b.onclick = () => { A.start(); A.play("ui"); back = b.closest(".screen").id; if (b.dataset.go === "book") drawBook(); show(b.dataset.go); };
  const goBack = () => { if (back === "title") toTitle(); else show(back); };
  for (const b of document.querySelectorAll("[data-back]")) b.onclick = goBack;

  function act(a) {
    if (mode !== "play") return;
    if (run.tutorial && run.leg === 0 && lessonStep < 4) { // only the move being taught, so nobody trips early
      if (a !== [0, 0, S.JUMP, S.DUCK][lessonStep] || (run.layout.things[lessonStep - 1].z - run.dist) / run.speed > 0.42) return;
    }
    put(a);
  }
  const put = (a) => { log.push(run.tick, a); S.act(run, a); };
  // Steering is held, not tapped: the strongest of keys, drag, on-screen buttons and stick wins.
  const held = new Set(); let drag = 0, stick = 0;
  function steer() {
    const k = (held.has("R") ? 1 : 0) - (held.has("L") ? 1 : 0), want = Math.round(Math.max(-1, Math.min(1, k || drag || stick)) * 10);
    if (want !== Math.round(run.steer * 10)) put(want + 10);
  }
  const letGo = () => { held.clear(); drag = 0; sid = null; };
  const KEYS = { ArrowLeft: "L", KeyA: "L", ArrowRight: "R", KeyD: "R", ArrowUp: S.JUMP, KeyW: S.JUMP, Space: S.JUMP, ArrowDown: S.DUCK, KeyS: S.DUCK };
  addEventListener("keyup", (e) => { const k = KEYS[e.code]; if (typeof k === "string") held.delete(k); });
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (mode === "play" || mode === "count") {
      if (e.code === "Escape" || e.code === "KeyP") { e.preventDefault(); if (!e.repeat) pause(); return; }
      const k = KEYS[e.code]; if (k) { e.preventDefault(); if (typeof k === "string") held.add(k); else if (!e.repeat) act(k); }
      return;
    }
    const open = [...document.querySelectorAll(".screen")].find((s) => !s.hidden);
    if (!open) return;
    if (e.code === "Escape" || (e.code === "KeyP" && mode === "pause" && open.id === "pause")) { if (open.id === "pause") resume(); else if (open.querySelector("[data-back]")) goBack(); }
    else if (e.code === "KeyR" && open.id === "over" && e.target.tagName !== "INPUT") $("againBtn").click();
    else if (/^Arrow/.test(e.code) && !/INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); moveFocus(e.code === "ArrowUp" || e.code === "ArrowLeft" ? -1 : 1); }
  });
  function moveFocus(d) {
    const open = [...document.querySelectorAll(".screen")].find((s) => !s.hidden); if (!open) return;
    const f = [...open.querySelectorAll("button:not(:disabled),input,select")].filter((x) => x.offsetParent), i = f.indexOf(document.activeElement); if (f.length) f[(i + d + f.length) % f.length].focus();
  }

  // Drag sideways to steer (the centre follows the finger, so turning back is instant); flick up or down for moves.
  let sid = null, ax = 0, fx = 0, fy = 0, ft = 0, spent = 0;
  canvas.addEventListener("pointerdown", (e) => { touchUser = e.pointerType !== "mouse"; A.start(); sid = e.pointerId; ax = fx = e.clientX; fy = e.clientY; ft = e.timeStamp; spent = 0; try { canvas.setPointerCapture(sid); } catch { /* pointer already gone */ } });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerId !== sid) return;
    const reach = Math.max(34, Math.min(70, innerWidth * 0.1)), need = Math.max(22, Math.min(innerWidth, innerHeight) * 0.05), off = e.clientX - ax;
    if (Math.abs(off) > reach) ax = e.clientX - Math.sign(off) * reach;
    drag = Math.abs(off) < 5 ? 0 : Math.max(-1, Math.min(1, off / reach));
    const dx = e.clientX - fx, dy = e.clientY - fy;
    if (Math.abs(dy) > need && Math.abs(dy) > Math.abs(dx)) { const a = dy < 0 ? S.JUMP : S.DUCK; if (a !== spent) act(a); spent = a; fx = e.clientX; fy = e.clientY; ft = e.timeStamp; }
    else if (e.timeStamp - ft > 160) { fx = e.clientX; fy = e.clientY; ft = e.timeStamp; spent = 0; }
  });
  for (const t of ["pointerup", "pointercancel"]) canvas.addEventListener(t, (e) => { if (e.pointerId === sid) { sid = null; drag = 0; } });
  for (const b of document.querySelectorAll("#pads button")) {
    const a = b.dataset.act; b.addEventListener("pointerdown", (e) => { e.preventDefault(); touchUser = e.pointerType !== "mouse"; if (a === "L" || a === "R") held.add(a); else act(S[a]); });
    for (const t of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(t, () => held.delete(a));
  }
  addEventListener("contextmenu", (e) => { if (e.target === canvas) e.preventDefault(); });

  let padWas = {};
  function pollPad() {
    const p = navigator.getGamepads && [...navigator.getGamepads()].find(Boolean); if (!p) { stick = 0; return; }
    const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed), x = p.axes[0] || 0, y = p.axes[1] || 0;
    const now = { l: b(14) || x < -0.55, r: b(15) || x > 0.55, u: b(12) || y < -0.6, d: b(13) || y > 0.6, a: b(0), b: b(1), start: b(9) };
    stick = b(14) ? -1 : b(15) ? 1 : Math.abs(x) < 0.15 ? 0 : x;
    const hit = (k) => now[k] && !padWas[k];
    if (mode === "play") { if (hit("u") || hit("a")) act(S.JUMP); if (hit("d") || hit("b")) act(S.DUCK); if (hit("start")) pause(); }
    else if (mode !== "count") { if (hit("l") || hit("u")) moveFocus(-1); if (hit("r") || hit("d")) moveFocus(1); if (hit("a") && document.activeElement) document.activeElement.click(); if (hit("b")) { const o = [...document.querySelectorAll(".screen")].find((s) => !s.hidden); if (o && o.querySelector("[data-back]")) goBack(); } if (hit("start") && !$("pause").hidden) resume(); }
    padWas = now;
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) { pause(); A.suspend(); } else A.resume(); });
  addEventListener("blur", () => { if (mode === "play") pause(); });
  addEventListener("pagehide", store);

  // --- frame loop -------------------------------------------------------------------
  let scale = Math.min(devicePixelRatio || 1, W.opt.low ? 1.5 : 2), slowFrames = 0;
  function resize() { W.resize(innerWidth, innerHeight, Math.min(scale, Math.sqrt(2.4e6 / (innerWidth * innerHeight)))); ui.portrait = innerHeight > innerWidth * 1.05; }
  addEventListener("resize", resize); resize();
  let lost = false;
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; store(); pause(); });
  canvas.addEventListener("webglcontextrestored", () => location.reload());

  function events() {
    const demo = mode === "title";
    for (const e of run.events) {
      const fc = W.flameColor(ui.flameId, ui.time);
      if (e.t === "spark") { W.burst(run.x, e.o.y, 0.2, fc, 3, 2, 1); if (!demo) { chain = clock - chainT < 0.6 ? chain + 1 : 0; chainT = clock; A.play("spark", chain); } continue; }
      if (e.t === "smash") W.burst(e.o.x, 1, 1, fc, 26, 6);
      if (demo) continue;
      A.play(e.t);
      if (e.t === "hit") { ui.shake = 1; if (run.lives > 0 && !(run.tutorial && !run.leg)) toast(run.lives === 1 ? "Last life!" : `${run.lives} lives left`); W.burst(run.x, 1, 0.6, fc, 24, 5); if (navigator.vibrate && touchUser) navigator.vibrate(60); }
      else if (e.t === "shave") toast(`Close call ×${run.mult}`);
      else if (e.t === "trick") toast(`Spin landed ×${run.mult}`);
      else if (e.t === "pick") {
        const P = W.PICKS[e.kind]; toast(`${P.name}: ${P.text.toLowerCase()}`); W.burst(run.x, 1.2, 0.5, [1, 0.8, 0.4], 26, 5);
        if (e.kind === S.CARD) { save.cards[run.leg % N]++; store(); }
      }
      else if (e.t === "beacon") {
        const i = e.leg % N; save.stamps[i] = Math.max(save.stamps[i], e.gold ? 2 : 1); save.taught = true; store();
        $("lesson").hidden = true; lessonStep = 0;
        const pop = $("stampPop"); pop.innerHTML = stampSvg(i, e.gold ? 2 : 1); pop.classList.remove("on"); void pop.offsetWidth; pop.classList.add("on");
        const L = W.LANDS[(e.leg + 1) % N]; toast(`${L.verb}: ${L.name}`); const f = $("flash"); f.classList.remove("on"); void f.offsetWidth; f.classList.add("on"); A.setLand((e.leg + 1) % N); 
      }
    }
    run.events.length = 0;
  }

  const hudWas = {};
  const text = (id, v) => { if (hudWas[id] !== v) { hudWas[id] = v; $(id).textContent = v; } };
  function hud() {
    text("score", S.score(run).toLocaleString()); text("sparks", run.sparks); text("mult", `×${run.mult}`); if (hudWas.lives !== run.lives) { hudWas.lives = run.lives; $("lives").setAttribute("aria-label", `${run.lives} lives`); $("lives").replaceChildren(...Array.from({ length: Math.max(S.C.LIVES, run.lives) }, (_, i) => { const b = document.createElement("i"); if (i >= run.lives) b.className = "gone"; return b; })); } text("landName", W.LANDS[run.leg % N].name);
    const fx = [["Flare", run.flare / S.C.FLARE], ["Lodestone", run.magnet / S.C.MAGNET], ["Twin wick", run.double / S.C.DOUBLE]].filter((q) => q[1] > 0);
    const names = fx.map((q) => q[0]).join(); if (hudWas.fx !== names) { hudWas.fx = names; $("fx").replaceChildren(...fx.map(([n]) => { const d = document.createElement("span"); d.append(n, document.createElement("i")); return d; })); }
    fx.forEach((q, i) => { $("fx").children[i].lastChild.style.transform = `scaleX(${q[1]})`; });
    $("flame").style.transform = `scaleX(${run.flame / 100})`; $("prog").style.transform = `scaleX(${(run.dist - run.layout.start) / S.C.LEG})`;
    const bar = document.querySelector(".flamebar"), pct = Math.round(run.flame / 10) * 10; bar.classList.toggle("low", run.flame < 30); if (hudWas.pct !== pct) { hudWas.pct = pct; bar.setAttribute("aria-valuenow", pct); }
    bar.style.setProperty("--fc", css(W.flameColor(ui.flameId, ui.time)));
  }

  function tick(dt) { // advances everything by dt real seconds; also used by the tests
    clock += dt; pollPad();
    let ts = 0;
    if (mode === "count") { countdown -= dt; $("count").textContent = countdown > 0 ? Math.ceil(countdown * 2) : ""; if (countdown <= 0) mode = "play"; }
    if (mode === "play") ts = save.set.pace; else if (!$("title").hidden || mode === "title") ts = 0.75;
    if (ts) {
      acc += dt * ts;
      while (acc >= S.C.TICK) {
        if (mode === "play") steer(); // before the lesson checks, which may hold time still
        const ls = mode === "play" ? lessonScale() : 1;
        if (ls === 0) { acc = 0; break; }
        if (ls < 1) { if (acc < S.C.TICK / ls) break; acc -= S.C.TICK / ls; } else acc -= S.C.TICK;
        snap(); if (mode === "title") demoStep(); else S.step(run);
        ui.phase += run.speed * 0.0135;
        if (run.over) break;
      }
      events();
      if (run.over) { acc = 0; if (mode === "play") finish(); else demoRun(); }
    }
    const a = mode === "play" || mode === "title" ? Math.min(1, acc / S.C.TICK) : 1, lr = (p, q) => p + (q - p) * a;
    const v = { dist: lr(prev.dist, run.dist), x: lr(prev.x, run.x), y: lr(prev.y, run.y) };
    const lean = run.vx / S.C.LAT;
    ui.lean += (lean - ui.lean) * Math.min(1, dt * 16); ui.shake = Math.max(0, ui.shake - dt * 3); ui.title = mode === "title"; ui.fall = mode === "over" ? (ui.fall || 0) + dt : 0; ui.dt = mode === "pause" ? 0 : dt; if (mode !== "pause") ui.time += dt;
    if (!lost) W.draw(run, v, ui);
    if (!$("hud").hidden) hud();
  }
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
    // Drop resolution if the device cannot keep up for about two seconds.
    if (dt > 0.024) slowFrames++; else if (slowFrames > 0) slowFrames -= 0.5;
    if (slowFrames > 90 && scale > 0.75) { scale = Math.max(0.75, scale * 0.75); slowFrames = 0; resize(); if (!W.opt.low) W.setLow(); }
    if (!window.__manual) tick(dt);
    requestAnimationFrame(frame);
  }
  window.Emberpost = { tick, act, W, held, set run(r) { run = r; snap(); }, set mode(m) { mode = m; }, begin, pause, get run() { return run; }, get mode() { return mode; }, get lesson() { return lessonStep; }, get save() { return save; }, ui };
  toTitle(); requestAnimationFrame(frame);
}
