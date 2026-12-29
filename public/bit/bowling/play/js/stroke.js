// なぞった線 → 投球。乱数も、癖の打ち消しも、つまみもない。同じ線からは、いつも同じ球が出る。
//
// 画面の座標は、地平線からファウルラインまでの高さ U を1とする。だから画面の大きさでは変わらない。
//   u = (px - レーンの中心) / U   右が+
//   q = (ファウルラインのy - py) / U   ファウルラインが0、奥(上)が+
// カメラが高さ CAM.h、ファウルラインの手前 CAM.d にあるので、床の点は 奥行き = d/(1-q)、横 = u*h/(1-q) になる。
// 画面でまっすぐな線は、レーンの上でもまっすぐ。画面の上で線を伸ばした先が、そのままピンの所の到着点になる。
import { HEAD_Z, LANE_HW } from './spec.js';
import { ja } from './i18n.js';
export const CAM = { d: 8, h: 1.55 };
const L = -HEAD_Z, DEG = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, sat = (x, k) => k * Math.tanh(x / k);
export const qOf = z => 1 - CAM.d / (CAM.d - z);              // レーンの奥行き → 画面の高さ
export const zOf = q => CAM.d - CAM.d / (1 - q);               // 画面の高さ → レーンの奥行き
export const xOf = (u, q) => u * CAM.h / (1 - q);
export const uOf = (x, z) => x / CAM.h * CAM.d / (CAM.d - z);
export const Q_PIN = qOf(HEAD_Z);
const HAND = .10; // 指がラインを越えた後、球は線の上をここまでついて来る(画面の高さで。レーンでは約1.4m)
// 指の高さ → 球のある高さ。ラインの手前では指の真下、越えると少しずつ遅れる
export const ballQ = q => q <= 0 ? q : HAND * Math.tanh(q / HAND);

// pts: [t(ms), u, q]。指を下ろしてから離すまで。戻りの動きは除き、最後に前へ出した分だけを取り出す
export function forward(pts) {
  let e = pts.length - 1; while (e > 1 && pts[e - 1][2] > pts[e][2] && pts[pts.length - 1][2] > pts[e - 1][2] - .03) e--; // 離す瞬間に少し戻った分
  let s = e, m = pts[e][2]; for (let i = e; i >= 0; i--) { const q = pts[i][2]; if (q < m) { m = q; s = i; } else if (q > m + .03) break; }
  return pts.slice(s, e + 1);
}
// 線を、長さで等間隔の点に取り直す。だから、画面の書きかえが60回でも240回でも同じになる
function even(pts, n = 80) {
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  const len = s[s.length - 1], o = []; for (let i = 0, j = 0; i <= n; i++) { const g = len * i / n; while (j < s.length - 2 && s[j + 1] < g) j++; const w = s[j + 1] - s[j], k = w > 1e-9 ? (g - s[j]) / w : 0; o.push([0, 1, 2].map(c => lerp(pts[j][c], pts[j + 1][c], k))); }
  return { o, len };
}
// 線の一部分の向き(rad、右が+)。最小二乗。区間の端ほど軽く見るので、離す瞬間の小さなぶれは効きにくい
function heading(o, a, b) {
  const n = o.length - 1, i0 = Math.round(a * n), i1 = Math.round(b * n), c = (i0 + i1) / 2, h = (i1 - i0) / 2 + 1; let x = 0, y = 0; for (let i = i0; i <= i1; i++) { const t = (i - c) / h, w = (1 - t * t) * t; x += w * o[i][1]; y += w * o[i][2]; } return Math.atan2(x, y);
}
// 手は弧を描くので、まっすぐのつもりの線にも数度のふくらみが出る。小さなふくらみはほぼ数えず、途切れなく増やして、15度あたりからそのまま効かせる
export const meant = T => { const a = Math.abs(T) ** 3; return T * a / (a + 343); };
// 指の勢い(U/秒)。線の後ろ6割の中で、いちばん勢いのあった短い区間の速さを読む。
// 終わりで自然に遅くなる分や、離すまでのわずかな間(0.12秒まで)は数えない。はっきり止めてから離した時だけ、止めた長さに応じて遅くなる
export const STOP = { free: 120, fall: 250 };
export function speedOf(f, tUp) {
  // 引いた底で指を止めて待つ間は、点が来ないか、わずかに揺れるだけ。前へ振り出した時刻を、その後の点の間隔から求め直す
  if (f.length > 4) { const d = [1, 2, 3].map(i => f[i + 1][0] - f[i][0]).sort((a, b) => a - b)[1], g = f[1][0] - f[0][0]; if (g > 24 && g > 2.5 * d) f = [[f[1][0] - d, f[0][1], f[0][2]], ...f.slice(1)]; }
  const n = f.length, s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(f[i][1] - f[i - 1][1], f[i][2] - f[i - 1][2])); const len = s[n - 1], t1 = f[n - 1][0]; let t0 = f[0][0];
  const at = t => { if (t >= t1) return len; let i = 1; while (i < n - 1 && f[i][0] < t) i++; const a = f[i - 1], b = f[i], k = (t - a[0]) / Math.max(1, b[0] - a[0]); return s[i - 1] + (s[i] - s[i - 1]) * Math.max(0, Math.min(1, k)); }, when = d => { let i = 1; while (i < n - 1 && s[i] < d) i++; const w = s[i] - s[i - 1]; return f[i - 1][0] + (f[i][0] - f[i - 1][0]) * (w > 1e-9 ? (d - s[i - 1]) / w : 0); };
  { const p = when(len * .03), q = when(len * .15); t0 = Math.max(t0, p - 1.5 * (q - p)); }   // 自然に振り出す線では変わらない
  const a = when(len * .4), e = Math.max(a + 1, when(len * .98)), w = Math.max(30, Math.min(80, (e - t0) * .32)); let v = 0; for (let t = Math.max(t0, Math.min(a, e - w)); t <= Math.max(t0, e - w) + .5; t += 2) v = Math.max(v, (at(t + w) - at(t)) / w); // 1ミリ秒に進む長さ
  let m = e; for (let t = Math.max(t1, e); t > e; t -= 3) if ((at(t) - at(t - 24)) / 24 > .12 * v) { m = t; break; } // 動きが終わった時刻
  const rest = Math.max(0, tUp - m - STOP.free); return v * 1000 * Math.max(.2, Math.exp(-rest / STOP.fall)); }
