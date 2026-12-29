// レーンの上の球の運動。オイルの薄い膜→乾いた板で摩擦が変わり、滑り→フック→転がりと移る。
import { KICK_X, PIT_Y, CUSHION_Z, LANE_HW, GUTTER_W, HEAD_Z, PIT_Z, BALL_R, BALL_M, BOARD, IN, boardOf } from './spec.js';
import { ja } from './i18n.js';
// 回転半径(m)。小さい球ほど回り出しが早く、大きい球ほど遅い(公式規格の2.46〜2.80インチの中で変える)
const RG = .0635;
export const LOFT = .09;
// ── オイル ──
// レーンを39枚の板×1フィートのます目に分け、それぞれに残っているオイルの量を持つ。
// 球が通ると、通った所のオイルが少し減り、一部は先へ運ばれる。だから同じ線は、投げるほど早く曲がるようになる。
const NB = 39, NF = 64, FT = .3048;
// len: 塗る長さ(フィート)、mid/out: 中央と外側の量、in: 中央の濃い所の端の板、edge: 境目のなだらかさ(板)、buff: 手前の濃さが保たれる割合
export const PATTERN = {
  house: { name: ja('ハウス'), note: ja('真ん中が濃く、外は薄い。外へ外れても戻ってくる'), len: 44, mid: 45, out: 20, in: 9, edge: 5, buff: .5, wear: 1 },
  short: { name: ja('ショート'), note: ja('油が短い。早く乾き、同じ線でも大きく曲がる'), len: 36, mid: 42, out: 20, in: 9, edge: 5, buff: .5, wear: .8 },
  long: { name: ja('ロング'), note: ja('油が長い。奥まで滑り、同じ線でも曲がりが小さい'), len: 50, mid: 52, out: 26, in: 9, edge: 5, buff: .55, wear: 1.1 },
  flat: { name: ja('フラット'), note: ja('内も外も同じ濃さ。外れたら戻らない'), len: 43, mid: 42, out: 40, in: 8, edge: 6, buff: .5, wear: .9 },
};
// 球: dry=乾いた板での摩擦(公表値は約.20)、wet=オイルの上での摩擦(約.04)、bite=オイルの上でも食いつく強さ
export const BALLS = {
  ure: { name: ja('ウレタン'), tag: ja('曲がりは小さめ'), note: ja('手前から静かに動く。曲がりは小さく、いちばん読みやすい'), dry: .06, bite: .95, wet: .028, rg: .0640 },
  solid: { name: ja('ソリッド'), tag: ja('早めに曲がる'), note: ja('早めに食いつき、なだらかに曲がる'), dry: .2, bite: .6, wet: .037, rg: .0635 },
  hyb: { name: ja('ハイブリッド'), tag: ja('迷ったらこれ'), note: ja('ソリッドとパールの中間。迷ったらこれ'), dry: .22, bite: .45, wet: .03, rg: .0635 },
  pearl: { name: ja('パール'), tag: ja('奥で鋭く曲がる'), note: ja('奥まで滑り、最後に鋭く曲がる'), dry: .25, bite: .3, wet: .021, rg: .0640 },
  core: { name: ja('ヘビーロール'), tag: ja('濃いオイル向き'), note: ja('オイルの上でも曲がる。濃いレーン向き、乾くと曲がりすぎる'), dry: .25, bite: .8, wet: .048, rg: .0628 },
  spare: { name: ja('スペア用'), note: ja('ほとんど曲がらない。残ったピンを狙う'), dry: .045, bite: .5, wet: .022, wear: .4, rg: .0690 },
  // プロモードのごほうび(need: solo.js の PRIZE)。強い球ではなく、上の5つにない曲がり方をする球
  mod: { name: ja('モダンウレタン'), tag: ja('長い弧で曲がる'), note: ja('手前から長い弧を描く。レーンが変わっても形が崩れにくい'), dry: .10, bite: 2, wet: .042, rg: .0650, prize: 0 },
  flip: { name: ja('フリップ'), tag: ja('奥で急に折れる'), note: ja('いちばん奥まで滑り、急に折れる'), dry: .36, bite: .16, wet: .013, rg: .0625, prize: 1 },
  grit: { name: ja('グリット'), tag: ja('いちばん曲がる'), note: ja('濃いオイルにも食いつく。手前から、いちばん大きく曲がる'), dry: .12, bite: 2.6, wet: .075, rg: .0645, prize: 2 },
  crys: { name: ja('クリスタル'), tag: ja('オイルが減りにくい'), note: ja('表面がつるつるで、オイルが減りにくい。同じ線を長く使える'), dry: .23, bite: .4, wet: .026, wear: .5, rg: .0638, prize: 3 },
  // 2026-12-24 に公開した時のウレタン。いちばん曲がる球になっていた。その日に送られたリンクを同じ道で見せるためだけに残す(選ぶ欄には出さない)
  ure0: { name: ja('ウレタン'), note: '', dry: .135, bite: .95, wet: .058, rg: .0685, old: true },
};
// 球の重さ。ポンドで選び、計算はkg
export const WEIGHTS = [8, 10, 12, 14, 15, 16], KG = .45359237;
export const gear = (k, lb = 15) => ({ ...BALLS[k], k, lb, m: lb * KG });
// 一投でどれだけ減るか。wide: 減る幅(枚)、take: 球の通り道で一投に減る割合、carry: 乾いた所へ運ばれる量
// 実際のレーンの何倍も早い。1ゲームのうちに2、3回、線を読み直すため。幅を広くしてあるので、変わり方はなめらかで、いつも「早く曲がる」側へ動く
export const WEAR = { wide: 5, take: .08, carry: 0 };
export class Oil {
  constructor(key = 'house') { this.key = key; this.a = new Float32Array(NB * NF); this.shots = 0; this.fresh(); }
  fresh() { const P = PATTERN[this.key], s = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }; this.shots = 0;
    for (let f = 0; f < NF; f++) for (let b = 0; b < NB; b++) { const e = Math.min(b + 1, NB - b), k = s((e - P.in + P.edge) / (2 * P.edge)), side = P.out + (P.mid - P.out) * k, u = (f + .5) / P.len, len = 1 - .10 * (1 - k); // 外側は少し短い
      const d = u / len; this.a[f * NB + b] = d >= 1.02 ? 0 : side * (d < P.buff ? 1 - .15 * d / P.buff : .85 * Math.pow(Math.max(0, 1 - (d - P.buff) / (1.02 - P.buff)), .9)); }
    this.new = Float32Array.from(this.a); return this; }
  at(x, z) { let b = NB / 2 - .5 + x / BOARD, f = -z / FT - .5; b = Math.max(0, Math.min(NB - 1.001, b)); f = Math.max(0, Math.min(NF - 1.001, f)); const i = b | 0, j = f | 0, u = b - i, v = f - j, k = j * NB + i, a = this.a; return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + NB] * (1 - u) + a[k + NB + 1] * u) * v; }
  mu(x, z, ball = BALLS.solid) { const o = this.at(x, z); return ball.wet + (ball.dry - ball.wet) * Math.exp(-o / (6.5 * ball.bite)); }
  // 一投ぶん減らす。path: [[x,z],…]
  wear(path, k = 1) { k *= PATTERN[this.key].wear; let carry = 0; const a = this.a; for (let f = 0; f < NF; f++) { const z = -(f + .5) * FT; let p = null; for (let i = 1; i < path.length; i++) if (path[i][1] <= z) { const q = path[i - 1], r = path[i], t = (z - q[1]) / (r[1] - q[1] || 1); p = q[0] + (r[0] - q[0]) * t; break; } if (p == null) break; const c = NB / 2 - .5 + p / BOARD;
      for (let b = Math.max(0, Math.ceil(c - 3 * WEAR.wide)); b <= Math.min(NB - 1, c + 3 * WEAR.wide); b++) { const w = Math.exp(-(((b - c) / WEAR.wide) ** 2)), o = a[f * NB + b], t = o * WEAR.take * k * w; a[f * NB + b] = o - t; carry += t * WEAR.carry / WEAR.wide; if (o < 1.5) { const g = carry * .10 * w; a[f * NB + b] += g; carry -= g; } } } this.shots++; }
  // 新しい時に比べてどれだけ残っているか(0〜1)
  left(b, f0, f1) { let n = 0, m = 0; for (let f = f0; f < f1; f++) { n += this.a[f * NB + b]; m += this.new[f * NB + b]; } return m ? n / m : 1; }
}
// shot: {x 立ち位置, dir 角度(rad, 右が+), v m/s, rpm, axis 横回転の角度(rad, 左へ曲がるのが+), tilt}
export function release(shot) {
  const w = shot.rpm * Math.PI / 30, c = Math.cos(shot.axis), s = Math.sin(shot.axis), t = Math.sin((shot.tilt ?? .2) * Math.sign(shot.axis || 1) * Math.min(1, Math.abs(shot.axis) * 2));
  const d = shot.dir, cd = Math.cos(d), sd = Math.sin(d), ax = -c, az = s; // 進む向きを基準にした軸
  return { p: [shot.x, BALL_R + (shot.h ?? LOFT), shot.z ?? -.25], v: [shot.v * sd, shot.vy ?? 0, -shot.v * cd], w: [w * (ax * cd - az * sd), w * t, w * (ax * sd + az * cd)], q: shot.q ? [...shot.q] : [0, 0, 0, 1] };
}
const HOUSE = new Oil('house');
// 溝の形(ゲームの絵と同じ寸法): 縁は1/4インチ下、円い底は7.5cm下。平らな所は1番ピンの15インチ手前から、後ろの列で3と1/2インチ
const GUT = { z0: HEAD_Z + .40, end: PIT_Z - .045, d: -.075, R: (GUTTER_W ** 2 / 4 + .0686 ** 2) / (2 * .0686) }, clamp1 = (x, a) => Math.max(-a, Math.min(a, x));
function gutterY(ax, z) { const e = ax - LANE_HW, ed = e < BALL_R ? Math.sqrt(BALL_R * BALL_R - Math.max(0, e) ** 2) : -1; if (z < GUT.z0) return Math.max(-.075 - .014 * clamp01((GUT.z0 - .02 - z) / .75) + BALL_R, ed); const d = Math.min(.0262, Math.abs(ax - LANE_HW - GUTTER_W / 2)), r = GUT.R - BALL_R; return Math.max(GUT.d + BALL_R + r - Math.sqrt(Math.max(0, r * r - d * d)), ed); }
const clamp01 = x => Math.max(0, Math.min(1, x));
// 滑っている間、摩擦の強さは滑る速さによらずほぼ一定(だから道筋は放物線になる)。滑りが歩みの数%まで減ると、接した面の一部だけが滑る「微小な滑り」に移り、摩擦はなだらかに0へ向かう
export const SLIP = { creep: .5 };
const grip = s => Math.tanh(s / SLIP.creep);
function spin(q, w, dt) { const ax = w[0] * dt / 2, ay = w[1] * dt / 2, az = w[2] * dt / 2, [x, y, z, s] = q, a = x + ax * s + ay * z - az * y, b = y + ay * s + az * x - ax * z, c = z + az * s + ax * y - ay * x, e = s - ax * x - ay * y - az * z, n = 1 / Math.hypot(a, b, c, e); q[0] = a * n; q[1] = b * n; q[2] = c * n; q[3] = e * n; }
// レーンに立つ壁(チャレンジの「壁」だけ。wall.js)。球の面が触れたら、その向きへはね返す。{x, z, w: 幅の半分, t: 厚みの半分}
const BOUNCE = .26; function strike(b, walls) { const { p, v, w } = b; for (let i = 0; i < walls.length; i++) { const a = walls[i], cx = Math.max(a.x - a.w, Math.min(a.x + a.w, p[0])), cz = Math.max(a.z - a.t, Math.min(a.z + a.t, p[2])), dx = p[0] - cx, dz = p[2] - cz, d = Math.hypot(dx, dz); if (d >= BALL_R || !d) continue;
  const nx = dx / d, nz = dz / d, vn = v[0] * nx + v[2] * nz; p[0] = cx + nx * BALL_R; p[2] = cz + nz * BALL_R; if (vn >= 0) continue; const k = (1 + BOUNCE) * vn; v[0] -= k * nx; v[2] -= k * nz; for (let c = 0; c < 3; c++) w[c] *= .45; return { i, j: -vn, x: cx, z: cz, n: [nx, nz] }; } return null; }
