// 対戦のランクの球。磨いた金属に、星を彫る。色のほかに、面の向き(彫り)と粗さも1枚に入れて、転がると光が動くようにする
// 絵は [色] と [彫り] の2つ。彫りは、球の向きからのずれ(金属)か、面の向きそのもの(ダイヤ)
import { st, mix } from './prize.js';
const C = [.660, .476, .581], X = [.751, -.417, -.512], Y = [-.002, .774, -.633], { PI, cos, sin, abs, max, min, hypot, atan2, acos, floor, round } = Math;
const TX = .0062, aa = (e, d) => st(e + TX * .8, e - TX * .8, d);            // d が e より小さい所で1。境目は、絵の1ドットぶんだけぼかす
// 裏側にも同じ星を彫る。まん中からの角度(ro)と、まわりの角度(ph)
const polar = (x, y, z, o) => { let c = x * C[0] + y * C[1] + z * C[2], s = 1; if (c < 0) { c = -c; s = -1; } const u = (x * X[0] + y * X[1] + z * X[2]) * s, v = x * Y[0] + y * Y[1] + z * Y[2]; o.s = s; o.ro = acos(min(1, c)); o.ph = atan2(u, v); return o; };
const P = {}, V = [0, 0];
// 角が n 本の星。長さ R、谷 r。V に、その面が傾く向き。返すのは、ふちまでの距離(中が正)。side は、角の右か左か
let side = 0; const star = (n, R, r, ro, ph) => { const a = PI / n, k = round(ph / (2 * a)), q = ph - k * 2 * a, f = abs(q), px = ro * cos(f), py = ro * sin(f), ex = r * cos(a) - R, ey = r * sin(a), L = hypot(ex, ey), nx = ey / L, ny = -ex / L; side = max(-1, min(1, q * ro / TX)) * min(1, (a - f) * ro / TX); const g = k * 2 * a, vx = nx, vy = ny * side; V[0] = vx * cos(g) - vy * sin(g); V[1] = vx * sin(g) + vy * cos(g); return -((px - R) * nx + py * ny); };
// 面の傾き(まわりの向き ph を上=Y とした2方向)を、球の向きに直して足す
const tilt = (N, a, b, k) => { for (let i = 0; i < 3; i++) N[i] += (Y[i] * a + X[i] * P.s * b) * k; };
const around = (N, ph, k) => tilt(N, -sin(ph), cos(ph), k), out = (N, ph, k) => tilt(N, cos(ph), sin(ph), k);
// 輪の彫り: 幅 w の丸いみぞか盛り上がり
const ring = (N, at, w, k) => { const d = (P.ro - at) / w; if (abs(d) < 1) out(N, P.ph, d * k * (1 - d * d) * 2.6); return aa(w, abs(P.ro - at)); };
// 金属の4つ。上がるほど、彫りが増える(星 → 輪 → 放射の筋 → 8本の星と、時計のふちのような刻み)
const METAL = {
  w1: { n: 5, R: .47, r: .20, body: .26, face: .13, rings: [] },
  w2: { n: 5, R: .43, r: .185, body: .20, face: .10, rings: [.555] },
  w3: { n: 5, R: .43, r: .185, body: .20, face: .09, rings: [.555], from: .59, to: 9, rays: 28, dep: .085 },
  w4: { n: 8, R: .45, r: .20, body: .13, face: .07, rings: [.515, .70], from: .535, to: .68, rays: 48, dep: .30, dial: [.050, .27, .72], dialN: [.02, .30, .70] },
};
export function metal(k, o, N, [a, b, c, d], x, y, z, night) { const M = METAL[k]; polar(x, y, z, P); const { ro, ph } = P, e = star(M.n, M.R, M.r, ro, ph), sd = side, inn = aa(0, -e); N[0] = N[1] = N[2] = 0; N[3] = M.body; mix(o, b, 1); let lite = 0;
  if (M.rays && ro > M.from - .02 && ro < M.to + .02) { const f = (ph / (2 * PI) + 1) * M.rays % 1, w = min(.2, TX * M.rays / (2 * PI) / max(.2, sin(ro))), kk = st(M.from - TX, M.from + TX, ro) * st(M.to + TX, M.to - TX, ro), t = max(-1, min(1, f < .25 ? f / w : f < .75 ? (.5 - f) / w : (f - 1) / w)); around(N, ph, t * M.dep * kk); lite = t * kk; }
  if (night) mix(o, a, .30 - .30 * lite * (M.dep > .2 ? 1 : .8)); else if (lite < 0) mix(o, a, -lite * .10);
  if (M.dial) { const q = aa(M.rings[0], ro), D = night ? M.dialN : M.dial; mix(o, D, q); mix(o, a, q * .35 * st(.25, .52, ro)); }
  let rg = 0; for (const at of M.rings) rg = max(rg, ring(N, at, .020, .60)); mix(o, c, rg * (night ? 1 : .4));
  // 星のまわりの、細いみぞ
  const gap = aa(0, -e - .020) * (1 - inn); mix(o, a, gap * .85); N[3] = N[3] * (1 - gap) + .5 * gap;
  if (inn > 0) { const v0 = V[0], v1 = V[1], u = .5 + .5 * sd; for (let i = 0; i < 3; i++) { o[i] += (d[i] + (c[i] - d[i]) * u - o[i]) * inn; N[i] *= 1 - inn; } tilt(N, v0, v1, .40 * inn); N[3] = N[3] * (1 - inn) + M.face * inn; } }
