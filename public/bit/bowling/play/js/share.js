// シェア。一投を短い文字列にして、リンクで渡す。開いた側は、その文字列だけから同じ一投を組み立てる(サーバーは使わない)。
// ピンの崩れ方は、数の最後の桁が違うだけで変わる。だから
//   1. 球がピンに当たる瞬間の位置、速さ、回転は、桁を落とさずに入れる
//   2. ピンの計算は、どの機種でも最後の桁まで同じ値になる関数だけを使う(exact.js)
//   3. 残ったピンの答えも入れて、見せる前に確かめる(settle)。万一合わなければ、球の速さを目に見えないほど(毎秒0.4mm以内)ずらして、同じ答えになる所を探す
// レーンの上の道は、オイルの減り方まで送ると長くなるので、新しいオイルで計算した道との差を5か所だけ送る
import { roll, Oil, PATTERN, BALLS, WEIGHTS, gear } from './lane.js';
import { makeDeck } from './deck.js';
import { F100 } from './hundred.js';
import { PIN_SPOTS, HEAD_Z } from './spec.js';
import { SKINS } from './solo.js';
import { symbol } from './score.js';
import { sign, fits } from './neon.js';

// 並び順がそのまま番号になる。足す時は、必ず最後に足す(前のリンクが読めなくなるため)
const KB = ['ure0', 'solid', 'hyb', 'pearl', 'core', 'spare', 'ure'], KX = ['mod', 'flip', 'grit', 'crys'], KO = Object.keys(PATTERN), VER = 1, SEED = 7, KN = 6, LN = 12, S = ['x', 'z', 'dir', 'v', 'rpm', 'axis', 'h', 'W'];
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v, spots = hd => hd ? F100.spots : PIN_SPOTS;

// ── 文字列 ──
class Out { constructor() { this.b = []; this.d = new DataView(new ArrayBuffer(8)); } put(k, v) { const n = { Uint8: 1, Int8: 1, Int16: 2, Float32: 4, Float64: 8 }[k]; this.d['set' + k](0, v); for (let i = 0; i < n; i++) this.b.push(this.d.getUint8(i)); } }
class In { constructor(b) { this.d = new DataView(Uint8Array.from(b).buffer); this.i = 0; } get(k) { const n = { Uint8: 1, Int8: 1, Int16: 2, Float32: 4, Float64: 8 }[k], v = this.d['get' + k](this.i); this.i += n; return v; } }
const sum = b => b.reduce((h, v) => (h * 31 + v) & 255, 17), mask = (o, l) => { for (let i = 0; i < l.length; i += 8) { let m = 0; for (let k = 0; k < 8; k++) if (l[i + k]) m |= 1 << k; o.put('Uint8', m); } }, unmask = (n, N) => { const l = []; for (let i = 0; i < N; i += 8) { const m = n.get('Uint8'); for (let k = 0; k < 8 && i + k < N; k++) l.push(!!(m >> k & 1)); } return l; };
const xAt = (path, z) => { for (let i = 1; i < path.length; i++) if (path[i][1] <= z) { const a = path[i - 1], b = path[i]; return lerp(a[0], b[0], (z - a[1]) / (b[1] - a[1] || 1)); } return path[path.length - 1][0]; };
const worn = (key, j) => { const o = new Oil(key); if (j) for (let i = 0; i < o.a.length; i++) o.a[i] *= 1 - .07 * j; return o; };

