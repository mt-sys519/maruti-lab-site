// ピンデッキの物理。ピンは輪郭どおりの回転体の剛体、球は球。
// 固定の細かい刻みで先に計算して記録し、画面は記録を再生する(スマホのコマ落ちで当たり判定が崩れない)。
import { LANE_HW as HW0, KICK_X as KX0, HEAD_Z as HZ0, PIT_Z as PZ0, PIT_Y, CUSHION_Z as CZ0, GUTTER_Y, BALL_R, BALL_M, PIN_H, PIN_M, PIN_CG, PIN_SPOTS as SP0, pinRadius, pinSlope, rng } from './spec.js';
import { hypot, sq, root5, sin, cos, exp } from './exact.js';   // 機種が違っても同じ崩れ方になるように、計算の最後の桁までそろえる

// 跳ね返りは規格の試験値(ピン .67、球 .70)を、試験の速さ2.5m/sでの値とし、速い当たりほど小さく、遅い当たりほど大きくする。
// 硬い樹脂と木がつぶれて失う分は速さとともに増えるため(e ∝ v^-p)。頭や底の端に当たると、ピン自体がしなって失う分も増える。
export const T = {
  eBall: .70, ePin: .67, eDeck: .50, eKick: .70, eBack: .25, ep: .2, eLow: .4, bend: 0,
  muBall: .07, muPin: .28, muDeck: .18, muKick: .2, muBack: .3, muBallDeck: .2,
  spot: .003, massVar: .015, jitBall: .5, jitPin: 1.5, eVar: .06,
  belt: .62, flap: .15,   // 奥の床は動く帯で、倒れたピンと球を幕の下へ運び出す(速さ m/s、幕の裾がめくれる高さ m)
  settle: .35,            // 床や壁に、これより遅く当たった時は跳ねない(m/s)
  law: 1, poisson: 1, pMin: .25, dt: 1 / 500, dtSlow: 1 / 300, iters: 8, crr: .03,
};
// 割れも凹みもしない素材どうしの当たりは粘弾性で、失う割合が速さの1/5乗で増える(Brilliantov)。
// 規格の試験(2.5m/s前後で .67〜.70)と、遅い当たりの実測(1.25m/sで .76〜.80)の両方に合う。
export const rest = (e, v) => T.law ? Math.max(.05, 1 - (1 - e) * root5(Math.max(v, .1) / 2.5)) : e * Math.pow(Math.max(v, T.eLow) / 2.5, -T.ep);
// ── ピンの形: 断面(高さh, 半径方向ρ)の符号つき距離を表にしておく ──
const GH = 2e-3, H0 = -.14, NH = 332, NR = 101, SDF = new Float32Array(NH * NR);
{
  const pts = []; for (let i = 0; i <= 600; i++) { const h = PIN_H * i / 600; pts.push([h, pinRadius(h)]); }
  pts.unshift([0, 0]);
  for (let i = 0; i < NH; i++) for (let j = 0; j < NR; j++) {
    const h = H0 + i * GH, r = j * GH; let best = 1e9;
    for (let k = 0; k < pts.length - 1; k++) { const [a, b] = pts[k], [c, d] = pts[k + 1], x = c - a, y = d - b, t = Math.max(0, Math.min(1, ((h - a) * x + (r - b) * y) / (x * x + y * y + 1e-18))), e = h - a - t * x, f = r - b - t * y, q = e * e + f * f; if (q < best) best = q; }
    SDF[i * NR + j] = Math.sqrt(best) * (h > 0 && h < PIN_H && r < pinRadius(h) ? -1 : 1);
  }
}
let gH = 0, gR = 0; // sdf()の勾配
function sdf(h, r) {
  let a = (h - H0) / GH, b = r / GH; a = a < 0 ? 0 : a > NH - 1.001 ? NH - 1.001 : a; b = b > NR - 1.001 ? NR - 1.001 : b;
  const i = a | 0, j = b | 0, u = a - i, v = b - j, k = i * NR + j, A = SDF[k], B = SDF[k + 1], C = SDF[k + NR], D = SDF[k + NR + 1];
  gH = ((C - A) * (1 - v) + (D - B) * v) / GH; gR = ((B - A) * (1 - u) + (D - C) * u) / GH;
  return (A * (1 - v) + B * v) * (1 - u) + (C * (1 - v) + D * v) * u;
}
// 輪郭に内側から接する球の列(ピン同士の当たりに使う)
const SPH = [.45, 1.2, 2, 2.8, 3.6, 4.4, 5.2, 6, 6.8, 7.6, 8.4, 9.1, 9.8, 10.5, 11.2, 11.9, 12.6, 13.3].map(i => { const h = i * .0254, r = pinRadius(h), s = pinSlope(h); return [h + r * s - PIN_CG, r * Math.sqrt(1 + s * s)]; }).concat([[PIN_H - .0322 - PIN_CG, .0322]]);
const RING_LO = [.75, 2.25, 3.4, 4, 4.6, 5.2, 6].map(i => [i * .0254 - PIN_CG, pinRadius(i * .0254)]);
const RING_HI = [9, 11, 12, 12.7, 13.2, 13.6, 14, 14.4, 14.7].map(i => [i * .0254 - PIN_CG, pinRadius(i * .0254)]);
const BASE_H = -PIN_CG, BASE_R = pinRadius(0);
function inertia() { let m = 0, a = 0, t = 0; for (let i = 0; i < 400; i++) { const h = (i + .5) * PIN_H / 400, r = pinRadius(h), d = r * r; m += d; a += d * r * r / 2; t += d * (r * r / 4 + sq(h - PIN_CG)); } return [t / m, a / m]; }
const KA = inertia()[1], KT = 13.9 * sq(.0254); // 横向きの回りにくさは規格の値(回転半径の2乗 13.90平方インチ)

