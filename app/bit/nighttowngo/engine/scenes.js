// The four pictures. Each takes the state of its event and draws all of it: what is behind,
// the lamps that are lit in it, and what stands in front.
import { W, H } from './gfx.js';
import { text, GOLD, ICE, ROSE, WHITE, DIM, INK } from './text.js';

export const C = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const flat = (a) => new Float32Array(a.flatMap(C));
export const SKY = {
  dusk: flat(['#090b26', '#0f1238', '#181b50', '#262768', '#3c3680', '#5c4890', '#80609c']),
  deep: flat(['#060820', '#0a0c2e', '#10133e', '#191c52', '#262866', '#383476', '#544484']),
  star: flat(['#04061c', '#070a28', '#0c1036', '#131848', '#1c225c', '#2a2c6c', '#40387c']),
  rail: flat(['#080a24', '#0e1136', '#171a4e', '#242566', '#38327c', '#56448c', '#7a5c98']),
};
const WARM = [1, 0.76, 0.42], mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const rnd = (n) => { n = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16; return (n >>> 0) / 4294967296; };
export { mix, clamp, rnd };

// ---------- 1: the lights ----------
// The places the current reaches, by how far it has come (the order baked into the picture).
export const PLACES = [[0.0, 'ROOM'], [0.09, 'HOMES'], [0.24, 'STREET'], [0.44, 'STATION'], [0.56, 'TOWERS'], [0.80, 'WHEEL'], [0.92, 'BRIDGE']];
export const LAMPS = 12480;       // lamps in the whole town
export const lampsAt = (l) => Math.round(LAMPS * Math.pow(clamp(l), 1.35));
export function drawLights(g, h, s) {
  const lv = s.level, glow = clamp(lv * 1.1);
  g.ambient([0.17, 0.19, 0.3], [-0.55, 0.6, 0.55, 0.32], [0.7, 0.8, 1]);
  g.sky({ cols: SKY.dusk, t: s.t, moon: [38, 34, 9], stars: 0.62 - glow * 0.34, horizon: 120, glow: [0.34 * glow, 0.19 * glow, 0.12 * glow] });
  g.town('hill', 0, 0, W, H, 0, 0, lv, s.t);
  if (s.level2 !== undefined) g.town('hill', 0, 0, W, H, 0, 0, lv, s.t, { split: 128, level2: s.level2 });
  // her own lamp, as bright as she is pedalling, and the town's light coming back up
  const x = 62, y = 183, px = 112, b = clamp(s.power), fl = b * (0.94 + 0.06 * Math.sin(s.t * 31));
  g.light(px + 9, y - 42, 14, 96, 1.25 * fl, WARM); g.light(150, 120, 40, 190, 0.42 * glow, [1, 0.7, 0.45]);
  g.sprite('sets', 'wash', 176, y - 10); g.sprite('sets', 'deck', 0, 176); g.sprite('sets', 'plant0', 24, y - 3); g.sprite('sets', 'plant1', 236, y + 3); g.sprite('sets', 'plant0', 212, y - 2);
  g.sprite('sets', 'pole', px, y - 1);
  // the cable from the dynamo to the pole, a pulse running along it for every turn of the crank
  for (let i = 0; i <= 74; i++) { const u = i / 74, cx = x - 22 + u * 72, cy = y + 1 + Math.sin(u * Math.PI) * 3; g.rect(cx, cy, 1, 1, C('#1c1a34')); if (b > 0.1 && Math.abs(((s.t * 2.6 + 9 - u) % 0.34)) < 0.05) g.addRect(cx, cy, 1, 1, [1, 0.8, 0.4], b); }
  const hard = s.power > 0.12 && !s.calm; g.sprite('cast', hard ? `pedal${s.crank & 7}` : `ride${s.crank & 6}`, x, y);
  g.sprite('sets', 'globe', px + 9, y - 42, { add: [0.55 * fl, 0.4 * fl, 0.14 * fl] });
  if (b > 0.03) { g.glow(px + 9, y - 41, 14 + 40 * fl, [1, 0.72, 0.36], 0.55 * fl); g.disc(px + 9.5, y - 40.5, 1.6 + 1.8 * fl, [1, 0.98, 0.86]); }
  for (const p of s.sparks || []) g.addRect(p.x, p.y, 1, 1, [1, 0.85, 0.5], clamp(p.l * 2));
}
export function hudLights(h, s) {
  // the way the current takes, drawn as a line of places
  const x0 = 58, w = 140, y = 9; h.fillStyle = INK; h.fillRect(x0 - 2, y - 2, w + 4, 7); h.fillStyle = '#2a2c5c'; h.fillRect(x0 - 1, y - 1, w + 2, 5);
  const p = Math.round(w * s.level); for (let i = 0; i < p; i++) { h.fillStyle = i > p - 4 ? '#fffbe0' : i / w < 0.44 ? '#ffb84a' : i / w < 0.8 ? '#ffd86a' : '#8fe6ff'; h.fillRect(x0 + i, y, 1, 3); }
  for (const [o] of PLACES.slice(1)) { const q = x0 + Math.round(w * o); h.fillStyle = s.level >= o ? '#ffffff' : '#6a70b0'; h.fillRect(q, y - 1, 1, 5); }
  const need = x0 + Math.round(w * s.need); h.fillStyle = INK; h.fillRect(need - 3, y + 5, 7, 5); h.fillStyle = s.level >= s.need ? '#7dffa0' : '#ff6a7a'; h.fillRect(need, y + 5, 1, 1); h.fillRect(need - 1, y + 6, 3, 1); h.fillRect(need - 2, y + 7, 5, 1);
  text(h, s.time.toFixed(1), 6, 6, s.time < 3 ? ROSE : WHITE, { s: 2 });
  text(h, 'LAMPS', 250, 5, DIM, { align: 'right' }); text(h, lampsAt(s.level), 250, 14, GOLD, { align: 'right' });
  const at = [...PLACES].reverse().find(([o]) => s.level >= o); text(h, at[1], 128, 20, s.placeT > 0 && Math.floor(s.placeT * 12) % 2 ? WHITE : GOLD, { align: 'center' });
}

