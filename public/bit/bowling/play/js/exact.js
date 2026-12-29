// どの機種でも、最後の桁まで同じ値になる計算。
// ブラウザの Math.sin や Math.pow は、機種ごとに最後の桁が違ってよい決まりになっている。100本のピンは、その1桁の違いでも崩れ方が変わるので、
// リンクで届いた一投が、送った人と同じに倒れなくなる。足し算、掛け算、割り算、平方根は、どの機種でも同じ値になるので、それだけで組み立てる
export const hypot = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c), sq = x => x * x;
// 5乗根(x > 0)。平方根2回で見当をつけ、ニュートン法で詰める
export function root5(x) { let y = .2 + .8 * Math.sqrt(Math.sqrt(x)); for (let i = 0; i < 5; i++) { const s = y * y; y = (4 * y + x / (s * s)) / 5; } return y; }
const P1 = 1.57079632673412561417, P2 = 6.07710050650619224932e-11;   // π/2 を、上の桁と下の桁に分けた値
const ks = r => { const z = r * r; return r + r * z * (-1.66666666666666324348e-01 + z * (8.33333333332248946124e-03 + z * (-1.98412698298579493134e-04 + z * (2.75573137070700676789e-06 + z * (-2.50507602534068634195e-08 + z * 1.58969099521155010221e-10))))); };
const kc = r => { const z = r * r; return 1 - z / 2 + z * z * (4.16666666666666019037e-02 + z * (-1.38888888888741095749e-03 + z * (2.48015872894767294178e-05 + z * (-2.75573143513906633035e-07 + z * (2.08757232129817482790e-09 + z * -1.13596475577881948265e-11))))); };
const turn = (x, s) => { const k = Math.round(x / 1.5707963267948966), r = x - k * P1 - k * P2, n = (k + s & 3); return n === 0 ? ks(r) : n === 1 ? kc(r) : n === 2 ? -ks(r) : -kc(r); };
export const sin = x => turn(x, 0), cos = x => turn(x, 1);
export function log(x) { let e = 0; while (x > 1.4142135623730951) { x /= 2; e++; } while (x < .7071067811865476) { x *= 2; e--; } const s = (x - 1) / (x + 1), z = s * s; let t = 0; for (let k = 25; k >= 1; k -= 2) t = t * z + 1 / k; return 2 * s * t + e * .6931471805599453; }
export function exp(x) { let n = 0; while (x > .5 || x < -.5) { x /= 2; n++; } let t = 1; for (let k = 16; k >= 1; k--) t = 1 + x * t / k; while (n-- > 0) t *= t; return t; }
;(globalThis.__bf ??= {})['exact.js'] = '67b662123a';
