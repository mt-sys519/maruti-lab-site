// The rules of the four events, with no picture and no sound, so a bot can play a whole
// night in node. Every event is { step(dt, inp), over, pass, score } fed the same input:
//   inp.taps  [-1, 1, ...]   the red buttons pressed since the last step, left and right
//   inp.up    held or not;  inp.upHit / inp.upLet  the moment it went down or came up
// and leaves what happened in events for the screen and the sound to pick up.
//
// n is the night: 1 the first time round. The bars rise and the timing tightens with it.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const night = (n) => Math.min(1, (n - 1) / 6);           // 0 the first night .. 1 from the seventh on

// How fast the red buttons are being drummed, presses a second: the average of the last few
// gaps, falling away by itself when no press comes. A press is a press whichever button it
// lands on: two fingers in turn or three rolling over the pair, only how many there are counts.
export function drum() {
  const d = { rate: 0, last: 0, t: 0, n: 0, best: 0, log: [] };
  d.tap = () => { const gap = Math.max(0.018, d.t - d.last); if (d.n) { const r = Math.min(30, 1 / gap); d.rate += (r - d.rate) * (d.n < 3 ? 0.6 : 0.24); } d.last = d.t; d.n++; d.best = Math.max(d.best, d.rate); d.log.push(d.t); };
  d.step = (dt) => { d.t += dt; const idle = d.t - d.last; if (idle > 0.14) d.rate = Math.min(d.rate, Math.max(0, d.rate - dt * d.rate * 5)); };
  return d;
}

// ---------- 1: the lights ----------
// Each press pushes current down the line; it leaks back all the time, more of it the further
// it has reached (LEAK is the seconds it takes to fall to a third). So a steady hand carries the light to a certain place and holds it there,
// and going further takes going faster. What is lit when the ten seconds are up is the score.
export const LIGHTS = { time: 10, push: 0.0222, leak: 3.2, need: (n) => [0.44, 0.56, 0.64, 0.7, 0.75, 0.8, 0.84][Math.min(6, n - 1)] };
export function lights(n) {
  const s = { kind: 'lights', n, time: LIGHTS.time, level: 0.006, power: 0, crank: 0, drum: drum(), need: LIGHTS.need(n), events: [], over: false, pass: false, score: 0, started: false, place: 0, wait: 0 };
  s.step = (dt, inp) => {
    if (s.over) return; for (let i = inp.taps.length; i--;) { if (!s.started) { s.started = true; s.events.push({ e: 'go' }); } s.drum.tap(); s.level += LIGHTS.push; s.crank += 1; s.events.push({ e: 'pedal' }); }
    s.drum.step(dt); s.power += (clamp(s.drum.rate / 13, 0, 1.3) - s.power) * Math.min(1, dt * 9);
    if (!s.started) { s.wait += dt; return; }
    s.level = clamp(s.level - dt * s.level / LIGHTS.leak, 0.004, 1.0); s.time -= dt;
    const at = [0.09, 0.24, 0.44, 0.56, 0.8, 0.92, 0.995].filter((q) => s.level >= q).length; if (at > s.place) s.events.push({ e: 'place', at }); s.place = at;
    if (s.time <= 0) { s.time = 0; s.over = true; s.pass = s.level >= s.need; s.score = Math.round(12480 * Math.pow(clamp(s.level), 1.35)); s.events.push({ e: 'end', pass: s.pass }); }
  };
  return s;
}

