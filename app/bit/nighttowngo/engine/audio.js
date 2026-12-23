// The sound of the four events, all synthesized on one AudioContext: no files, one switch.
// The groundwork - when a context may be built on an iPhone, the limiter, starting every
// note from silence - is HYPER PROP's.
export function createNightAudio() {
  let ctx = null, master = null, sfx = null, music = null, delay = null, noiseBuf = null;
  let enabled = false, track = null, layer = 0, timer = null, nextStep = 0, step = 0;
  let hum = null, wind = null, rail = null, fizz = null;
  // asleep while the game is paused or hidden: a stray touch must not bring the sound back
  let held = false;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // overall loudness, measured: play peaks land around 0.7-0.9 through the limiter
  const LEVEL = 2.2;

  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain(); master.gain.value = enabled ? LEVEL : 0;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -4; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.15;
    master.connect(lim).connect(ctx.destination);
    // effects sat on top of the loops on a phone; 0.7 is about 3dB under where they were
    sfx = ctx.createGain(); sfx.gain.value = 0.7; sfx.connect(master);
    // raised from 0.4 after the first listen on a phone: the loops sat too far under the effects
    music = ctx.createGain(); music.gain.value = 0.6; music.connect(master);
    // a little room on the chimes and the lead, nothing more
    delay = ctx.createDelay(0.5); delay.delayTime.value = 0.18;
    const fb = ctx.createGain(); fb.gain.value = 0.25; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000;
    delay.connect(fb).connect(lp).connect(delay); delay.connect(master);
    // a silent note that never stops, so the browser never idles the context between presses
    const keep = ctx.createOscillator(), kg = ctx.createGain(); kg.gain.value = 0.00001; keep.frequency.value = 30;
    keep.connect(kg).connect(ctx.destination); keep.start();
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    buildLoops();
    if (track && !timer) startScheduler();
  }
  const live = () => enabled && ctx && ctx.state === 'running';

  // ---------- building blocks ----------
  function tone(o) {
    const at = o.at ?? ctx.currentTime, osc = ctx.createOscillator(), g = ctx.createGain();
    // A gain starts at 1. When a note's start and its first gain event land a sample apart,
    // that one sample went out at full level - a click (1.0 at the output on the city loop's
    // hats). Starting from silence closes the gap.
    g.gain.value = 0;
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(o.f, at);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + (o.slide ?? o.dur));
    if (o.vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 6; lg.gain.value = o.vib; l.connect(lg).connect(osc.frequency); l.start(at); l.stop(at + o.dur + 0.05); }
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(o.g, at + (o.attack ?? 0.005));
    if (o.hold) g.gain.setValueAtTime(o.g, at + o.hold);
    g.gain.exponentialRampToValueAtTime(0.0003, at + o.dur);
    let tail = osc;
    if (o.cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.cut, at); if (o.cutTo) f.frequency.exponentialRampToValueAtTime(o.cutTo, at + o.dur); osc.connect(f); tail = f; }
    tail.connect(g).connect(o.bus || sfx);
    if (o.send) { const s = ctx.createGain(); s.gain.value = o.send; g.connect(s).connect(delay); }
    osc.start(at); osc.stop(at + o.dur + 0.05);
  }
  function noise(o) {
    const at = o.at ?? ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    g.gain.value = 0; // see tone(): no sample may pass before the envelope starts
    src.buffer = noiseBuf; src.loop = true;
    f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f, at); f.Q.value = o.q ?? 1;
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, at + o.dur);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(o.g, at + (o.attack ?? 0.003));
    g.gain.exponentialRampToValueAtTime(0.0003, at + o.dur);
    src.connect(f).connect(g).connect(o.bus || sfx);
    src.start(at, Math.random() * 0.5); src.stop(at + o.dur + 0.05);
  }
  const seq = (notes, t0, len, o) => notes.forEach((m, i) => m && tone({ f: hz(m), at: t0 + i * len, dur: len * 0.95, ...o }));

  // ---------- what goes on and on: the dynamo, the wind, the rails, the fuse ----------
  function loopNoise(type, f, q) {
    const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = noiseBuf; src.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0;
    src.connect(fl).connect(g).connect(sfx); src.start(); return { fl, g };
  }
  function buildLoops() {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.value = 90; o2.frequency.value = 180; fl.type = 'lowpass'; fl.frequency.value = 600; g.gain.value = 0;
    o.connect(fl); o2.connect(fl); fl.connect(g).connect(sfx); o.start(); o2.start(); hum = { o, o2, fl, g };
    wind = loopNoise('bandpass', 700, 0.6); rail = loopNoise('lowpass', 260, 0.8); fizz = loopNoise('highpass', 4200, 0.7);
  }
  // retuned at most twenty times a second, one event at a time on each param: Safari piles
  // automation up faster than it lets it go, and that turns into crackle
  let lastLoop = 0;
  function loops(st) {
    if (!ctx || !hum) return; const t = ctx.currentTime; if (t - lastLoop < 0.05) return; lastLoop = t; const on = live() ? 1 : 0, set = (p, v, k = 0.06) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, k); };
    const p = on * (st.dynamo || 0); set(hum.o.frequency, 70 + p * 150, 0.09); set(hum.o2.frequency, 140 + p * 302, 0.09); set(hum.fl.frequency, 260 + p * 900); set(hum.g.gain, p * 0.045, 0.09);
    set(wind.fl.frequency, 420 + (st.wind || 0) * 900); set(wind.g.gain, on * (st.wind || 0) * 0.13, 0.12); set(rail.g.gain, on * (st.rail || 0) * 0.10, 0.1); set(fizz.g.gain, on * (st.fizz || 0) * 0.10, 0.03);
  }

  // ---------- effects ----------
  const PENTA = [62, 64, 66, 69, 71];            // D major pentatonic: anything hit in time is in tune
  const penta = (k) => PENTA[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5);
  const fx = {
    tick() { tone({ f: 1319, dur: 0.07, g: 0.05 }); },
    start() { const t = ctx.currentTime; seq([74, 81], t, 0.08, { g: 0.07 }); tone({ f: hz(86), dur: 0.32, g: 0.07, at: t + 0.16, send: 0.25 }); },
    card() { const t = ctx.currentTime; seq([62, 69, 74], t, 0.12, { g: 0.07, cut: 3200 }); tone({ f: hz(78), dur: 0.7, hold: 0.3, g: 0.08, at: t + 0.36, vib: 5, cut: 3600, send: 0.3 }); tone({ f: hz(50), dur: 0.9, g: 0.10, type: 'triangle', at: t + 0.36 }); },
    count(k) { tone({ f: k ? 784 : 1568, dur: k ? 0.12 : 0.35, g: 0.08 }); },
    pedal(r) { noise({ f: 3000 + r * 1600, type: 'highpass', q: 0.7, dur: 0.022, g: 0.09 }); tone({ f: 420 + r * 520, to: 300 + r * 380, dur: 0.03, g: 0.03, type: 'triangle' }); },
    place(k) { const t = ctx.currentTime, r = [62, 64, 67, 69, 71, 74, 78][k - 1] || 74; seq([r, r + 7, r + 12], t, 0.05, { g: 0.07, cut: 4200 }); tone({ f: hz(r + 16), dur: 0.5, g: 0.07, at: t + 0.15, send: 0.35, type: 'triangle' }); },
    hurry() { tone({ f: 1175, dur: 0.06, g: 0.05 }); },
    fuse() { noise({ f: 5200, type: 'highpass', dur: 0.1, g: 0.18 }); },
    shoot(T) { const t = ctx.currentTime; tone({ f: 150, to: 42, dur: 0.3, g: 0.3, type: 'sine' }); noise({ f: 700, to: 160, type: 'lowpass', q: 0.7, dur: 0.26, g: 0.45 }); tone({ f: 620, to: 1750, slide: T, dur: T, g: 0.022, type: 'sine', vib: 14, at: t + 0.06, attack: 0.1 }); },
    burst(g) { const t = ctx.currentTime;
      if (g === 3) { tone({ f: 90, to: 40, dur: 0.4, g: 0.24, type: 'sine' }); noise({ f: 300, to: 90, type: 'lowpass', q: 0.6, dur: 0.5, g: 0.35 }); return; }
      const k = [1, 0.8, 0.62][g]; tone({ f: 120, to: 34, dur: 0.6, g: 0.42 * k, type: 'sine' }); noise({ f: 1500, to: 130, type: 'lowpass', q: 0.6, dur: 0.75, g: 0.6 * k }); for (let i = 0; i < 26 * k; i++) noise({ f: 3600 + Math.random() * 3800, type: 'bandpass', q: 3, dur: 0.03, g: 0.13 * k * (1 - i / 34), at: t + 0.34 + Math.random() * 1.1 });
      seq([[74, 78, 81, 86], [74, 78, 81], [74, 78]][g], t + 0.05, 0.07, { g: 0.05, type: 'triangle', send: 0.35 }); },
    snap(k, g, big) { const t = ctx.currentTime; noise({ f: 2600, q: 1.2, dur: 0.02, g: 0.5 }); noise({ f: 1700, q: 1.4, dur: 0.03, g: 0.4, at: t + 0.05 }); const m = penta(5 + Math.min(12, k)); tone({ f: hz(m), dur: 0.36, g: [0.085, 0.07, 0.05][g], type: 'triangle', send: 0.4 }); if (g === 0) tone({ f: hz(m + 12), dur: 0.3, g: 0.035, type: 'sine', at: t + 0.02, send: 0.4 }); if (big) tone({ f: hz(m + 19), dur: 0.6, g: 0.05, type: 'sine', at: t + 0.05, send: 0.5 }); },
    blank() { noise({ f: 900, q: 1, dur: 0.05, g: 0.3 }); tone({ f: 196, to: 150, dur: 0.14, g: 0.05 }); },
    pass() { tone({ f: 330, to: 220, dur: 0.12, g: 0.025, type: 'triangle' }); },
    frame() { noise({ f: 2400, q: 2, dur: 0.014, g: 0.22 }); },
    step(k) { noise({ f: 1100 + k * 260, q: 1.8, dur: 0.035, g: 0.42 }); tone({ f: 260 + k * 40, to: 150, dur: 0.04, g: 0.06, type: 'triangle' }); },
    jump() { const t = ctx.currentTime; tone({ f: 260, to: 1040, slide: 0.28, dur: 0.34, g: 0.08 }); noise({ f: 500, to: 2600, q: 0.8, dur: 0.5, g: 0.2, attack: 0.04, at: t + 0.02 }); },
    land() { noise({ f: 420, to: 110, type: 'lowpass', q: 0.8, dur: 0.4, g: 0.6 }); tone({ f: 130, to: 58, dur: 0.3, g: 0.2, type: 'sine' }); noise({ f: 1800, q: 0.7, dur: 0.12, g: 0.12, at: ctx.currentTime + 0.1 }); },
    // the secret: something up there is hit, comes whistling down, crashes, and lets go of her
    gong() { const t = ctx.currentTime; for (const [f, g, d] of [[196, 0.16, 1.1], [523, 0.09, 0.8], [811, 0.06, 0.55], [1289, 0.04, 0.35]]) tone({ f, to: f * 0.985, dur: d, g, type: 'triangle', at: t, attack: 0.003, send: 0.3 }); noise({ f: 2200, to: 500, q: 0.9, dur: 0.09, g: 0.5 }); },
    whistle(wait, T) { const t = ctx.currentTime + wait; tone({ f: 1760, to: 330, slide: T, dur: T + 0.02, hold: T * 0.8, g: 0.05, type: 'triangle', at: t, vib: 46, attack: 0.05 }); },
    crash() { const t = ctx.currentTime; noise({ f: 900, to: 90, type: 'lowpass', q: 0.7, dur: 0.6, g: 0.8 }); tone({ f: 110, to: 40, dur: 0.45, g: 0.34, type: 'sine' }); [0, 0.13, 0.24, 0.32].forEach((d, i) => { tone({ f: 640 - i * 70, to: 590 - i * 70, dur: 0.16, g: 0.07 - i * 0.012, type: 'square', cut: 2400, at: t + d }); noise({ f: 1500, q: 1.4, dur: 0.05, g: 0.3 - i * 0.06, at: t + d }); }); },
    pop() { const t = ctx.currentTime; tone({ f: 180, to: 940, slide: 0.07, dur: 0.1, g: 0.2, type: 'sine' }); tone({ f: 520, to: 1200, slide: 0.24, dur: 0.28, g: 0.05, at: t + 0.06 }); },
    best() { const t = ctx.currentTime; seq([74, 78, 81, 86], t + 0.25, 0.08, { g: 0.08, cut: 4400, send: 0.25 }); },
    foul() { tone({ f: 1150, to: 210, slide: 1.1, dur: 1.15, g: 0.07, type: 'sine', vib: 24 }); },
    clear() { const t = ctx.currentTime, b = 0.11; seq([74, 78, 81, 86], t, b, { g: 0.10, cut: 4200 }); tone({ f: hz(83), dur: b * 1.9, g: 0.10, at: t + b * 4, cut: 4200 }); tone({ f: hz(86), dur: b, g: 0.10, at: t + b * 6, cut: 4200 }); tone({ f: hz(90), dur: 1.2, hold: 0.5, g: 0.11, at: t + b * 7, vib: 7, cut: 4200, send: 0.35 }); seq([62, 66, 69, 74], t, b, { g: 0.08, type: 'triangle' }); tone({ f: hz(50), dur: 1.4, g: 0.15, type: 'triangle', at: t + b * 7 }); },
    fail() { const t = ctx.currentTime + 0.2; [69, 68, 67].forEach((m, i) => tone({ f: hz(m), dur: 0.2, g: 0.08, at: t + i * 0.22, cut: 2200 })); tone({ f: hz(66), dur: 0.9, hold: 0.3, g: 0.08, at: t + 0.66, cut: 2400, cutTo: 400, vib: 6 }); },
  };

  // ---------- music ----------
  // One town at night, one key (D), so every chime above lands in tune. Each event has its own
  // loop: the lights gather instruments as the current gets further; the river is nearly
  // empty, to leave the sky to the shells; the stars are a clock to shoot by; the train runs.
  const bus = () => music;
  const kick = (at, g = 0.17) => tone({ f: 145, to: 48, dur: 0.17, g, type: 'sine', at, bus: bus(), attack: 0.005 });
  const clap = (at, g = 0.08) => { for (let i = 0; i < 3; i++) noise({ f: 1500, q: 1.1, dur: 0.09, g, at: at + i * 0.009, bus: bus() }); };
  const hat = (at, g = 0.03) => noise({ f: 9000, type: 'highpass', q: 0.7, dur: 0.028, g, at, bus: bus() });
  const bass = (m, at, len, g = 0.11) => tone({ f: hz(m), at, dur: len, g, type: 'triangle', bus: bus(), attack: 0.01 });
  const pluck = (m, at, g = 0.03, len = 0.2) => tone({ f: hz(m), at, dur: len, g, type: 'square', cut: 2600, cutTo: 700, bus: bus(), attack: 0.003, send: 0.2 });
  const pad = (ms, at, len, g = 0.018) => ms.forEach((m) => tone({ f: hz(m), at, dur: len, hold: len * 0.6, g, type: 'sawtooth', cut: 900, bus: bus(), attack: 0.25 }));
  const lead = (m, at, len, g = 0.045) => tone({ f: hz(m), at, dur: len, g, type: 'triangle', bus: bus(), attack: 0.012, vib: len > 0.35 ? 4 : 0, send: 0.28 });
  // Gmaj7  A  F#m7  Bm7: the four chords the whole night turns on
  const CH = [[43, [62, 66, 71]], [45, [61, 64, 69]], [42, [61, 64, 69]], [47, [62, 66, 69]]];
  const TUNE = [[[0, 78, 3], [3, 76, 1], [4, 74, 4], [10, 71, 2], [12, 74, 4]], [[0, 76, 3], [3, 78, 1], [4, 81, 6], [12, 76, 4]], [[0, 73, 3], [3, 76, 1], [4, 81, 4], [8, 78, 2], [10, 76, 6]], [[0, 74, 6], [6, 76, 2], [8, 78, 4], [12, 74, 4]]];
  const tune = (bar, s, at, sx, g) => { for (const [q, m, len] of TUNE[bar]) if (q === s) lead(m, at, sx * len * 0.95, g); };
  const TRACKS = {
    title: { bpm: 88, play(i, at, beat) { const bar = (i >> 4) & 3, s = i & 15, [r, c] = CH[bar], sx = beat / 4; if (s === 0) { pad(c, at, beat * 3.9, 0.02); bass(r, at, beat * 2.6, 0.12); } if (s === 10) bass(r + 7, at, beat, 0.08); if (s % 2 === 0) pluck(c[(s / 2) % 3] + (s % 8 === 6 ? 12 : 0) + 12, at, 0.022, 0.3); if (i & 64) tune(bar, s, at, sx, 0.05); } },
    lights: { bpm: 140, play(i, at, beat) { const bar = (i >> 4) & 3, s = i & 15, [r, c] = CH[bar], sx = beat / 4; if (s % 4 === 0) kick(at, 0.15); if (s % 2 === 0) bass(r + (s % 4 === 2 ? 12 : 0), at, sx * 1.7, 0.1); if (layer >= 1) hat(at, s % 4 === 2 ? 0.04 : 0.018); if (layer >= 2) pluck(c[s % 3] + 12 * ((s >> 2) & 1), at, 0.022, 0.14); if (layer >= 3 && (s === 4 || s === 12)) clap(at); if (layer >= 4) tune(bar, s, at, sx, 0.05); if (layer >= 5 && s % 2 === 0) pluck(c[(s / 2) % 3] + 24, at, 0.018, 0.12); if (layer >= 6 && s === 0) pad(c, at, beat * 3.8, 0.02); } },
    fire: { bpm: 84, play(i, at, beat) { const bar = (i >> 4) & 3, s = i & 15, [r, c] = CH[bar]; if (s === 0) { pad(c, at, beat * 3.9, 0.016); bass(r, at, beat * 3, 0.1); } if (s === 0 || s === 7 || s === 10) tone({ f: 105, to: 60, dur: 0.24, g: 0.12, type: 'sine', at, bus: bus(), attack: 0.004 }); if (s === 4 || s === 12) noise({ f: 2400, q: 1.6, dur: 0.05, g: 0.05, at, bus: bus() }); if (s % 4 === 2) pluck(c[(s >> 2) % 3] + 12, at, 0.022, 0.35); } },
    stars: { bpm: 126, play(i, at, beat) { const bar = (i >> 4) & 3, s = i & 15, [r, c] = CH[bar], sx = beat / 4; if (s % 4 === 0) kick(at, 0.16); if (s === 4 || s === 12) clap(at, 0.07); hat(at, s % 4 === 2 ? 0.045 : 0.016); if (s % 4 === 2 || s === 0) bass(r, at, sx * 1.8, 0.11); if (s % 2 === 0) pluck(c[(s / 2) % 3] + (s & 4 ? 12 : 0), at, 0.018, 0.12); if (s === 0) pad(c, at, beat * 3.8, 0.013); } },
    leap: { bpm: 152, play(i, at, beat) { const bar = (i >> 4) & 3, s = i & 15, [r, c] = CH[bar], sx = beat / 4; if (s === 0 || s === 8) kick(at, 0.17); if (s === 4 || s === 12) clap(at, 0.09); if (s === 0 || s === 2 || s === 8 || s === 10) noise({ f: 520, q: 1.2, dur: 0.06, g: 0.16, at, bus: bus() }); if (s % 2 === 0) bass(r + (s % 4 === 2 ? 12 : 0), at, sx * 1.6, 0.11); hat(at, s % 2 ? 0.012 : 0.03); if (s % 4 === 2) c.forEach((m) => tone({ f: hz(m), at, dur: sx * 1.1, g: 0.012, cut: 2200, bus: bus() })); if (i & 64) tune(bar, s, at, sx, 0.045); } },
  };
  let bpm = 0;
  function tick() { if (!track || !live()) return; const tr = TRACKS[track], b = 60 / (bpm || tr.bpm); if (nextStep < ctx.currentTime) nextStep = ctx.currentTime + 0.05; while (nextStep < ctx.currentTime + 0.2) { tr.play(step, nextStep, b); step = (step + 1) & 127; nextStep += b / 4; } }
  function startScheduler() { nextStep = ctx.currentTime + 0.06; if (!timer) timer = setInterval(tick, 50); }

  return {
    get enabled() { return enabled; },
    // call from keydown, mousedown, or a touch being released
    unlock() { if (!enabled) return; ensure(); if (!held && ctx.state !== 'running') ctx.resume().catch(() => {}); },
    setEnabled(on) { enabled = on; if (ctx) master.gain.setTargetAtTime(on ? LEVEL : 0, ctx.currentTime, 0.03); },
    play(name, ...a) { if (live() && fx[name]) fx[name](...a); },
    loops,
    // in: seconds until its first beat, for an event that has to be on the beat
    music(name, o = {}) { layer = o.layer || 0; bpm = o.bpm || 0; if (name === track && !o.restart) return; track = name; step = 0; if (!name) { clearInterval(timer); timer = null; return; } if (ctx) { startScheduler(); if (o.in) nextStep = ctx.currentTime + o.in; } },
    layer(n) { layer = n; },
    sleep() { held = true; if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); },
    wake() { held = false; if (ctx && enabled && ctx.state !== 'running') ctx.resume().catch(() => {}); },
    // restored from the back/forward cache: the old context may be frozen for good, so throw it away
    reset() { clearInterval(timer); timer = null; if (ctx) ctx.close().catch(() => {}); ctx = null; hum = wind = rail = fizz = null; },
    dispose() { track = null; this.reset(); },
  };
}
