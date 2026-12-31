// 2027年の三が日(日本の1月1日0時から3日の終わりまで)だけの物。看板とピンの絵が変わり、1ゲーム投げ終えると、だるまの柄がもらえる(柄はその後もずっと使える)
export const newYear = (t = Date.now()) => t >= Date.UTC(2026, 11, 31, 15) && t < Date.UTC(2027, 0, 3, 15);
// だるま。顔は表に1つで、球を見せる時の向きで正面を向く。裏は金の梅鉢。片目だけ入れてある(目入れ)
export const DTONE = [[.50, .008, .012], [.88, .72, .50], [.012, .010, .012], [.86, .50, .10], [.50, .004, .04], [.80, .72, .95], [.02, .012, .05], [1, .62, .10]];
const S = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (o, c, t) => { for (let i = 0; i < 3; i++) o[i] += (c[i] - o[i]) * t; };
// 弧の筆。cx,cy 中心、r 半径、a0-a1 角度、w 太さ(端へ細る)。中が負
const brush = (X, Y, cx, cy, r, a0, a1, w, p = .6) => { const x = X - cx, y = Y - cy; let a = Math.atan2(y, x); if (a < a0 - 1) a += Math.PI * 2; const t = (a - a0) / (a1 - a0), k = Math.max(0, Math.min(1, t)), q = a0 + (a1 - a0) * k; return Math.hypot(x - r * Math.cos(q), y - r * Math.sin(q)) - w * Math.pow(Math.max(.02, 4 * k * (1 - k)), p); };
export function daruma(o, [red, skin, ink, gold], x, y, z) { const F = x * .660 + y * .476 + z * .581, X = x * .751 - y * .417 - z * .512, Y = -x * .002 + y * .774 - z * .633, U = Math.abs(X), A = .011, on = d => S(A, -A, d);
  mix(o, red, 1); mix(o, red.map(v => v * .55), S(.55, 1, Math.hypot(X, Y)) * .6);
  // 胴の金: 顔のまわりに流れる筋と、下の三つの山
  for (const [r, w] of [[.74, .020], [.82, .013]]) mix(o, gold, on(brush(U, Y, 0, .10, r, -.55, .95, w, .5)));
  for (const [cx, cy, r, w] of [[0, -.80, .17, .016], [0, -.80, .10, .014], [.30, -.76, .14, .014], [.30, -.76, .075, .012]]) mix(o, gold, on(Math.abs(Math.hypot(U - cx, Y - cy) - r) - w) * (Y > cy - .02 ? 1 : 0) * (cx && Math.hypot(U, Y + .80) < .19 ? 0 : 1));
  // 裏: 梅鉢(まるい花びら5つと、まん中の丸、細い筋)
  if (F < 0) { const h = Math.hypot(X, Y), w = Math.PI * .4, a = Math.abs(((Math.atan2(X, Y) + Math.PI * 2 + w / 2) % w) - w / 2), px = h * Math.sin(a), py = h * Math.cos(a) - .285; mix(o, gold, on(Math.hypot(px, py) - .150)); mix(o, gold, on(h - .066)); mix(o, gold, on(Math.abs(h - .53) - .012)); return; }
  // 顔の窓。上が広く、頬でふくらむ
  const f = Math.pow(Math.pow(U / .60, 2.5) + Math.pow(Math.abs(Y - .06) / (Y > .06 ? .44 : .50), 2.5), 1 / 2.5) - 1, d = f * .5; mix(o, gold, on(d - .030)); mix(o, skin, on(d)); mix(o, red.map((v, i) => v * .5 + skin[i] * .5), Math.exp(-((U - .40) ** 2 + (Y + .06) ** 2) / .010) * on(d) * .55);
  // 目。白目に黒い縁、向かって右だけ黒目
  const e = Math.hypot(U - .235, Y - .10); mix(o, ink, on(e - .150)); mix(o, [.94, .93, .90], on(e - .128)); if (X > 0) { mix(o, ink, on(Math.hypot(U - .222, Y - .092) - .074)); mix(o, [1, 1, 1], on(Math.hypot(U - .245, Y - .122) - .020)); }
  // 眉、鼻、ひげ、口
  mix(o, ink, on(brush(U, Y, .27, .10, .235, .30, 2.55, .052, .55))); mix(o, ink, on(brush(U, Y, .40, .30, .13, -.2, 1.5, .018, .5)));
  mix(o, ink, on(brush(U, Y, .055, -.075, .040, -2.6, .5, .013, .4))); mix(o, ink, on(brush(U, Y, .25, -.02, .215, -2.45, -.35, .040, .55))); mix(o, ink, on(brush(U, Y, .30, -.05, .27, -2.35, -.75, .022, .5)));
  mix(o, red, on(Math.hypot(U / 1.75, (Y + .265)) - .045)); mix(o, ink, on(Math.abs(Y + .262 + U * U * .8) - .007) * (U < .085 ? 1 : 0)); }
;(globalThis.__bf ??= {})['newyear.js'] = 'a676262ff4';