class Body {
  constructor(m, it, ia, ball) { this.m = m; this.im = 1 / m; this.it = it; this.ia = ia; this.iit = 1 / it; this.iia = 1 / ia; this.ball = ball; this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.u = [0, 1, 0]; this.pv = [0, 0, 0]; this.pw = [0, 0, 0]; this.sleep = !ball; this.fz = false; this.still = 0; this.out = this.gone = false; this.floor = false; this.vn0 = 0; this.lr = -1; }
  axis() { const [x, y, z, w] = this.q, u = this.u; u[0] = 2 * (x * y - w * z); u[1] = 1 - 2 * (x * x + z * z); u[2] = 2 * (y * z + w * x); }
  // 逆慣性テンソル×ベクトル
  inv(o, x, y, z) { const u = this.u, d = (u[0] * x + u[1] * y + u[2] * z) * (this.iia - this.iit), k = this.iit; o[0] = x * k + u[0] * d; o[1] = y * k + u[1] * d; o[2] = z * k + u[2] * d; }
  move(dt) {
    const { p, v, w, u, q, pv, pw } = this;
    p[0] += (v[0] + pv[0]) * dt; p[1] += (v[1] + pv[1]) * dt; p[2] += (v[2] + pv[2]) * dt;
    // 角運動量を保って回す
    const d = (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) * (this.ia - this.it), L0 = w[0] * this.it + u[0] * d, L1 = w[1] * this.it + u[1] * d, L2 = w[2] * this.it + u[2] * d;
    const ax = (w[0] + pw[0]) * dt / 2, ay = (w[1] + pw[1]) * dt / 2, az = (w[2] + pw[2]) * dt / 2, [x, y, z, s] = q;
    let a = x + ax * s + ay * z - az * y, b = y + ay * s + az * x - ax * z, c = z + az * s + ax * y - ay * x, e = s - ax * x - ay * y - az * z; const n = 1 / Math.sqrt(a * a + b * b + c * c + e * e);
    q[0] = a * n; q[1] = b * n; q[2] = c * n; q[3] = e * n; this.axis(); if (!this.ball) this.inv(w, L0, L1, L2);
    pv[0] = pv[1] = pv[2] = pw[0] = pw[1] = pw[2] = 0;
  }
}
const TEN = { spots: SP0, hw: HW0, kick: KX0, head: HZ0, pit: PZ0, back: CZ0 };
const tmp = [0, 0, 0], tm2 = [0, 0, 0];