// ---------- 2: the fireworks ----------
// Holes in the cloud go over on the wind. Hold and the sight climbs; let go and the shell
// goes up to that height, the wind carrying it sideways all the way. It has to open inside a
// hole: so how high says how long to hold, and where the hole will be says when to let go.
export const FIRE = { y0: 152, climb: 78, top: 24, rise: 150, points: [100, 60, 30] };
export function fire(n, seed = 1) {
  const r = rng(seed * 7919 + n), k = night(n), s = { kind: 'fire', n, t: 0, wind: 0, drift: 0, holes: [], shells: [], bursts: [], hold: 0, aimY: FIRE.y0, total: 8, left: 8, points: 0, score: 0, need: [320, 380, 440, 490, 530, 570, 600][Math.min(6, n - 1)], events: [], over: false, pass: false, id: 1, combo: 0, muzzle: 0 };
  s.wind = (r() < 0.5 ? -1 : 1) * (0.2 + 0.2 * r() + k * 0.5); s.target = s.wind; s.speed = 20 + 14 * k; let next = 0.4, gust = 7 + r() * 3;
  const dir = () => Math.sign(s.wind) || 1;
  // where a shell let go now would open, for the bots and the sight
  s.lands = (y) => { const up = FIRE.y0 - y, T = up / FIRE.rise; return { x: 128 + s.wind * up * 0.42, T }; };
  s.vx = () => dir() * (s.speed + Math.abs(s.wind) * 26);
  s.step = (dt, inp) => {
    s.t += dt; const vx = s.vx(); s.drift += vx * dt; s.muzzle = Math.max(0, s.muzzle - dt * 4);
    // the wind shifts now and then, never turning right round
    if (s.t > gust && !s.over) { gust = s.t + 6 + r() * 4; s.target = dir() * clamp(Math.abs(s.wind) + (r() - 0.45) * (0.3 + k * 0.3), 0.08, 1); s.events.push({ e: 'wind' }); } s.wind += (s.target - s.wind) * Math.min(1, dt * 1.2);
    for (const h of s.holes) h.x += vx * dt; s.holes = s.holes.filter((h) => (vx > 0 ? h.x < 256 + h.r + 20 : h.x > -h.r - 20));
    next -= dt; if (next <= 0 && !s.over) { const rad = (31 - 9 * k) * (0.86 + 0.3 * r()), y = 34 + r() * 46; s.holes.push({ x: vx > 0 ? -rad - 14 : 256 + rad + 14, y, r: rad, id: s.id++ }); next = (rad * 2 + 46 + 34 * r()) / Math.abs(vx); }
    if (inp.upHit && s.left > 0 && !s.over) { s.hold = 1e-4; s.aimY = FIRE.y0 - 8; s.events.push({ e: 'fuse' }); }
    if (s.hold > 0) { s.hold += dt; s.aimY = Math.max(FIRE.top, s.aimY - FIRE.climb * dt);
      if (inp.upLet || !inp.up) { const l = s.lands(s.aimY); s.shells.push({ x: 128, y: FIRE.y0, y1: s.aimY, x1: l.x, T: l.T, t: 0, trail: [], hue: Math.floor(r() * 6) }); s.left--; s.hold = 0; s.muzzle = 1; s.events.push({ e: 'shoot' }); } }
    for (const q of s.shells) { q.t += dt; const u = clamp(q.t / q.T), e = 1 - Math.pow(1 - u, 1.7); q.y = FIRE.y0 + (q.y1 - FIRE.y0) * e; q.x = 128 + (q.x1 - 128) * e * e; q.trail.unshift([q.x, q.y]); if (q.trail.length > 26) q.trail.pop();
      if (u >= 1) { q.done = 1; let bd = 9; for (const h of s.holes) { const d = Math.hypot(q.x - h.x, q.y - h.y) / h.r; if (d < bd) bd = d; } const g = bd < 0.4 ? 0 : bd < 0.72 ? 1 : bd < 0.98 ? 2 : 3, pts = g < 3 ? FIRE.points[g] : 0; s.combo = g === 0 ? s.combo + 1 : 0; const bonus = s.combo > 1 ? (s.combo - 1) * 10 : 0; s.points += pts + bonus; s.bursts.push({ x: q.x, y: q.y, age: 0, hue: q.hue, good: g < 3, g, size: [50, 40, 30, 26][g], id: s.id++ }); s.events.push({ e: 'burst', g, pts, bonus, x: q.x, y: q.y }); } }
    s.shells = s.shells.filter((q) => !q.done); for (const b of s.bursts) b.age += dt; s.bursts = s.bursts.filter((b) => b.age < 2.4);
    if (!s.left && !s.shells.length && !s.over) { s.end = (s.end || 0) + dt; if (s.end > 1.1) { s.over = true; s.score = s.points; s.pass = s.points >= s.need; s.events.push({ e: 'end', pass: s.pass }); } }
  };
  return s;
}

