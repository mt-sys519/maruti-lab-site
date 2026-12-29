// ナイトモードの大きな文字(STRIKE! SPARE! など)。看板に合わせたネオン管を、線だけで描く。字の形は自作で、フォントは使わない。
// 一字ずつ叩きつけるように入り、曲の拍ごとに色が隣へ移る。時間はゲームの時計で進むので、台本でも同じ絵になる
import * as W from './view.js';
const { V } = W, clamp01 = x => Math.max(0, Math.min(1, x)), BOLD = '"Hiragino Sans","Noto Sans JP",sans-serif';
// 高さ12〜100の枠に、一筆ずつ [幅, 線]
const G = {
  S: [66, 'M60 28Q54 12 34 12Q8 12 8 34Q8 51 34 56Q60 61 60 79Q60 100 34 100Q12 100 6 84'], T: [64, 'M2 12H62M32 12V100'], R: [62, 'M8 100V12H36Q58 12 58 35Q58 58 36 58H8M34 58L60 100'], I: [16, 'M8 12V100'], K: [62, 'M8 12V100M58 12L8 64M26 46L60 100'],
  E: [58, 'M56 12H8V100H56M8 55H48'], P: [62, 'M8 100V12H36Q60 12 60 37Q60 62 36 62H8'], A: [64, 'M2 100L32 12L62 100M13 70H51'], D: [64, 'M8 12V100H28Q62 100 62 56Q62 12 28 12Z'], O: [68, 'M34 12Q64 12 64 56Q64 100 34 100Q4 100 4 56Q4 12 34 12Z'],
  U: [66, 'M6 12V70Q6 100 33 100Q60 100 60 70V12'], B: [64, 'M8 12V100H38Q62 100 62 77Q62 55 38 55H8M38 55Q56 55 56 34Q56 12 36 12H8'], L: [58, 'M8 12V100H56'], Y: [64, 'M2 12L32 56L62 12M32 56V100'], '!': [16, 'M8 12V70M8 97V100'],
  F: [56, 'M56 12H8V100M8 55H48'], H: [64, 'M8 12V100M56 12V100M8 55H56'], V: [64, 'M2 12L32 100L62 12'], X: [62, 'M4 12L58 100M58 12L4 100'], G: [68, 'M62 28Q54 12 34 12Q4 12 4 56Q4 100 34 100Q62 100 62 70V60H38'], N: [64, 'M8 100V12L56 100V12'], C: [64, 'M60 28Q53 12 34 12Q4 12 4 56Q4 100 34 100Q53 100 60 84'],
  M: [76, 'M8 100V12L38 70L68 12V100'], Z: [62, 'M6 12H56L6 100H58'], 9: [64, 'M58 40Q58 66 32 66Q6 66 6 39Q6 12 32 12Q58 12 58 40V62Q58 100 28 100Q14 100 9 90'],
};
const COL = ['#ff3d9a', '#9d63ff', '#22c4ff', '#24f5a6', '#ffae2b'], TALL = 1.34, SLANT = .17, GAP = 25, PAD = 40, HT = 100 * TALL;
// 線を、縦に伸ばして前へ傾ける(管の太さは変えない)
function bend(d) { const p = new Path2D(); let x = 0, y = 0; const m = (a, b) => [a + (100 - b) * SLANT, b * TALL]; for (const [, c, s] of d.matchAll(/([MLHVQZ])([^MLHVQZ]*)/g)) { const n = s.trim() ? s.trim().split(/[ ,]+/).map(Number) : []; if (c === 'Z') p.closePath(); else if (c === 'Q') { p.quadraticCurveTo(...m(n[0], n[1]), ...m(n[2], n[3])); [x, y] = [n[2], n[3]]; } else { if (c === 'H') x = n[0]; else if (c === 'V') y = n[0]; else [x, y] = n; p[c === 'M' ? 'moveTo' : 'lineTo'](...m(x, y)); } } return p; }
// 一字一色の絵。外のにじみ → 黒い縁 → 色の管 → 黒いすき間 → 白く光る芯
function sprite(ch, col, k) { const [w, d] = G[ch], c = document.createElement('canvas'); c.width = Math.ceil((w + 100 * SLANT + PAD * 2) * k); c.height = Math.ceil((HT + PAD * 2) * k); const x = c.getContext('2d'), p = bend(d); x.scale(k, k); x.translate(PAD, PAD); x.lineCap = x.lineJoin = 'round';
  for (const [s, lw, a] of [[col, 60, .05], [col, 48, .08], [col, 36, .13], ['#0a0318', 27, .92], [col, 20, 1], ['#12062a', 12.5, 1], [col, 7.5, 1], ['#fffaf2', 3.4, 1]]) { x.strokeStyle = s; x.lineWidth = lw; x.globalAlpha = a; x.stroke(p); } return c; }
