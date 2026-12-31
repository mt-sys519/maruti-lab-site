// シングルモード: ひとりで10フレームを投げ、段を上がっていく。段ごとにレーンと合格点と課題が2つ。記録も残す。
import { Game } from './score.js';
import { ja } from './i18n.js';
import { RANKS, JOKES, STARS } from './rank.js';
// ── 課題。now(g) は いまの数、need は要る数 ──
const F = g => g.frames(), done = g => F(g).filter(f => f.done), mark = f => f.rolls[0] === 10 || f.rolls[0] + f.rolls[1] === 10, strikes = g => g.tally.x;
const spares = g => g.tally.s;
const run = g => { let m = 0, n = 0; for (const v of balls(g)) { n = v === 10 ? n + 1 : 0; m = Math.max(m, n); } return m; };
const balls = g => g.throws.filter(t => t.first).map(t => t.v);   // 一投目(全部立っている所への投球)で倒した本数
const streak = g => { let m = 0, n = 0; for (const f of done(g)) { n = mark(f) ? n + 1 : 0; m = Math.max(m, n); } return m; };
const nine = g => balls(g).filter(v => v >= 9).length, opens = g => done(g).filter(f => !mark(f)).length;
const G = {
  st: n => ({ t: ja`ストライクを${n}回`, need: n, now: strikes }), sp: n => ({ t: ja`スペアを${n}回`, need: n, now: spares }), run: n => ({ t: ja`ストライクを${n}連続`, need: n, now: run }),
  mk: n => ({ t: ja`${n}フレーム続けて、残さず倒す`, need: n, now: streak }), nn: n => ({ t: ja`一投目で9本以上を${n}回`, need: n, now: nine }),
  op: n => ({ t: n ? ja`残すフレームを${n}回までに` : ja('全部のフレームで残さず倒す'), cap: n, now: opens }),
  end: n => ({ t: ja`10フレーム目で${n}本以上`, need: n, now: g => F(g)[9].rolls.reduce((a, b) => a + b, 0) }),
};
// 段。レーンは少しずつ難しくなり、合格点も上がる
export const STAGES = [
  { n: ja('10級'), key: 'house', pass: 70, g: [G.st(1), G.sp(1)] }, { n: ja('8級'), key: 'house', pass: 90, g: [G.sp(2), G.nn(3)] },
  { n: ja('6級'), key: 'short', pass: 110, g: [G.mk(3), G.st(2)] }, { n: ja('4級'), key: 'house', pass: 125, g: [G.run(2), G.op(4)] },
  { n: ja('2級'), key: 'long', pass: 140, g: [G.nn(6), G.end(15)] }, { n: ja('1級'), key: 'house', pass: 155, g: [G.st(4), G.op(3)] },
  { n: ja('初段'), key: 'flat', pass: 160, g: [G.mk(5), G.nn(7)] }, { n: ja('二段'), key: 'short', pass: 165, g: [G.run(3), G.op(2)] },
  { n: ja('三段'), key: 'long', pass: 180, g: [G.st(6), G.end(20)] }, { n: ja('四段'), key: 'house', pass: 190, g: [G.run(4), G.op(1)] },
  { n: ja('五段'), key: 'flat', pass: 205, g: [G.mk(8), G.st(6)] }, { n: ja('マスター'), key: 'house', pass: 225, g: [G.run(5), G.op(0)] },
];
// プロモード。上の12段のメダル36個がそろった人にだけ開く。いまある段を、手がかりなし(mute)でもう一度登る。レーン、合格点、課題は元の段のまま、難しさは設定に関係なく「ふつう」。並びが記録の番号なので、足す時は最後に足す
const again = (i, id) => ({ ...STAGES[i], id, r: { lv: 'normal', mute: 1 } });
STAGES.push(again(5, 'p-1k'), again(8, 'p-3d'), again(10, 'p-5d'), again(11, 'p-m'), { n: ja('300'), key: 'house', pass: 300, g: [G.run(6), G.run(9)], id: 'p-300', r: { lv: 'normal', mute: 1 }, t: ja('300点（パーフェクト）で合格') });
export const BASE = 12, HALL = STAGES.length - BASE;
// プロモードの球。has(solo) がそろったかどうか、t はもらい方
export const PRIZE = [{ k: 'mod', t: ja('メダル36個'), has: q => q.open }, { k: 'flip', t: ja('プロモードを1つ合格'), has: q => q.halls >= 1 }, { k: 'grit', t: ja('プロモードを3つ合格'), has: q => q.halls >= 3 }, { k: 'crys', t: ja('プロモードの「300」に合格'), has: q => !!(q.d.m[STAGES.findIndex(s => s.id === 'p-300')] & 1) }];
export const goalState = (q, g) => { const v = q.now(g); if (q.need) return { v, ok: v >= q.need, dead: false, s: `${Math.min(v, q.need)} / ${q.need}` }; return { v, ok: g.over && v <= q.cap, dead: v > q.cap, s: q.cap ? `${v} / ${q.cap}` : v ? '' : '' }; };
const NEW = () => ({ at: 0, m: STAGES.map(() => 0), best: {}, last: [], nm: [], n: 0, st: 0, ball: 0, sp: 0, tr: 0 });
export class Solo {
  constructor(store) { this.store = store; const d = store.get('solo', null); this.d = Object.assign(NEW(), d); if (!d) { const b = store.get('best', 0); if (b) this.d.best.all = { s: b }; } while (this.d.m.length < STAGES.length) this.d.m.push(0); }
  save() { this.store.set('solo', this.d); }
  get medals() { return this.d.m.slice(0, BASE).reduce((n, b) => n + (b & 1) + (b >> 1 & 1) + (b >> 2 & 1), 0); }
  get open() { return this.medals === BASE * 3; }
  get halls() { return this.d.m.slice(BASE).filter(b => b & 1).length; }
  get balls() { return this.open ? PRIZE.filter(p => p.has(this)).map(p => p.k) : []; }
  // 合格した後に進む段。プロモードでは、まだ合格していない段
  after(i) { if (i < BASE - 1 && !this.open) return i + 1; if (!this.open) return null; for (let k = 1; k <= HALL; k++) { const j = BASE + (Math.max(0, i - BASE + 1) + k - 1) % HALL; if (!(this.d.m[j] & 1)) return j; } return null; }
  get top() { let i = 0; while (i < BASE && this.d.m[i] & 1) i++; return Math.min(i, BASE - 1); }   // いま挑める一番上の段
  get rank() { let r = ''; STAGES.slice(0, BASE).forEach((s, i) => { if (this.d.m[i] & 1) r = s.n; }); return r; }
  get avg() { const l = this.d.last.slice(-10); return l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : 0; }
  // 知らない人との対戦の組み合わせに使う腕前。対戦は「ふつう」なので、「やさしい」で出した点は入れない。まだ3試合無ければ、今までの平均(0 は、まだ無い)
  norm(s) { const d = this.d; d.nm.push(s); d.nm = d.nm.slice(-10); }
  get skill() { const l = this.d.nm; return l.length > 2 ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : this.avg; }
  bestOf(key) { return this.d.best[key] || null; }
  // 自己ベストの試合の、同じ所(投げ終えたフレーム)までの点との差。まだ点が決まっていなければ null
  pace(g, key) { const b = this.d.best[key]; if (!b?.r) return null; const h = new Game(); h.rolls = b.r; const A = F(g), B = F(h); let k = -1; A.forEach((f, i) => { if (f.total != null) k = i; }); return k < 0 ? { best: b.s, d: null } : { best: b.s, d: A[k].total - (B[k].total ?? 0), k: k + 1 }; }
  // 試合が終わった。戻り値: 何が新しく決まったか
  finish(g, key, stage, easy = false) { if (!easy) this.norm(g.score); const d = this.d, s = g.score, out = { s, news: [], pass: false, before: this.rank, medalsBefore: this.medals, ballsBefore: this.balls, openBefore: this.open }; const H = STAGES[stage]?.id; if (H) key = H; const r = g.rolls.slice(); d.n++; if (!H) { d.last.push(s); d.last = d.last.slice(-20); } const bs = balls(g); d.ball += bs.length; d.st += bs.filter(v => v === 10).length; d.sp += spares(g); d.tr += bs.filter(v => v < 10).length;
    const old = d.best[key]?.s ?? 0, all = d.best.all?.s ?? 0; out.old = old; if (s > old) { d.best[key] = { s, r }; out.newBest = old > 0; } if (s > all) { d.best.all = { s, r }; out.newAll = all > 0; }
    if (stage != null) { const S = STAGES[stage], bits = (s >= S.pass ? 1 : 0) | (goalState(S.g[0], g).ok ? 2 : 0) | (goalState(S.g[1], g).ok ? 4 : 0); out.pass = !!(bits & 1); out.bits = bits; out.first = out.pass && !(d.m[stage] & 1); out.gain = [0, 1, 2].filter(i => bits >> i & 1 && !(d.m[stage] >> i & 1)); d.m[stage] |= bits; if (out.first) d.at = this.after(stage) ?? stage; }
    out.rank = this.rank; out.medals = this.medals; out.balls = this.balls.filter(k => !out.ballsBefore.includes(k)); out.opened = this.open && !out.openBefore; this.save(); return out; }
  get rates() { const d = this.d; return { st: d.ball ? Math.round(100 * d.st / d.ball) : 0, sp: d.tr ? Math.round(100 * d.sp / d.tr) : 0 }; }
}
// 球の色。印(メダル)が増えると選べる色が増える。win の付いた物は、知らない人との対戦でもらう柄。並びがリンクの番号なので、足す時は最後に足す
export const SKINS = [
  { k: 'a', c: '#2a5bd0', n: ja('青'), need: 0 }, { k: 'b', c: '#c02a22', n: ja('赤'), need: 0 }, { k: 'c', c: '#1f9b6c', n: ja('翠'), need: 0 }, { k: 'd', c: '#4a4d57', n: ja('黒'), need: 3 }, { k: 'e', c: '#d08322', n: ja('琥珀'), need: 6 }, { k: 'f', c: '#e78fa8', n: ja('桜'), need: 10 }, { k: 'g', c: '#ecebe6', n: ja('白磁'), need: 15 }, { k: 'h', c: '#6a45c8', n: ja('夜光'), need: 21 }, { k: 'i', c: '#b79a55', n: ja('金箔'), need: 28 },
  ...[...RANKS, ...JOKES, ...STARS].map(g => ({ k: g.k, n: g.n, win: g.w })),
  { k: 'n1', n: ja('だるま'), gift: 1 },
];
;(globalThis.__bf ??= {})['solo.js'] = '41460b0a9d';