// ---------- 2: the fireworks ----------
const INKC = C('#0b0a1e');
const CLOUDS = flat(['#12143a', '#1f2352', '#343a72', '#565c98', '#8c90c4']);
export const MORTAR = { x: 128, y: 166 };
export const FIRE = [['#ffd45a', '#ff8a3c'], ['#ff5a7a', '#ffb0c0'], ['#58d8ff', '#c8f4ff'], ['#7dff8a', '#e4ffc0'], ['#c88aff', '#ffc4ff'], ['#ffffff', '#ffd45a']];
export function drawFire(g, h, s) {
  g.ambient([0.18, 0.2, 0.31], [0.5, 0.6, 0.5, 0.3], [0.7, 0.8, 1]);
  // every burst is a lamp in the sky: the cloud, the town, the water and she all take it
  for (const b of s.bursts) { const k = clamp(1 - b.age / 1.5), c = C(FIRE[b.hue][0]); g.light(b.x, b.y, 34, b.good ? 250 : 120, (b.good ? 1.5 : 0.95) * k * k * (0.8 + 0.2 * Math.sin(b.age * 60)), c); }
  if (s.muzzle > 0) g.light(MORTAR.x, MORTAR.y - 4, 16, 90, 1.5 * s.muzzle, [1, 0.7, 0.4]);
  if (s.hold > 0) g.light(MORTAR.x - 12, MORTAR.y, 12, 52, 0.7 + 0.2 * Math.sin(s.t * 40), [1, 0.62, 0.3]);
  const lit = s.town ?? 1;
  g.sky({ cols: SKY.deep, t: s.t, moon: [212, 26, 8], stars: 0.8, horizon: 146, glow: [0.2 * lit, 0.12 * lit, 0.1 * lit] });
  if (s.holes.length) g.cloud({ t: s.t, drift: s.drift, band: s.band || [14, 104], holes: s.holes, shade: CLOUDS });
  // the hole to put it in: a rim that breathes, and how high it is
  for (const k of s.holes) { const a = 0.35 + 0.25 * Math.sin(s.t * 5); for (let i = 0; i < 40; i++) { const u = i / 40 * Math.PI * 2 + s.t * 0.4; if (i % 4 < 2) g.addRect(k.x + Math.cos(u) * k.r * 0.9, k.y + Math.sin(u) * k.r * 0.82, 1, 1, [0.7, 0.85, 1], a); } }
  g.town('river', 0, 0, W, H, 0, 0, lit, s.t);
  for (const b of s.bursts) drawBurst(g, b);
  for (const r of s.shells) { for (let i = 0; i < r.trail.length; i++) { const [x, y] = r.trail[i], a = 1 - i / r.trail.length; g.addRect(x, y, 1, 1, [1, 0.75, 0.4], a * 0.9); if (i % 3 === 0) g.addRect(x + Math.round(Math.sin(i * 9.1) * 1.4), y + 1, 1, 1, [1, 0.5, 0.2], a * 0.5); } g.glow(r.x, r.y, 7, [1, 0.7, 0.4], 0.8); g.rect(r.x - 1, r.y - 1, 2, 2, [1, 0.97, 0.8]); }
  g.water(147, 26, s.t, [0.015, 0.025, 0.06]);
  g.sprite('sets', 'bank', 0, 180); const gy = 184;
  g.sprite('sets', `sock${s.sock}`, s.wind < 0 ? 236 : 20, gy - 4, {}); g.sprite('sets', 'crate', 182, gy - 1);
  g.sprite('cast', 'mortar', MORTAR.x, gy); g.sprite('cast', s.pose, MORTAR.x - 33, gy + 1);
  if (s.hold > 0) { const fx = MORTAR.x - 15, fy = gy - 11; g.glow(fx, fy, 9, [1, 0.6, 0.25], 0.8); g.rect(fx - 1, fy - 1, 2, 2, [1, 0.96, 0.7]); }
  if (s.muzzle > 0) { g.glow(MORTAR.x, MORTAR.y - 4, 26 * s.muzzle, [1, 0.72, 0.4], 0.9); g.disc(MORTAR.x, MORTAR.y - 3, 6 * s.muzzle, [1, 0.95, 0.75]); }
  for (const p of s.smoke || []) g.disc(p.x, p.y, p.r, [0.3, 0.32, 0.5], clamp(p.l) * 0.5);
  // how high it will go: a sight climbing the sky as the fuse is held
  if (s.hold > 0) { const y = Math.round(s.aimY); for (let x = (Math.floor(s.t * 14) % 6) - 6; x < W; x += 6) { g.rect(x, y, 3, 1, INKC); g.addRect(x, y - 1, 3, 1, [1, 0.9, 0.5], 0.85); } for (let q = MORTAR.y - 14; q > y; q -= 5) g.addRect(MORTAR.x, q, 1, 2, [1, 0.85, 0.5], 0.5); for (const d of [-1, 1]) for (let i = 0; i < 4; i++) g.rect(MORTAR.x + d * (7 + i) - (d < 0 ? 0 : 0), y - 3 + i, 1, 7 - 2 * i, [1, 0.88, 0.45]); g.rect(MORTAR.x - 1, y - 1, 3, 3, [1, 1, 0.9]); }
}
export function drawBurst(g, b) {
  const [c0, c1] = FIRE[b.hue].map(C), n = b.good ? 3 : 1, t = b.age;
  if (!b.good) { g.glow(b.x, b.y, 30 + t * 10, c0, clamp(0.8 - t * 0.7) * 0.5); return; }
  if (t < 0.12) g.glow(b.x, b.y, 60, [1, 1, 0.9], 1 - t * 6);
  g.glow(b.x, b.y, b.size * 1.5, c0, clamp(0.55 - t * 0.4));
  // three shells of sparks one inside another, each spark drawing its own line out and
  // drooping as it dies, its tip twinkling at the end
  for (let ring = 0; ring < n; ring++) {
    const m = [52, 34, 18][ring], e = 1 - Math.exp(-t * 4.6), col = ring === 1 ? c1 : c0, len = 16;
    for (let i = 0; i < m; i++) {
      const a = (i + (ring & 1) * 0.5) / m * Math.PI * 2 + b.id, R = b.size * [1, 0.7, 0.38][ring] * (0.9 + 0.16 * rnd(b.id * 31 + i + ring * 100)); const life = clamp(2 - t * (1 + 0.4 * rnd(i + b.id)));
      if (life <= 0) continue; const ca = Math.cos(a), sa = Math.sin(a), tw = t > 0.95 && rnd(Math.floor(t * 20) + i * 7) < 0.5 ? 0.15 : 1, back = 0.62 * clamp(1.25 - t * 0.55);
      for (let q = len; q >= 0; q--) { const k = e * (1 - back * q / len), fall = 13 * t * t * k * k; g.addRect(b.x + ca * R * k, b.y + sa * R * k + fall, 1, 1, col, life * tw * Math.pow(1 - q / (len + 1), 1.6) * (q ? 0.8 : 1)); }
      const fall = 13 * t * t * e * e, x = b.x + ca * R * e, y = b.y + sa * R * e + fall; if (t < 1) { g.addRect(x, y, 2, 2, [1, 1, 0.9], life * tw * 0.85); } else g.addRect(x, y, 1, 1, [1, 1, 0.9], life * tw);
    }
  }
}
export function hudFire(h, s) {
  text(h, 'SHELLS', 6, 5, DIM); for (let i = 0; i < s.total; i++) { h.fillStyle = INK; h.fillRect(5 + i * 7, 14, 7, 7); h.fillStyle = i < s.left ? '#ffcf4a' : '#33366a'; h.fillRect(6 + i * 7, 15, 5, 5); if (i < s.left) { h.fillStyle = '#fff6c4'; h.fillRect(7 + i * 7, 16, 2, 1); } }
  text(h, 'POINTS', 250, 5, DIM, { align: 'right' }); text(h, s.points, 250, 14, GOLD, { align: 'right' }); text(h, `/${s.need}`, 250, 24, s.points >= s.need ? '#7dffa0' : DIM, { align: 'right' });
  const n = Math.round(Math.abs(s.wind) * 10), a = s.wind < 0 ? '<' : '>'; text(h, 'WIND', 128, 5, DIM, { align: 'center' }); text(h, n ? (s.wind < 0 ? a.repeat(Math.min(3, Math.ceil(n / 3))) + ` ${n}` : `${n} ` + a.repeat(Math.min(3, Math.ceil(n / 3)))) : 'CALM', 128, 14, ICE, { align: 'center' });
}