// 続けて取った数の呼び名。12回で1ゲームなら PERFECT!(出すかどうかは main.js が決める)
export const WORDS = ['', 'STRIKE!', 'DOUBLE!', 'TURKEY!', 'FOURTH!', 'FIFTH!', 'SIXTH!', 'SEVENTH!', 'EIGHTH!', 'NINTH!', 'TENTH!', 'ELEVENTH!'];
// 一枚の絵(シェアの画像)に、同じ字を置く。幅 w、高さ h に収める。ナイトはネオン管、通常は題字と同じ塗り
export const fits = s => [...s].every(c => G[c]);
export function sign(x, word, cx, cy, w, h, night) {
  const L = []; let p = 0; for (const ch of word) { L.push([ch, p, G[ch][0]]); p += G[ch][0] + GAP; } const tw = p - GAP + 100 * SLANT, k = Math.min(w / (tw + 40), h / HT); x.save(); x.lineCap = x.lineJoin = 'round';
  if (night) { x.globalCompositeOperation = 'lighter'; for (const s of [-1, 1]) { const y = cy + s * (HT / 2 + 27) * k, l = (tw / 2 + 14) * k, sx = -s * HT / 2 * SLANT * k * .75; for (const [lw, a] of [[13, .14], [6, .4], [2.4, 1]]) { x.strokeStyle = lw < 3 ? '#fffaf2' : COL[s + 2]; x.lineWidth = lw * k * 1.3; x.globalAlpha = a; x.beginPath(); x.moveTo(cx + sx - l, y); x.lineTo(cx + sx + l, y); x.stroke(); } } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; L.forEach(([ch, a, b], i) => { const im = sprite(ch, COL[i % 5], k); x.drawImage(im, cx + (a + b / 2 + 50 * SLANT - tw / 2) * k - im.width / 2, cy - im.height / 2); }); }
  else for (const [c, lw, dy] of [['rgba(10,6,4,.35)', 46, 7], ['#130c08', 36, 4], ['#ff8a4c', 28, 1.5], ['#fff3df', 19, 0]]) for (const [ch, a] of L) { x.save(); x.translate(cx + (a - tw / 2) * k, cy - HT / 2 * k + dy * k); x.scale(k, k); x.strokeStyle = c; x.lineWidth = lw; x.stroke(bend(G[ch][1])); x.restore(); }
  x.restore(); }
// 曲名などを、細いネオン管の一列で描く(色なし)。赤=光る芯、緑=にじみ。色は使う側で付ける
export function tubes(s) { const L = []; let p = 0; for (const ch of s.toUpperCase()) { if (!G[ch]) { p += 40; continue; }   /* 空白と、まだ形の無い字 */  L.push([ch, p]); p += G[ch][0] + GAP; } const w = p - GAP + 100 * SLANT + 60, h = HT + 60, k = 128 / h, c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, 128); x.scale(k, k); x.translate(30, 30); x.lineCap = x.lineJoin = 'round'; x.globalCompositeOperation = 'lighter';
  for (const [lw, st] of [[44, 'rgba(0,255,0,.10)'], [30, 'rgba(0,255,0,.16)'], [19, 'rgba(0,255,0,.34)'], [8.5, 'rgb(255,120,0)']]) for (const [ch, a] of L) { x.save(); x.translate(a, 0); x.strokeStyle = st; x.lineWidth = lw; x.stroke(bend(G[ch][1])); x.restore(); } return c; }
