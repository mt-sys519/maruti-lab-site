import { log, cos } from './exact.js';
// 公式規格(USBC / WIBC)をメートルに直した寸法。x=右、y=上、z=手前(+)。ファウルラインが z=0、ピンは -z 側。
export const IN = 0.0254;
export const LANE_W = 41.5 * IN;
export const LANE_HW = LANE_W / 2;
export const BOARD = LANE_W / 39;
export const LANE_LEN = 18.288;            // ファウルライン→1番ピンの中心
export const HEAD_Z = -LANE_LEN;
export const GUTTER_W = 9.25 * IN;
export const KICK_X = 60.125 / 2 * IN;     // 左右のキックバックの内側
export const PIT_Z = HEAD_Z - 34.1875 * IN; // ピンデッキの端
export const CUSHION_Z = PIT_Z - 0.9;
export const PIT_Y = -0.26;
export const GUTTER_Y = -0.089;            // ピンデッキ横の平らな溝(3.5インチ)
export const BALL_R = 0.1085;
export const BALL_M = 6.8;                 // 15ポンド
export const PIN_H = 15 * IN;
export const PIN_M = 1.58;
export const PIN_CG = 5.79 * IN;
export const ROW = 10.392 * IN;
export const GAP = 12 * IN;
export const PIN_SPOTS = [
  [0, 0], [-.5, 1], [.5, 1], [-1, 2], [0, 2], [1, 2], [-1.5, 3], [-.5, 3], [.5, 3], [1.5, 3],
].map(([c, r]) => [c * GAP, HEAD_Z - r * ROW]);
// ピンの輪郭 [高さ, 半径](インチ)
export const PIN_PROFILE_IN = [
  [0, 1.0155], [0.05, 1.075], [0.156, 1.14], [0.75, 1.414], [2.25, 1.953], [3.375, 2.255], [4.5, 2.383],
  [5.875, 2.2815], [7.25, 1.8515], [8.625, 1.236], [9.375, 0.9825], [10, 0.8985], [10.875, 0.935],
  [11.75, 1.047], [12.625, 1.203], [13.5, 1.2735], [14.1, 1.12], [14.6, 0.78], [14.88, 0.42], [15, 0],
];
// 3次補間(単調)で滑らかな輪郭を返す
const P = PIN_PROFILE_IN.map(([h, r]) => [h * IN, r * IN]);
const n = P.length, d = [], m = [];
for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
m[0] = d[0]; m[n - 1] = d[n - 2];
for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
export function pinRadius(h) {
  if (h <= 0) return P[0][1]; if (h >= P[n - 1][0]) return 0;
  let i = 0; while (h > P[i + 1][0]) i++;
  const w = P[i + 1][0] - P[i][0], t = (h - P[i][0]) / w, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * w * m[i] + (-2 * t3 + 3 * t2) * P[i + 1][1] + (t3 - t2) * w * m[i + 1];
}
export const pinSlope = h => (pinRadius(h + 1e-4) - pinRadius(h - 1e-4)) / 2e-4;
export const boardOf = x => 20 - x / BOARD;   // 右投げの数え方(右端が1枚目)
export const xOfBoard = b => (20 - b) * BOARD;
export function rng(seed) { let a = seed >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.g = (s = 1) => { let v; do v = Math.sqrt(-2 * log(f() + 1e-12)) * cos(6.283185307 * f()); while (Math.abs(v) > 2.5); return v * s; }; return f; }
;(globalThis.__bf ??= {})['spec.js'] = '419380673d';
