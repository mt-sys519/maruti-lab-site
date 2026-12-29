import { ja } from './i18n.js';
// 10フレームの得点計算と、残りピンの呼び名
export class Game {
  constructor(N = 10) { this.N = N; this.rolls = []; this.marks = []; }   // N: 一度に立つ本数
  add(n, split) { this.rolls.push(n); this.marks.push(!!split); }
  frames() { // [{rolls:[...], split, total|null, done}]
    const r = this.rolls, N = this.N, out = []; let i = 0, sum = 0, open = true;
    for (let f = 0; f < 10; f++) {
      const a = { rolls: [], split: false, total: null, done: false, N }; const last = f === 9;
      if (i < r.length) { a.split = this.marks[i];
        if (last) { a.rolls = r.slice(i); const [x, y] = a.rolls, need = x === N || x + y === N ? 3 : 2; a.done = a.rolls.length >= need; if (a.done && open) { sum += a.rolls.reduce((p, q) => p + q, 0); a.total = sum; } }
        else if (r[i] === N) { a.rolls = [N]; a.done = true; if (r[i + 2] !== undefined && open) { sum += N + r[i + 1] + r[i + 2]; a.total = sum; } else open = false; i += 1; }
        else { a.rolls = r.slice(i, i + 2); a.done = a.rolls.length === 2; const t = a.rolls[0] + (a.rolls[1] || 0); if (a.done && open) { if (t === N) { if (r[i + 2] !== undefined) { sum += N + r[i + 2]; a.total = sum; } else open = false; } else { sum += t; a.total = sum; } } else open = false; i += a.rolls.length; } }
      out.push(a);
    } return out; }
  get over() { return this.frames()[9].done; }
  get current() { const F = this.frames(); const i = F.findIndex(f => !f.done); return i < 0 ? 9 : i; }
  get score() { return this.frames().reduce((m, f) => f.total ?? m, 0); }
  // この先ずっとストライクなら何点か
  get max() { const N = this.N, g = new Game(N); g.rolls = [...this.rolls]; const F = g.frames(), c = F[g.current]; if (!g.over) { if (g.current < 9 && c.rolls.length === 1) g.rolls.push(N - c.rolls[0]); let k = 0; while (!g.over && k++ < 14) { const t = g.frames()[9].rolls; g.rolls.push(t.length === 1 && t[0] < N ? N - t[0] : t.length === 2 && t[0] === N && t[1] < N ? N - t[1] : N); } } return g.score; }
  // 次の投球の前に10本立て直すか
  get fresh() { const N = this.N, F = this.frames(), c = F[this.current]; if (this.current < 9) return !c.rolls.length; const t = c.rolls; if (!t.length) return true; if (t.length === 1) return t[0] === N; return t[0] === N ? t[1] === N : t[0] + t[1] === N; }
  // 一投ごとの種類。first: 全部立っている所へ投げた、x: ストライク、s: スペア。一投目が0本で二投目に全部倒した時や、10フレーム目の X、0、10 はスペア
  get throws() { const N = this.N; return this.frames().flatMap((f, i) => f.rolls.map((v, k, r) => { const first = k === 0 || i === 9 && (k === 1 ? r[0] === N : r[0] !== N || r[1] === N); return { v, first, x: first && v === N, s: !first && v + r[k - 1] === N }; })); }
  get tally() { const T = this.throws; return { x: T.filter(t => t.x).length, s: T.filter(t => t.s).length }; }
  // 続いているストライクの数
  get strikes() { const T = this.throws; let n = 0; for (let i = T.length - 1; i >= 0 && T[i].x; i--) n++; return n; }
}
export const symbol = (f, k, last) => { const r = f.rolls, N = f.N || 10, v = r[k]; if (v === undefined) return ''; if (!last) { if (r[0] === N) return k === 0 ? 'X' : ''; if (k === 1 && r[0] + v === N) return '/'; } else { if (v === N && (k === 0 || r[k - 1] === N || (k === 2 && r[0] !== N))) return 'X'; if (k === 1 && r[0] !== N && r[0] + v === N) return '/'; if (k === 2 && r[0] === N && r[1] !== N && r[1] + v === N) return '/'; if (v === N) return 'X'; } return v === 0 ? (k === 0 ? 'G' : '−') : String(v); };
const ADJ = { 1: [2, 3, 5], 2: [1, 3, 4, 5, 8], 3: [1, 2, 5, 6, 9], 4: [2, 5, 7, 8], 5: [1, 2, 3, 4, 6, 8, 9], 6: [3, 5, 9, 10], 7: [4, 8], 8: [2, 4, 5, 7, 9], 9: [3, 5, 6, 8, 10], 10: [6, 9] };
export function isSplit(st) { if (st.length < 2 || st.includes(1)) return false; const seen = new Set([st[0]]), q = [st[0]]; while (q.length) for (const n of ADJ[q.pop()]) if (st.includes(n) && !seen.has(n)) { seen.add(n); q.push(n); } if (seen.size < st.length) return true; return ['4-5', '5-6', '7-8', '8-9', '9-10', '2-3'].includes(st.join('-')); }
const NAMES = { '7-10': ja('スネークアイ'), '4-6-7-10': ja('ビッグフォー'), '4-6-7-9-10': ja('グリークチャーチ'), '4-6-7-8-10': ja('グリークチャーチ'), '3-10': ja('ベビースプリット'), '2-7': ja('ベビースプリット'), '5-7-10': ja('リリー'), '2-4-5-8': ja('バケット'), '3-5-6-9': ja('バケット'), '1-2-4-7': ja('クローズライン'), '1-3-6-10': ja('クローズライン'), '2-8': ja('ダブルウッド'), '3-9': ja('ダブルウッド'), '1-5': ja('ダブルウッド'), '5-7': ja('5-7スプリット'), '5-10': ja('5-10スプリット') };
export const leaveName = st => st.length === 1 ? st[0] + ja('番ピン') : NAMES[st.join('-')] || (isSplit(st) ? st.join('-') + ja(' スプリット') : st.length <= 4 ? st.join('-') + ja(' 残り') : '');
;(globalThis.__bf ??= {})['score.js'] = '44a8cf0835';