// stopZ まで進める。frames は 1/120 秒ごとの [p,q]。
// 壁に当たって、溝へ落ちるか、勢いがなくなって2秒以内にピンへ届かない時は、dead に決まった時刻が入る(転がりきるまで待つと11秒かかる)。球の動きは、その先も少し続ける
export function roll(shot, { stopZ = HEAD_Z + .42, oil = HOUSE, ball = BALLS.solid, rec = true, dt = 1 / 1000, geo = null, walls = null } = {}) {
  const off = geo?.off ?? 0, END = geo ? geo.pit - .045 : GUT.end, BACK = geo ? geo.back : CUSHION_Z; // geo: 幅の広い場。溝は、広い分だけ外にある
  const KI = (ball.rg ?? RG) ** 2, b = release(shot), frames = [], ev = [], path = []; let t = 0, acc = 0, gutter = 0, down = false, nextP = 0, slipEnd = null, arrows = null, hitAt = null, dead = false;
  const snap = (e = 0) => { const q = [...b.q]; if (e) spin(q, b.w, -e); frames.push([b.p[0] - b.v[0] * e, b.p[1] - (b.p[1] > BALL_R + .001 ? b.v[1] * e : 0), b.p[2] - b.v[2] * e, ...q]); }; /* e: 刻みのはみ出し。その分だけ戻して、コマの間隔をそろえる */ if (rec) snap();
  let tEdge = null; const C = LANE_HW + GUTTER_W / 2;
  while (t < 14) {
    const { p, v, w } = b;
    if (!gutter) {
      if (!down) { v[1] -= 9.81 * dt; if (p[1] <= BALL_R && v[1] < 0) { const s = -v[1]; v[1] = s > .35 ? s * .18 : 0; p[1] = BALL_R; ev.push({ t, k: 'land', j: s, x: p[0], z: p[2] }); if (!v[1]) down = true; } }
      const N = p[1] < BALL_R + .001 ? 1 : 0, sx = v[0] + w[2] * BALL_R, sz = v[2] - w[0] * BALL_R, s = Math.hypot(sx, sz);
      if (N && s < .25) slipEnd ??= p[2]; if (N && s > .004) { const a = Math.min(oil.mu(p[0], p[2], ball) * grip(s) * 9.81 * dt, s / (1 + BALL_R * BALL_R / KI)), jx = -a * sx / s, jz = -a * sz / s; v[0] += jx; v[2] += jz; w[0] += -BALL_R * jz / KI; w[2] += BALL_R * jx / KI; }
      else if (N) { const k = 1 - .012 * dt; v[0] *= k; v[2] *= k; w[0] = v[2] / BALL_R; w[2] = -v[0] / BALL_R; }
      if (N) w[1] *= 1 - .25 * dt;
      if (Math.abs(p[0]) > LANE_HW + off + .004) { gutter = Math.sign(p[0]); ev.push({ t, k: 'gutter', j: Math.abs(v[0]), x: p[0], z: p[2] }); v[1] = 0; }
    } else if (tEdge == null) { // 溝: 円い底では、低い所を探して左右に揺れながら転がる。落ちはじめはレーンの角に乗っている。1番ピンの手前からは平らで、奥へ少し下がる
      const ax = Math.abs(p[0]) - off, dx = ax - C, flat = p[2] < GUT.z0, y = gutterY(ax, p[2]); v[1] -= 9.81 * dt; if (p[1] <= y) { if (v[1] < -.35) { ev.push({ t, k: 'gutterland', j: -v[1], x: p[0], z: p[2] }); v[1] *= -.12; } else v[1] = 0; p[1] = y; }
      if (p[1] < y + .004) { const s = clamp1((gutterY(ax + 5e-4, p[2]) - gutterY(ax - 5e-4, p[2])) / 1e-3, 2.4); v[0] -= gutter * 9.81 * s / (1 + s * s) / 1.4 * dt; v[0] *= 1 - (flat ? 6 : 3.4) * dt; const f = Math.min(1, 9 * dt); v[2] *= 1 - .05 * dt; w[0] += (v[2] / BALL_R - w[0]) * f; w[2] += (-v[0] / BALL_R - w[2]) * f; w[1] *= 1 - 2 * dt; }
      const hi = flat ? KICK_X - BALL_R - C : .0262; if (dx > hi) { p[0] = gutter * (C + off + hi); if (v[0] * gutter > 0) v[0] *= -.3; } if (flat && dx < -.0105) { p[0] = gutter * (C + off - .0105); if (v[0] * gutter < 0) v[0] *= -.3; }
      if (p[2] < END) { tEdge = t; ev.push({ t, k: 'gutterend', j: -v[2], x: p[0], z: p[2] }); }
    } else { // 溝の端から奥の床へ落ち、幕に当たって止まる。床の帯が奥へ運ぶ
      v[1] -= 9.81 * dt; const y = PIT_Y + BALL_R; if (p[1] <= y && v[1] < 0) { if (v[1] < -.4) ev.push({ t, k: 'pitland', j: -v[1], x: p[0], z: p[2] }); v[1] = v[1] < -.4 ? -v[1] * .12 : 0; p[1] = y; v[0] *= 1 - 2 * dt; const k = 1 - 5 * dt; v[2] = -.35 + (v[2] + .35) * k; w[0] += (v[2] / BALL_R - w[0]) * .02; }
      if (p[2] < BACK + BALL_R && v[2] < 0) { if (v[2] < -.6) ev.push({ t, k: 'curtain', j: -v[2], x: p[0], z: p[2] }); v[2] *= v[2] < -.6 ? -.14 : 0; w[0] *= .3; p[2] = BACK + BALL_R; }
    }
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; if (rec) spin(b.q, w, dt); t += dt; acc += dt;
    if (walls && !gutter) { const h = strike(b, walls); if (h) { ev.push({ t, k: 'wall', i: h.i, j: h.j, x: h.x, z: h.z, n: h.n }); hitAt ??= t; } }
    if (rec && acc >= 1 / 120 - 1e-9) { acc -= 1 / 120; snap(Math.max(0, acc)); }
    if (-p[2] >= nextP) { path.push([p[0], p[2]]); nextP += .15; }
    if (!arrows && p[2] < -4.57) arrows = p[0];
    if (gutter ? tEdge != null && t > tEdge + .75 : p[2] <= stopZ) break; if (hitAt != null && !dead && t > hitAt + .45 && (gutter || v[2] > -.6 || p[2] - stopZ > -2 * v[2])) dead = t; if (dead && (!rec || t > dead + 2.6)) break; if (tEdge == null && hitAt == null && Math.abs(v[2]) < .3) break;
  }
  if (dead) { t = dead; gutter = 0; } return { ...b, t, frames, ev, path, gutter, tEdge, arrows, slipEnd, ...(walls ? { hitAt, dead } : null) };
}
// 球の軌道から、玄人が見る数字を出す
export function stats(shot, r) {
  let bp = r.path[0]; const s = Math.sign(shot.axis) || 1; for (const p of r.path) if (p[0] * s > bp[0] * s) bp = p;
  const e = Math.hypot(r.v[0], r.v[2]); return { kmh: shot.v * 3.6, rpm: Math.round(shot.rpm), endKmh: e * 3.6, entry: Math.atan2(-r.v[0], -r.v[2]) * 180 / Math.PI, arrow: r.arrows == null ? null : boardOf(r.arrows), breakBoard: boardOf(bp[0]), breakM: -bp[1], at: r.p[0] + r.v[0] / -r.v[2] * (r.p[2] - HEAD_Z) };
}
;(globalThis.__bf ??= {})['lane.js'] = 'be60f83a0b';
