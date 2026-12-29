// 大会: 4つのレーンで、4人と順に当たる。相手も、指でなぞれる線と同じ計算、同じオイルの上で投げる。
import { gear } from './lane.js';
import { make, PACE } from './stroke.js';
import { reach, solveAim, POCKET } from './aim.js';
import { PIN_SPOTS, HEAD_Z, IN, BOARD, LANE_HW, xOfBoard } from './spec.js';
import { ja } from './i18n.js';
// W: ふくらみ(度)、x: 投げ出す所(m)、sd: 向きのばらつき(度)、sw: ふくらみのばらつき(割合)、sv: 速さのばらつき(割合)、read: オイルの減りを読む力(1で完全)
// slip: 3周目から、一投目と残りピンで力む割合。勝つたびにばらつきが縮むぶん、力みを増やす。これがないと、6周目には一度もミスをしなくなる
export const TOUR = [
  { key: 'house', title: ja('一回戦'), who: ja('久我'), style: ja('素直な球筋。崩れるのも早い'), W: 14, late: .5, x: .10, v: 7.0, ball: 'solid', sd: .85, sw: .22, sv: .032, read: .3 },
  { key: 'short', title: ja('二回戦'), who: ja('白石'), style: ja('速い球で外から攻める'), W: 18, late: .55, x: .24, v: 8.6, ball: 'pearl', sd: .66, sw: .18, sv: .028, read: .5 },
  { key: 'long', title: ja('準決勝'), who: ja('真壁'), style: ja('回転が強く、奥で大きく曲げる'), W: 40, late: .62, x: -.04, v: 8.2, ball: 'hyb', sd: .50, sw: .12, sv: .023, read: .72 },
  { key: 'flat', title: ja('決勝'), who: ja('鷹野'), style: ja('一投ごとに線を変えてくる'), W: 28, late: .55, x: .04, v: 8.0, ball: 'solid', sd: .30, sw: .065, sv: .014, read: 1, swap: 'pearl', slip: [.24, .80] },
];
// 残りピンのどこへ当てるか: 一番手前のピンを、後ろのピンがある側と反対へ少し外して当てる
export function spareAim(rack) {
  const on = rack.map((p, i) => p ? (p === true ? PIN_SPOTS[i] : p) : null).map((p, i) => p && [p[0], p[1], i]).filter(Boolean); on.sort((a, b) => b[1] - a[1] || Math.abs(b[0]) - Math.abs(a[0])); const f = on[0]; if (!f) return null; if (on.length === 1) return { x: f[0], z: f[1] };
  const rest = on.slice(1), side = rest.reduce((n, p) => n + Math.sign(Math.round((p[0] - f[0]) * 100)), 0), near = rest.filter(p => Math.abs(p[1] - f[1]) < .02).sort((a, b) => Math.abs(a[0] - f[0]) - Math.abs(b[0] - f[0]))[0];
  if (near && Math.abs(near[0] - f[0]) < .32) return { x: (near[0] + f[0]) / 2, z: f[1] };
  // 1番ピンが立っていれば、ふだんのポケットに近い所
  return { x: f[0] + Math.sign(side || 0) * (f[2] === 0 ? 2.4 : 2.0) * IN, z: f[1] }; }
// 残ったピンへの、まっすぐな線。p: 投げ出す所と線の先
export function sparePlan(rack, oil, lb = 15, ball = 'spare', v = PACE.v) { const t = spareAim(rack); if (!t) return null; const x = Math.abs(t.x) < .2 ? 0 : -Math.sign(t.x) * .18, p = { x, z: -.5, W: 0, late: .5, v, lb, h: .01 }, aim = solveAim(p, oil, gear(ball, lb), t.x, t.z); return aim == null ? null : { ...p, aim, ball, t }; }
export function makeBot(R, rnd, lap = 0) {
  const k = 1 / (1 + .35 * lap); let last = null, full = true; return { R,
    think(oil, rack) { // 投げ出す所、線の先、球を決める
      full = rack.every(p => p === true); if (!full && !rack[0]) { const p = sparePlan(rack, oil); if (p) return p; }
      if (!last || rnd() < .15 + .85 * R.read) { let best = null; for (const b of R.swap ? [R.ball, R.swap] : [R.ball]) for (const dx of last ? [0, -.06, .06] : [0, -.12, .12]) { const p = { x: Math.max(-.40, Math.min(.40, (last?.x ?? R.x) + dx)), z: -.5, W: R.W, late: R.late, v: R.v, lb: 15, h: .01 }, aim = solveAim(p, oil, gear(b, 15), POCKET); if (aim == null) continue;
          // ふくらみと速さがずれた時に、当たる所があまり動かない線を選ぶ
          const e = [[1 + R.sw, 1], [1 - R.sw, 1], [1, 1 + R.sv], [1, 1 - R.sv]].map(([a, c]) => reach(make({ ...p, aim, W: p.W * a, v: p.v * c }), oil, gear(b, 15)).x - POCKET), sp = Math.sqrt(e.reduce((n, x) => n + Math.min(1, x * x), 0) / 4) + (dx ? .004 : 0); if (!best || sp < best.sp) best = { ...p, aim, ball: b, sp }; } if (best) last = best; }
      last ??= { x: R.x, z: -.5, W: R.W, late: R.late, v: R.v, lb: 15, h: .01, aim: 0, ball: R.ball };
      const p = { ...last }; if (!full) { const t = spareAim(rack), a = t && solveAim(p, oil, gear(p.ball, 15), t.x, t.z); if (a != null) p.aim = a; } return p; },
    throw(p) { const s = make({ ...p, W: p.W * (1 + rnd.g(R.sw * k)), v: p.v * (1 + rnd.g(R.sv * k)) }); s.dir += rnd.g(R.sd * k) * Math.PI / 180; if (lap > 1 && R.slip && rnd() < R.slip[full ? 0 : 1] * (1 - k)) s.dir += (rnd() < .5 ? -1 : 1) * (.6 + .4 * rnd()) * Math.PI / 180; s.ball = p.ball; return s; } }; }
// 最後のフレームで、あと何が要るか。me: 自分の Game、target: 相手の最終点
export function needNow(me, target, Game) { // 次の一投で k 本倒した時に、勝ちが決まる最小の k を返す
  const sc = (rolls) => { const g = new Game(); g.rolls = rolls; const F = g.frames(); if (g.over) return g.score; return null; };
  const left = me.fresh ? 10 : 10 - me.rolls[me.rolls.length - 1], fill = r => { const g = new Game(); g.rolls = r.slice(); let n = 0; while (!g.over && n++ < 30) g.rolls.push(0); return g.score; };
  for (let k = 0; k <= left; k++) if (fill([...me.rolls, k]) > target) return { k, all: k === left, left }; return null; }
;(globalThis.__bf ??= {})['tour.js'] = '20a2381dc6';
