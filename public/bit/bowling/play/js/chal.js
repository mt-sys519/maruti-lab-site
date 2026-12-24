// チャレンジ: スプリット10問と、連続ストライク。記録は bowl.chal に残す(前からの記録には触れない)
import { PIN_SPOTS } from './spec.js';
// L: 残っているピン。t: 手本の線を当てる所 [ピン, 横へのずれ(m)]。並びは、指のぶれを入れて投げさせた時に取れた割合の高い順(README)
export const SPLITS = [
  { L: [2, 7], t: [2, -.110] }, { L: [3, 10], t: [3, -.110] }, { L: [4, 5], t: [4, .134] }, { L: [3, 9, 10], t: [3, .058] }, { L: [5, 7], t: [5, .146] },
  { L: [2, 10], t: [2, -.142] }, { L: [5, 8, 10], t: [5, -.154] }, { L: [4, 9], t: [4, -.154] }, { L: [6, 7, 10], t: [6, .158] }, { L: [7, 10], t: null },
];
export const TRY = 3, rackOf = L => Array.from({ length: 10 }, (_, i) => L.includes(i + 1)), nameOf = L => L.join('-');
export const aimOf = q => q.t && { x: PIN_SPOTS[q.t[0] - 1][0] + q.t[1], z: PIN_SPOTS[q.t[0] - 1][1] };
export class Chal {
  constructor(store) { this.store = store; this.d = Object.assign({ s: [], run: 0, at: 0 }, store.get('chal', null)); while (this.d.s.length < SPLITS.length) this.d.s.push(0); }
  save() { this.store.set('chal', this.d); }
  get stars() { return this.d.s.reduce((a, b) => a + b, 0); }
  // i 問目を、n 投目で取った。1投目なら星3つ
  took(i, n) { const v = TRY + 1 - n, up = v > this.d.s[i]; if (up) this.d.s[i] = v; this.d.at = Math.min(SPLITS.length - 1, i + 1); this.save(); return { v, up }; }
  streak(n) { const best = n > this.d.run; if (best) { this.d.run = n; this.save(); } return best; }
}
