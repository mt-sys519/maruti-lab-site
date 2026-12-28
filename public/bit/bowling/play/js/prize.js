// プロモードの球の模様。球の表面の向き(x,y,z)から、色(リニア)を決める。ほかの球の大理石模様とは別に、1個ずつ描く
const h = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ n >>> 13, 1103515245); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const s1 = t => t * t * (3 - 2 * t), st = (a, b, x) => s1(Math.max(0, Math.min(1, (x - a) / (b - a)))), mix = (o, c, t) => { for (let i = 0; i < 3; i++) o[i] += (c[i] - o[i]) * t; };
const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = s1(x - i), v = s1(y - j), w = s1(z - k), l = (a, b, t) => a + (b - a) * t; return l(l(l(h(i, j, k), h(i + 1, j, k), u), l(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), l(l(h(i, j, k + 1), h(i + 1, j, k + 1), u), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w); };
const fb = (x, y, z) => (n3(x, y, z) * 4 + n3(x * 2.1, y * 2.1, z * 2.1) * 2 + n3(x * 4.3, y * 4.3, z * 4.3)) / 7;
// 地の濃い所、地の明るい所、模様、いちばん明るい所。後ろの4つはナイト
export const TONE = {
  mod: [[.003, .003, .005], [.030, .010, .085], [.26, .05, .62], [.50, .34, .86], [.03, .005, .10], [.16, .03, .62], [.85, .16, 1], [.95, .75, 1]],
  flip: [[.002, .060, .085], [.004, .30, .36], [.88, .13, .008], [1, .80, .48], [0, .12, .20], [0, .78, .92], [1, .20, .01], [1, .92, .60]],
  grit: [[.016, .015, .015], [.075, .070, .066], [.90, .24, .015], [.42, .39, .36], [.05, .02, .01], [.22, .09, .03], [1, .38, .02], [1, .72, .42]],
  crys: [[.045, .16, .30], [.30, .62, .82], [.62, .88, 1], [1, 1, 1], [.05, .28, .60], [.25, .72, 1], [.70, .95, 1], [1, 1, 1]],
};
// 丸い粒を散らす。k 細かさ、p 出る割合
const chip = (o, c, x, y, z, k, p, q) => { const X = x * k + 50, Y = y * k + 50, Z = z * k + 50, i = Math.floor(X), j = Math.floor(Y), l = Math.floor(Z); if (h(i + q, j, l) > p) return; const r = .20 + .16 * h(i, j + q, l), m = Math.hypot(X - i - .36 - .28 * h(i, j, l + q), Y - j - .36 - .28 * h(j, l, i + q), Z - l - .36 - .28 * h(l, i, j + q)); mix(o, c, st(r, r * .7, m) * .95); };
// 結晶の割れ目。向きと、中心からの離れ
const CUT = Array.from({ length: 11 }, (_, i) => { const y = 1 - 2 * (i + .5) / 11, r = Math.sqrt(1 - y * y), t = i * 2.39996 + .6; return [r * Math.cos(t), y, r * Math.sin(t), (h(i, 4, 9) - .5) * .95]; }), V = [.34, .10, .72];
const DRAW = {
  // つや消しの黒に、紫の煙
  mod(o, [a, b, c], x, y, z) { const w = fb(x * 2 + 9, y * 2, z * 2), f = fb(x * 2.4 + w * 2.2, y * 2.4 + w * 2, z * 2.4 + 5); mix(o, a, 1); mix(o, b, st(.42, .72, f)); mix(o, c, Math.pow(1 - Math.min(1, Math.abs(f - .52) * 9), 3) * .75 * st(.35, .6, w)); },
  // 2色のらせん。転がると、回り方がそのまま見える
  flip(o, [a, b, c, d], x, y, z) { const w = fb(x * 1.7, y * 1.7 + 3, z * 1.7), q = Math.sin((Math.atan2(z, x) + y * 3.4 + w * 2.4) * 2) + .15, g = fb(x * 5, y * 5, z * 5); mix(o, a, 1); mix(o, b, st(.3, .75, g)); mix(o, c, st(.30, .36, q)); mix(o, c.map(v => v * .35), st(.36, .9, q) * st(.62, .4, g) * .7); mix(o, d, st(.12, .05, Math.abs(q - .33)) * .95); },
  // 石の粒と、太い帯
  grit(o, [a, b, c, d], x, y, z) { mix(o, a, 1); mix(o, b, fb(x * 7, y * 7, z * 7) * .9); chip(o, b.map(v => v * 1.9), x, y, z, 40, .55, 1); chip(o, d, x, y, z, 27, .30, 2); chip(o, c, x + .3, y, z, 19, .22, 3); const t = Math.abs(x * .30 + y * .90 + z * .32); mix(o, c, st(.128, .120, t)); if (t < .12) chip(o, a, x, y, z, 30, .35, 4); mix(o, a, st(.026, .018, Math.abs(t - .148))); },
  // 割れた結晶。まっすぐな割れ目で分かれた面が、1枚ずつ違う明るさで光る
  crys(o, [a, b, c, d], x, y, z) { let e = 9, id = 7, f = 0; for (let i = 0; i < CUT.length; i++) { const [p, q, r, k] = CUT[i], v = x * p + y * q + z * r - k; if (v > 0) id = id * 31 + i * 7 + 3 | 0; const w = Math.abs(v); if (w < e) e = w; f += v * (i % 2 ? 1 : -1); } const u = h(id, 3, 5), g = h(id, 11, 2); mix(o, a, 1); mix(o, b, u * u); if (g > .80) mix(o, c, .85); else if (g < .13) mix(o, V, .55); mix(o, c, Math.max(0, Math.sin(f * 2.2 + u * 6)) ** 6 * .5); mix(o, c, st(.045, 0, e) * .35); mix(o, d, st(.011, .004, e) * .9); },
};
export const paint = (k, night) => { const T = TONE[k].slice(night ? 4 : 0, night ? 8 : 4), f = DRAW[k]; return (o, x, y, z) => f(o, T, x, y, z); };