// ---------- 3: the shooting stars ----------
export const FRAME = { w: 74, h: 54, y: 66, x: [66, 190] };
export function drawStars(g, h, s) {
  g.ambient([0.19, 0.22, 0.36], [0.1, 0.8, -0.2, 0.3], [0.66, 0.78, 1]);
  for (const m of s.meteors) if (m.on) g.light(m.x, m.y, 30, 170, 0.62 * m.k, m.big ? [1, 0.8, 0.5] : [0.7, 0.88, 1]);
  for (let i = 0; i < 2; i++) if (s.snap[i] > 0) g.light(i ? 162 : 94, 138, 20, 70, 1.4 * s.snap[i], [0.9, 0.95, 1]);
  const lit = s.town ?? 1;
  g.sky({ cols: SKY.star, t: s.t, moon: [0, 0, 0], stars: 1.25, horizon: 138, glow: [0.17 * lit, 0.1 * lit, 0.1 * lit] });
  // the Milky Way, a slope of dust
  for (let i = 0; i < 150; i++) { const u = rnd(i * 3 + 1), v = rnd(i * 3 + 2) + rnd(i * 5 + 7) - 1, x = u * 290 - 10, y = 104 - u * 96 + v * 24; g.addRect(x, y, 1, 1, [0.5, 0.56, 0.95], (0.1 + 0.26 * rnd(i + 9)) * (1 - Math.abs(v))); }
  g.town('view', 0, 4, W, H - 4, 0, 0, lit, s.t);
  for (const m of s.meteors) if (m.on) drawMeteor(g, m);
  g.sprite('sets', 'hill', 0, 176); g.sprite('sets', 'bush', 14, 186); g.sprite('sets', 'bush', 246, 187, { flip: 1 });
  g.sprite('cast', 'camL', 94, 176, { add: [0.3 * s.snap[0], 0.3 * s.snap[0], 0.35 * s.snap[0]] }); g.sprite('cast', 'camR', 162, 176, { add: [0.3 * s.snap[1], 0.3 * s.snap[1], 0.35 * s.snap[1]] });
  g.sprite('cast', s.pose, 128, 180);
  // the two viewfinders
  for (let i = 0; i < 2; i++) {
    const x = FRAME.x[i] - FRAME.w / 2, y = FRAME.y - FRAME.h / 2, k = s.snap[i], c = s.good[i] > 0 ? [1, 0.85, 0.35] : s.miss[i] > 0 ? [1, 0.35, 0.45] : [0.86, 0.92, 1], q = 9, kick = k > 0.6 ? 1 : 0, X = x + kick, Y = y + kick, w = FRAME.w - kick * 2, hh = FRAME.h - kick * 2;
    if (k > 0) g.addRect(x + 1, y + 1, FRAME.w - 2, FRAME.h - 2, [0.55, 0.6, 0.75], k * k * 0.55);
    for (const [cx, cy, dx, dy] of [[X, Y, 1, 1], [X + w, Y, -1, 1], [X, Y + hh, 1, -1], [X + w, Y + hh, -1, -1]]) { g.rect(dx > 0 ? cx : cx - q, dy > 0 ? cy : cy - 2, q, 2, c); g.rect(dx > 0 ? cx : cx - 2, dy > 0 ? cy : cy - q, 2, q, c); }
    const mx = FRAME.x[i], my = FRAME.y; for (const [dx, dy, ww, h2] of [[-9, 0, 5, 1], [5, 0, 5, 1], [0, -8, 1, 4], [0, 5, 1, 4]]) g.rect(mx + dx, my + dy, ww, h2, c, 0.6);
  }
}
export function drawMeteor(g, m) {
  const n = m.big ? 46 : 32, c = m.big ? [1, 0.78, 0.42] : [0.62, 0.84, 1];
  for (let i = 0; i < n; i++) { const a = 1 - i / n; g.addRect(m.x - m.dx * i * 1.15, m.y - m.dy * i * 1.15, i < 5 ? 2 : 1, i < 5 ? 2 : 1, i < 7 ? [1, 1, 0.95] : c, a * a * m.k); if (i % 5 === 2) g.addRect(m.x - m.dx * i * 1.15 + (rnd(i + m.id) - 0.5) * 5, m.y - m.dy * i * 1.15 + (rnd(i * 3 + m.id) - 0.5) * 5, 1, 1, c, a * 0.5 * m.k); }
  g.glow(m.x, m.y, m.big ? 15 : 10, c, 0.9 * m.k); g.rect(m.x - 1, m.y - 1, 3, 3, [1, 1, 0.96]); if (m.big) g.rect(m.x - 2, m.y, 5, 1, [1, 1, 0.96]);
}
export function hudStars(h, s) {
  text(h, 'FILM', 6, 5, DIM); text(h, s.film, 6, 14, WHITE); text(h, 'SHOTS', 250, 5, DIM, { align: 'right' }); text(h, s.hits, 250, 14, GOLD, { align: 'right' }); text(h, `/${s.need}`, 250, 24, s.hits >= s.need ? '#7dffa0' : DIM, { align: 'right' });
  if (s.combo > 2) text(h, `${s.combo} IN A ROW`, 128, 8, s.combo > 11 ? GOLD : ICE, { align: 'center' });
}

