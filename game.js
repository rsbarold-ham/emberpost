import * as W from "./world.js";
{
  const S = globalThis.Sim, A = window.Sound, $ = (id) => document.getElementById(id), N = S.C.LANDS;
  const canvas = $("view");
  const Native = window.webkit?.messageHandlers?.emberpost; // only inside the iPhone app (ios/)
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
  const fresh = () => ({ v: 1, bank: 0, best: 0, bestScore: 0, day: "", dayBest: 0, stamps: Array(N).fill(0), cards: Array(N).fill(0), top: [], dayTop: [], initials: "", filled: 0, orders: [], flames: [0], flame: 0, outfits: [0], outfit: 0, hats: [0], hat: 0, streak: 0, streakDay: 0, saver: 0, taught: false, winds: 0, receipts: [],
    set: { music: 0.6, sfx: 0.8, pace: 1, markers: true, contrast: false, reduced: matchMedia("(prefers-reduced-motion: reduce)").matches, padsOn: false } });
  const num = (v, lo, hi, d) => (typeof v === "number" && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
  const stored = Native ? await Native.postMessage({ do: "load" }) : null;
  function load() {
    const d = fresh(); let r;
    try { r = JSON.parse(Native ? stored : localStorage.getItem(KEY)); } catch { return d; }
    if (!r || typeof r !== "object") return d;
    for (const k of ["bank", "best", "bestScore", "dayBest", "filled", "winds", "streak", "streakDay", "saver"]) d[k] = Math.floor(num(r[k], 0, 1e9, 0));
    if (typeof r.day === "string") d.day = r.day;
    if (Array.isArray(r.stamps)) d.stamps = d.stamps.map((_, i) => num(r.stamps[i], 0, 2, 0));
    if (Array.isArray(r.cards)) d.cards = d.cards.map((_, i) => Math.floor(num(r.cards[i], 0, 999, 0)));
    for (const [all, one, list] of [["flames", "flame", W.FLAMES], ["outfits", "outfit", W.OUTFITS], ["hats", "hat", W.HATS]]) { if (Array.isArray(r[all])) d[all] = [...new Set([0, ...r[all].filter((i) => list[i])])]; if (d[all].includes(r[one])) d[one] = r[one]; }
    if (typeof r.dayTopOf === "string") d.dayTopOf = r.dayTopOf;
    if (Array.isArray(r.orders)) d.orders = r.orders.filter((o) => o && ORDERS.some((q) => q.k === o.k) && o.n > 0).slice(0, 3).map((o) => ({ k: o.k, n: o.n }));
    const list = (a) => (Array.isArray(a) ? a.filter((e) => e && /^[A-Z]{3}$/.test(e.n) && e.s > 0 && isFinite(e.s)).slice(0, 10).map((e) => ({ n: e.n, s: Math.floor(e.s) })) : []);
    d.top = list(r.top); d.dayTop = list(r.dayTop); if (/^[A-Z]{3}$/.test(r.initials)) d.initials = r.initials;
    d.taught = r.taught === true; if (Array.isArray(r.receipts)) d.receipts = r.receipts.map(String).slice(-50);
    const s = r.set || {};
    d.set.music = num(s.music, 0, 1, 0.6); d.set.sfx = num(s.sfx, 0, 1, 0.8); d.set.pace = [1, 0.85, 0.7].includes(s.pace) ? s.pace : 1;
    for (const k of ["markers", "contrast", "reduced", "padsOn"]) if (typeof s[k] === "boolean") d.set[k] = s[k];
    return d;
  }
  const tell = (m) => { if (Native) Native.postMessage(m).catch(console.error); };
  let save = load(), canSave = true;
  function store() { if (Native) { tell({ do: "save", json: JSON.stringify(save) }); return; } try { localStorage.setItem(KEY, JSON.stringify(save)); canSave = true; } catch { canSave = false; } }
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
  let mode = "title", log = [], path = [], dare = null, passed = false, place = -1, run = null, daily = false, dayNo = 0, prev = null, acc = 0, last = 0, clock = 0, countdown = 0, lessonStep = 0, chain = 0, chainT = 0, back = "title", overAt = 0, touchUser = false;
  const ui = { time: 0, dt: 0, flameId: save.flame, phase: 0, lean: 0, shake: 0, portrait: false };
  const app = { price: {}, owned: [], group: null, busy: false, want: false, ad: false }, has = (id) => app.owned.includes(id);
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
    if (mode === "pause" && !run.over) sendRun(true);
    mode = "title"; daily = false; demoRun(); A.setPlaying(false); $("lesson").hidden = true; $("count").textContent = "";
    const d = save.day === today() && save.dayBest ? ` · Today's route ${save.dayBest} m` : "";
    const row = save.streak > 1 && S.streak(save.streak, save.streakDay, Math.floor(Date.now() / 864e5), save.saver) !== 1 ? ` · ${save.streak} days in a row` : "";
    $("record").textContent = save.best ? `High score ${save.bestScore.toLocaleString()} · best run ${save.best} m${d}${row}` : ""; $("lessonBtn").hidden = !save.taught;
    show("title");
  }
  function begin(opts = {}) {
    A.start(); daily = !!opts.daily; dayNo = Math.floor(Date.now() / 864e5); app.want = false; for (const f of rivals()) Object.assign(f, { d: 0, x: 0, y: 0, v: 0, s: 0, o: false, sd: 0, sx: 0 });
    const tutorial = !!opts.lesson || (!save.taught && !daily && !opts.seed);
    passed = false; log = []; const seed = opts.seed ? opts.seed : daily ? Number(today().replace(/-/g, "")) : 1 + Math.floor(Math.random() * 999998);
    run = S.create(seed, { tutorial }); path = [[run.dist, run.x, run.y]]; snap(); W.clear();
    lessonStep = tutorial ? 1 : 0; acc = 0; chain = 0; ui.shake = 0; ui.flameId = save.flame; mode = "play";
    A.setLand(0); A.setPlaying(true); show(null); $("restartBtn").hidden = !!app.group; toast(racing() ? `Racing ${dare.n}'s ghost` : daily ? "Today's route: Whisperwood" : "Run: Whisperwood"); lessonText();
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
    const dist = Math.floor(run.dist), score = S.score(run), clean = !run.revived, all = S.earned(run) * (has("founder") ? 2 : 1), got = all - (run.banked || 0), notes = []; run.banked = all;
    const stat = { ...run, dist };
    if (!clean) notes.push("You carried on, so this run stays off the high scores.");
    if (clean && dist > save.best) { if (save.best) notes.push("New best distance!"); save.best = dist; }
    const was = save.bestScore; if (clean && score > save.bestScore) save.bestScore = score;
    if (daily && clean) { if (save.day !== today()) { save.day = today(); save.dayBest = 0; } if (dist > save.dayBest) { save.dayBest = dist; notes.push(`Best on today's route: ${dist} m.`); } }
    let bonus = 0; const rankWas = Math.floor(save.filled / 3), rows = [];
    for (const o of save.orders) {
      const done = stat[o.k] >= o.n, pay = 25 + 10 * rankWas; if (done) { bonus += pay; save.filled++; }
      rows.push(orderRow(o, stat[o.k], done ? `Done, +${pay}` : `${Math.min(stat[o.k], o.n)} / ${o.n}`, done));
    }
    save.orders = save.orders.filter((o) => stat[o.k] < o.n); fillOrders();
    if (Math.floor(save.filled / 3) > rankWas) notes.push(`Promoted to ${rankName()}!`);
    const days = daily && !app.group && dist >= 100 ? S.streak(save.streak, save.streakDay, dayNo, save.saver) : 0; // 100 m, so starting and quitting doesn't count
    if (days) {
      if (days > 1 && dayNo === save.streakDay + 2) { save.saver = dayNo - 1; notes.push("Streak saver used: yesterday is forgiven. You get one a week."); }
      save.streak = days; save.streakDay = dayNo; bonus += S.streakPay(days); let won = "", next = null;
      for (const [all, , list] of RACKS) list.forEach((f, i) => { if (!f.days || save[all].includes(i)) return; if (days >= f.days) { save[all].push(i); won += ` You earned the ${f.name}! It's in your wardrobe.`; } else if (!next || f.days < next.days) next = f; });
      notes.push(`Today's route, ${days === 1 ? "day 1" : `${days} days in a row`}: +${S.streakPay(days)} sparks.${won || (next ? ` Reach ${next.days} days for the ${next.name}.` : "")}`);
    }
    save.bank += got + bonus; store();
    if (!canSave) notes.push("This browser is blocking saves, so progress will be lost when you close the page.");
    const why = run.cause && (CAUSE[W.LANDS[run.leg % N].key] || [])[run.cause.type]; $("overTitle").textContent = why ? `Wiped out by ${why}` : "The flame went out";
    if (clean && score > was && was) notes.unshift("New high score!"); if (dare && clean && run.seed === dare.r) notes.unshift(score > dare.s ? `You beat ${dare.n}'s ${dare.s.toLocaleString()}!` : `${(dare.s - score + 1).toLocaleString()} short of beating ${dare.n}.`);
    if (daily && save.dayTopOf !== today()) { save.dayTopOf = today(); save.dayTop = []; }
    place = -1; const b = daily ? save.dayTop : save.top; $("nameForm").hidden = !(clean && score > 0 && (b.length < 10 || score > b[9].s)); $("initials").value = save.initials; showBoard();
    $("oDist").textContent = dist; $("oScore").textContent = score.toLocaleString(); $("oSparks").textContent = got + bonus; $("oNote").textContent = notes.join(" ");
    $("oOrders").replaceChildren(...rows); $("shareBtn").hidden = !clean; $("againBtn").textContent = app.group ? "Back to the group" : "Run again"; sendRun(true); drawApp(); drawGoOn();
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
    const u = new URL(Native ? SITE : location.href.split(/[?#]/)[0]); u.search = new URLSearchParams({ r: run.seed, s: S.score(run), n: save.initials || "ABC" }); if (!run.tutorial) u.hash = `g=${S.packGhost(path)}`; const text = `I scored ${S.score(run).toLocaleString()} on Emberpost. Race my ghost on the same route:`;
    if (Native) { tell({ do: "share", text: `${text} ${u.href}` }); return; }
    try { if (navigator.share && touchUser) await navigator.share({ text, url: u.href }); else { await navigator.clipboard.writeText(`${text} ${u.href}`); $("shareBtn").textContent = "Link copied"; setTimeout(() => { $("shareBtn").textContent = "Challenge a friend"; }, 2000); } } catch { /* cancelled */ }
  };
  function readDare(link) {
    let u; try { u = new URL(link); } catch { return null; }
    const q = u.searchParams, r = Number(q.get("r")), s = Number(q.get("s")), n = String(q.get("n")).toUpperCase(); if (Number.isInteger(r) && r > 0 && r < 1e8 && Number.isInteger(s) && s > 0 && s < 1e9 && /^[A-Z]{3}$/.test(n)) return { r, s, n, g: S.readGhost(u.hash.slice(3)) };
    return null;
  }
  const racing = () => !!(dare && dare.g && run.seed === dare.r && !run.tutorial && !app.group);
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
    fillBoard($("bookBoard"), save.top, -1);
  }

  // --- wardrobe: outfits, hats and flames, all bought with sparks --------------------
  const RACKS = [["outfits", "outfit", W.OUTFITS], ["hats", "hat", W.HATS], ["flames", "flame", W.FLAMES]];
  const dress = () => { ui.flameId = save.flame; W.dress(save.outfit, save.hat); };
  function drawWard() {
    $("bank").textContent = save.bank.toLocaleString();
    for (const [all, one, list] of RACKS) $(all).replaceChildren(...list.map((f, i) => [f, i]).sort(([a], [b]) => (a.price < 0) - (b.price < 0) || a.price - b.price).map(([f, i]) => {
      const b = document.createElement("button"), dot = document.createElement("i"), s = document.createElement("small"), own = f.price < 0 && !f.days ? has("founder") : save[all].includes(i);
      dot.style.background = f.dot || (f.c ? css(f.c) : "linear-gradient(120deg,#4ff0c0,#a77bff,#ff8ac0)"); b.hidden = f.price < 0 && !f.days && !Native;
      s.textContent = own ? (save[one] === i ? "On" : "Use") : f.days ? `${f.days} days in a row` : f.price < 0 ? "Founder pass" : `${f.price.toLocaleString()} sparks`; b.append(dot, f.name, s);
      b.dataset.i = i; b.setAttribute("aria-pressed", String(save[one] === i)); b.disabled = !own && (f.price < 0 || save.bank < f.price);
      b.onclick = () => { if (!own) { save.bank -= f.price; save[all].push(i); } save[one] = i; store(); dress(); A.play("ui"); drawWard(); $(all).querySelector("[aria-pressed=true]").focus({ preventScroll: true }); };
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
    clearTimeout(wipeArmed); wipeArmed = 0; const { set, winds, receipts, bank, flames, outfits, hats } = save; save = fresh(); save.set = set; if (Native) Object.assign(save, { winds, receipts, bank, flames, outfits, hats }); /* may have been paid for */ fillOrders(); store(); dress(); $("wipe").textContent = "Progress erased"; back = "title";
  };

  // --- buttons and input -----------------------------------------------------------
  function setDare(d) { dare = d; if (!d) return; $("dare").hidden = false; $("dare").textContent = `${d.n} scored ${d.s.toLocaleString()} on this route. ${d.g ? "Race their ghost." : "Beat it."}`; $("playBtn").textContent = "Take the challenge"; }
  setDare(readDare(location.href));
  const isToday = () => dare.r === Number(today().replace(/-/g, "")); // a challenge on Today's route counts as playing it
  $("playBtn").onclick = () => begin(dare ? (isToday() ? { daily: true } : { seed: dare.r }) : {}); $("dailyBtn").onclick = () => begin({ daily: true }); $("lessonBtn").onclick = () => begin({ lesson: true });
  $("againBtn").onclick = () => app.group ? openParty() : begin({ daily, seed: dare && !daily ? dare.r : 0 }); $("homeBtn").onclick = $("quitBtn").onclick = toTitle;
  $("pauseBtn").onclick = pause; $("resumeBtn").onclick = resume; $("restartBtn").onclick = () => begin({ daily, seed: dare && !daily ? dare.r : 0, lesson: run.tutorial && run.leg === 0 });
  for (const b of document.querySelectorAll("[data-go]")) b.onclick = () => { A.start(); A.play("ui"); if (b.dataset.go === "ward" && mode === "over") toTitle(); back = b.closest(".screen").id; if (b.dataset.go === "ward") { back = "title"; drawWard(); } if (b.dataset.go === "book") drawBook(); if (b.dataset.go === "store" || b.dataset.go === "party") { note(""); drawApp(); tell({ do: "products" }); } show(b.dataset.go); };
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

  // --- iPhone app: Apple payments and Game Center groups ------------------------------
  // ios/Emberpost/Bridge.swift is the other half. A browser has neither, so none of this shows there.
  const SITE = "https://rsbarold-ham.github.io/emberpost/", PACK = 1000, SHARE = 150, GO_ON = 300;
  const ITEMS = [["party", "Party Pass", "Host private group runs. Friends join free."], ["founder", "Founder", "Gold flame, and double sparks for good."], ["wind", "Second wind", "Carry on once after a wipeout."], ["sparks", "Spark pack", `${PACK.toLocaleString()} sparks for hats, outfits and more.`]];
  const note = (s) => { for (const n of document.querySelectorAll(".note")) n.textContent = s; };
  const rivals = () => app.group ? app.group.players : [];
  function buy(id) { if (app.busy) return; app.busy = true; note(""); drawApp(); tell({ do: "buy", id }); }
  function openParty() { note(""); back = "title"; drawApp(); show("party"); }
  const canGoOn = () => mode === "over" && run.over && !run.revived && !app.group;
  function drawGoOn() { $("goOn").hidden = !canGoOn(); $("sparkBtn").disabled = save.bank < GO_ON; $("sparkBtn").textContent = `Carry on: ${GO_ON} sparks${save.bank < GO_ON ? ` (you have ${save.bank})` : ""}`; $("adBtn").hidden = !app.ad; $("adBtn").disabled = app.busy; }
  function goOn() { store(); app.want = false; run.revived = true; S.revive(run); snap(); acc = 0; W.clear(); resume(); }
  function drawApp() {
    if (!Native) return;
    $("items").replaceChildren(...ITEMS.map(([id, name, what]) => {
      const b = document.createElement("button"), p = document.createElement("span"), s = document.createElement("small"), own = has(id);
      p.textContent = own ? "Yours" : app.price[id] || "Unavailable"; s.textContent = id === "wind" && save.winds ? `${what} You have ${save.winds}.` : what; b.append(name, p, s); b.disabled = own || app.busy || !app.price[id]; b.onclick = () => buy(id); return b;
    }));
    drawGoOn();
    const g = app.group, host = g && g.host, w = $("windBtn");
    w.hidden = !(save.winds || app.price.wind); w.disabled = app.busy; w.textContent = save.winds ? `Use a second wind (${save.winds} left)` : `Second wind · ${app.price.wind}`;
    $("partyText").textContent = !g ? "Everyone runs the same route at the same moment. One person needs the Party Pass; friends they invite join free." : host ? "Start when everyone has arrived." : `Waiting for ${g.hostName} to start.`;
    $("partyList").replaceChildren(...(g ? ["You", ...g.players.map((p) => p.name)] : []).map((n) => Object.assign(document.createElement("li"), { textContent: n })));
    const b = $("partyBtn"); b.hidden = !!g && !host; b.disabled = app.busy || (g ? !g.players.length : !has("party") && !app.price.party); b.textContent = g ? "Start the group run" : has("party") ? "Invite friends" : `Get the Party Pass · ${app.price.party || "unavailable"}`;
    $("lightBtn").hidden = !g || !app.price.light; $("lightBtn").disabled = app.busy; $("lightBtn").textContent = `Share the light: ${SHARE} sparks each · ${app.price.light}`; $("leaveBtn").hidden = !g;
    const rows = g ? [{ name: "You", s: S.score(run), o: run.over, me: true }, ...g.players].sort((a, z) => z.s - a.s) : [];
    $("oGroup").replaceChildren(...rows.map((p) => Object.assign(document.createElement("li"), { textContent: `${p.name} · ${Math.floor(p.s).toLocaleString()}${p.o ? "" : " (still running)"}`, className: p.me ? "me" : "" })));
  }
  const send = (m, sure) => tell({ do: "send", m, sure });
  function sendRun(o) { if (app.group) send({ t: "at", d: run.dist, x: run.x, y: run.y, v: o ? 0 : run.speed, s: S.score(run), o }, o); }
  let sendT = 0;
  function moveRivals(dt, v) { // other phones report five times a second; glide between reports
    if (!app.group || mode === "title" || mode === "over") return [];
    if (mode === "play" && (sendT += dt) > 0.2) { sendT = 0; sendRun(false); }
    text("rivals", rivals().map((f) => `${f.name} ${f.o ? "out" : `${Math.floor(f.d)} m`}`).join("\n"));
    return rivals().filter((f) => !f.o && f.d).map((f) => { f.d += f.v * dt; const q = Math.min(1, dt * 8); f.sd += Math.abs(f.d - f.sd) > 20 ? f.d - f.sd : (f.d - f.sd) * q; f.sx += (f.x - f.sx) * q; return { x: f.sx, y: f.y, dz: f.sd - v.dist }; });
  }
  function moveGhost(a) { // a friend's run from their challenge link, beside yours at the same moment
    if (!racing() || mode === "title" || mode === "over") { if (!app.group) text("rivals", ""); return []; }
    const { every, at } = dare.g, t = Math.max(0, run.tick - 1 + a) / every, i = Math.floor(t), p = at[i], q = at[i + 1], end = Math.floor(at[at.length - 1][0]);
    if (!q) { text("rivals", `${dare.n} stopped at ${end} m`); if (!passed && run.dist > end) { passed = true; toast(`You passed ${dare.n}!`); A.play("beacon"); } return []; }
    const [d, x, y] = p.map((n, j) => n + (q[j] - n) * (t - i)); text("rivals", `${dare.n} ${Math.floor(d)} m`);
    return [{ x, y, dz: d - (prev.dist + (run.dist - prev.dist) * a) }];
  }
  function startGroup(seed) { begin({ seed }); }
  function heard(from, m) { // from another phone: check everything
    const g = app.group, f = g && g.players.find((p) => p.id === from); if (!f || !m) return;
    if (m.t === "go" && from === g.hostId && Number.isInteger(m.seed) && m.seed > 0 && m.seed < 1e8) startGroup(m.seed);
    else if (m.t === "at") { for (const k of ["d", "x", "y", "v", "s"]) f[k] = num(m[k], k === "x" ? -20 : 0, 1e8, 0); f.v = Math.min(f.v, 60); f.o = m.o === true; if (mode === "over") drawApp(); }
    else if (m.t === "light") { save.bank += SHARE; store(); toast(`${f.name} shared ${SHARE} sparks`); }
  }
  window.EmberpostApp = { on(e) {
    if (e.t === "items") app.price = e.price;
    else if (e.t === "owned") { app.owned = e.ids; const F = W.FLAMES.findIndex((f) => f.price < 0); if (has("founder")) save.flames = [...new Set([...save.flames, F])]; else { save.flames = save.flames.filter((i) => i !== F); if (save.flame === F) save.flame = ui.flameId = 0; } store(); }
    else if (e.t === "grant") { // the phone saves what this returns before telling Apple it was delivered, so nothing paid for is lost or given twice
      if (!save.receipts.includes(e.tid)) {
        save.receipts = [...save.receipts, e.tid].slice(-50);
        if (e.id === "wind") save.winds++; else if (e.id === "sparks") save.bank += PACK; else if (e.id === "light") { save.bank += SHARE; send({ t: "light" }, true); } else return null;
      }
      const json = JSON.stringify(save); if (e.id === "wind" && app.want && canGoOn()) { save.winds--; goOn(); return JSON.stringify(save); }
      drawApp(); return json;
    }
    else if (e.t === "bought") { app.busy = false; if (e.note) app.want = false; note(e.note || ""); }
    else if (e.t === "group") {
      const was = app.group; app.group = e.host === undefined ? null : { ...e, players: e.players.map((p) => ({ d: 0, x: 0, y: 0, v: 0, s: 0, o: false, sd: 0, sx: 0, ...(was && was.players.find((q) => q.id === p.id)), ...p })) };
      if (!app.group) text("rivals", ""); if (app.group && !was && mode !== "play") { if (mode !== "title") toTitle(); openParty(); } if (e.note) { note(e.note); toast(e.note); }
    }
    else if (e.t === "adReady") app.ad = e.on === true;
    else if (e.t === "ad") { app.busy = false; if (e.earned) { if (canGoOn()) goOn(); else { save.winds++; store(); } } else toast("No reward: the ad didn't finish"); }
    else if (e.t === "msg") return heard(e.from, e.m);
    drawApp();
  } };
  $("sparkBtn").onclick = () => { if (save.bank < GO_ON || !canGoOn()) return; save.bank -= GO_ON; A.play("beacon"); goOn(); };
  if (Native) {
    $("raceForm").onsubmit = (e) => { e.preventDefault(); const d = readDare((($("raceLink").value.match(/https?:\S+/)) || [""])[0]); if (!d) { note("That isn't an Emberpost challenge link."); return; } $("raceLink").value = ""; setDare(d); toTitle(); };
    $("adBtn").onclick = () => { if (app.busy || !canGoOn()) return; app.busy = true; drawApp(); tell({ do: "ad" }); };
    for (const el of document.querySelectorAll("[data-app]")) el.hidden = false;
    $("windBtn").onclick = () => { if (save.winds) { save.winds--; goOn(); } else { app.want = true; buy("wind"); } };
    $("partyBtn").onclick = () => { if (!app.group) { if (has("party")) tell({ do: "invite" }); else buy("party"); return; } const seed = 1 + Math.floor(Math.random() * 999998); send({ t: "go", seed }, true); startGroup(seed); };
    $("lightBtn").onclick = () => buy("light"); $("leaveBtn").onclick = () => tell({ do: "leave" });
    $("restoreBtn").onclick = () => { app.busy = true; drawApp(); tell({ do: "restore" }); }; $("privacyBtn").onclick = () => tell({ do: "privacy" });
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
    if (mode === "play") ts = app.group ? 1 : save.set.pace; else if (!$("title").hidden || mode === "title") ts = 0.75;
    if (ts) {
      acc += dt * ts;
      while (acc >= S.C.TICK) {
        if (mode === "play") steer(); // before the lesson checks, which may hold time still
        const ls = mode === "play" ? lessonScale() : 1;
        if (ls === 0) { acc = 0; break; }
        if (ls < 1) { if (acc < S.C.TICK / ls) break; acc -= S.C.TICK / ls; } else acc -= S.C.TICK;
        snap(); if (mode === "title") demoStep(); else { S.step(run); if (run.tick % S.GHOST === 0) path.push([run.dist, run.x, run.y]); }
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
    ui.friends = [...moveRivals(dt, v), ...moveGhost(a)]; ui.rel = 1; ui.shot = $("ward").hidden ? null : ui.portrait ? { p: [2.4, 1.5, 5.2], l: [0, -0.3, 0], f: 50 } : { p: [1.8, 1.4, 3.8], l: [1.0, 0.95, 0], f: 46 };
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
  dress(); toTitle(); tell({ do: "ready" }); requestAnimationFrame(frame);
}
