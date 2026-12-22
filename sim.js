// Emberpost rules. Pure and deterministic: same seed + same inputs = same run.
// Only + - * / and floor are used so the Luau port (roblox/src/shared/Sim.luau) gives identical results.
(function (root) {
  "use strict";
  const C = {
    TICK: 1 / 60, LEG: 420, LANDS: 9, HALF: 7.5, LAT: 9,
    AIR: 37, JUMP_H: 1.9, RAMP_AIR: 66, RAMP_H: 3.6, DUCK: 36, BUFFER: 9, FALL: 16,
    INV: 72, FLARE: 240, MAGNET: 420, DOUBLE: 540, PARCEL: 15, HIT: 12, LIVES: 3, MULT: 8, SPARK: 1.1, BODY: 0.26, DEPTH: 0.6, POST: 0.2, CLEAR_Y: 0.75, SPIN: 26,
  };
  const LOW = 1, HIGH = 2, RAMP = 3, TALL = 4, MOVER = 5, VENT = 6;
  // Pickups: smash through things, mend a lantern pane (life), draw sparks in, double sparks, a sack of sparks, a souvenir.
  const FLARE = 1, GLASS = 2, MAGNET = 3, DOUBLE = 4, PARCEL = 5, CARD = 6;
  // Inputs: 0..20 set steering (10 = straight, 0 = hard left, 20 = hard right), then the two moves.
  const JUMP = 30, DUCK = 31;
  const M = 2147483647;

  function rng(seed, leg) {
    let s = ((seed % 1000000 + 1) * 48271 + (leg + 1) * 69621) % M;
    const next = () => (s = (s * 48271) % M) / M;
    next(); next(); next();
    return next;
  }

  // pace: speed multiplier. grip: how fast steering bites (m/s per s). low/high/ramp: chance that the
  // clear line needs a jump, a duck, or runs over a ramp. alt: chance a tall hazard is the special kind.
  const LANDS = [
    { pace: 1, grip: 64, low: 0.24, high: 0.18, ramp: 0.05, alt: 0.25, special: MOVER, extra: 0 },       // forest trail
    { pace: 1, grip: 64, low: 0.28, high: 0.14, ramp: 0.06, alt: 0.6, special: MOVER, extra: 0, busy: 1.3 }, // city
    { pace: 1.05, grip: 50, low: 0.2, high: 0.1, ramp: 0.14, alt: 0.4, special: MOVER, extra: 0.08 },    // surf
    { pace: 1.2, grip: 48, low: 0.22, high: 0.1, ramp: 0.18, alt: 0.2, special: MOVER, extra: 0.04 },   // snowboarding
    { pace: 1.05, grip: 44, low: 0.18, high: 0.16, ramp: 0.12, alt: 0.25, special: MOVER, extra: 0.14 }, // tundra sled
    { pace: 0.72, grip: 60, low: 0.32, high: 0.2, ramp: 0, alt: 0.5, special: MOVER, extra: 0 },         // mountaineering
    { pace: 0.95, grip: 44, low: 0.16, high: 0.24, ramp: 0.1, alt: 0.35, special: MOVER, extra: 0.12 },  // canyon river
    { pace: 1.1, grip: 50, low: 0.2, high: 0.12, ramp: 0.18, alt: 0.45, special: MOVER, extra: 0.04 },   // dunes
    { pace: 1, grip: 62, low: 0.26, high: 0.16, ramp: 0.06, alt: 0.6, special: VENT, extra: 0 },         // volcano
  ];
  const speedAt = (d, leg) => (11.5 + (17 * d) / (d + 3400)) * LANDS[leg % C.LANDS].pace;

  // things: {z, x, type, r}  r = radius for tall things, half-width for bars and ramps.
  // Movers also have `from`, where they start; they have always settled at x before you arrive.
  function genLeg(seed, leg, tutorial) {
    const r = rng(seed, leg), land = LANDS[leg % C.LANDS];
    const start = leg * C.LEG, end = start + C.LEG;
    const things = [], sparks = [], picks = [], line = [];
    let z = start + 48, px = 0;
    line.push({ z: start, x: 0 });
    if (tutorial && leg === 0) {
      things.push({ z: 60, x: 0, type: TALL, r: 1.5 }, { z: 105, x: 0, type: LOW, r: C.HALF }, { z: 150, x: 0, type: HIGH, r: C.HALF });
      line.push({ z: 45, x: 3 }, { z: 75, x: 3 }, { z: 150, x: 0 });
      for (let i = 0; i < 6; i++) sparks.push({ z: 166 + i * 3, x: 0, y: 0.8 });
      z = 205;
    }
    line.push({ z: z - 1, x: 0 });
    const crowd = Math.min(8, 1.7 + 0.3 * leg) + (land.busy || 0);
    // Two pickups a leg, one in each half.
    const spots = [start + 70 + r() * 110, start + 215 + r() * 110], kinds = [r(), r()];
    let nextPick = tutorial && leg === 0 ? 1 : 0, prevZ = z - 1, prevX = 0;
    while (z < end - 34) {
      const secs = Math.max(0.72, 1.6 - 0.05 * leg) + land.extra;
      const gap = speedAt(z, leg) * secs * (0.92 + r() * 0.35);
      const roll = r(), wide = r(), width = r();
      let ahead = gap, kind = 0;
      if (roll < land.low) kind = LOW;
      else if (roll < land.low + land.high) kind = HIGH;
      else if (roll < land.low + land.high + land.ramp) kind = RAMP;
      if (kind === RAMP) { things.push({ z, x: px, type: RAMP, r: 1.9 }); ahead = gap + speedAt(z, leg) * 0.75; }
      else if (kind) things.push({ z, x: wide < 0.12 ? 0 : px, type: kind, r: wide < 0.12 ? C.HALF : 1.8 + width * 1.6 });
      line.push({ z, x: px });
      // Tall things stand anywhere that leaves the clear line open.
      const n = Math.floor(crowd * (0.7 + r() * 0.6));
      for (let i = 0; i < n; i++) {
        const tx = (r() * 2 - 1) * (C.HALF + 1), rad = 0.65 + r() * 0.65, tz = z - r() * gap * 0.35, special = r() < land.alt, side = r();
        const lx = prevX + ((px - prevX) * (tz - prevZ)) / (z - prevZ), d = tx - lx;
        if (tz < start + 44 || (d < 0 ? -d : d) < rad + 1.45) continue;
        if (kind && (tx - px < 0 ? px - tx : tx - px) < 4.6 + rad) continue;
        const t = { z: tz, x: tx, type: special ? land.special : TALL, r: rad };
        if (t.type === MOVER) t.from = tx + (side < 0.5 ? -4.5 : 4.5);
        things.push(t);
      }
      const reach = Math.min(4.6, secs * 3.4), nx = Math.max(-C.HALF + 1.2, Math.min(C.HALF - 1.2, px + (r() * 2 - 1) * reach));
      const at = (f, y) => ({ z: z + ahead * f, x: px + (nx - px) * f, y });
      if (kind === RAMP) for (let i = 0; i < 5; i++) { const u = 0.15 + i * 0.17; sparks.push({ z: z + speedAt(z, leg) * 1.1 * u, x: px + (nx - px) * ((speedAt(z, leg) * 1.1 * u) / ahead), y: 0.8 + 4 * C.RAMP_H * u * (1 - u) }); }
      else if (nextPick < 2 && z > spots[nextPick]) {
        const k = kinds[nextPick++], o = at(0.45, 0.9);
        o.kind = k < 0.2 ? FLARE : k < 0.38 ? GLASS : k < 0.55 ? MAGNET : k < 0.7 ? DOUBLE : k < 0.86 ? PARCEL : CARD;
        picks.push(o);
      }
      else {
        if (kind === LOW) sparks.push({ z, x: px, y: 2.4 });
        if (r() < 0.92) for (let i = 0; i < 5; i++) sparks.push(at(0.24 + i * 0.12, 0.8));
      }
      prevZ = z; prevX = px; px = nx; z += ahead;
    }
    line.push({ z: end, x: px });
    things.sort((a, b) => a.z - b.z || a.x - b.x);
    return { leg, start, end, things, sparks, picks, line };
  }

  function create(seed, opts) {
    const tutorial = !!(opts && opts.tutorial);
    return {
      seed, tutorial, tick: 0, dist: 0, speed: speedAt(0, 0), x: 0, vx: 0, steer: 0, y: 0,
      air: 0, airLen: C.AIR, airH: C.JUMP_H, falling: false, spin: 0, duck: 0, buffer: 0, bufferAct: 0,
      flame: 100, inv: 0, flare: 0, lives: C.LIVES, mult: 1, points: 0, cause: null, magnet: 0, double: 0, slow: 0, leg: 0, legHits: 0,
      sparks: 0, shaves: 0, tricks: 0, hits: 0, beacons: 0, golds: 0, jumps: 0, ducks: 0,
      picked: 0, cards: [], over: false, events: [], layout: genLeg(seed, 0, tutorial), ti: 0, si: 0, fi: 0,
    };
  }

  function act(s, a) {
    if (s.over) return;
    if (a <= 20) s.steer = (a - 10) / 10;
    else if (a === JUMP) {
      if (s.air > 0 || s.falling) { s.buffer = C.BUFFER; s.bufferAct = JUMP; return; }
      s.duck = 0; s.air = 1; s.airLen = C.AIR; s.airH = C.JUMP_H; s.spin = 0; s.jumps++;
      s.events.push({ t: "jump" });
    } else if (a === DUCK) {
      if (s.air > 0) { s.falling = true; s.air = 0; s.buffer = 30; s.bufferAct = DUCK; return; }
      if (s.falling) return;
      if (s.duck === 0) { s.ducks++; s.events.push({ t: "duck" }); }
      s.duck = C.DUCK;
    }
  }

  const bump = (s) => { if (s.mult < C.MULT) s.mult++; };

  function land(s) {
    if (s.spin >= C.SPIN) { s.tricks++; bump(s); s.points += 60 * s.mult; s.flame = Math.min(100, s.flame + 6); s.events.push({ t: "trick" }); }
    s.y = 0; s.air = 0; s.falling = false; s.spin = 0;
    s.events.push({ t: "land" });
    if (s.buffer > 0) { const a = s.bufferAct; s.buffer = 0; act(s, a); }
  }

  const abs = (v) => (v < 0 ? -v : v);

  function step(s) {
    if (s.over) return;
    s.tick++;
    const ground = LANDS[s.leg % C.LANDS];
    s.speed = speedAt(s.dist, s.leg) * (1 - (0.45 * s.slow) / 60);
    s.dist += s.speed * C.TICK;
    s.points += s.speed * C.TICK * s.mult;

    const flying = s.air > 0 || s.falling, want = s.steer * C.LAT, bite = ground.grip * (flying ? 0.55 : 1) * C.TICK;
    // Steering help: slide off anything you would only clip, unless you are steering into it.
    let help = 0;
    for (let i = s.ti; i < s.layout.things.length; i++) {
      const o = s.layout.things[i], dz = o.z - s.dist;
      if (dz > s.speed * 0.5) break;
      const d = s.x - o.x, edge = o.r + C.BODY + 0.3;
      if (o.type < TALL || o.hit || dz < 0 || d >= edge || -d >= edge || (d < 0 ? -d : d) < o.r * 0.3) continue;
      if (d < 0 ? s.steer <= 0 : s.steer >= 0) help = d < 0 ? -3.2 : 3.2;
      break;
    }
    if (s.vx < want) s.vx = Math.min(want, s.vx + bite); else if (s.vx > want) s.vx = Math.max(want, s.vx - bite);
    s.x += (s.vx + help) * C.TICK;
    if (s.x > C.HALF) { s.x = C.HALF; s.vx = 0; } else if (s.x < -C.HALF) { s.x = -C.HALF; s.vx = 0; }

    if (s.buffer > 0) s.buffer--;
    if (s.air > 0) {
      s.air++;
      if (s.airH > C.JUMP_H && abs(s.steer) >= 0.8) s.spin++;
      const u = s.air / s.airLen;
      if (u >= 1) land(s); else s.y = 4 * s.airH * u * (1 - u);
    } else if (s.falling) {
      s.y -= C.FALL * C.TICK;
      if (s.y <= 0) land(s);
    }
    if (s.duck > 0) s.duck--;
    if (s.inv > 0) s.inv--;
    if (s.slow > 0) s.slow--;
    if (s.flare > 0) s.flare--;
    if (s.magnet > 0) s.magnet--;
    if (s.double > 0) s.double--;

    const lesson = s.tutorial && s.leg === 0;
    s.flame -= Math.min(5, 2.1 + 0.22 * s.leg) * (lesson ? 0.4 : 1) * C.TICK;

    const L = s.layout;
    for (let i = s.ti; i < L.things.length; i++) {
      const o = L.things[i], dz = s.dist - o.z, dx = abs(s.x - o.x);
      if (dz < -2) break;
      if (o.hit) continue;
      let touch = false;
      if (o.type >= TALL) {
        const reach = o.r + C.BODY;
        touch = dz * dz + dx * dx < reach * reach;
        if (dz > 0 && !o.near && dx < o.r + 0.95) { o.near = true; if (!touch && s.flare === 0) o.close = true; }
        if (o.close && dz > o.r + 0.5) { o.close = false; s.shaves++; bump(s); s.points += 25 * s.mult; s.flame = Math.min(100, s.flame + 2); s.events.push({ t: "shave" }); }
      } else if (o.type === HIGH && abs(dz) < C.DEPTH && abs(dx - o.r) < C.POST + C.BODY) touch = true; // ducking doesn't get you through the posts
      else if (abs(dz) < C.DEPTH && dx < o.r + (o.type === RAMP ? 0.1 : 0.15)) {
        if (o.type === LOW) touch = s.y < C.CLEAR_Y;
        else if (o.type === HIGH) touch = s.duck === 0;
        else if (s.air === 0 && !s.falling) {
          o.hit = true; s.duck = 0; s.air = 1; s.airLen = C.RAMP_AIR; s.airH = C.RAMP_H; s.spin = 0;
          s.events.push({ t: "ramp" }); continue;
        }
      }
      if (!touch) continue;
      if (s.flare > 0) { o.hit = true; o.smashed = true; s.events.push({ t: "smash", o }); continue; }
      if (s.inv > 0) { o.hit = true; o.close = false; continue; } // free of charge just after a crash, but still knocked aside
      o.hit = true; o.close = false;
      s.flame -= C.HIT; s.inv = C.INV; s.slow = 60; s.hits++; s.legHits++; s.mult = 1;
      if (!lesson) s.lives--; // nobody dies in the lesson
      s.events.push({ t: "hit", o });
      if (s.lives <= 0) { s.over = true; s.cause = o; s.events.push({ t: "over" }); return; }
    }
    while (s.ti < L.things.length && s.dist > L.things[s.ti].z + 3) s.ti++;

    const pull = s.flare > 0 || s.magnet > 0;
    const grab = (o) => abs(s.x - o.x) < 1.35 && abs(o.y - (s.y + 0.8)) < 1.3;
    while (s.si < L.sparks.length && s.dist >= L.sparks[s.si].z) {
      const o = L.sparks[s.si++];
      if (pull || grab(o)) { o.got = true; s.sparks += s.double > 0 ? 2 : 1; s.points += 5 * s.mult; s.flame = Math.min(100, s.flame + C.SPARK); s.events.push({ t: "spark", o }); }
    }
    while (s.fi < L.picks.length && s.dist >= L.picks[s.fi].z) {
      const o = L.picks[s.fi++], k = o.kind;
      if (!grab(o)) continue;
      o.got = true; s.picked++;
      if (k === FLARE) s.flare = C.FLARE;
      else if (k === GLASS) s.lives = Math.min(C.LIVES + 1, s.lives + 1);
      else if (k === MAGNET) s.magnet = C.MAGNET;
      else if (k === DOUBLE) s.double = C.DOUBLE;
      else if (k === PARCEL) { s.sparks += C.PARCEL; s.flame = Math.min(100, s.flame + 12); }
      else s.cards.push(s.leg % C.LANDS);
      s.events.push({ t: "pick", kind: k });
    }

    if (s.dist >= L.end) {
      const gold = s.legHits === 0;
      s.beacons++; if (gold) { s.golds++; bump(s); if (s.lives < C.LIVES && s.leg % 2 === 1) s.lives++; }
      s.points += 200 * s.mult;
      s.events.push({ t: "beacon", leg: s.leg, gold });
      s.flame = 100; s.leg++; s.legHits = 0;
      s.layout = genLeg(s.seed, s.leg, s.tutorial); s.ti = s.si = s.fi = 0;
    } else if (s.flame <= 0) {
      s.flame = 0; s.over = true;
      s.events.push({ t: "over" });
    }
  }

  const score = (s) => Math.floor(s.points);
  const earned = (s) => s.sparks + 10 * s.beacons;

  // Second wind: carry on where the run ended, briefly untouchable.
  const revive = (s) => { s.over = false; s.cause = null; s.lives = 1; s.flame = 70; s.inv = C.INV * 2; };

  // Follows the clear line; drives the title screen and the tests. Returns the inputs for this tick.
  function pilot(s) {
    const out = [], L = s.layout, z = s.dist + s.speed * 0.3;
    let i = 1; while (i < L.line.length - 1 && L.line[i].z < z) i++;
    const a = L.line[i - 1], b = L.line[i], f = Math.max(0, Math.min(1, (z - a.z) / (b.z - a.z)));
    const tx = a.x + (b.x - a.x) * f, want = Math.max(-10, Math.min(10, Math.floor((tx - s.x) * 3.2 * 10 / C.LAT - s.vx * 0.15 + 0.5)));
    if (want / 10 !== s.steer) out.push(want + 10);
    for (let k = s.ti; k < L.things.length; k++) {
      const o = L.things[k], t = (o.z - s.dist) / s.speed;
      if (t > 0.35) break;
      if (o.hit || t < 0 || abs(s.x + s.vx * t - o.x) > o.r + 0.5) continue;
      if (o.type === LOW && s.air === 0 && !s.falling && t < 0.3) out.push(JUMP);
      if (o.type === HIGH && s.air === 0 && !s.falling && s.duck / 60 < t + 0.08 && t < 0.3) out.push(DUCK);
    }
    return out;
  }

  // Days in a row on Today's route after playing on `day` (a day number), or 0 if that day is already counted.
  // One missed day a week is forgiven: `saver` is the last missed day that was.
  const streak = (was, last, day, saver = 0) => (day <= last ? 0 : day === last + 1 || (day === last + 2 && was > 0 && last + 1 - saver >= 7) ? was + 1 : 1), streakPay = (n) => 25 * Math.min(n, 7);

  // A ghost is a run's path as text, short enough for a link: how many samples were skipped, then distance, side and height each time.
  const GHOST = 20, ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", MOST = 400;
  const packGhost = (path) => {
    const k = Math.min(63, Math.max(1, Math.ceil(path.length / MOST))), unit = 0.25 * k, put = (n) => ABC[Math.max(0, Math.min(63, Math.round(n)))]; let out = ABC[k], d = 0;
    for (let i = 0; i < path.length && i < MOST * k; i += k) { const [dist, x, y] = path[i], n = Math.max(0, Math.min(63, Math.round((dist - d) / unit))); d += n * unit; out += ABC[n] + put(((x + C.HALF) / (2 * C.HALF)) * 63) + put(y * 10); }
    return out;
  };
  const readGhost = (text) => { // from a link, so anything odd is refused
    if (typeof text !== "string" || !/^[\w-]+$/.test(text) || text.length % 3 !== 1 || text.length < 7 || text.length > 1 + 3 * MOST || text[0] === "A") return null;
    const v = [...text].map((c) => ABC.indexOf(c)), k = v[0], at = []; let d = 0;
    for (let i = 1; i < v.length; i += 3) { d += v[i] * 0.25 * k; at.push([d, (v[i + 1] / 63) * 2 * C.HALF - C.HALF, v[i + 2] / 10]); }
    return { every: GHOST * k, at };
  };

  root.Sim = { C, LANDS, LOW, HIGH, RAMP, TALL, MOVER, VENT, FLARE, GLASS, MAGNET, DOUBLE, PARCEL, CARD, JUMP, DUCK, genLeg, create, act, step, revive, score, earned, speedAt, pilot, streak, streakPay, GHOST, packGhost, readGhost };
})(typeof globalThis !== "undefined" ? globalThis : this);
