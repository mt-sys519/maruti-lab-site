// 100ピンの場。1本から10本、また1本へ並ぶひし形(10×10)。横は規格の間隔の KX 倍、奥は KZ 倍に詰め、レーンはその幅まで広い。
// ピンの形と大きさは規格のまま、重さだけ軽い(約0.95kg。実在するキャンドルピンと同じくらい)。軽くすると、球が奥まで押し込み、崩れが後ろの列まで届く
import { HEAD_Z, GAP, ROW, LANE_HW, IN } from './spec.js';
export const KX = .52, KZ = .70, ROWS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
export function field({ kx = KX, kz = KZ, side = .083, tail = .35, mass = .60 } = {}) {
  const spots = []; ROWS.forEach((n, r) => { for (let c = 0; c < n; c++) spots.push([(c - (n - 1) / 2) * GAP * kx, HEAD_Z - r * ROW * kz]); });
  const hw = 4.5 * GAP * kx + side, pit = HEAD_Z - 18 * ROW * kz - tail;
  return { n: 100, spots, hw, kick: hw + 9.25 * IN, head: HEAD_Z, pit, back: pit - .9, mass, off: hw - LANE_HW };
}
export const F100 = field();
// 二投目の狙い: 残ったピンのうち、まっすぐ奥へ続く一筋(横17cm)に、いちばん多く並んでいる所の手前
export function dense(rack) { const L = rack.map((p, i) => p ? (p === true ? F100.spots[i] : p) : null).filter(Boolean); let b = null, bn = -1; for (const p of L) { let n = 0, x = 0; for (const q of L) if (Math.abs(q[0] - p[0]) < .17 && q[1] <= p[1] + .05) { n++; x += q[0]; } if (n > bn || n === bn && p[1] > b.z) { bn = n; b = { x: x / n, z: p[1] }; } } return b; }
;(globalThis.__bf ??= {})['hundred.js'] = '9941c266c5';