// q: 投球の記録(main.js の shot)。o: { hd, night, fig, lefty: 左投げか, skin, n: ストライクなら何本目か(1から。ほかは0), split: 割れたピンを取ったか, run: 連続ストライクの挑戦か }
export function pack(q, o) {
  if (q.r.gutter || !q.res || !q.f?.line) return null; const N = spots(o.hd).length, geo = o.hd ? F100 : null, ball = gear(q.k, q.lb), s = { tilt: q.s.tilt }; for (const k of S) s[k] = Math.fround(q.s[k]);
  // 新しいオイルで投げた道に、いちばん近い減り具合を選ぶ
  let j = 0, dev = null; for (let i = 0, best = 1e9; i < 8; i++) { const r = roll(s, { oil: worn(q.key, i), ball, geo, rec: false }); if (r.gutter) continue; const d = []; let m = 0; for (let k = 1; k < KN; k++) { const z = lerp(q.s.z, q.r.p[2], k / KN), v = xAt(q.r.path, z) - xAt(r.path, z); d.push(v); m = Math.max(m, Math.abs(v)); } m = Math.max(m, Math.abs(q.r.p[0] - r.p[0])); if (m < best) { best = m; j = i; dev = d; } if (m < .001) break; }
  if (!dev) return null; const bent = dev.some(v => Math.abs(v) > 5e-4), rack = q.before, all = rack.every(Boolean), set = rack.some(p => p === true), L = q.f.line, w = new Out();
  w.put('Uint8', VER << 4 | (o.hd ? 8 : 0) | (o.night ? 4 : 0) | (o.fig === 'f' ? 2 : 0) | (all ? 1 : 0)); const kb = KB.indexOf(q.k); w.put('Uint8', (kb < 0 ? 7 : kb) | KO.indexOf(q.key) << 3 | WEIGHTS.indexOf(q.lb) << 5); /* 球の番号は3ビットで、7つまで。プロモードの球は7とし、最後に1つ足して番号を書く */
  const sk = Math.max(0, SKINS.findIndex(k => k.k === o.skin)); w.put('Uint8', Math.min(15, o.n || 0) | Math.min(15, sk) << 4); /* 色の番号は4ビット。15からは15とし、最後に1つ足して番号を書く */ w.put('Uint8', j | (bent ? 8 : 0) | (o.split ? 16 : 0) | (set ? 32 : 0) | (o.run ? 64 : 0) | (o.lefty ? 128 : 0));
  for (const k of S) w.put('Float32', q.s[k]); w.put('Float32', q.r.t); for (const v of [q.r.p, q.r.v, q.r.w]) for (const x of v) w.put('Float64', x); if (bent) for (const v of dev) w.put('Int16', clamp(Math.round(v * 1e4), -32767, 32767));
  if (!all) mask(w, rack); if (!set) { const M = []; rack.forEach((p, i) => { if (p && (p[0] !== spots(o.hd)[i][0] || p[1] !== spots(o.hd)[i][1])) M.push([i, p]); }); w.put('Uint8', M.length); for (const [i, p] of M) { w.put('Uint8', i); w.put('Float64', p[0]); w.put('Float64', p[1]); } }
  mask(w, q.res.stand);
  { const a = L[0][0], e = L[L.length - 1][0]; w.put('Uint8', clamp(Math.round((e - a) / 4), 1, 255)); for (let i = 0, k = 1; i < LN; i++) { const t = lerp(a, e, i / (LN - 1)); while (k < L.length - 1 && L[k][0] < t) k++; const p = L[k - 1], c = L[k], u = clamp((t - p[0]) / (c[0] - p[0] || 1), 0, 1); w.put('Int8', clamp(Math.round(lerp(p[1], c[1], u) / .004), -127, 127)); w.put('Int8', clamp(Math.round(lerp(p[2], c[2], u) / .005), -127, 127)); } }
  if (kb < 0) w.put('Uint8', KX.indexOf(q.k)); if (sk > 14) w.put('Uint8', sk); if (o.wear) w.put('Uint8', o.wear); /* 着替えた時だけ1つ足す(1〜5はユニフォーム、6〜9はボウリングシャツの色ちがい)。最初の服のリンクは前と同じ */ w.b.push(sum(w.b)); return btoa(String.fromCharCode(...w.b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// 読めない、途中で切れている、ありえない数が入っている時は null
export function unpack(str) {
  try {
    if (!/^[\w-]{120,4000}$/.test(str)) return null; const b = [...atob(str.replace(/-/g, '+').replace(/_/g, '/'))].map(c => c.charCodeAt(0)); if (sum(b.slice(0, -1)) !== b[b.length - 1]) return null; const n = new In(b), h = n.get('Uint8'); if (h >> 4 !== VER) return null;
    const g = n.get('Uint8'), m = n.get('Uint8'), f = n.get('Uint8'), hd = !!(h & 8), N = spots(hd).length, d = { hd, night: !!(h & 4), fig: h & 2 ? 'f' : 'm', full: !!(h & 1), ball: KB[g & 7], oil: KO[g >> 3 & 3], lb: WEIGHTS[g >> 5], n: m & 15, skin: m >> 4 < 15 ? SKINS[m >> 4]?.k : null, dry: f & 7, split: !!(f & 16), run: !!(f & 64), lefty: !!(f & 128), s: { tilt: .2 }, j: 0 }; if (!d.ball && (g & 7) !== 7 || !d.oil || !d.lb || !d.skin && m >> 4 !== 15) return null;
    for (const k of S) d.s[k] = n.get('Float32'); d.t = n.get('Float32'); for (const k of 'pvw') d[k] = [0, 1, 2].map(() => n.get('Float64')); d.dev = f & 8 ? Array.from({ length: KN - 1 }, () => n.get('Int16') / 1e4) : Array(KN - 1).fill(0);
    const up = d.full ? Array(N).fill(true) : unmask(n, N), at = f & 32 ? up.map(p => p ? true : null) : up.map((p, i) => p ? spots(hd)[i].slice() : null); if (!(f & 32)) for (let i = n.get('Uint8'); i > 0; i--) { const k = n.get('Uint8'); at[k] = [n.get('Float64'), n.get('Float64')]; } if (at.length !== N) return null; d.rack = at; d.stand = unmask(n, N);
    { const T = n.get('Uint8') * 4, P = Array.from({ length: LN }, () => [n.get('Int8') * .004, n.get('Int8') * .005]); d.ms = T; d.line = smooth(P, 40).map((p, i) => [T * i / 40, ...p]); }
    if ((g & 7) === 7 && !(d.ball = KX[n.get('Uint8')])) return null; if (m >> 4 === 15 && !(d.skin = SKINS[n.get('Uint8')]?.k)) return null; d.wear = 0; if (n.i === b.length - 2) { d.wear = n.get('Uint8'); if (d.wear < 1 || d.wear > 9) return null; } if (n.i !== b.length - 1) return null; const { s } = d, ok = (v, a, c) => Number.isFinite(v) && v >= a && v <= c;
    if (!ok(s.x, -1.2, 1.2) || !ok(s.z, -6, 1) || !ok(s.dir, -.5, .5) || !ok(s.v, 3, 16) || !ok(s.rpm, 0, 1200) || !ok(s.axis, -2, 2) || !ok(s.h, 0, 1) || !ok(s.W, -200, 200) || !ok(d.t, .5, 9) || !ok(d.p[0], -1.2, 1.2) || !ok(d.p[1], 0, .6) || !ok(d.p[2], HEAD_Z, HEAD_Z + .7) || !d.v.every(v => ok(v, -20, 20)) || !ok(-d.v[2], .3, 20) || !d.w.every(v => ok(v, -200, 200))) return null;
    if (at.some(p => Array.isArray(p) && !p.every(v => ok(v, -30, 30)))) return null; d.n0 = at.filter(Boolean).length; d.left = d.stand.filter(Boolean).length; return d.n0 ? d : null;
  } catch { return null; }
}
// 点の間を、なめらかな曲線でつなぐ
function smooth(P, n) { const o = [], L = P.length - 1; for (let i = 0; i <= n; i++) { const g = L * i / n, k = Math.min(L - 1, g | 0), u = g - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], e = P[Math.min(L, k + 2)]; o.push([0, 1].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * u + (2 * a[m] - 5 * b[m] + 4 * c[m] - e[m]) * u * u + (3 * b[m] - a[m] - 3 * c[m] + e[m]) * u ** 3))); } return o; }