// ---------- 4: the leap from the night train ----------
export const PX_M = 18, ROOF_Y = 142, LAND_Y = 158, CAR = 192;
export function drawTrain(g, h, s) {
  // s.cam: the picture's left edge along the line, s.camY how far it has risen, in pixels;
  // s.nose: where the front of the train is; s.x, s.y: her, y down the picture before camY
  const cy = Math.round(s.camY), cam = s.cam, lx = Math.round(s.x - cam), ly = Math.round(s.y + cy);
  g.ambient([0.2, 0.22, 0.34], [-0.4, 0.75, 0.45, 0.36], [0.74, 0.82, 1]);
  const head = s.nose - cam; g.light(head - 6, ROOF_Y + cy + 14, 16, 60, 0.5, WARM);
  if (s.from != null && s.y > ROOF_Y - 60) g.light(lx + 20, LAND_Y + cy + 4, 30, 80, 0.35, WARM);
  if (s.ufo) g.light(s.ufo.x - cam - 16, s.ufo.y + cy - 60, 34, 84, 0.75, [0.86, 0.84, 1]);
  g.sky({ cols: SKY.rail, t: s.t, moon: [198 - cam * 0.004, 40 + cy * 0.12, 13], stars: 0.8, horizon: 150 + cy * 0.2, scroll: [cam * 0.01, 0], glow: [0.26, 0.15, 0.11] });
  g.town('far', 0, 50 + Math.round(cy * 0.22), W, 110, cam * s.farK, 0, s.town ?? 1, s.t);
  g.rect(0, 160 + Math.round(cy * 0.22), W, 60, C('#0f1130'));
  g.town('mid', 0, 78 + Math.round(cy * 0.5), W, 120, cam * 0.36, 0, 1, s.t); g.rect(0, 198 + Math.round(cy * 0.5), W, 60, C('#0d0f2a'));
  const by = ROOF_Y + 47 + cy;
  // the arcade beyond the end of the line
  for (let x = Math.max(s.line, Math.floor(cam / 96) * 96); x < cam + W; x += 96) { if (x + 96 < cam) continue; g.sprite('sets', 'arcade', x - cam, LAND_Y + cy + 33); g.glow(x - cam + 12, LAND_Y + cy + 17, 13, WARM, 0.4); g.glow(x - cam + 60, LAND_Y + cy + 17, 13, WARM, 0.4); }
  for (let x = Math.floor(cam / 64) * 64; x < Math.min(cam + W, s.line); x += 64) g.sprite('sets', 'via', x - cam, by + 44);
  // the train: the engine at the front, coaches behind it as far as can be seen
  const f = g.gl && s.nose - 172 - cam; g.sprite('sets', 'nose', f, by);
  for (let x = f - CAR; x > -CAR - 10; x -= CAR) g.sprite('sets', 'car', x, by);
  if (head < W + 40) { for (let i = 0; i < 5; i++) g.glow(head + 14 + i * 22, by - 17 + i * 3, 9 + i * 7, [1, 0.9, 0.66], 0.42 - i * 0.07); g.disc(head - 5, by - 17, 2.4, [1, 0.98, 0.88]); }
  for (const w of s.wind || []) g.addRect(w.x, w.y, w.w, 1, [0.6, 0.7, 1], w.a);
  if (s.pose && !s.ufo) g.sprite('cast', s.pose, lx, ly);
  if (s.from !== null && s.from !== undefined) for (let m = 10; m <= 120; m += 5) { const x = Math.round(s.from + m * PX_M - cam); if (x < -4 || x > W + 4 || x + cam < s.line) continue; const y = LAND_Y + cy + 1, ten = m % 10 === 0; g.rect(x, y - (ten ? 15 : 8), 1, ten ? 15 : 8, C('#d8e0ff')); if (ten) { g.rect(x - 9, y - 24, 19, 10, C('#0b0a1e')); g.rect(x - 8, y - 23, 17, 8, C('#24306a')); text(h, m, x + 1, y - 22, WHITE, { align: 'center', outline: false }); } }
  if (s.from !== null && s.from !== undefined) for (const [m, c, k] of [[s.need, '#7dffa0', 1], [s.best, '#ffcf4a', s.best > 0]]) if (k) { const x = Math.round(s.from + m * PX_M - cam); if (x > -10 && x < W + 10) { const y = LAND_Y + cy; g.rect(x, y - 44, 2, 44, C(c)); for (let q = 0; q < 12; q++) { const w = Math.sin(s.t * 6 + q * 0.7) * 1.2; g.rect(x + 2 + q, y - 44 + w, 1, 9, C(c)); } g.glow(x, y - 40, 16, C(c), 0.45); } }
  if (s.ufo) { const x = Math.round(s.ufo.x - cam), y = Math.round(s.ufo.y + cy); g.sprite('ufo', s.ufo.name, x, y); if (s.pose) g.sprite('cast', s.pose, lx, ly); if (s.ufo.name[0] === 'd') g.glow(x, y - 42, 30, [0.8, 0.7, 1], 0.26); }
  if (s.brake) for (let i = 0; i < 14; i++) g.addRect(head - 30 - Math.random() * 130, by - 2 - Math.random() * 7, 2, 1, [1, 0.7, 0.3], 0.9 * s.brake);
  for (const p of s.puffs || []) g.disc(p.x - cam, p.y + cy, p.r, C(p.c || '#c8d0f0'), clamp(p.l));
  if (s.angle !== undefined) {   // the angle opening like a fan ahead of her, green where it carries furthest
    const ox = lx + 12, oy = ly - 20, dot = (r, d, c, w = 1) => { const u = d * Math.PI / 180; h.fillStyle = c; h.fillRect(Math.round(ox + Math.cos(u) * r - (w - 1) / 2), Math.round(oy - Math.sin(u) * r - (w - 1) / 2), w, w); };
    for (let d = 0; d <= 82; d++) for (let r = 34; r <= 42; r++) dot(r, d, INK, 2); for (let d = 1; d <= 81; d++) { const ok = Math.abs(d - s.ideal) < 8; for (let r = 36; r <= 40; r++) dot(r, d, d > s.angle ? (ok ? '#2c7a52' : '#2c3070') : ok ? '#7dffa0' : '#ffcf4a'); }
    for (let r = 14; r <= 44; r++) { dot(r, s.angle, INK, 3); } for (let r = 14; r <= 44; r++) dot(r, s.angle, WHITE); text(h, Math.round(s.angle), ox + 52, oy - 40, Math.abs(s.angle - s.ideal) < 8 ? '#7dffa0' : WHITE);
  }
}
export function hudTrain(h, s) {
  text(h, 'SPEED', 6, 5, DIM); h.fillStyle = INK; h.fillRect(5, 13, 52, 7); h.fillStyle = '#2a2c5c'; h.fillRect(6, 14, 50, 5); const p = Math.round(50 * clamp(s.speed)); for (let i = 0; i < p; i++) { h.fillStyle = i > 40 ? '#ff6a7a' : i > 26 ? '#ffcf4a' : '#7ad8ff'; h.fillRect(6 + i, 14, 1, 5); }
  for (let i = 0; i < 3; i++) { const v = s.tries[i]; text(h, v === undefined ? '-' : v === 'F' ? 'FOUL' : v.toFixed(1), 250, 5 + i * 10, v === undefined ? DIM : v === 'F' ? ROSE : v === s.best ? GOLD : WHITE, { align: 'right' }); }
  if (s.toEdge !== undefined && s.toEdge < 20) { text(h, `EDGE ${Math.max(0, s.toEdge).toFixed(0)}M`, 128, 8, s.toEdge < 12 ? ROSE : WHITE, { align: 'center' }); }
  text(h, `/${s.need}M`, 250, 37, s.best >= s.need ? '#7dffa0' : DIM, { align: 'right' }); if (Math.abs(s.wind || 0) > 0.3) text(h, `WIND ${s.wind > 0 ? '>' : '<'} ${Math.abs(s.wind).toFixed(1)}`, 6, 23, ICE);
  if (s.dist !== undefined) text(h, `${s.dist.toFixed(1)}M`, 128, 8, GOLD, { align: 'center', s: 2 });
}

// ---------- the title: the hill above the town, and everything the night has in it ----------
export function drawTitle(g, h, s) {
  g.ambient([0.2, 0.23, 0.36], [-0.5, 0.6, 0.5, 0.34], [0.7, 0.8, 1]);
  for (const b of s.bursts) { const k = clamp(1 - b.age / 1.5); g.light(b.x, b.y, 30, 200, 1.1 * k * k, C(FIRE[b.hue][0])); }
  g.sky({ cols: SKY.star, t: s.t, moon: [222, 30, 10], stars: 1.1, horizon: 142, glow: [0.24 * s.level, 0.14 * s.level, 0.12 * s.level] });
  g.town('view', 0, 4, W, H - 4, 0, 0, s.level, s.t);
  for (const b of s.bursts) drawBurst(g, b); for (const m of s.meteors) drawMeteor(g, m);
  g.sprite('sets', 'hill', 0, 176); g.sprite('sets', 'bush', 14, 186); g.sprite('sets', 'bush', 246, 187, { flip: 1 });
  g.sprite('cast', s.pose, 128, 180);
}