export function makeDeck({ pins, ball, seed = 1, tMax = 5, rec = true, still = false, geo = null }) {
  // geo: 場の寸法。何も渡さなければ規格の10本
  const { spots: PIN_SPOTS, hw: LANE_HW, kick: KICK_X, head: HEAD_Z, pit: PIT_Z, back: CUSHION_Z } = geo ?? TEN, N = PIN_SPOTS.length, KEY = Math.max(16, N);
  const rand = rng(seed), P = PIN_SPOTS.map((s, i) => {
    if (!pins[i]) return null; const k = 1 + rand.g(T.massVar), PM = PIN_M * k * (geo?.mass ?? 1), b = new Body(PM, PM * KT, PM * KA, false), at = pins[i] === true ? s : pins[i], j = pins[i] === true ? T.spot : 0;
    b.p = [at[0] + rand.g(j), PIN_CG, at[1] + rand.g(j)]; b.id = i; const a = rand() * Math.PI; b.q = [0, sin(a), 0, cos(a)]; return b;
  });
  const bm = ball.m ?? BALL_M, kb = sq(ball.rg ?? .0635), B = new Body(bm, bm * kb, bm * kb, true); B.id = 'ball'; B.p = [...ball.p]; B.v = [...ball.v]; B.w = [...ball.w]; if (ball.q) B.q = [...ball.q]; B.axis();
  const all = P.filter(Boolean).concat(B), live = P.filter(Boolean); if (geo) for (const b of live) b.fz = true;
  let t = 0, hitT = -1, quiet = 0, acc = 0, done = false, C = [], nC = 0, dt = T.dt;
  const pool = [], hits = [], frames = [], prev = new Map(), touched = new Map(), FR = 1 / 120;
  const snap = () => { const a = new Float32Array(N * 7 + 7); for (let i = 0; i <= N; i++) { const b = i < N ? P[i] : B; if (!b) { a[i * 7 + 1] = -9; a[i * 7 + 6] = 1; } else { a.set(b.p, i * 7); a.set(b.q, i * 7 + 3); } } frames.push(a); };
  if (rec) snap();

  // 接触を1つ登録。nは b→a の向き(bがnullなら固定物)、dはすき間(負なら食い込み)
  function add(a, b, x, y, z, nx, ny, nz, d, e, mu, kind) {
    const ra0 = x - a.p[0], ra1 = y - a.p[1], ra2 = z - a.p[2]; let rb0 = 0, rb1 = 0, rb2 = 0;
    let vx = a.v[0] + a.w[1] * ra2 - a.w[2] * ra1, vy = a.v[1] + a.w[2] * ra0 - a.w[0] * ra2, vz = a.v[2] + a.w[0] * ra1 - a.w[1] * ra0;
    if (b) { rb0 = x - b.p[0]; rb1 = y - b.p[1]; rb2 = z - b.p[2]; vx -= b.v[0] + b.w[1] * rb2 - b.w[2] * rb1; vy -= b.v[1] + b.w[2] * rb0 - b.w[0] * rb2; vz -= b.v[2] + b.w[0] * rb1 - b.w[1] * rb0; }
    const vn = vx * nx + vy * ny + vz * nz;
    if (d > 0 && d + vn * dt > .0006) return; // この刻みでは届かない
    const c = pool[nC] || (pool[nC] = { ra: [0, 0, 0], rb: [0, 0, 0], n: [0, 0, 0], s: [0, 0, 0], r: [0, 0, 0], jn: 0, js: 0, jr: 0, jp: 0 }); nC++;
    c.a = a; c.b = b; c.e = e; c.j2 = 0; c.ra[0] = ra0; c.ra[1] = ra1; c.ra[2] = ra2; c.rb[0] = rb0; c.rb[1] = rb1; c.rb[2] = rb2; c.n[0] = nx; c.n[1] = ny; c.n[2] = nz; c.mu = mu; c.d = d; c.kind = kind; c.jn = c.js = c.jr = c.jp = 0; c.x = x; c.z = z; const bt = kind === 'pit' ? -T.belt : 0;
    // 接線はすべる向き
    let tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - bt - vn * nz, l = Math.sqrt(tx * tx + ty * ty + tz * tz);
    if (l < 1e-5) { if (Math.abs(nx) < .7) { tx = 0; ty = nz; tz = -ny; } else { tx = -nz; ty = 0; tz = nx; } l = Math.sqrt(tx * tx + ty * ty + tz * tz); }
    c.s[0] = tx / l; c.s[1] = ty / l; c.s[2] = tz / l; c.r[0] = ny * c.s[2] - nz * c.s[1]; c.r[1] = nz * c.s[0] - nx * c.s[2]; c.r[2] = nx * c.s[1] - ny * c.s[0];
    c.bs = bt * c.s[2]; c.br = bt * c.r[2]; c.mn = eff(c, c.n); c.ms = eff(c, c.s); c.mr = eff(c, c.r);
    if (vn < (b ? -.15 : -T.settle)) { let q = Math.min(.92, rest(e, -vn)); if (!a.ball) q *= bendLoss(a, ra0, ra1, ra2); if (b && !b.ball) q *= bendLoss(b, rb0, rb1, rb2); c.tar = -q * vn; } else c.tar = 0; if (d > 0) c.tar = Math.max(c.tar, -d / dt); c.vn = vn;
  }
  // 重心から遠い端に当たるほど、ピンがしなって震え、跳ね返りに戻らない
  function bendLoss(b, x, y, z) { const h = Math.abs(x * b.u[0] + y * b.u[1] + z * b.u[2]) - .06; return h > 0 ? 1 - T.bend * Math.min(1, sq(h / .16)) : 1; }
  function eff(c, n) { const f = (b, r) => { if (b.fz) return 0; const x = r[1] * n[2] - r[2] * n[1], y = r[2] * n[0] - r[0] * n[2], z = r[0] * n[1] - r[1] * n[0]; b.inv(tmp, x, y, z); return b.im + x * tmp[0] + y * tmp[1] + z * tmp[2]; }; return 1 / (f(c.a, c.ra) + (c.b ? f(c.b, c.rb) : 0) || 1e9); }
  function vel(c, n, V, W) { const A = c.a, r = c.ra, v = A[V], w = A[W]; let s = n[0] * (v[0] + w[1] * r[2] - w[2] * r[1]) + n[1] * (v[1] + w[2] * r[0] - w[0] * r[2]) + n[2] * (v[2] + w[0] * r[1] - w[1] * r[0]);
    if (c.b) { const v = c.b[V], w = c.b[W], r = c.rb; s -= n[0] * (v[0] + w[1] * r[2] - w[2] * r[1]) + n[1] * (v[1] + w[2] * r[0] - w[0] * r[2]) + n[2] * (v[2] + w[0] * r[1] - w[1] * r[0]); } return s; }
  function push(c, n, j, V, W) { const f = (b, r, j) => { if (b.fz) return; const v = b[V], w = b[W], k = j * b.im; v[0] += n[0] * k; v[1] += n[1] * k; v[2] += n[2] * k; b.inv(tm2, (r[1] * n[2] - r[2] * n[1]) * j, (r[2] * n[0] - r[0] * n[2]) * j, (r[0] * n[1] - r[1] * n[0]) * j); w[0] += tm2[0]; w[1] += tm2[1]; w[2] += tm2[2]; }; f(c.a, c.ra, j); if (c.b) f(c.b, c.rb, -j); }
  const E = e => e * (1 + (rand() * 2 - 1) * T.eVar);
  // 当たる向きの小さなばらつき(同じ組が触れているあいだは同じ値を使う)
  function jit(key, sd) { let j = touched.get(key); if (!j || t - j[2] > .03) j = [rand.g(sd * Math.PI / 180), rand.g(sd * Math.PI / 180), t]; j[2] = t; touched.set(key, j); return j; }

  // 点(x,y,z)が固定物に対してどれだけ沈んでいるか。上面・側面のうち浅いほうへ押し出す
  function ground(a, x, y, z, mu, e) {
    const ax = Math.abs(x);
    if (z > PIT_Z) {
      if (ax <= LANE_HW) { if (y > .02) return; const side = LANE_HW - ax, back = z - PIT_Z; if (y > -.012 || (-y < side && -y < back)) add(a, null, x, y, z, 0, 1, 0, y, E(e), mu, 'deck'); else if (side < back) { if (side < .05) add(a, null, x, y, z, Math.sign(x), 0, 0, -side, .3, mu, 'edge'); } else if (back < .05) add(a, null, x, y, z, 0, 0, -1, -back, .3, mu, 'edge'); }
      else { const d = y - GUTTER_Y; if (d < .02) { if (d > -.02) add(a, null, x, y, z, 0, 1, 0, d, E(e), mu, 'gutter'); else if (z - PIT_Z < .05) add(a, null, x, y, z, 0, 0, -1, PIT_Z - z, .3, mu, 'edge'); } }
    } else { const d = y - PIT_Y; if (d < .02) add(a, null, x, y, z, 0, 1, 0, d, .1, .8, 'pit'); }
  }
  // 平面(法線n)にいちばん近いピンの表面の点を、胴と頭から1つずつ
  function extreme(a, rings, nx, ny, nz) {
    const u = a.u, k = u[0] * nx + u[1] * ny + u[2] * nz; let dx = -nx + k * u[0], dy = -ny + k * u[1], dz = -nz + k * u[2]; const l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l < 1e-4) { dx = u[1]; dy = -u[0]; dz = 0; } else { dx /= l; dy /= l; dz /= l; }
    let best = 1e9, i = 0; for (let j = 0; j < rings.length; j++) { const s = rings[j][0] * k - rings[j][1] * l; if (s < best) { best = s; i = j; } }
    const [h, r] = rings[i]; ex[0] = a.p[0] + u[0] * h + dx * r; ex[1] = a.p[1] + u[1] * h + dy * r; ex[2] = a.p[2] + u[2] * h + dz * r; return ex;
  }
  const ex = [0, 0, 0];
  // 直線の縁(axis方向)とピン。縁の上でピンにいちばん近い点を探す
  function edge(a, ox, oy, oz, ax, lo, hi, mu) {
    const u = a.u, p = a.p; const f = s => { const x = (ax === 0 ? s : ox) - p[0], y = oy - p[1], z = (ax === 2 ? s : oz) - p[2], h = x * u[0] + y * u[1] + z * u[2]; const rx = x - h * u[0], ry = y - h * u[1], rz = z - h * u[2], r = Math.sqrt(rx * rx + ry * ry + rz * rz); const d = sdf(h + PIN_CG, r); eg[0] = rx; eg[1] = ry; eg[2] = rz; eg[3] = r; return d; };
    // 軸との最近点から始めて少しだけ下る
    const c0 = ax === 0 ? p[0] : p[2], du = ax === 0 ? u[0] : u[2], den = 1 - du * du; let s = c0;
    if (den > .02) { const w0 = ax === 0 ? 0 : p[0] - ox, w1 = p[1] - oy, w2 = ax === 0 ? p[2] - oz : 0, dot = u[0] * w0 + u[1] * w1 + u[2] * w2; let q = -dot / den; q = Math.max(-PIN_CG, Math.min(PIN_H - PIN_CG, q)); s = c0 + du * q; }
    s = Math.max(lo, Math.min(hi, s)); let d = f(s); if (d > .06) return; let st = .02;
    for (let i = 0; i < 10; i++) { const a1 = Math.min(hi, s + st), b1 = Math.max(lo, s - st), d1 = f(a1), d2 = f(b1); if (d1 < d && d1 <= d2) { s = a1; d = d1; } else if (d2 < d) { s = b1; d = d2; } else st *= .45; }
    d = f(s); if (d > .02 || eg[3] < 1e-5) return; const r = eg[3]; let nx = -(gH * u[0] + gR * eg[0] / r), ny = -(gH * u[1] + gR * eg[1] / r), nz = -(gH * u[2] + gR * eg[2] / r); const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    if (d < -.03) return; add(a, null, ax === 0 ? s : ox, oy, ax === 2 ? s : oz, nx / l, ny / l, nz / l, d, .25, mu, 'edge');
  }
  const eg = [0, 0, 0, 0];
  function pinWorld(a) {
    const p = a.p, u = a.u, near = p[2] - .26 < PIT_Z;
    if (p[1] < .32) {
      // 底の輪
      const l = Math.sqrt(u[0] * u[0] + u[2] * u[2]); let dx, dy, dz;
      if (l < 1e-5) { dx = 1; dy = 0; dz = 0; } else { dx = u[1] * u[0] / l; dy = -l; dz = u[1] * u[2] / l; if (u[1] < 0) { } }
      const qx = u[1] * dz - u[2] * dy, qy = u[2] * dx - u[0] * dz, qz = u[0] * dy - u[1] * dx, cx = p[0] + u[0] * BASE_H, cy = p[1] + u[1] * BASE_H, cz = p[2] + u[2] * BASE_H;
      for (let k = 0; k < (u[1] > .985 ? 4 : 1); k++) { const c = k === 0 ? BASE_R : k === 1 ? -BASE_R : 0, s = k === 2 ? BASE_R : k === 3 ? -BASE_R : 0; ground(a, cx + dx * c + qx * s, cy + dy * c + qy * s, cz + dz * c + qz * s, T.muDeck, T.eDeck); }
      if (u[1] < .97) { let e = extreme(a, RING_LO, 0, 1, 0); ground(a, e[0], e[1], e[2], T.muDeck, T.eDeck); if (u[1] < .6) { e = extreme(a, RING_HI, 0, 1, 0); ground(a, e[0], e[1], e[2], T.muDeck, T.eDeck); } }
      if (u[1] < .97 || p[1] < PIN_CG - .02) {
        if (p[2] + .25 > PIT_Z) for (const s of [-1, 1]) if (Math.abs(p[0] - s * LANE_HW) < .26) edge(a, s * LANE_HW, 0, 0, 2, PIT_Z, HEAD_Z + 1.5, T.muDeck);
        if (near && Math.abs(p[2] - PIT_Z) < .26) { edge(a, 0, 0, PIT_Z, 0, -LANE_HW, LANE_HW, T.muDeck); if (Math.abs(p[0]) > LANE_HW - .2) edge(a, 0, GUTTER_Y, PIT_Z, 0, Math.sign(p[0]) > 0 ? LANE_HW : -KICK_X, Math.sign(p[0]) > 0 ? KICK_X : -LANE_HW, T.muDeck); }
      }
    }
    if (Math.abs(p[0]) > KICK_X - .26) { const s = Math.sign(p[0]); for (const R of [RING_LO, RING_HI]) { const e = extreme(a, R, -s, 0, 0), d = KICK_X - s * e[0]; if (d < .03) add(a, null, e[0], e[1], e[2], -s, 0, 0, d, E(T.eKick), T.muKick, 'kick'); } const bx = s * (KICK_X) - p[0] - u[0] * BASE_H; const dd = s * bx - BASE_R * Math.sqrt(1 - u[0] * u[0]); if (dd < .02) add(a, null, s * KICK_X, p[1] + u[1] * BASE_H, p[2] + u[2] * BASE_H, -s, 0, 0, dd, E(T.eKick), T.muKick, 'kick'); }
    if (p[2] < CUSHION_Z + .26) for (const R of [RING_LO, RING_HI]) { const e = extreme(a, R, 0, 0, 1), d = e[2] - CUSHION_Z; if (d < .03 && d > -.12 && e[1] > PIT_Y + T.flap) add(a, null, e[0], e[1], e[2], 0, 0, 1, d, E(T.eBack), T.muBack, 'back'); }
  }
  function ballPin(a) {
    const p = a.p, u = a.u; let x = B.p[0] - p[0], y = B.p[1] - p[1], z = B.p[2] - p[2]; if (x * x + y * y + z * z > .13) return;
    // すでに近い場合は、実際に触れる瞬間の位置まで球を進めてから向きを決める
    const vx = B.v[0] - a.v[0], vy = B.v[1] - a.v[1], vz = B.v[2] - a.v[2]; let d = 0, h = 0, r = 0, rx = 0, ry = 0, rz = 0, adv = 0;
    for (let i = 0; i < 4; i++) { h = x * u[0] + y * u[1] + z * u[2]; rx = x - h * u[0]; ry = y - h * u[1]; rz = z - h * u[2]; r = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1e-9; d = sdf(h + PIN_CG, r) - BALL_R; if (i === 0) { ex2 = d; if (d < 0) break; } const g = (gH * (vx * u[0] + vy * u[1] + vz * u[2]) + gR * (vx * rx + vy * ry + vz * rz) / r); if (g > -.05) break; const s = Math.min(dt - adv, -d / g); if (s <= 1e-7) break; adv += s; x += vx * s; y += vy * s; z += vz * s; }
    if (ex2 > .03) return;
    let nx = gH * u[0] + gR * rx / r, ny = gH * u[1] + gR * ry / r, nz = gH * u[2] + gR * rz / r; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    if (ex2 < .004) { const j = jit(a.id + 'b', T.jitBall), c = cos(j[0]), s = sin(j[0]), q = nx * c - nz * s; nz = nx * s + nz * c; nx = q; }
    add(B, a, B.p[0] - nx * BALL_R, B.p[1] - ny * BALL_R, B.p[2] - nz * BALL_R, nx, ny, nz, ex2, E(T.eBall), T.muBall, 'bp');
  }
  let ex2 = 0;
  // 2本の軸(線分)どうしの距離が、太さの合計より離れていれば、触れるはずがない(本数が多い時の手間を省く。結果は変わらない)
  function far(a, b, x, y, z) {
    const u = a.u, w = b.u, L0 = -PIN_CG, L1 = PIN_H - PIN_CG, k = u[0] * w[0] + u[1] * w[1] + u[2] * w[2], d = x * u[0] + y * u[1] + z * u[2], e = x * w[0] + y * w[1] + z * w[2], den = 1 - k * k;
    let s = den > 1e-6 ? (k * e - d) / den : 0; s = s < L0 ? L0 : s > L1 ? L1 : s; let t = k * s + e; if (t < L0) { t = L0; s = k * t - d; s = s < L0 ? L0 : s > L1 ? L1 : s; } else if (t > L1) { t = L1; s = k * t - d; s = s < L0 ? L0 : s > L1 ? L1 : s; }
    const p = x + u[0] * s - w[0] * t, q = y + u[1] * s - w[1] * t, r = z + u[2] * s - w[2] * t; return p * p + q * q + r * r > .0182;   // (.0605×2 + .0135)²
  }
  function pinPin(a, b) {
    let x = a.p[0] - b.p[0], y = a.p[1] - b.p[1], z = a.p[2] - b.p[2]; const D = x * x + y * y + z * z; if (D > .2) return; if (a.u[1] > .999 && b.u[1] > .999 && D > .0225 && Math.abs(y) < .1) return;
    if (far(a, b, x, y, z)) return;
    let b1 = .012, b2 = .012, s1 = null, s2 = null;
    for (let k = 0; k < 2; k++) { const A = k ? b : a, S = k ? a : b, u = S.u, v = A.u; const ox = A.p[0] - S.p[0], oy = A.p[1] - S.p[1], oz = A.p[2] - S.p[2];
      const h0 = ox * u[0] + oy * u[1] + oz * u[2], hv = v[0] * u[0] + v[1] * u[1] + v[2] * u[2];
      for (let i = 0; i < SPH.length; i++) { const c = SPH[i][0], h = h0 + c * hv; if (h < -PIN_CG - .08 || h > PIN_H - PIN_CG + .08) continue; const rx = ox + v[0] * c - h * u[0], ry = oy + v[1] * c - h * u[1], rz = oz + v[2] * c - h * u[2], r2 = rx * rx + ry * ry + rz * rz; if (r2 > .0169) continue; const r = Math.sqrt(r2) || 1e-9, d = sdf(h + PIN_CG, r) - SPH[i][1];
        if (d < b2) { const nx = gH * u[0] + gR * rx / r, ny = gH * u[1] + gR * ry / r, nz = gH * u[2] + gR * rz / r, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, q = [A, S, A.p[0] + v[0] * c - nx / l * SPH[i][1], A.p[1] + v[1] * c - ny / l * SPH[i][1], A.p[2] + v[2] * c - nz / l * SPH[i][1], nx / l, ny / l, nz / l, d];
          if (d < b1) { if (s1 && sq(s1[2] - q[2]) + sq(s1[3] - q[3]) + sq(s1[4] - q[4]) > .0016) { s2 = s1; b2 = b1; } s1 = q; b1 = d; } else if (s1 && sq(s1[2] - q[2]) + sq(s1[3] - q[3]) + sq(s1[4] - q[4]) > .0016) { s2 = q; b2 = d; } } } }
    if (!s1) return; const j = b1 < .003 ? jit(a.id * N + b.id, T.jitPin) : null, e = E(T.ePin);
    for (const s of [s1, s2]) if (s) { let [, , , , , nx, ny, nz] = s; if (j) { nx += j[0]; nz += j[1]; const l = Math.sqrt(nx * nx + ny * ny + nz * nz); nx /= l; ny /= l; nz /= l; } add(s[0], s[1], s[2], s[3], s[4], nx, ny, nz, s[8], e, T.muPin, 'pp'); }
  }
  function ballWorld() {
    const p = B.p, ax = Math.abs(p[0]); if (p[2] > PIT_Z) { if (ax < LANE_HW) { if (p[1] < BALL_R + .02) add(B, null, p[0], p[1] - BALL_R, p[2], 0, 1, 0, p[1] - BALL_R, 0, T.muBallDeck, 'deck'); } else { const d = p[1] - BALL_R - GUTTER_Y; if (d < .02) add(B, null, p[0], p[1] - BALL_R, p[2], 0, 1, 0, d, 0, .2, 'gutter'); } }
    else { const y = p[1], z = p[2] - PIT_Z, l = hypot(y, z); if (y > 0 && l < BALL_R + .01 && ax < LANE_HW) add(B, null, p[0], 0, PIT_Z, 0, y / l, z / l, l - BALL_R, 0, .1, 'edge'); const d = y - BALL_R - PIT_Y; if (d < .02) add(B, null, p[0], y - BALL_R, p[2], 0, 1, 0, d, .1, .6, 'pit'); }
    if (ax > KICK_X - BALL_R - .02) { const s = Math.sign(p[0]); add(B, null, s * KICK_X, p[1], p[2], -s, 0, 0, KICK_X - ax - BALL_R, .3, .2, 'kick'); }
    if (p[2] < CUSHION_Z + BALL_R + .02 && (p[1] > PIT_Y + BALL_R + .03 || t - hitT < .8 || Math.abs(B.v[2]) > 1.5) && p[2] > CUSHION_Z) add(B, null, p[0], p[1], CUSHION_Z, 0, 0, 1, p[2] - CUSHION_Z - BALL_R, .15, .3, 'back');
  }
  // 本数が多い場では、止まったピンを動かない物として扱い、上に寄りかかったピンも支える。強く押されたピンと、支えを失うピンだけを起こす
  function wake(g) {
    const up = b => { b.sleep = b.fz = false; b.still = 0; b.v[1] -= g; pinWorld(b); }; let any = false;
    for (let i = 0; i < nC; i++) { const c = pool[i], a = c.a, b = c.b; if (!b || a.sleep === b.sleep) continue; const s = a.sleep ? a : b, o = a.sleep ? b : a, v = o.v[0] * o.v[0] + o.v[1] * o.v[1] + o.v[2] * o.v[2]; if (c.vn < -.09 || v > .0225 && c.d < .0006 || c.d < -.004) { up(s); any = true;
      for (const q of live) if (q.sleep && !q.gone && q.u[1] < .97 && (q.p[1] > .075 || Math.abs(q.u[1]) > .22)) { const x = q.p[0] - s.p[0], z = q.p[2] - s.p[2]; if (x * x + z * z < .15) up(q); } } }
    if (any) for (let i = 0; i < nC; i++) { const c = pool[i]; c.mn = eff(c, c.n); c.ms = eff(c, c.s); c.mr = eff(c, c.r); }
    for (let i = 0; i < nC; i++) { const c = pool[i]; c.skip = c.a.sleep && (!c.b || c.b.sleep); }
  }
  function step() {
    dt = hitT < 0 || t - hitT < 1.1 ? T.dt : T.dtSlow; nC = 0; const g = 9.81 * dt;
    for (const b of all) if (!b.sleep && !b.gone) b.v[1] -= g;
    if (!B.gone) { ballWorld(); for (const a of live) if (!a.gone) ballPin(a); }
    for (let i = 0; i < live.length; i++) { const a = live[i]; if (a.gone) continue; if (!a.sleep) pinWorld(a); for (let j = i + 1; j < live.length; j++) { const b = live[j]; if (!b.gone && !(a.sleep && b.sleep)) pinPin(a, b); } }
    if (geo) wake(g); else {
    // 眠っているピンに当たったら起こす(床の接触もこの刻みから解く)
    const n0 = nC; for (let i = 0; i < n0; i++) { const c = pool[i], f = b => { if (b && b.sleep) { b.sleep = false; b.still = 0; b.v[1] -= g; pinWorld(b); } }; if (c.vn < -.02 || c.d < 0) { f(c.a); f(c.b); } }
    for (let i = 0; i < nC; i++) { const c = pool[i]; if ((c.a.sleep) || (c.b && c.b.sleep)) { c.skip = true; } else c.skip = false; } }
    for (let it = 0; it < T.iters; it++) for (let i = 0; i < nC; i++) {
      const c = pool[i]; if (c.skip) continue;
      let vt = vel(c, c.s, 'v', 'w') - c.bs, m = c.mu * c.jn, o = c.js; c.js = Math.max(-m, Math.min(m, o - vt * c.ms)); if (c.js !== o) push(c, c.s, c.js - o, 'v', 'w');
      vt = vel(c, c.r, 'v', 'w') - c.br; o = c.jr; c.jr = Math.max(-m, Math.min(m, o - vt * c.mr)); if (c.jr !== o) push(c, c.r, c.jr - o, 'v', 'w');
      const vn = vel(c, c.n, 'v', 'w'); o = c.jn; c.jn = Math.max(0, o + (c.tar - vn) * c.mn); if (c.jn !== o) push(c, c.n, c.jn - o, 'v', 'w');
      if (c.d < -.0004) { const k = Math.min(.25 * (-c.d - .0004) / dt, 1.5), q = vel(c, c.n, 'pv', 'pw'); o = c.jp; c.jp = Math.max(0, o + (k - q) * c.mn); if (c.jp !== o) push(c, c.n, c.jp - o, 'pv', 'pw'); }
    }
    // 床に立ったまま、または触れ合ったまま強く押された接触は、近づく速さが0でも、つぶれて押し返す。
    // 押された力積に跳ね返りの割合を掛けて返す(ポアソンの跳ね返り。速さで決めるニュートンの式だけだと、ここの跳ね上がりが抜け落ちる)
    let n2 = 0; if (T.poisson) for (let i = 0; i < nC; i++) { const c = pool[i]; c.j2 = 0; if (c.skip || c.tar > 0 || c.d > .0006 || c.a.ball) continue; const u = c.jn * c.a.im; if (u < T.pMin) continue; c.j2 = c.jn * Math.min(.92, rest(c.e, u)) * T.poisson; n2++; }
    if (n2) { for (let i = 0; i < nC; i++) { const c = pool[i]; if (c.j2 > 0) push(c, c.n, c.j2, 'v', 'w'); }
      for (let it = 0; it < 4; it++) for (let i = 0; i < nC; i++) { const c = pool[i]; if (c.skip) continue; const vn = vel(c, c.n, 'v', 'w'); if (vn < 0) { const j = -vn * c.mn; c.j2 += j; push(c, c.n, j, 'v', 'w'); }
        const m = c.mu * (c.jn + c.j2); let vt = vel(c, c.s, 'v', 'w') - c.bs, o = c.js; c.js = Math.max(-m, Math.min(m, o - vt * c.ms)); if (c.js !== o) push(c, c.s, c.js - o, 'v', 'w'); vt = vel(c, c.r, 'v', 'w') - c.br; o = c.jr; c.jr = Math.max(-m, Math.min(m, o - vt * c.mr)); if (c.jr !== o) push(c, c.r, c.jr - o, 'v', 'w'); } }
    t += dt; acc += dt;
    for (const b of live) { b.floor = b.rest = false; b.fn = 0; }
    for (let i = 0; i < nC; i++) { const c = pool[i]; if (c.skip) continue; if (c.jn > 0) { c.a.rest = true; if (c.b) c.b.rest = true; } if (!c.b) { c.a.floor = true; if (c.n[1] > .5) c.a.fn += c.jn; } if (c.kind === 'bp' && c.jn > 0 && hitT < 0) hitT = t;
      if (c.jn > .12 && c.vn < -.25) { const k = c.b ? (c.kind === 'bp' ? c.b.id + 'B' : Math.min(c.a.id, c.b.id) * KEY + Math.max(c.a.id, c.b.id)) : c.a.id + c.kind, last = prev.get(k); if (last === undefined || t - last > .045) { prev.set(k, t); hits.push({ t, j: c.jn, x: c.x, z: c.z, k: c.a.ball && !c.b ? 'b-' + c.kind : c.kind }); } } }
    let mv = 0;
    for (const b of all) { if (b.sleep || b.gone) continue; b.move(dt); if (b.p[2] < CUSHION_Z - .3 || b.p[1] < -1.5) { b.out = b.gone = true; b.p[1] = -9; continue; } if (b.ball) continue; const v = b.v, w = b.w, s = hypot(v[0], v[1], v[2]), r = hypot(w[0], w[1], w[2]);
      if (b.floor && r > 1e-6) { // 転がりの抵抗。床に押される力に比例し、向きは回転と逆。速さによらず一定なので、最後まで転がってから止まる
        const L = [0, 0, 0], u = b.u, d = (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) * (b.ia - b.it); for (let i = 0; i < 3; i++) L[i] = w[i] * b.it + u[i] * d; const l = hypot(...L), k = Math.max(0, 1 - T.crr * b.fn * (u[1] > .5 ? BASE_R : .055) / (l + 1e-9)); w[0] *= k; w[1] *= k; w[2] *= k; }
      if (b.rest) b.lr = t; b.still = s < (geo ? .07 : .04) && r < (geo ? .7 : .4) && (b.rest || geo && t - b.lr < .05) && b.p[2] > PIT_Z - .05 ? b.still + dt : 0; if (b.still > .15) { b.sleep = true; b.fz = !!geo; v[0] = v[1] = v[2] = w[0] = w[1] = w[2] = 0; }
      if (b.p[2] < PIT_Z - .1 && b.p[1] < PIT_Y + .14 && s < 1.5 || b.p[1] < -1 || Math.abs(b.p[0]) > KICK_X + .43637) { b.out = true; } else if (!b.sleep && !b.out) mv = 1; }
    if (B.p[2] < PIT_Z - .2 && B.p[1] < PIT_Y + BALL_R + .02 && hypot(...B.v) < .4 || Math.abs(B.p[2]) > 30) B.out = true;
    if (B.p[2] < PIT_Z - .1 && B.p[1] < 0) { const k = exp(-3 * dt); B.v[0] *= k; B.v[2] = -T.belt + (B.v[2] + T.belt) * k; B.w[0] *= k; B.w[2] *= k; }
    if (rec) while (acc >= FR) { acc -= FR; snap(); }
    if (tail) return true; quiet = !mv && (still || B.p[2] < PIT_Z - .1 || t > 3) ? quiet + dt : 0; done = quiet > .05 || t > tMax; return done;
  }
  // 本数が決まった後も、奥の帯に運ばれて見えなくなるまでを続けて記録する。戻り値: まだ続きがあるか
  let tail = false; function more() { if (!done) return false; tail = true; if (t > 9 || all.every(b => b.gone || b.sleep && b.p[2] > PIT_Z - .05)) return false; step(); return true; }
  const result = () => ({ t, hitT, hits, frames, ok: quiet > 0, stand: P.map(b => b && !b.out && b.u[1] > .93 && b.p[2] > PIT_Z - .01 && b.p[1] > PIN_CG - .03 ? [b.p[0], b.p[2]] : null) });
  return { step, more, result, hits, frames, B, P, run() { while (!step()); return result(); }, get t() { return t; }, get done() { return done; } };
}
;(globalThis.__bf ??= {})['deck.js'] = '3c0a697808';