// ── 組み立て ──
// レーンの上を転がる所。当たる瞬間は、送られて来た値にぴったり合わせる
export function rebuild(d, q = [0, 0, 0, 1]) {
  const r = roll({ ...d.s, q }, { oil: worn(d.oil, d.dry), ball: gear(d.ball, d.lb), geo: d.hd ? F100 : null }), F = r.frames, z0 = F[0][2], z1 = r.p[2], K = smooth([0, ...d.dev, d.p[0] - r.p[0]].map(v => [v, 0]), 60).map(p => p[0]), off = z => { const g = clamp((z - z0) / (z1 - z0), 0, 1) * 60, i = Math.min(59, g | 0); return lerp(K[i], K[i + 1], g - i); }, k = r.t / d.t, kz = (d.p[2] - z0) / (z1 - z0), frames = [];
  for (let i = 0; i <= Math.floor(d.t * 120); i++) { const f = clamp(i * k, 0, F.length - 1.001), a = F[f | 0], b = F[(f | 0) + 1] || a, u = f % 1, o = [0, 1, 2].map(c => lerp(a[c], b[c], u)), s = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1, w = [3, 4, 5, 6].map(c => lerp(a[c], b[c] * s, u)), l = Math.hypot(...w); frames.push([o[0] + off(o[2]), o[1], z0 + (o[2] - z0) * kz, ...w.map(v => v / l)]); }
  return { ...r, t: d.t, p: [...d.p], v: [...d.v], w: [...d.w], q: frames[frames.length - 1].slice(3), frames, path: r.path.map(p => [p[0] + off(p[1]), z0 + (p[1] - z0) * kz]), ev: r.ev.map(e => ({ ...e, t: e.t / k })), gutter: 0 };
}
// 当たる瞬間の球。j 番目のずらし方(0 はそのまま)
export const ballAt = (d, j = d.j, q = null) => { const b = gear(d.ball, d.lb), v = [...d.v]; v[0] += (j & 1 ? 1 : -1) * Math.ceil(j / 2) * 2e-5; return { p: [...d.p], v, w: [...d.w], q, m: b.m, rg: b.rg }; };
export const deckOf = (d, j, q) => makeDeck({ geo: d.hd ? F100 : null, pins: d.rack, seed: SEED, tMax: d.hd ? 6 : 3.3, ball: ballAt(d, j, q) });
// 送った人と同じピンが残ることを確かめる。計算の決まりを後から直した時など、合わなければ、合うずらし方を探す。戻り値: 合ったか
const same = (R, d) => R.every((p, i) => !!p === d.stand[i]);
export async function settle(d, limit = 9000) { const t0 = performance.now(); let near = 1e9, pick = 0; for (let j = 0; j <= 40; j++) { const m = deckOf(d, j); let a = performance.now(); while (!m.done) { m.step(); if (performance.now() - a > 10) { await new Promise(r => setTimeout(r)); a = performance.now(); } } const R = m.result().stand; if (same(R, d)) { d.j = j; return true; } const e = Math.abs(R.filter(Boolean).length - d.left); if (e < near) { near = e; pick = j; } if (performance.now() - t0 > limit) break; } d.j = pick; return near === 0; }