// ダイヤ: 本物の丸いブリリアントカットと同じ割り方。まん中に八角の面、そのまわりに三角8枚、凧の形8枚、ふちに三角16枚。面は平らなので、光は面ごとに返る
const A8 = PI / 8, TB = .46, SR = .74, GR = 1.30, at8 = (ro, ph) => { const u = sin(ro) * sin(ph), v = sin(ro) * cos(ph), w = cos(ro); return [0, 1, 2].map(j => C[j] * w + Y[j] * v + X[j] * u); };
const rnd = i => { const q = sin(i * 91.7 + 3.1) * 43758.5453; return q - floor(q); };
const FACE = {}; const face = (k, i, s) => FACE[k + i + (s > 0 ? 'a' : 'b')] ??= (() => { const p = k === 't' ? at8(0, 0) : k === 's' ? at8(.62, (i + .5) * 2 * A8) : k === 'k' ? at8(.86, i * 2 * A8) : k === 'g' ? at8(1.10, (i + .5) * A8) : at8(1.44, (i + .5) * A8); return s > 0 ? p : p.map((q, j) => q - 2 * C[j] * (p[0] * C[0] + p[1] * C[1] + p[2] * C[2])); })();
// 直線 (ax, ay)-(bx, by) からの距離。原点の側が負
const side2 = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = hypot(dx, dy), s = (ax * dy - ay * dx) > 0 ? 1 : -1; return s * ((px - ax) * dy - (py - ay) * dx) / l; };
const c8 = cos(A8), s8 = sin(A8), GX = GR, SX = SR * c8, SY = SR * s8;
// ダイヤの先(100勝より上)。石の色が変わり、まん中の面に、金の星を勝ち数の段だけはめ込む。at: 星の場所 [右, 上]、R: 星の大きさ、rim: 石の継ぎ目の色
export const STONE = {
  w6: { at: [[0, -.01]], R: .335 },
  w7: { at: [[-.200, -.01], [.200, -.01]], R: .180 },
  w8: { at: [[0, .185], [-.190, -.130], [.190, -.130]], R: .168 },
  w9: { at: [[0, .235], [-.235, 0], [.235, 0], [0, -.235]], R: .165, rim: [[1, .62, .16], [1, .74, .26]] },
};
const GOLD = [[[.42, .19, .015], [1, .80, .30]], [[.80, .40, .02], [1, .92, .42]]];
const inlay = (o, N, G, n, ro, ph, night) => { const u = ro * sin(ph), v = ro * cos(ph); for (const [au, av] of G.at) { const U = u - au, W = v - av, m = hypot(U, W); if (m > G.R + .04) continue; const e = star(5, G.R, G.R * .44, m, atan2(U, W)), v0 = V[0], v1 = V[1], sd = side, inn = aa(0, -e), gap = aa(0, -e - .016) * (1 - inn);
  mix(o, [0, 0, 0], gap * .62); if (inn <= 0) continue; const [lo, hi] = GOLD[night ? 1 : 0], t = .5 + .5 * sd; for (let i = 0; i < 3; i++) o[i] += (lo[i] + (hi[i] - lo[i]) * (.18 + .82 * t) - o[i]) * inn; const q = [n[0], n[1], n[2]]; tilt(q, v0, v1, .42); const l = hypot(...q); for (let i = 0; i < 3; i++) N[i] += (q[i] / l - N[i]) * inn; N[3] += (.10 - N[3]) * inn; } };