// 線の形を読む。向き psi、曲がり turn(左が+)、そのうち後半の割合 late、速さ speed(U/秒)、離した高さ q
export function read(pts) {
  const f = forward(pts); if (f.length < 2) return null; const up = f[f.length - 1][2] - f[0][2]; if (up < .10) return null;
  const { o, len } = even(f), n = o.length - 1;
  const h0 = heading(o, .08, .38), h1 = heading(o, .38, .69), h2 = heading(o, .69, 1); // 前、中、後ろ
  const T1 = (h0 - h1) / DEG, T2 = (h1 - h2) / DEG, turn = (T1 + T2) * 1.62, tw = 1.9 * (T2 - T1) * (turn / Math.hypot(turn, 3)) / (Math.abs(T1) + Math.abs(T2) + 4); // 後半の曲がりが強いほど+。左右どちらへ曲げても同じ意味になるよう、曲がりの向きを掛ける
  const mean = (a, b) => { let u = 0, q = 0; for (let i = a; i <= b; i++) { u += o[i][1]; q += o[i][2]; } const k = b - a + 1; return [u / k, q / k]; }, A = mean(Math.round(.04 * n), Math.round(.16 * n)), B = mean(Math.round(.84 * n), Math.round(.97 * n));
  const psi = Math.atan2(B[0] - A[0], B[1] - A[1]);
  return { line: f, o, len, psi, A, B, turn, T1: T1 * 1.62, T2: T2 * 1.62, late: .5 + .5 * tw / Math.hypot(1, tw), speed: speedOf(f, pts[pts.length - 1][0]), q: f[f.length - 1][2], u: f[f.length - 1][1] };
}
// 曲がりの大きさ T と、後半の割合 k → 回転数。基準の球(ソリッド15ポンド、7.4m/s)で、線のふくらみと球筋のふくらみが画面の上でほぼ同じ大きさになるように求めた表
const TS = [1, 3, 6, 10, 15, 22, 30, 40, 55, 75], RPM = [[140, 154, 191, 250, 325, 419, 517, 620, 680, 700], [107, 119, 150, 202, 268, 354, 442, 542, 645, 690], [84, 95, 123, 169, 230, 310, 392, 477, 561, 616], [69, 79, 105, 149, 207, 286, 364, 442, 513, 556], [58, 67, 93, 137, 195, 277, 358, 435, 504, 543]];
function table(T, k) { const g = Math.max(0, Math.min(3.9999, k * 4)), r = g | 0, a = Math.max(TS[0], Math.min(TS[TS.length - 1] - .001, T)); let i = 0; while (a >= TS[i + 1]) i++; const w = (a - TS[i]) / (TS[i + 1] - TS[i]), at = R => lerp(R[i], R[i + 1], w); return lerp(at(RPM[r]), at(RPM[r + 1]), g - r); }
// 線がふくらんだ分だけ、球も外へ出てから戻る。その幅(m、ピンの所で)
export const bulge = T => 1.1 * Math.tanh(T / 50);
const same = T => 43 * Math.atanh(1.1 / 1.35 * Math.tanh(T / 50)); // 表は、ふくらみ 1.35*tanh(T/43) で求めてある
const ARM = 12; // 腕の重さの目安(ポンド)。重い球ほど、同じ指の速さでも遅く、回転も少ない
export const heft = lb => Math.sqrt((ARM + 15) / (ARM + lb));
// 指の速さ → 球の速さ。指が2倍速ければ、球は約1.3倍。実物の、遅い人(時速約18km)から、速いプロ(約36km)までを使い切る
export const PACE = { v: 7.4, s: 4.4, k: .40, lo: 4.9, hi: 10.1 };
export const paceOf = (speed, lb = 15) => { const P = PACE, y = P.k * Math.log(Math.max(.05, speed) / P.s), up = Math.log(P.hi / P.v), dn = Math.log(P.v / P.lo), a = y > 0 ? up : dn; return P.v * Math.exp(y / Math.pow(1 + Math.pow(Math.abs(y) / a, 4), .25)) * heft(lb); };
// 指の線の読み → 投球。W: ふくらみ(度、左へ曲がるのが+)、late: 後半の割合、v: 球の速さ、aim: 線を伸ばした先(ピンの所の横位置)
// 相手の投球も、手本の線も、ここを通る。指で出せない球は、誰にも投げられない
export function make({ x, z, aim, W, late = .5, v, lb = 15, h = .002 }) {
  const T = same(Math.abs(W)), g = W / Math.hypot(W, 6), k = late ** 2.4, rpm = table(T, k) * heft(lb) ** .6 * (v / PACE.v) ** 1.2, axis = (28 + 46 * k ** 1.1) * DEG * g; // 早くから曲がる線は、前へ転がる回転。終わりにひねる線は、横を向いた回転
  return { x, z, dir: Math.atan((sat(aim, 3) + bulge(W) - x) / (L + z)), v, rpm, axis, tilt: .2, h, aim, W, late };
}
// 形 → 投球。at: 離した瞬間の球の位置 [x, z]。pow: 選んだパワー(ふつう=1)。同じ指でも、強いほど速く、よく回る
export function shotOf(r, lb = 15, at = held(r.line), pow = 1) {
  const uPin = r.B[0] + (Q_PIN - r.B[1]) * Math.tan(Math.max(-1.3, Math.min(1.3, r.psi))), aim = uPin * CAM.h / (1 - Q_PIN); // 線を伸ばした先
  return make({ x: at[0], z: at[1], aim, W: meant(r.turn), late: r.late, v: paceOf(r.speed, lb) * pow, lb, h: lift(r.q) });
}
// 投げるパワー。指の速さが決めた球の速さに掛ける。「ふつう」は1なので、投げ心地のページと同じ球になる
export const POWER = [{ name: ja('軽く'), k: .88 }, { name: ja('やや軽く'), k: .94 }, { name: ja('ふつう'), k: 1 }, { name: ja('強く'), k: 1.06 }, { name: ja('全力'), k: 1.12 }];
// 離す高さ: 低く離せば手前に静かに、奥で離せば先まで飛ばして落とす(0.1〜1.4m)
export const lift = q => { const d = .1 + 1.3 * Math.max(0, Math.min(1, q / .62)) ** 1.5, t = d / 7.4; return Math.max(0, .5 * 9.81 * t * t - .0005) + .001; };
// 指の線の上で、球が今いる所 [x, z]。指に遅れてついて来る間も、必ずなぞった線の上にいる
export function held(line) {
  const e = line[line.length - 1], qb = ballQ(e[2]); let u = e[1];
  if (e[2] > 0) for (let i = line.length - 1; i > 0; i--) if (line[i - 1][2] <= qb && line[i][2] >= qb) { const a = line[i - 1], b = line[i]; u = lerp(a[1], b[1], (qb - a[2]) / (b[2] - a[2] || 1)); break; } else if (i === 1) u = line[0][1];
  return [Math.max(-LANE_HW + .02, Math.min(LANE_HW - .02, xOf(u, qb))), zOf(qb)];
}
// 球が床に着く所。ファウルラインまで届かない線や、奥から始まる線は、その向きのまま伸ばして求める。ふつうの線では held と同じ
export function startAt(r) { const l = r.line, e = l[l.length - 1], a = l[0]; if (e[2] >= -.045 && a[2] <= HAND * .9) return held(l); const q = ballQ(Math.max(e[2], -.045)), u = a[2] > q ? r.A[0] + (q - r.A[1]) * Math.tan(r.psi) : e[1] + (q - e[2]) * Math.tan(r.psi); return [Math.max(-LANE_HW + .02, Math.min(LANE_HW - .02, xOf(u, q))), zOf(q)]; }
// 引いた所で指が回り込んだ分(Uの字の底)を、前へ振った線から外す。まっすぐ折り返した線には触れない
export function unhook(pts) { const f = forward(pts), n = f.length; if (n < 6) return pts; const q0 = f[0][2], up = f[n - 1][2] - q0, h = Math.min(.05, up * .18), i = f.findIndex(p => p[2] >= q0 + h), j = f.findIndex(p => p[2] >= q0 + h * 3); if (i < 1 || j <= i || pts.length - n < 3) return pts; const g = (a, b) => Math.atan2(b[1] - a[1], b[2] - a[2]); return Math.abs(g(f[0], f[i]) - g(f[i], f[j])) > .35 ? f.slice(i) : pts; }
;(globalThis.__bf ??= {})['stroke.js'] = 'b1939e852c';