// ── 画像 ── 1080×1350。背景は、ピンが弾ける瞬間の絵(main.js の still)。文字は自作の字と、ゲームの数字の書体
export const CW = 1080, CH = 1350; const JP = '"Hiragino Sans","Noto Sans JP","Yu Gothic UI",sans-serif';
const say = (x, t, px, X, Y, col, w = 700, al = 'center', fam = JP) => { x.font = `${w} ${px}px ${fam}`; x.textAlign = al; x.textBaseline = 'alphabetic'; x.fillStyle = col; x.fillText(t, X, Y); return x.measureText(t).width; };
// o: { still, logo, night, word, big, unit, head, sub, rows: [[名前, 数, 単位]], game, foot }
export function card(c, o) {
  c.width = CW; c.height = CH; const x = c.getContext('2d'), acc = o.night ? '#8affc1' : '#ff8a4c', ink = '#fffaf2', dim = 'rgba(246,241,231,.74)'; x.fillStyle = '#07060d'; x.fillRect(0, 0, CW, CH); if (o.still) x.drawImage(o.still, 0, 0, CW, CH);
  for (const [a, b, s] of [[0, 300, [[0, .72], [1, 0]]], [o.game ? 560 : 640, CH, [[0, 0], [.42, .72], [1, .94]]]]) { const g = x.createLinearGradient(0, a, 0, b); for (const [p, v] of s) g.addColorStop(p, `rgba(5,4,14,${v})`); x.fillStyle = g; x.fillRect(0, a, CW, b - a); }
  if (o.logo) { const w = 400, h = w * o.logo.height / o.logo.width; x.drawImage(o.logo, (CW - w) / 2, 46, w, h); }
  x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 22;
  if (o.game) { // スコア
    if (o.head) say(x, o.head, 44, CW / 2, 812, acc, 700); const n = String(o.big); x.font = `700 250px Num,${JP}`; const w = x.measureText(n).width; x.font = `700 58px ${JP}`; const u = x.measureText(o.unit).width, l = (CW - w - u - 16) / 2; say(x, n, 250, l, 1010, ink, 700, 'left', `Num,${JP}`); say(x, o.unit, 58, l + w + 16, 1006, ink, 700, 'left'); x.restore(); sheet(x, o.game, 48, 1048, CW - 96, 138, acc); if (o.sub) say(x, o.sub, 36, CW / 2, 1240, dim, 600); }
  else { x.restore(); if (fits(o.word)) sign(x, o.word, CW / 2, 868, 930, 205, o.night); else { x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 22; say(x, o.word, 190, CW / 2, 945, ink, 700, 'center', `Num,${JP}`); x.restore(); }
    if (o.sub) say(x, o.sub, 44, CW / 2, 1074, ink, 700); const R = o.rows || [], cw = (CW - 160) / Math.max(1, R.length); R.forEach(([a, b, u], i) => { const X = 80 + cw * (i + .5); if (i) { x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(80 + cw * i - 1, 1126, 2, 92); } say(x, a, 30, X, 1146, dim, 600); x.font = `700 70px Num,${JP}`; const w = x.measureText(b).width; x.font = `600 30px Num,${JP}`; const v = x.measureText(u).width; say(x, b, 70, X - (w + v + 8) / 2, 1214, ink, 700, 'left', `Num,${JP}`); say(x, u, 30, X - (w + v + 8) / 2 + w + 8, 1214, dim, 600, 'left', `Num,${JP}`); }); }
  if (o.foot) say(x, o.foot, 30, CW / 2, 1310, dim, 600); return c;
}
// スコアシート
function sheet(x, g, X, Y, w, h, acc) { const F = g.frames(), u = w / 10.45; x.fillStyle = 'rgba(9,12,20,.72)'; x.beginPath(); x.roundRect(X, Y, w, h, 16); x.fill(); x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 2; x.stroke(); F.forEach((f, i) => { const l = X + u * i, fw = i === 9 ? u * 1.45 : u, m = l + fw / 2; if (i) { x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(l - 1, Y, 2, h); } say(x, String(i + 1), 22, m, Y + 26, 'rgba(246,241,231,.6)', 500, 'center', `Num,${JP}`); const K = i < 9 ? [0, 1] : [0, 1, 2], T = K.map(k => symbol(f, k, i === 9)).filter(Boolean), big = g.N > 10 ? 27 : 38; T.forEach((t, k) => say(x, t, big, m + (k - (T.length - 1) / 2) * (g.N > 10 ? 38 : 31), Y + 72, t === 'X' || t === '/' ? acc : '#fffaf2', 700, 'center', `Num,${JP}`)); if (f.total != null) say(x, String(f.total), g.N > 10 ? 32 : 38, m, Y + 120, '#fffaf2', 600, 'center', `Num,${JP}`); }); }
;(globalThis.__bf ??= {})['share.js'] = '25a96c38fc';