export class Neon {
  constructor() { this.on = false; }
  // word: 出す字、sub: 下に添える字、life: 出ている秒数、echo: 弾けて広がる残像の数
  start(word, sub, life, echo, calm) { const L = []; let x = 0; for (const ch of word) { L.push({ ch, x, w: G[ch][0], im: [] }); x += G[ch][0] + GAP; } const w = x - GAP + 100 * SLANT, r = Math.min(devicePixelRatio || 1, 2), k = Math.min(V.W * (V.wide ? .52 : .93), 760) / (w + 26), kk = Math.min(k, V.H * (V.wide ? .30 : .20) / HT); Object.assign(this, { on: true, L, w, k: kk, r, sub, life, echo, calm, t: 0, land: calm ? 0 : .28 + .045 * (L.length - 1) }); }
  end(cut) { if (cut) this.on = false; else if (this.on) this.life = Math.min(this.life, this.t); }
  step(dt) { if (!this.on) return; this.t += dt; if (this.t > this.life + .24) this.on = false; }
  im(l, c) { return l.im[c] ??= sprite(l.ch, COL[c], this.k * this.r); }
  // beat: 曲の拍(小数)
  draw(beat) { if (!this.on) return; const x = W.pen(), { t, k, L, calm } = this, f = beat - Math.floor(beat), n = calm ? 0 : Math.floor(beat), o = clamp01((t - this.life) / .24), al = 1 - o, cx = V.W / 2, cy = V.H * (V.wide ? .40 : .315), hit = t - this.land, put = (l, i, s, a, dx = 0, dy = 0, rot = 0, big = 1) => { if (a <= .004) return; const im = this.im(l, ((i - n) % 5 + 5) % 5), w = im.width / this.r, h = im.height / this.r; x.globalAlpha = Math.min(1, a); x.setTransform(this.r, 0, 0, this.r, 0, 0); x.translate(cx, cy); x.scale(big, big); x.translate((l.x + l.w / 2 + 50 * SLANT - this.w / 2) * k + dx, dy); x.rotate(rot); x.scale(s, s); x.drawImage(im, -w / 2, -h / 2, w, h); };
    x.save(); const thump = calm || hit < 0 ? 1 : 1 + .055 * Math.exp(-f * 5), pop = calm ? 1 : 1 + .4 * o * o;
    // 残像: 字がそろった瞬間に、外へ広がって消える
    if (!calm) { x.globalCompositeOperation = 'lighter'; for (let j = 0; j < this.echo; j++) { const u = (hit - j * .15) / .55; if (u > 0 && u < 1) L.forEach((l, i) => put(l, i + j + 1, 1, .5 * (1 - u) * (1 - u) * al, 0, 0, 0, 1 + .9 * (1 - (1 - u) * (1 - u)))); } }
    // 上下を走る2本の線
    const u = calm ? 1 : clamp01((t - .06) / .34), e = 1 - (1 - u) ** 3; x.setTransform(this.r, 0, 0, this.r, 0, 0); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round'; for (const s of [-1, 1]) { const y = cy + s * (HT / 2 + 25) * k * pop * thump, h = Math.min(V.W * .5, (this.w / 2 + 14) * k) * e, sx = -s * HT / 2 * SLANT * k * .75, c = COL[((s + 2 - n) % 5 + 5) % 5]; for (const [lw, a] of [[13, .14], [6, .4], [2.4, 1]]) { x.strokeStyle = lw < 3 ? '#fffaf2' : c; x.lineWidth = lw * k * 1.3; x.globalAlpha = a * al; x.beginPath(); x.moveTo(cx + sx - h, y); x.lineTo(cx + sx + h, y); x.stroke(); } }
    x.globalCompositeOperation = 'source-over';
    L.forEach((l, i) => { const a = calm ? clamp01(t / .2) : clamp01((t - i * .045) / .28), q = 1 - a, s = calm ? 1 : 1 + 2.1 * q * q * q - .13 * Math.sin(Math.PI * a) * a; put(l, i, s, Math.min(1, a * 3) * al, 0, calm ? 0 : -46 * q * q * k, calm ? 0 : (i % 2 ? .3 : -.3) * q * q, pop * thump); });
    // 着地の光: 一度だけ
    if (!calm && hit > 0 && hit < .5) { x.globalCompositeOperation = 'lighter'; L.forEach((l, i) => put(l, i, 1, .75 * Math.exp(-hit * 9) * al, 0, 0, 0, pop * thump)); x.globalCompositeOperation = 'source-over'; }
    if (this.sub) { const a = clamp01((t - this.land) / .15) * al, y = cy + (HT / 2 + 58) * k; x.setTransform(this.r, 0, 0, this.r, 0, 0); x.globalAlpha = a; x.font = `700 ${Math.round(Math.max(17, 34 * k))}px Num,${BOLD}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 6; x.strokeStyle = 'rgba(8,3,20,.85)'; x.strokeText(this.sub, cx, y); x.fillStyle = '#fffaf2'; x.fillText(this.sub, cx, y); }
    x.restore(); }
}
;(globalThis.__bf ??= {})['neon.js'] = '110b70e7f1';
