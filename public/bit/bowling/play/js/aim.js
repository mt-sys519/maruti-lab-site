// 狙いの計算。いまのオイルで、その投球がどこへ届くか。手本の線、助言、対戦相手の判断に使う。人の投球は一切変えない
import { roll } from './lane.js';
import { make, read, shotOf, PACE } from './stroke.js';
import { HEAD_Z, IN, LANE_HW, BALL_R } from './spec.js';
export const POCKET = 2.6 * IN;               // 球の中心が、1番ピンの中心からこれだけ横にある時に一番倒れる
const FAST = { rec: false, dt: 1 / 250 }; let geo = null; export const place = g => { geo = g; };   // 100ピンの場なら、その寸法
// 投球 s が、奥行き z の列でどこを通るか。溝なら x は ±9
export function reach(s, oil, ball, z = HEAD_Z) { const r = roll(s, { ...FAST, geo, oil, ball, stopZ: z + .22 }); if (r.gutter) return { x: 9 * r.gutter, gutter: r.gutter, r }; return { x: r.p[0] + r.v[0] / -r.v[2] * (r.p[2] - z), e: Math.atan2(-r.v[0], -r.v[2]) * 180 / Math.PI, gutter: 0, r }; }
// 横位置 want に届く a を、f(a) が増える向きに探す(溝は端として扱う)
export function seek(f, want, lo, hi, n = 14) { let a = f(lo), b = f(hi); if (a > want || b < want) return null; let m, y; for (let i = 0; i < n; i++) { m = (lo + hi) / 2; y = f(m); if (Math.abs(y - want) < .002) break; if (y < want) lo = m; else hi = m; } return Math.abs(y - want) < .03 ? m : null; }
// 投球の素 p {x,z,W,late,v,lb,h} で、want に届く「線の先」を探す
export function solveAim(p, oil, ball, want, z = HEAD_Z) { return seek(aim => reach(make({ ...p, aim }), oil, ball, z).x, want, -2.2, 2.2, 16); }
// 手本の線。画面の座標で、下から上へなぞる線。c はふくらみ(左へ曲がるのが+)、u0/u1 は出だしと先
export function sketch(u0, u1, c, ms = 118) { return Array.from({ length: 41 }, (_, i) => { const s = i / 40; return [s * ms * 1.7, u0 + (u1 - u0) * s + c * Math.sin(Math.PI * s ** 1.12), -.20 + .62 * s]; }); }
export function sample({ oil, ball, lb, pow = 1, want, z = HEAD_Z, c = 0, u0 = 0 }) { let line, s; const at = u1 => { line = sketch(u0, u1, c); s = shotOf(read(line), lb, undefined, pow); return reach(s, oil, ball, z).x; }, u1 = seek(at, want, u0 - .32, u0 + .32, 13); if (u1 == null) return null; at(u1); return { line, s, u1 }; }
;(globalThis.__bf ??= {})['aim.js'] = '2320a5c108';