// ---------- 3: the shooting stars ----------
// They come one on another's heels, now left, now right, now both, to the beat of the music:
// each passes the middle of its viewfinder on a beat or a half. Press that side's button as
// it does. A press at nothing costs a frame and a moment to wind the film on.
export const STARS = { x: [66, 190], y: 66, hw: 37, hh: 27, bpm: (n) => Math.min(168, 126 + (n - 1) * 7) };
// a bar is eight half-beats: L, R, B both, . nothing; the later lines are for the later part
const BARS = [['L.R.L.R.', 'R.L.R.L.', 'L.L.R.R.', 'R.R.L.L.', 'L.R.R.L.'], ['L.RL.R.L', 'R.LR.L.R', 'LR.L.RL.', 'L.R.B.R.', 'RL.R.LR.', 'B.L.R.B.'], ['LRLR.L.R', 'RLRL.R.L', 'LLR.RRL.', 'B.LRB.RL', 'LR.B.RL.', 'RRL.LLR.'], ['LRLRLRB.', 'RLRLRLB.', 'LLRRLLRR', 'B.LRB.LR', 'LRRLRLLR', 'BLR.BRL.', 'RLLRB.B.']];
export function stars(n, seed = 1) {
  const r = rng(seed * 104729 + n * 31), k = night(n), bpm = STARS.bpm(n), half = 30 / bpm, s = { kind: 'stars', n, bpm, half, t: -half * 8, meteors: [], film: 0, hits: 0, perfect: 0, combo: 0, best: 0, photos: [], score: 0, points: 0, events: [], over: false, pass: false, id: 1, wind: [0, 0] };
  const plan = []; const bars = 13; let i = 0;
  for (let b = 0; b < bars; b++) { const lv = Math.min(3, Math.floor((b / bars) * (2.7 + k * 1.3) + k * 1.4)), set = BARS[Math.max(0, lv)], bar = b === bars - 1 ? 'LRLRB.B.' : b === 0 ? 'L.R.L.R.' : set[Math.floor(r() * set.length)]; for (let q = 0; q < 8; q++) { const c = bar[q]; if (c === 'L' || c === 'B') plan.push({ at: (b * 8 + q) * half, side: 0 }); if (c === 'R' || c === 'B') plan.push({ at: (b * 8 + q) * half, side: 1 }); } }
  s.total = plan.length; s.film = s.total + 12; s.need = Math.ceil(s.total * [0.6, 0.65, 0.69, 0.73, 0.76, 0.79, 0.81][Math.min(6, n - 1)]); s.end = bars * 8 * half + 0.9;
  const cross = 0.44 - 0.15 * k;          // how long one takes to cross its viewfinder
  for (const p of plan) { const a = (18 + r() * 44) * Math.PI / 180, d = r() < 0.5 ? 1 : -1, big = r() < 0.12; p.dx = Math.cos(a) * d; p.dy = Math.sin(a); p.v = (STARS.hw * 2) / cross; p.ox = (r() - 0.5) * 10; p.oy = (r() - 0.5) * 12; p.big = big; p.id = s.id++; }
  // how far off the middle it is now, in seconds
  const window_ = cross * 0.5;
  s.step = (dt, inp) => {
    s.t += dt; for (let q = 0; q < 2; q++) s.wind[q] = Math.max(0, s.wind[q] - dt);
    while (i < plan.length && plan[i].at - s.t < 0.95) { s.meteors.push({ ...plan[i], on: true, k: 1 }); i++; }
    for (const m of s.meteors) { const u = s.t - m.at; m.x = STARS.x[m.side] + m.ox + m.dx * m.v * u; m.y = STARS.y + m.oy + m.dy * m.v * u; m.k = m.shot ? Math.max(0, m.k - dt * 5) : clamp(1.6 - Math.abs(u) * 1.5); if (!m.shot && !m.gone && u > window_) { m.gone = true; s.combo = 0; s.events.push({ e: 'pass', side: m.side }); } }
    s.meteors = s.meteors.filter((m) => s.t - m.at < 1);
    if (!s.over) for (const side of inp.taps) { const q = side < 0 ? 0 : 1; if (s.wind[q] > 0 || s.film <= 0) continue; s.film--;
      let m = null; for (const c of s.meteors) if (c.side === q && !c.shot && !c.gone && Math.abs(s.t - c.at) <= window_ && (!m || Math.abs(s.t - c.at) < Math.abs(s.t - m.at))) m = c;
      if (m) { const off = Math.abs(s.t - m.at), g = off < 0.05 ? 0 : off < 0.105 ? 1 : 2; m.shot = true; s.hits++; if (g === 0) s.perfect++; s.combo++; s.best = Math.max(s.best, s.combo); const pts = [100, 70, 40][g] * (m.big ? 2 : 1) + Math.min(50, (s.combo - 1) * 5); s.points += pts; s.photos.push({ x: m.x - STARS.x[q], y: m.y - STARS.y, dx: m.dx, dy: m.dy, big: m.big, g, side: q }); s.wind[q] = 0.05; s.events.push({ e: 'snap', side: q, g, pts, big: m.big, combo: s.combo }); }
      else { s.combo = 0; s.photos.push({ none: true, side: q }); s.wind[q] = 0.28; s.events.push({ e: 'blank', side: q }); } }
    if (s.t > s.end && !s.over) { s.over = true; s.score = s.points; s.pass = s.hits >= s.need; s.events.push({ e: 'end', pass: s.pass }); }
  };
  s.next = (side) => { let b = null; for (const m of s.meteors) if (m.side === side && !m.shot && !m.gone && (!b || m.at < b.at)) b = m; return b; };
  return s;
}