export function gem(o, N, [a, b, c, d], x, y, z, night, G = null) { polar(x, y, z, P); const { ro, s } = P, ph = (P.ph + 2 * PI) % (2 * PI), k = round(ph / (2 * A8)), q = ph - k * 2 * A8, f = abs(q), px = ro * cos(f), py = ro * sin(f), hs = q < 0 ? -1 : 1, i0 = (k + 8) % 8, i1 = hs > 0 ? i0 : (i0 + 7) % 8, ig = hs > 0 ? i0 * 2 : (i0 * 2 + 15) % 16;
  const t = px * c8 + py * s8 - TB * c8, sg = side2(px, py, SX, SY, GX, 0), gb = ro - GR; let K, I, e, u;   // u: 面の中を左右に割る線
  if (t < 0) { K = 't'; I = 0; e = -t; u = 0; } else if (gb > 0) { K = 'b'; I = ig; e = min(gb, f * ro, (A8 - f) * ro); u = 0; } else if (sg > 0) { K = 'g'; I = ig; e = min(sg, -gb, (A8 - f) * ro, f * ro + .001); u = 0; }
  else { const l = (py - 0) * (SX - TB) - (px - TB) * SY; if (l > 0) { K = 's'; I = i1; e = min(t, abs(l) / hypot(SX - TB, SY)); u = 0; } else { K = 'k'; I = i0; e = min(abs(l) / hypot(SX - TB, SY), -sg); u = hs; } }
  const n = face(K, I, s); N[0] = n[0]; N[1] = n[1]; N[2] = n[2]; N[3] = .04;
  // 中の映り込み: 奥の面が、手前の面の中に細かく見える。まん中の面には、ほかのランクと同じ星が透ける
  const id = 'tskgb'.indexOf(K) * 40 + I + (s > 0 ? 0 : 200), w = K === 't' ? 0 : K === 'k' ? (hs > 0 ? 1 : 2) + (ro > .86 ? 2 : 0) : K === 'g' ? (ro > 1.02 + (f - .2) * .8 ? 1 : 2) : K === 's' ? (hs > 0 ? 1 : 2) : 1;
  let v = rnd(id * 7 + w * 13); v = v < .24 ? .10 + v * .5 : v < .60 ? .44 + (v - .24) * .6 : .82 + (v - .60) * .45; const g = .82 + .32 * ((ro * 2.3 + rnd(id + w) + ph * .6) % 1); v = min(1, v * g);
  if (K === 't' && G) v = .40 + .20 * st(.44, .10, ro) + .10 * cos(P.ph * 8) * st(.10, .40, ro); else if (K === 't') { const es = star(8, .425, .20, ro, P.ph), q1 = .5 + .5 * side, on = aa(0, -es); v = .34 + .16 * min(1, max(0, .5 - .5 * side)) + .10 * st(.30, .44, ro); v += ((.66 + .34 * q1) - v) * on; v *= 1 - .10 * aa(.10, ro) * on; }
  mix(o, a, 1); mix(o, b, st(0, .35, v)); mix(o, c, st(.35, .75, v)); mix(o, d, st(.75, 1, v));
  const h = rnd(id * 3 + w * 5 + 1); if (K !== 't' && h > .80) { const z1 = (ro * 3.2 + h * 9) % 1; mix(o, [0, 1, 2].map(j => .5 + .5 * cos(2 * PI * (z1 + j / 3))), night ? .70 : .55); }
  mix(o, G?.rim ? G.rim[night ? 1 : 0] : d, aa(G?.rim ? .008 : .004, e) * (G?.rim ? .9 : .55)); if (G && K === 't') inlay(o, N, G, n, ro, P.ph, night); }
;(globalThis.__bf ??= {})['medal.js'] = '5205da6b35';
