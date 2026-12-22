// All music, ambience and effects are synthesised here; there are no audio files.
(function () {
  "use strict";
  // root (Hz), scale steps, tempo, lead wave, wind filter (Hz), lead octave
  const SONGS = [
    { root: 110.0, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 116, wave: "triangle", wind: 420, chords: [0, 5, 3, 4] },
    { root: 103.8, scale: [0, 2, 3, 5, 7, 8, 10], bpm: 122, wave: "square", wind: 260, chords: [0, 5, 2, 6] },
    { root: 123.5, scale: [0, 2, 4, 5, 7, 9, 11], bpm: 126, wave: "triangle", wind: 900, chords: [0, 3, 4, 3] },
    { root: 130.8, scale: [0, 2, 4, 6, 7, 9, 11], bpm: 132, wave: "sine", wind: 1500, chords: [0, 1, 5, 4] },
    { root: 87.3, scale: [0, 2, 3, 5, 7, 8, 10], bpm: 108, wave: "sine", wind: 1100, chords: [0, 2, 5, 4] },
    { root: 92.5, scale: [0, 2, 4, 5, 7, 9, 10], bpm: 104, wave: "triangle", wind: 1900, chords: [0, 6, 3, 0] },
    { root: 116.5, scale: [0, 3, 5, 6, 7, 10, 12], bpm: 118, wave: "sawtooth", wind: 600, chords: [0, 2, 0, 4] },
    { root: 98.0, scale: [0, 1, 4, 5, 7, 8, 10], bpm: 120, wave: "square", wind: 700, chords: [0, 1, 0, 6] },
    { root: 82.4, scale: [0, 1, 3, 5, 6, 8, 10], bpm: 134, wave: "sawtooth", wind: 180, chords: [0, 0, 1, 4] },
  ];
  let ac = null, master, music, sfx, wind, windF, noise, step = 0, nextT = 0, land = 0, playing = false, seq = [], timer = 0;
  const vol = { music: 0.6, sfx: 0.8 };

  function start() {
    if (ac) { if (ac.state !== "running") ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC();
    master = ac.createDynamicsCompressor(); master.connect(ac.destination);
    music = ac.createGain(); sfx = ac.createGain(); music.connect(master); sfx.connect(master);
    const buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noise = buf;
    const w = ac.createBufferSource(); w.buffer = buf; w.loop = true; windF = ac.createBiquadFilter(); windF.type = "bandpass"; windF.Q.value = 0.8;
    wind = ac.createGain(); wind.gain.value = 0; w.connect(windF).connect(wind).connect(music); w.start();
    setVolumes(vol.music, vol.sfx); setLand(land);
    timer = setInterval(schedule, 40);
  }
  function setVolumes(m, s) {
    vol.music = m; vol.sfx = s; if (!ac) return;
    music.gain.setTargetAtTime(m * m * 0.6, ac.currentTime, 0.05); sfx.gain.setTargetAtTime(s * s * 0.9, ac.currentTime, 0.02);
  }
  function setLand(i) {
    land = i; seq = Array.from({ length: 16 }, (_, k) => (k % 4 === 0 || Math.random() < 0.42 ? Math.floor(Math.random() * 5) : -1));
    if (ac) windF.frequency.setTargetAtTime(SONGS[i].wind, ac.currentTime, 0.8);
  }
  function tone(out, type, f, t, len, g, f2) {
    const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o.connect(a).connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  function hiss(out, t, len, g, freq, type = "highpass") {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = noise; f.type = type; f.frequency.value = freq;
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0008, t + len);
    s.connect(f).connect(a).connect(out); s.start(t, Math.random() * 0.5, len + 0.02);
  }
  function note(song, deg, oct) { const n = song.scale.length; return song.root * Math.pow(2, oct + Math.floor(deg / n) + song.scale[((deg % n) + n) % n] / 12); }
  function schedule() {
    if (!playing || ac.state !== "running") return;
    if (nextT < ac.currentTime) nextT = ac.currentTime + 0.05;
    while (nextT < ac.currentTime + 0.16) {
      const s = SONGS[land], k = step % 16, chord = s.chords[Math.floor(step / 16) % 4], len = 60 / s.bpm / 4;
      if (k % 4 === 0) tone(music, "sine", 120, nextT, 0.16, 0.5, 42);
      if (k % 8 === 4) hiss(music, nextT, 0.13, 0.13, 1800, "bandpass");
      if (k % 2 === 0) hiss(music, nextT, 0.04, k % 4 === 2 ? 0.09 : 0.04, 7000);
      if (k % 4 === 0 || k === 6 || k === 14) tone(music, "triangle", note(s, chord, 0), nextT, len * 1.8, 0.34);
      if (seq[k] >= 0) tone(music, s.wave, note(s, chord + seq[k] * 2, 2), nextT, len * 2.4, s.wave === "square" || s.wave === "sawtooth" ? 0.05 : 0.13);
      if (k === 0) for (const d of [0, 2, 4]) tone(music, "triangle", note(s, chord + d, 1), nextT, len * 15, 0.055);
      step++; nextT += len;
    }
  }
  const FX = {
    jump: (t) => tone(sfx, "sine", 260, t, 0.2, 0.22, 560),
    land: (t) => tone(sfx, "sine", 130, t, 0.08, 0.25, 60),
    ramp: (t) => tone(sfx, "sine", 200, t, 0.45, 0.24, 700),
    trick: (t) => [0, 7, 12].forEach((n, i) => tone(sfx, "triangle", 520 * Math.pow(2, n / 12), t + i * 0.06, 0.25, 0.18)),
    glass: (t) => { hiss(sfx, t, 0.35, 0.35, 5000); [2100, 2700, 3300].forEach((f, i) => tone(sfx, "sine", f, t + i * 0.03, 0.2, 0.08)); },
    duck: (t) => hiss(sfx, t, 0.35, 0.2, 700, "bandpass"),
    spark: (t, n) => tone(sfx, "triangle", 660 * Math.pow(2, [0, 2, 4, 7, 9, 12][Math.min(5, n)] / 12), t, 0.13, 0.17),
    shave: (t) => { tone(sfx, "sine", 880, t, 0.12, 0.18); tone(sfx, "sine", 1320, t + 0.07, 0.18, 0.18); },
    hit: (t) => { hiss(sfx, t, 0.3, 0.55, 300, "lowpass"); tone(sfx, "sawtooth", 180, t, 0.3, 0.22, 50); },
    smash: (t) => { hiss(sfx, t, 0.22, 0.4, 900, "bandpass"); tone(sfx, "square", 330, t, 0.12, 0.08, 660); },
    pick: (t) => [0, 4, 7, 12, 16].forEach((n, i) => tone(sfx, "triangle", 440 * Math.pow(2, n / 12), t + i * 0.05, 0.3, 0.17)),
    beacon: (t) => [0, 7, 12, 16, 19, 24].forEach((n, i) => tone(sfx, "triangle", 330 * Math.pow(2, n / 12), t + i * 0.08, 0.7, 0.2)),
    over: (t) => [12, 8, 5, 0].forEach((n, i) => tone(sfx, "triangle", 220 * Math.pow(2, n / 12), t + i * 0.17, 0.5, 0.2)),
    ui: (t) => tone(sfx, "sine", 520, t, 0.07, 0.12),
  };
  window.Sound = {
    start, setVolumes, setLand,
    play(name, n) { if (ac && ac.state === "running") FX[name](ac.currentTime, n || 0); },
    setPlaying(p) { playing = p; if (ac) wind.gain.setTargetAtTime(p ? 0.16 : 0.05, ac.currentTime, 0.4); },
    suspend() { if (ac) ac.suspend().catch(() => {}); }, resume() { if (ac) ac.resume().catch(() => {}); },
  };
})();