// ---------- 4: the leap from the night train ----------
// Drum to run up the roof. Hold and the angle opens while she runs on; let go and she is off
// at that angle, with her own speed and the train's. Past the front with the button still
// down, or without a jump at all, is a foul. Measured from the front of the train, so what is
// left of the roof is lost. Three goes, the best one counts.
// The secret: the gauge in the red when the button goes down, and held till the angle will
// open no further. She goes straight up out of the picture, meets something, and comes down
// with it - as far along as that jump would have carried her anyway.
export const LEAP = { m: 18, roof: 36, train: 15, g: 11.5, tap: 0.36, drag: 0.45, open: 100, steep: 82, red: 10.4, hit: 1.3, down: 1.6, long: 3.9, out: 1.7, need: (n) => [34, 39, 43, 47, 51, 55, 59][Math.min(6, n - 1)] };
export function leap(n, seed = 1) {
  const s = { kind: 'leap', n, tries: [], best: 0, need: LEAP.need(n), events: [], over: false, pass: false, score: 0, wind: 0 }, r = rng(seed * 15485863 + n);
  s.reset = () => Object.assign(s, { phase: 'ready', t: 0, x: -LEAP.roof, v: 0, angle: 0, h: 0, vx: 0, vh: 0, drum: drum(), wait: 0, dist: undefined, ufo: false, hot: false, far: 0, stride: 0, wind: n < 3 ? 0 : (r() - 0.5) * 2 * Math.min(3, n * 0.6) });
  s.reset();
  // x is metres past the front edge (minus: still on the roof), h metres above the roof
  s.fly = (angle, v, x) => { const a = angle * Math.PI / 180, vv = 6 + v * 1.15, vx = LEAP.train * 0.62 + vv * Math.cos(a) + s.wind, vh = vv * Math.sin(a) * 1.18 + 1.2, d = 0.9, T = (vh + Math.sqrt(vh * vh + 2 * LEAP.g * d)) / LEAP.g; return { T, x: x + vx * T, vx, vh }; };
  // the angle that would carry furthest at this speed
  s.ideal = () => { let a = 45, b = 0; for (let q = 30; q <= 70; q++) { const d = s.fly(q, s.v, 0).x; if (d > b) { b = d; a = q; } } return a; };
  s.step = (dt, inp) => {
    if (s.over) return; s.t += dt; s.drum.step(dt);
    if (s.phase === 'ready' || s.phase === 'run' || s.phase === 'hold') {
      for (let i = inp.taps.length; i--;) { if (s.phase === 'hold') break; s.drum.tap(); if (s.phase === 'ready') { s.phase = 'run'; s.events.push({ e: 'run' }); } s.v += LEAP.tap; s.events.push({ e: 'step' }); }
      if (s.phase !== 'hold') s.v = Math.max(s.phase === 'run' ? 1.2 : 0, s.v - dt * s.v * LEAP.drag); else s.v -= dt * 0.5; if (s.phase !== 'ready') { s.x += s.v * dt; s.stride += s.v * dt; }
      if (s.phase === 'run' && inp.upHit) { s.phase = 'hold'; s.angle = 4; s.hot = s.v >= LEAP.red; s.events.push({ e: 'hold' }); }
      else if (s.phase === 'hold') { s.angle = Math.min(LEAP.steep, s.angle + LEAP.open * dt); if (inp.upLet || !inp.up) { const f = s.fly(s.angle, s.v, s.x); s.phase = 'air'; s.x0 = s.x; s.vx = f.vx; s.vh = f.vh; s.h = 0; s.air = 0; s.T = f.T; if (s.hot && s.angle >= LEAP.steep) { s.ufo = true; s.T = LEAP.long; s.vx = (f.x - s.x) / s.T; } s.events.push({ e: 'jump', angle: s.angle, lost: -s.x }); } }
      if (s.phase !== 'air' && s.x > 0.12) { s.phase = 'fall'; s.vh = 1.5; s.vx = s.v * 0.5; s.air = 0; s.tries.push('F'); s.events.push({ e: 'foul' }); }
    } else if (s.phase === 'air') {
      const was = s.air; s.air += dt; s.x += s.vx * dt;
      if (!s.ufo || s.air < LEAP.hit) { s.vh -= LEAP.g * dt; s.h += s.vh * dt; }
      else { if (was < LEAP.hit) s.events.push({ e: 'ufo' }); const u = clamp((s.air - LEAP.down) / (s.T - LEAP.down)); s.vh = -1; s.h = 8.6 - 9.5 * (0.6 * u + 0.4 * u * u); if (s.air >= s.T) s.h = -0.9; }
      s.dist = Math.max(0, s.x); s.top = Math.max(s.top || 0, s.h);
      if (s.h <= -0.9 && s.vh < 0) { s.phase = 'down'; s.h = -0.9; s.air = 0; const d = Math.max(0, Math.round(s.x * 10) / 10); s.dist = d; s.tries.push(d); const better = s.better = d > s.best; s.prev = s.best; s.best = Math.max(s.best, d); s.events.push({ e: s.ufo ? 'crash' : 'land', d, better, pass: d >= s.need }); }
    } else { s.air += dt; if (s.phase === 'fall') { s.x += s.vx * dt; s.vh -= 26 * dt; s.h += s.vh * dt; } else { s.vx *= Math.pow(0.02, dt); s.x += s.vx * dt * (s.ufo ? 0.2 : 0.35); if (s.ufo) for (const [at, e] of [[LEAP.out, 'out'], [LEAP.out + 0.6, 'up']]) if (s.air >= at && s.air - dt < at) s.events.push({ e, d: s.dist, better: s.better, pass: s.dist >= s.need }); }
      if (s.air > (s.phase === 'fall' ? 1.6 : s.ufo ? 4.4 : 2.2)) { if (s.tries.length >= 3) { s.over = true; s.pass = s.best >= s.need; s.score = Math.round(s.best * 10); s.events.push({ e: 'end', pass: s.pass }); } else { s.reset(); s.events.push({ e: 'again', left: 3 - s.tries.length }); } } }
  };
  return s;
}
export const EVENTS = [lights, fire, stars, leap];
