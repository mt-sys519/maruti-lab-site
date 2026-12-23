// A night in the town: the title, the four events one after another, what comes of them, and
// the handheld's buttons. The rules are in sim.js, the pictures in scenes.js, the light in
// gfx.js, the sound in audio.js. mountNight(root, art) wires the game into the handheld's
// markup under root and returns a function that takes it all down again.
import { createGfx, W, H } from './gfx.js';
import * as V from './scenes.js';
import * as S from './sim.js';
import { text, GOLD, ICE, ROSE, WHITE, DIM, INK, textW } from './text.js';
import { createNightAudio } from './audio.js';
import { STRIDE, RUN_FRAMES } from './gait.js';

const { clamp, mix, rnd } = V;
const NAMES = ['TOWN LIGHTS', 'FIREWORKS', 'SHOOTING STARS', 'NIGHT TRAIN'];

export function mountNight(root, art, onPlay = () => {}) {
  const offs = [], on = (t, k, f, o) => { t.addEventListener(k, f, o); offs.push(() => t.removeEventListener(k, f, o)); };
  const $ = (id) => root.querySelector(`[data-hp="${id}"]`), cv = $('c'), hc = document.createElement('canvas');
  hc.width = W; hc.height = H;
  const h = hc.getContext('2d');
  const en = () => root.dataset.lang === 'en', L = (ja, e) => (en() ? e : ja);
  let g = createGfx(cv, art), raf = 0, touchMode = matchMedia('(pointer: coarse)').matches;
  if (!g) { $('l1').textContent = L('この端末では表示できません', 'This device cannot show it'); $('l2').textContent = 'WebGL2'; return () => {}; }
  on(cv, 'webglcontextlost', (e) => e.preventDefault());
  on(cv, 'webglcontextrestored', () => { g = createGfx(cv, art); });

  // ---------- the size of the screen ----------
  function fit() {
    const b = $('bezel'), cs = getComputedStyle(b), w = b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), hh = b.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const s = Math.max(0.5, Math.min(w / W, hh / H));
    root.style.setProperty('--s', s); root.dataset.fit = '1';
    const d = Math.min(3, window.devicePixelRatio || 1), cw = Math.round(W * s * d), ch = Math.round(H * s * d);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  }
  fit(); on(window, 'resize', fit);
  const ro = new ResizeObserver(fit); ro.observe($('bezel')); offs.push(() => ro.disconnect());

  // ---------- what is kept ----------
  // ?test: a page being driven by the tools, which must leave nobody's records behind
  const KEY = 'nighttown.', test = new URLSearchParams(location.search).has('test');
  const store = (k, v) => { if (test) return; try { localStorage.setItem(KEY + k, String(v)); } catch { /* storage is optional */ } };
  const load = (k) => { if (test) return 0; try { return +localStorage.getItem(KEY + k) || 0; } catch { return 0; } };
  const rec = { total: load('total'), night: load('night'), reached: load('reached'), ev: [0, 1, 2, 3].map((i) => load('ev' + i)) };

  // ---------- where the game is ----------
  // title: pick a whole night or one event. card: the event's name. play. result: what came
  // of it. mode is 'night' or 'one'.
  let phase = 'title', pt = 0, pick = 0, mode = 'night', night = 1, ev = 0, sim = null, total = 0;
  let paused = false, countdown = 0, menu = 0, ui = 0, lit = 1;
  const inp = { taps: [], up: false, upHit: false, upLet: false }, held = { up: false, down: false };
  let big = null, pops = [], fade = 1, shown = 0, newBest = false;
  const X = {};             // whatever the picture of this event keeps for itself
  const MENU = ['CONTINUE', 'RETRY', 'TITLE'], picks = () => 1 + Math.min(4, rec.reached);

  // ---------- sound ----------
  const au = createNightAudio(), SOUND = 'marutibit:sound-enabled';
  const showSwitch = () => { $('sound').classList.toggle('on', au.enabled); $('sound').setAttribute('aria-pressed', String(au.enabled)); };
  try { if (localStorage.getItem(SOUND) === 'true') au.setEnabled(true); } catch { /* storage is optional */ }
  showSwitch(); au.music('title');
  on($('sound'), 'click', () => {
    au.setEnabled(!au.enabled); showSwitch();
    try { localStorage.setItem(SOUND, au.enabled ? 'true' : 'false'); } catch { /* storage is optional */ }
    if (au.enabled) { au.unlock(); au.play('start'); }
  });
  // the only moments that may start audio: a key, a mouse press, a touch let go
  on(window, 'keydown', () => au.unlock(), true);
  on(window, 'pointerdown', (e) => { if (e.pointerType === 'mouse') au.unlock(); }, true);
  on(window, 'pointerup', (e) => { if (e.pointerType !== 'mouse') au.unlock(); }, true);
  on(window, 'touchend', () => au.unlock(), true);
  on(document, 'visibilitychange', () => { if (document.hidden) { pause(); au.sleep(); } else if (!paused) au.wake(); });
  on(window, 'pagehide', () => { pause(); au.sleep(); });
  on(window, 'pageshow', (e) => { if (e.persisted) au.reset(); });

  const shout = (t, col = GOLD, d = 1, s = 2) => { big = { t, col, d, s, a: 0 }; };
  const pop = (x, y, t, col) => { pops = pops.filter((p) => p.x !== x || Math.abs(p.y - y) > 9); pops.push({ x, y, t, col, a: 0 }); };

  // ---------- from one part to the next ----------
  function toTitle() {
    phase = 'title'; pt = 0; sim = null; paused = false; big = null; pops = []; fade = 0.8; pick = Math.min(pick, picks() - 1);
    au.music('title'); au.loops({});
  }
  function begin(m, e) { mode = m; ev = e; night = 1; total = 0; onPlay(); card(); }
  function card() {
    phase = 'card'; pt = 0; big = null; pops = []; paused = false; fade = 1;
    sim = S.EVENTS[ev](night, (Math.random() * 1e9) | 0);
    Object.keys(X).forEach((k) => delete X[k]);
    Object.assign(X, { t: 0, crank: 0, phase: 0, snap: [0, 0], good: [0, 0], miss: [0, 0], poseT: 0, pose: '', placeT: 0, layer: 0, sparks: [], smoke: [], puffs: [], wind: [], trainX: 0, cam: 0, camY: 0, px: 0, py: V.ROOF_Y, line: null, brake: 0 });
    if (rec.reached < ev + 1) { rec.reached = ev + 1; store('reached', rec.reached); }
    au.music(null); au.play('card'); inView();
  }
  function play() {
    phase = 'play'; pt = 0; au.play('start');
    // the stars fall on the beat, so their music starts exactly a bar before the first
    if (ev === 2) { sim.t -= 0.06; au.music('stars', { bpm: sim.bpm, restart: true, in: 0.06 }); } else au.music(['lights', 'fire', '', 'leap'][ev], { restart: true });
  }
  function finish() {
    phase = 'result'; pt = 0; shown = 0; total += sim.score * [1, 10, 1, 10][ev];
    newBest = sim.score > rec.ev[ev]; if (newBest) { rec.ev[ev] = sim.score; store('ev' + ev, sim.score); }
    if (ev === 0) lit = Math.max(0.5, sim.level);
    if (mode === 'night') { if (total > rec.total) { rec.total = total; store('total', total); } if (night > rec.night) { rec.night = night; store('night', night); } }
    au.music(null); au.loops({}); au.play(sim.pass ? 'clear' : 'fail'); rest = playT > 900; if (rest) playT = 0;
  }
  // drumming is hard on the fingers: after a quarter of an hour a result says to rest, once
  let playT = 0, rest = false;
  const canGo = () => pt > (ev === 2 ? 2.2 : 1.2);
  function onward() {
    if (!canGo()) return;
    if (mode === 'one') return card();
    if (!sim.pass) return toTitle();
    ev++; if (ev > 3) { ev = 0; night++; } card();
  }
  // on a short phone, bring what play needs - bezel to START - into view (see handheld.css)
  function inView() {
    if (!matchMedia('(max-width: 500px)').matches) return;
    const d = root.querySelector('.hpDevice').getBoundingClientRect(), vh = innerHeight;
    if (d.top >= 0 && d.bottom <= vh) return;
    window.scrollBy(0, d.height <= vh ? d.top - (vh - d.height) / 2 : $('bezel').getBoundingClientRect().top - 3);
  }

  // ---------- pause ----------
  function pause() { if (phase !== 'play' && phase !== 'card') return; paused = true; countdown = 0; menu = 0; held.up = held.down = false; au.sleep(); }
  function resume() { if (!paused || countdown > 0) return; countdown = 1.8; if (phase === 'play' && ev === 2) au.music(null); au.wake(); au.play('count', 3); }
  function resumed() {
    paused = false; countdown = 0; au.play('count', 0);
    // back on the beat from the next bar
    if (phase === 'play' && ev === 2) { const bar = sim.half * 8, to = Math.ceil(sim.t / bar + 0.02) * bar - sim.t; au.music('stars', { bpm: sim.bpm, restart: true, in: to }); }
  }
  function menuPick() { if (!paused || countdown > 0) return; if (menu === 0) return resume(); au.wake(); paused = false; if (menu === 1) card(); else toTitle(); }

  // ---------- what the rules say happened ----------
  const NEWS = [
    (e) => {
      if (e.e === 'pedal') { au.play('pedal', clamp(sim.power)); if (sim.power > 0.6 && Math.random() < 0.4) X.sparks.push({ x: 40 + Math.random() * 6, y: 176, vx: -20 - Math.random() * 30, vy: -20 - Math.random() * 40, l: 0.5 }); }
      if (e.e === 'place') { au.play('place', e.at); X.placeT = 0.8; X.layer = Math.max(X.layer, e.at); au.layer(X.layer); }
    },
    (e) => {
      if (e.e === 'fuse') au.play('fuse');
      if (e.e === 'shoot') {
        const q = sim.shells[sim.shells.length - 1]; au.play('shoot', q.T); X.pose = 'duck'; X.poseT = 0.45;
        for (let i = 0; i < 9; i++) X.smoke.push({ x: 128 + (Math.random() - 0.5) * 12, y: 164 - Math.random() * 6, vx: (Math.random() - 0.5) * 16 + sim.wind * 14, vy: -6 - Math.random() * 14, r: 3 + Math.random() * 3, l: 1 });
      }
      if (e.e === 'burst') {
        au.play('burst', e.g); const up = Math.max(34, e.y - [54, 44, 34, 16][e.g]); pop(e.x, up, ['PERFECT', 'GOOD', 'OK', 'IN THE CLOUD'][e.g], [GOLD, ICE, WHITE, DIM][e.g]);
        if (e.pts) pop(e.x, up + 11, `+${e.pts + e.bonus}`, e.bonus ? GOLD : WHITE); if (e.g === 0) { X.pose = 'cheer'; X.poseT = 0.7; }
      }
      if (e.e === 'wind') au.play('tick');
    },
    (e) => {
      if (e.e === 'snap') { X.snap[e.side] = 1; X.good[e.side] = 0.25; au.play('snap', e.combo, e.g, e.big); pop(V.FRAME.x[e.side], V.FRAME.y - 38, ['PERFECT', 'GOOD', 'OK'][e.g], [GOLD, ICE, WHITE][e.g]); }
      if (e.e === 'blank') { X.snap[e.side] = 0.5; X.miss[e.side] = 0.25; au.play('blank'); }
      if (e.e === 'pass') { X.miss[e.side] = 0.18; au.play('pass'); }
    },
    (e) => {
      if (e.e === 'jump') { au.play('jump'); X.line = X.trainX; X.arc = Math.ceil((X.cam + W + 30) / 96) * 96; X.brake = 72; }
      if (e.e === 'foul') { shout('FOUL!', ROSE, 1.4, 3); au.play('foul'); X.line = X.trainX; X.arc = 1e9; X.brake = 0; }
      if (e.e === 'land') {
        au.play('land'); if (e.better) au.play('best'); shout(`${e.d.toFixed(1)}M`, e.pass ? GOLD : WHITE, 1.9, 3);
        for (let i = 0; i < 16; i++) X.puffs.push({ x: X.px + (Math.random() - 0.5) * 20, y: V.LAND_Y - Math.random() * 4, vx: (Math.random() - 0.3) * 60, vy: -10 - Math.random() * 40, r: 2 + Math.random() * 3, l: 1, c: i % 3 ? '#e4dcf0' : '#f0a0a0' });
      }
      if (e.e === 'ufo') { au.play('gong'); au.play('whistle', S.LEAP.down - sim.air, sim.T - S.LEAP.down); }
      if (e.e === 'crash') {
        au.play('crash');
        for (let i = 0; i < 26; i++) X.puffs.push({ x: X.px + (Math.random() - 0.4) * 44, y: V.LAND_Y - Math.random() * 5, vx: (Math.random() - 0.4) * 110, vy: -14 - Math.random() * 50, r: 2 + Math.random() * 4, l: 1.1, c: ['#e4dcf0', '#8088b0', '#f0a0a0'][i % 3] });
      }
      if (e.e === 'out') au.play('pop');
      if (e.e === 'up') { X.told = true; if (e.better) au.play('best'); shout(`${e.d.toFixed(1)}M`, e.pass ? GOLD : WHITE, 1.8, 3); }
      if (e.e === 'again') { X.line = null; X.ufo = null; X.hide = X.told = false; X.trainX = 0; X.camY = 0; X.phase = 0; X.puffs = []; fade = 0.7; }
    },
  ];
  function news() { const list = sim.events.splice(0); for (const e of list) { NEWS[ev](e); if (e.e === 'end') finish(); } }

  // ---------- a step of time ----------
  function step(dt) {
    ui += dt; pt += paused ? 0 : dt; fade = Math.max(0, fade - dt * 3.2);
    if (big && !paused) { big.a += dt; if (big.a > big.d) big = null; }
    if (!paused) { for (const p of pops) p.a += dt; pops = pops.filter((p) => p.a < 0.9); }
    if (paused) {
      if (countdown > 0) { const b = Math.ceil(countdown / 0.6); countdown -= dt; if (countdown <= 0) resumed(); else if (Math.ceil(countdown / 0.6) !== b) au.play('count', 1); }
      inp.taps.length = 0; inp.upHit = inp.upLet = false; return;
    }
    if (phase === 'play') {
      playT += dt; inp.up = held.up; const was = ev === 3 ? sim.x : 0, sec = ev === 0 ? Math.ceil(sim.time) : 0;
      sim.step(dt, inp); inp.taps.length = 0; inp.upHit = inp.upLet = false;
      if (ev === 0 && sim.time < 3 && !sim.over && Math.ceil(sim.time) !== sec) au.play('hurry');
      if (ev === 3) X.moved = sim.x - was;
      news(); if (sim) scenery(dt); return;
    }
    inp.taps.length = 0; inp.upHit = inp.upLet = false; if (phase === 'title') titleNight(dt);
    if (phase === 'card') { scenery(dt); if (pt > 2.3) play(); }
    if (phase === 'result') {
      scenery(dt);
      if (ev === 2) { const n = Math.min(sim.photos.length, Math.floor(Math.max(0, pt - 0.7) * 34)); if (n > shown) { if (n % 2 === 0) au.play('frame'); shown = n; } }
    }
  }
  // under the title the town comes on from her feet to the far shore, and then the night goes
  // on by itself: a shell over the towers now and then, a star across the sky
  const T = { bursts: [], meteors: [], b: 5, m: 3, id: 1 };
  function titleNight(dt) {
    for (const b of T.bursts) b.age += dt; T.bursts = T.bursts.filter((b) => b.age < 2.4);
    for (const m of T.meteors) { m.x += m.dx * 190 * dt; m.y += m.dy * 190 * dt; m.k -= dt * 0.9; } T.meteors = T.meteors.filter((m) => m.k > 0);
    if ((T.b -= dt) < 0) { T.b = 1.1 + Math.random() * 2.4; T.bursts.push({ x: 30 + Math.random() * 196, y: 84 + Math.random() * 26, age: 0, hue: (Math.random() * 6) | 0, good: true, size: 17 + Math.random() * 9, id: T.id++ }); }
    if ((T.m -= dt) < 0) { T.m = 2.5 + Math.random() * 3.5; const d = Math.random() < 0.5 ? 1 : -1, a = 0.35 + Math.random() * 0.4; T.meteors.push({ on: true, x: 128 - d * (60 + Math.random() * 60), y: 4 + Math.random() * 20, dx: Math.cos(a) * d, dy: Math.sin(a), k: 1, id: T.id++ }); }
  }
  // the things in the picture that the rules do not need
  function scenery(dt) {
    X.t += dt; const live = phase === 'play' || phase === 'result';
    for (let i = 0; i < 2; i++) { X.snap[i] = Math.max(0, X.snap[i] - dt * 6); X.good[i] = Math.max(0, X.good[i] - dt); X.miss[i] = Math.max(0, X.miss[i] - dt); }
    if (X.poseT > 0) { X.poseT -= dt; if (X.poseT <= 0) X.pose = ''; }
    X.placeT = Math.max(0, X.placeT - dt);
    for (const p of X.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.l -= dt * 1.4; } X.sparks = X.sparks.filter((p) => p.l > 0);
    for (const p of X.smoke) { p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 5; p.l -= dt * 0.9; } X.smoke = X.smoke.filter((p) => p.l > 0);
    if (ev === 0) {
      X.crank += dt * (phase === 'play' ? sim.power * 21 : phase === 'result' ? sim.power * 4 : 0); if (phase === 'result') sim.power *= Math.exp(-dt * 1.2);
      au.loops({ dynamo: live ? sim.power : 0 });
    }
    if (ev === 1) {
      if (phase !== 'play') { const v = sim.vx() * dt; sim.drift += v; for (const q of sim.holes) q.x += v; for (const b of sim.bursts) b.age += dt; }
      au.loops({ fizz: phase === 'play' && sim.hold > 0 ? 1 : 0, wind: live ? 0.12 + Math.abs(sim.wind) * 0.3 : 0 });
    }
    if (ev === 3) train(dt);
  }
  // The secret jump: up and out of the picture, then back down with her head in a saucer, over
  // on its back on the arcade roof, and out she pops.
  function saucer(dt) {
    const a = sim.air, L = S.LEAP, smoke = (x, y, n) => { if (Math.random() < dt * n) X.puffs.push({ x: x + (Math.random() - 0.5) * 26, y, vx: 14 + Math.random() * 20, vy: -26 - Math.random() * 16, r: 1.6 + Math.random() * 2.6, l: 1.3, c: Math.random() < 0.5 ? '#6a7098' : '#9aa0c4' }); };
    if (sim.phase === 'air') {
      X.hide = a >= L.hit; X.pose = a < 0.1 ? 'air0' : 'air1'; X.ufo = null;
      if (a > L.down) { X.ufo = { name: 'drop' + (Math.floor(a * 11) & 7), x: X.px + Math.sin(a * 3.4) * 7, y: X.py }; smoke(X.ufo.x, X.py - 46, 34); }
      return;
    }
    const hop = a < 0.3 ? 9 * Math.sin(Math.PI * a / 0.3) : 0, tug = a > L.out - 0.55 && a < L.out ? Math.round(Math.sin(a * 60)) : 0, b = a - L.out;
    X.ufo = { name: a < 0.09 ? 'tip0' : a < 0.2 ? 'tip1' : b < 0 ? 'lie' + (Math.floor(a * 9) & 3) : 'empty', x: X.px + 15 * clamp(a / 0.3) + tug, y: V.LAND_Y - hop }; smoke(X.ufo.x + 8, V.LAND_Y - 14, 7);
    X.hide = b < 0; if (b < 0) return;
    const u = clamp(b / 0.5); X.px += mix(-2, -36, u); X.py = V.LAND_Y - 26 * (1 - u) - 26 * Math.sin(Math.PI * u);
    X.pose = u < 1 ? 'air2' : b < 0.68 ? 'land0' : sim.dist >= sim.need ? 'cheer0' : standing(X.t);
  }
  // The train's front is at trainX along the line, in pixels; in the air she is measured from
  // where it was when she left it.
  function train(dt) {
    const M = S.LEAP.m, sp = S.LEAP.train * M, roof = sim.phase === 'ready' || sim.phase === 'run' || sim.phase === 'hold';
    if (X.line === null) X.trainX += sp * dt; else if (X.brake > 0) { const d = Math.max(0.05, Math.min(X.brake, sp * dt * (X.brake / 72))); X.brake -= d; X.trainX += d; }
    X.px = (X.line === null ? X.trainX : X.line) + sim.x * M; X.py = V.ROOF_Y - sim.h * M;
    if (roof) {
      // her feet go by how far she has run, never by the clock, so they do not slide
      const v = sim.v * M, gait = sim.phase === 'ready' ? 'stand' : v < 72 ? 'jog' : v < 138 ? 'run' : 'dash';
      if (gait === 'stand') X.pose = standing(X.t);
      else {
        const b = Math.floor(X.phase * 2 + 0.55); X.phase += ((X.moved || 0) * M) / STRIDE[gait];
        if (Math.floor(X.phase * 2 + 0.55) !== b) { au.play('step', b & 1); X.puffs.push({ x: X.px - 8, y: V.ROOF_Y - 1, vx: sp - 30, vy: -8, r: 1.4, l: 0.4, c: '#8a94c0' }); }
        X.pose = gait + (Math.floor(X.phase * RUN_FRAMES) % RUN_FRAMES);
      }
    } else if (sim.ufo) saucer(dt);
    else if (sim.phase === 'air') { const u = sim.air / sim.T; X.pose = u < 0.1 ? 'air0' : u < 0.36 ? 'air1' : u < 0.74 ? 'air2' : 'air3'; }
    else if (sim.phase === 'down') X.pose = sim.air < 0.22 ? 'land0' : sim.air > 1 && sim.dist >= sim.need ? 'cheer0' : 'land1';
    else X.pose = 'fall' + (Math.floor(X.t * 7) & 1);
    const want = X.px - (roof ? 84 : 96); X.cam = roof ? want : mix(X.cam, want, 1 - Math.exp(-dt * 9)); if (sim.phase === 'fall') X.cam = Math.min(X.cam, X.line - 150);
    X.camY = mix(X.camY, sim.ufo ? 0 : Math.max(0, 108 - X.py), 1 - Math.exp(-dt * 16));
    for (const p of X.puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.l -= dt * 1.6; } X.puffs = X.puffs.filter((p) => p.l > 0);
    if ((sim.phase === 'air' || roof) && Math.random() < dt * (roof ? 7 : 22)) X.wind.push({ x: W + 10, y: 26 + Math.random() * 140, w: 16 + Math.random() * 40, a: 0.12 + Math.random() * 0.24, v: 380 + Math.random() * 300 });
    for (const w of X.wind) w.x -= w.v * dt; X.wind = X.wind.filter((w) => w.x > -80);
    au.loops({ rail: X.line === null ? 1 : clamp(X.brake / 72) * 0.8, wind: sim.phase === 'air' ? 0.9 : roof ? 0.16 + clamp(sim.v / 14) * 0.3 : 0 });
  }

  // ---------- the picture ----------
  function draw() {
    if (g.lost()) return;
    h.clearRect(0, 0, W, H); g.begin(); const t = ui, show = phase === 'play';
    if (phase === 'title') {
      V.drawTitle(g, h, { t, level: clamp(pt / 4.5, 0.01), bursts: T.bursts, meteors: T.meteors, pose: standing(t) }); titleHud();
    } else if (ev === 0) {
      V.drawLights(g, h, { t, level: sim.level, power: sim.power, crank: Math.floor(X.crank), sparks: X.sparks });
      if (show) V.hudLights(h, { level: sim.level, need: sim.need, time: sim.time, placeT: X.placeT });
    } else if (ev === 1) {
      const p = X.pose === 'cheer' ? `cheer${Math.floor(t * 6) & 1}` : X.pose || (sim.shells.length || !sim.left || sim.bursts.some((b) => b.age < 1.1) ? 'gaze' : 'fuse0');
      V.drawFire(g, h, { t, bursts: sim.bursts, shells: sim.shells, holes: sim.holes, drift: sim.drift, wind: sim.wind, sock: Math.min(3, Math.floor(Math.abs(sim.wind) * 4.4)), hold: sim.hold, aimY: sim.aimY, muzzle: sim.muzzle, pose: sim.hold > 0 ? 'fuse1' : p, smoke: X.smoke, town: lit });
      if (show) V.hudFire(h, { total: sim.total, left: sim.left, points: sim.points, need: sim.need, wind: sim.wind });
    } else if (ev === 2) {
      const l = X.snap[0] > 0.2, r = X.snap[1] > 0.2;
      V.drawStars(g, h, { t, meteors: sim.meteors, snap: X.snap, good: X.good, miss: X.miss, pose: l && r ? 'snapB' : l ? 'snapL' : r ? 'snapR' : 'aim', town: lit });
      if (show) V.hudStars(h, { film: sim.film, hits: sim.hits, need: sim.need, combo: sim.combo });
    } else {
      const roof = sim.phase === 'ready' || sim.phase === 'run' || sim.phase === 'hold';
      V.drawTrain(g, h, { t, cam: X.cam, camY: X.camY, nose: X.trainX, line: X.line === null ? 1e9 : X.arc, from: X.line, x: X.px, y: X.py, pose: X.hide ? '' : X.pose || 'stand0', ufo: X.ufo, farK: 0.12, wind: X.wind, puffs: X.puffs, angle: sim.phase === 'hold' ? sim.angle : undefined, ideal: sim.phase === 'hold' ? sim.ideal() : 50, town: lit, need: sim.need, best: sim.phase === 'down' && X.ufo && !X.told ? sim.prev : sim.best, brake: X.line !== null && X.brake > 4 ? X.brake / 72 : 0 });
      if (show) V.hudTrain(h, { speed: sim.v / 12.5, tries: sim.tries, best: sim.best, need: sim.need, toEdge: roof && sim.phase !== 'ready' ? -sim.x : undefined, dist: sim.phase === 'air' && !X.hide ? sim.dist : undefined, wind: sim.wind });
    }
    for (const p of pops) text(h, p.t, clamp(p.x, 34, W - 34), p.y - p.a * 12, p.col, { align: 'center' });
    if (phase === 'card') cardHud(); if (phase === 'result') resultHud();
    if (big && phase !== 'result') { const k = big.a < 0.12 ? big.a / 0.12 : 1; text(h, big.t, W / 2, 60 - Math.round((1 - k) * 14), big.col, { align: 'center', s: big.s, shadow: INK }); }
    if (paused) pauseHud();
    g.end(hc, { bloom: 0.55, fade });
  }
  const panel = (x, y, w, hh, c = '#8aa0ff') => { h.fillStyle = INK; h.fillRect(x, y, w, hh); h.fillStyle = '#171a44'; h.fillRect(x + 1, y + 1, w - 2, hh - 2); h.fillStyle = c; h.fillRect(x + 1, y + 1, w - 2, 1); h.fillRect(x + 1, y + hh - 2, w - 2, 1); };
  // on her feet, breathing, with a blink now and then
  const standing = (t) => (t % 3.4 < 0.13 ? 'stand2' : `stand${Math.floor(t * 1.6) & 1}`);
  const blink = () => Math.floor(ui * 2.4) % 2 === 0;
  const best = (i) => (rec.ev[i] ? (i === 3 ? `${(rec.ev[3] / 10).toFixed(1)}M` : String(rec.ev[i])) : '');
  const needText = () => [() => `REACH THE ${[...V.PLACES].reverse().find(([o]) => sim.need >= o - 0.001)[1]}`, () => `${sim.need} POINTS`, () => `${sim.need} OF ${sim.total} STARS`, () => `${sim.need} METRES`][ev]();
  function titleHud() {
    text(h, 'NIGHT TOWN', W / 2 - 14, 12, ICE, { align: 'center', s: 3, shadow: '#1c2468' }); text(h, 'GO', W / 2, 37, GOLD, { align: 'center', s: 5, shadow: '#5a1a3a' });
    const t = pick === 0 ? 'ONE WHOLE NIGHT' : NAMES[pick - 1], w = textW(t); panel(38, 81, 180, 29);
    if (pick < picks() - 1) text(h, '▲', W / 2 + w / 2 + 8, 86, blink() ? WHITE : DIM); if (pick > 0) text(h, '▼', W / 2 - w / 2 - 13, 86, blink() ? WHITE : DIM);
    text(h, t, W / 2, 86, WHITE, { align: 'center' });
    const b = pick === 0 ? (rec.total ? `BEST ${rec.total}  NIGHT ${rec.night}` : '') : best(pick - 1) && `BEST ${best(pick - 1)}`; text(h, b || 'FOUR EVENTS', W / 2, 98, DIM, { align: 'center' });
    if (blink()) text(h, touchMode ? 'PUSH START' : 'PRESS ENTER', W / 2, 181, WHITE, { align: 'center' });
  }
  function cardHud() {
    const k = clamp(pt / 0.25), out = clamp((pt - 2.05) / 0.25), y = 62 - Math.round((1 - k) * 30), s = Math.round(out * 260); if (out >= 1) return;
    panel(24 + s, y, 208, 62); text(h, mode === 'night' ? `NIGHT ${night}` : 'PRACTICE', W / 2 + s, y + 9, DIM, { align: 'center' });
    text(h, NAMES[ev], W / 2 + s, y + 23, GOLD, { align: 'center', s: 2 }); text(h, needText(), W / 2 + s, y + 46, ICE, { align: 'center' });
  }
  const go = () => (mode === 'one' ? 'START: AGAIN' : !sim.pass ? 'START: TITLE' : ev === 3 ? `START: NIGHT ${night + 1}` : 'START: NEXT');
  function resultHud() {
    const v = [`${sim.score} LAMPS`, `${sim.score} POINTS`, `${sim.hits}/${sim.total}`, `${(sim.best || 0).toFixed ? (sim.best || 0).toFixed(1) : 0}M`][ev];
    if (ev === 2) {
      sheet(); text(h, sim.pass ? 'CLEAR!' : 'NOT ENOUGH', 8, 6, sim.pass ? GOLD : ROSE, { s: sim.pass ? 2 : 1 }); text(h, v, 248, 6, WHITE, { align: 'right', s: 2 });
      if (canGo() && blink()) text(h, go(), W / 2, 181, WHITE, { align: 'center' }); return;
    }
    // written on the sky, with nothing over the town: what she has just done is there to look at
    const y = 12 - Math.round((1 - clamp(pt / 0.2)) * 20);
    text(h, sim.pass ? 'CLEAR!' : 'NOT ENOUGH', W / 2, y, sim.pass ? GOLD : ROSE, { align: 'center', s: 3, shadow: INK }); text(h, v, W / 2, y + 28, WHITE, { align: 'center', s: 2 });
    text(h, !sim.pass ? needText() : newBest ? 'NEW RECORD!' : `BEST ${best(ev)}`, W / 2, y + 47, newBest && sim.pass ? '#7dffa0' : ICE, { align: 'center' }); if (canGo() && blink()) text(h, go(), W / 2 + (ev === 1 ? 44 : 0), 181, WHITE, { align: 'center' });
  }
  // the night's photographs, laid out like a contact sheet: what was in each frame as it was taken
  function sheet() {
    h.fillStyle = INK; h.fillRect(0, 0, W, H);
    const n = sim.photos.length, cols = n > 48 ? 10 : 8, w = cols === 10 ? 24 : 30, hh = cols === 10 ? 18 : 22, x0 = Math.floor((W - cols * w) / 2) + 1, y0 = 26;
    for (let i = 0; i < Math.min(shown, n); i++) {
      const p = sim.photos[i], x = x0 + (i % cols) * w, y = y0 + Math.floor(i / cols) * hh, pw = w - 4, ph = hh - 4; if (y + ph > 178) break;
      h.fillStyle = p.g === 0 ? '#ffe07a' : '#e8ecff'; h.fillRect(x - 1, y - 1, pw + 2, ph + 2); h.fillStyle = '#0d1138'; h.fillRect(x, y, pw, ph); h.fillStyle = '#1c225c'; h.fillRect(x, y + ph - 6, pw, 4); h.fillStyle = '#4a3a80'; h.fillRect(x, y + ph - 2, pw, 2);
      for (let k = 0; k < 5; k++) { h.fillStyle = '#8a96e0'; h.fillRect(x + Math.floor(rnd(i * 9 + k) * pw), y + Math.floor(rnd(i * 5 + k * 3) * (ph - 6)), 1, 1); }
      if (p.none) continue;
      const cx = x + pw / 2 + (p.x * pw) / 74, cy = y + ph / 2 + (p.y * ph) / 54; h.save(); h.beginPath(); h.rect(x, y, pw, ph); h.clip();
      for (let k = 12; k >= 0; k--) { h.fillStyle = k < 2 ? '#ffffff' : p.big ? (k < 7 ? '#ffc86a' : '#a06a4a') : k < 7 ? '#9cd8ff' : '#4a70b0'; h.fillRect(Math.round(cx - p.dx * k), Math.round(cy - p.dy * k), k < 2 ? 2 : 1, k < 2 ? 2 : 1); } h.restore();
    }
  }
  function pauseHud() {
    h.fillStyle = INK; for (let j = 0; j < H; j++) for (let i = j & 1; i < W; i += 2) h.fillRect(i, j, 1, 1);
    if (countdown > 0) { text(h, String(Math.ceil(countdown / 0.6)), W / 2, 76, GOLD, { align: 'center', s: 5 }); return; }
    text(h, 'PAUSED', W / 2, 54, WHITE, { align: 'center', s: 2 });
    MENU.forEach((m, i) => { text(h, m, W / 2 - 22, 84 + i * 14, i === menu ? GOLD : WHITE); if (i === menu && blink()) text(h, '>', W / 2 - 34, 84 + i * 14, GOLD); });
  }

  // ---------- the sub display: always two lines, what it is and what to press ----------
  const l1 = $('l1'), l2 = $('l2');
  function words() {
    const t = touchMode, R = t ? L('赤', 'red') : '←→', U = t ? '▲' : '↑', D = t ? '▲▼' : '↑↓', ST = t ? 'START' : 'Enter';
    if (paused) return countdown > 0 ? [L('もうすぐ再開', 'Here we go'), L('ボタンに指を置いて', 'Fingers on the buttons')] : [[L('▶ つづける', '▶ Continue'), L('▶ この種目を最初から', '▶ This event again'), L('▶ タイトルへ', '▶ Title')][menu], L(`${D}でえらび、${t ? '赤' : 'Enter'}で決定`, `${D} choose, ${t ? 'red' : 'Enter'} to go`)];
    if (phase === 'title') return [pick === 0 ? L('4種目で、ひと晩を越えろ', 'Four events, one night') : L('この種目だけ練習', 'Practise just this one'), picks() > 1 ? L(`${D}でえらび、${ST}で開始`, `${D} choose, ${ST} to begin`) : L(`${ST}で始める`, `${ST} to begin`)];
    if (phase === 'result') return [rest ? L('15分遊んだよ、指を休めよう', 'Fifteen minutes: rest your hands') : sim.pass ? [L('町に灯りが戻った！', 'The town is lit!'), L('みごとな花火！', 'What a show!'), L('いい写真が撮れた！', 'Lovely photographs!'), L('夜空を跳び越えた！', 'Clean over the town!')][ev] : L('あと少し届かなかった', 'Not quite this time'), canGo() ? L(`${ST}で${mode === 'one' ? 'もう一度' : sim.pass ? 'つぎへ' : 'タイトルへ'}`, `${ST} ${mode === 'one' ? 'to go again' : sim.pass ? 'to go on' : 'for the title'}`) : '\u00a0'];
    const how = [
      [L('10秒でどこまで灯せるか', 'How far can ten seconds light?'), L(`${t ? '赤いボタン' : R}を連打`, `Drum ${t ? 'the red buttons' : R}`)],
      [L('雲の切れ間に花火を咲かせる', 'Burst it in a gap in the cloud'), L(`${U}長押しで高さ、離すと発射`, `Hold ${U} for height, let go`)],
      [L('流れ星が枠に入ったら撮る', 'Shoot each star in its frame'), t ? L('左は左の赤、右は右の赤', 'Left red and right red') : L('左は←、右は→', '← for left, → for right')],
      [L('屋根の端で踏み切って跳ぶ', 'Leap from the end of the roof'), L(`${R}で走り、${U}長押しで角度`, `${R} to run, hold ${U} to jump`)],
    ][ev];
    if (phase !== 'play') return how;
    if (ev === 0 && !sim.started) how[0] = L('漕ぎ始めたらスタート', 'It starts when you do');
    if (ev === 1 && sim.hold > 0) how[0] = L('切れ間の高さで離す！', 'Let go at the gap’s height!'); else if (ev === 1 && Math.abs(sim.wind) > 0.42) how[0] = L(`${sim.wind > 0 ? '右' : '左'}へ強い風、先を読んで`, `Strong wind ${sim.wind > 0 ? 'right' : 'left'}: aim ahead`);
    if (ev === 3) {
      const p = sim.phase;
      if (p === 'hold') how[0] = L('緑になったら離す！', 'Let go when it turns green!'); if (p === 'air') how[0] = sim.ufo && sim.air > S.LEAP.down ? L('なにか刺さった！', 'Stuck in something!') : L('どこまで飛ぶか…', 'How far...'); if (p === 'fall') how[0] = L('踏み外した！端の手前で離す', 'Off the end! Let go before it');
      if (p === 'down') how[0] = L(`${sim.tries.length}回目${sim.dist.toFixed(1)}m、最高${sim.best.toFixed(1)}m`, `Go ${sim.tries.length}: ${sim.dist.toFixed(1)}m, best ${sim.best.toFixed(1)}m`);
    }
    return how;
  }
  function plate() { const [a, b] = words(); if (l1.textContent !== a) l1.textContent = a; if (l2.textContent !== b) l2.textContent = b; }

  // ---------- the buttons ----------
  function tap(side) { if (paused) return menuPick(); if (phase === 'title') return start(); if (phase === 'result') return onward(); if (phase === 'play') inp.taps.push(side); }
  function start() {
    if (paused) return menuPick();
    if (phase === 'title') { au.play('start'); return pick === 0 ? begin('night', 0) : begin('one', pick - 1); }
    if (phase === 'result') return onward();
    pause();
  }
  function upDown(d) {
    if (paused) { if (countdown <= 0) { menu = (menu - d + 3) % 3; au.play('tick'); } return; }
    if (phase === 'title') { const p = clamp(pick + d, 0, picks() - 1); if (p !== pick) { pick = p; au.play('tick'); } return; }
    if (d > 0 && phase === 'play') inp.upHit = true;
  }
  const letUp = () => { if (held.up) { held.up = false; inp.upLet = true; } };
  const KEYS = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'up', KeyW: 'up', Space: 'up', ArrowDown: 'down', KeyS: 'down' };
  function push(k) { if (k === 'L') tap(-1); if (k === 'R') tap(1); if (k === 'up') { held.up = true; upDown(1); } if (k === 'down') { held.down = true; upDown(-1); } if (k === 'start') start(); }
  function let_(k) { if (k === 'up') letUp(); if (k === 'down') held.down = false; }
  on(window, 'keydown', (e) => {
    const k = KEYS[e.code]; if (k || e.code === 'Enter') e.preventDefault(); if (e.repeat) return; touchMode = false;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (paused) resume(); else pause(); return; }
    if (e.code === 'Enter') push('start'); else if (k) push(k);
  });
  on(window, 'keyup', (e) => { if (KEYS[e.code]) let_(KEYS[e.code]); });
  const press = (b) => { b.classList.add('on'); push(b.dataset.k); }, release = (b) => { b.classList.remove('on'); let_(b.dataset.k); };
  // Touches, read the way HYPER PROP had to learn to on iPhone: from touchstart with the
  // default cancelled, a finger still down never a new press, the same red button twice
  // within 30ms one press (two fingers may share a button, one after the other), and every
  // touch event checked against e.touches, because iOS drops a touchstart that lands in the
  // instant another finger lifts - which is what drumming is. A touch within 1.3 radii of a
  // red button is that button, the nearer one.
  const down = new Map(), known = new Set(), last = { L: -1e9, R: -1e9 }, reds = [...root.querySelectorAll('[data-k="L"], [data-k="R"]')];
  const near = (x, y) => { let b = null, bd = 1.3; for (const p of reds) { const r = p.getBoundingClientRect(), d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) / (p.offsetWidth / 2); if (d < bd) { bd = d; b = p; } } return b; };
  const buttonOf = (t) => { const b = t.target instanceof Element ? t.target.closest('[data-k]') : null; return b && root.contains(b) ? b : near(t.clientX, t.clientY); };
  const adopt = (t, fresh) => { known.add(t.identifier); const b = buttonOf(t); if (b) { down.set(t.identifier, b); fresh.push(b); } };
  function sync(e, fresh) {
    const now = new Set(); for (const t of e.touches) { now.add(t.identifier); if (!known.has(t.identifier)) adopt(t, fresh); }
    for (const id of known) if (!now.has(id)) { known.delete(id); const b = down.get(id); if (b) { down.delete(id); release(b); } }
  }
  function pressAll(fresh, ts) { for (const b of fresh) { const k = b.dataset.k; if (k === 'L' || k === 'R') { if (ts - last[k] < 30) { b.classList.add('on'); continue; } last[k] = ts; } press(b); } }
  on(root, 'touchstart', (e) => { touchMode = true; let hit = false; const fresh = []; for (const t of e.changedTouches) { if (buttonOf(t)) hit = true; if (!known.has(t.identifier)) adopt(t, fresh); } sync(e, fresh); if (hit) e.preventDefault(); pressAll(fresh, e.timeStamp); }, { passive: false });
  const lift = (e) => { let hit = false; for (const t of e.changedTouches) { known.delete(t.identifier); const b = down.get(t.identifier); if (b) { hit = true; down.delete(t.identifier); release(b); } } const fresh = []; sync(e, fresh); if ((hit || fresh.length) && e.type === 'touchend' && e.cancelable) e.preventDefault(); pressAll(fresh, e.timeStamp); };
  on(root, 'touchend', lift, { passive: false }); on(root, 'touchcancel', lift);
  on(root, 'touchmove', (e) => { const fresh = []; sync(e, fresh); pressAll(fresh, e.timeStamp); }, { passive: true });
  on(root, 'dblclick', (e) => e.preventDefault()); on(root, 'contextmenu', (e) => e.preventDefault());
  let mouse = null;
  on(root, 'pointerdown', (e) => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('[data-k]'); if (b) { mouse = b; press(b); } });
  on(window, 'pointerup', () => { if (mouse) { release(mouse); mouse = null; } }); on(window, 'blur', letUp);
  const ta = document.documentElement.style.touchAction; document.documentElement.style.touchAction = 'manipulation'; offs.push(() => { document.documentElement.style.touchAction = ta; });

  // ---------- the clock: rules at 120 a second, a picture whenever the screen wants one ----------
  const DT = 1 / 120; let lastT = 0, acc = 0;
  function frame(now) { raf = requestAnimationFrame(frame); acc += Math.min(0.1, (now - lastT) / 1000 || 0); lastT = now; while (acc >= DT) { step(DT); acc -= DT; } draw(); plate(); }
  raf = requestAnimationFrame(frame);
  const off = () => { cancelAnimationFrame(raf); au.dispose(); offs.forEach((f) => f()); g.dispose(); };
  // for the test pages: drive it by hand
  off.api = { step, draw, plate, push, let_, X, inp, cv, begin, card, play, finish, toTitle, get sim() { return sim; }, get phase() { return phase; }, get ev() { return ev; }, stop() { cancelAnimationFrame(raf); }, set(o) { if ('night' in o) night = o.night; if ('lit' in o) lit = o.lit; if ('reached' in o) rec.reached = o.reached; if ('pick' in o) pick = o.pick; } };
  return off;
}
