import { ja } from './i18n.js';
// ナイトモードの店内BGM。原曲を1曲まるごと、いつも同じ大きさで流し、終わったら同じ曲を頭から流す。場面で変えない(変えると不自然と言われた)。
// 曲は、本人が選んだ時しか変わらない(2026-12-28、「勝手に変わらないようにして」)。次に開いた時も同じ曲。設定のジュークボックスで選ぶ(pick)
// シャッフル(shuf)を選んだ時だけ、1曲終わるごとに別の曲へ移る。まだかけていない曲の並び(shufq)を覚えておき、全部かけたら混ぜ直す。次に開いた時も続きから(2027-01-02)
// 店のスピーカーらしさ(場内の響きと、低い音・高い音の削り)は、先にファイルへ入れてある。曲の足し方は ../../曲/README.md
// 曲は、ピンの音とは別の出口から流す。ピンの音は反応優先(ためる量が最小)なので、同じ出口だと、処理が詰まるたびに曲がブツブツ途切れた(2026-12-28)。曲は AHEAD 秒ぶんためる
// bpm と head(原曲の中で、拍の頭がある時刻、秒)は、場内の光を拍に合わせるため。大きさは曲ごとに変えない(原曲はどれも -15.5 LUFS ほど)
// map は、途中で速さが揺れる曲の拍の表([秒, 拍の番号]。間はまっすぐ)。曲/beatmap.py で作る。5曲目は182の速さなので、キックのある1つおきの拍だけで光らせる
export const SONGS = [{ n: 'Neon Night Arcade', f: 'night_song1.m4a', e: '6667773777777777777778777778888888888887688888999998778', bpm: 155, head: .041 }, { n: 'Velvet Mallets', f: 'night_song2.m4a', e: '000100117776777777766775187788887988788831888888874000000049989999870', bpm: 114, head: .307 }, { n: 'Phosphor 99', f: 'night_song3.m4a', e: '01212233487877777777878878787667777777888776777778288777778886000088888888899898870540', bpm: 94.13, head: .137 },
  { n: 'Kaleido Drop', f: 'night_song4.m4a', e: '03456644321121555565750067777777444443477777768887887765655205565554777777764545568887887789888873024444888888773', bpm: 132, map: [[0.0,0.714],[19.65,43.054],[37.6,81.871],[51.45,111.685],[58.1,126.09],[70.5,153.15],[84.0,182.685],[122.75,267.861],[131.7,287.516],[141.3,308.757],[160.95,352.286],[185.65,406.925],[207.0,454.284],[217.2,476.86],[226.7,497.987]] },
  { n: 'Last Frame Hero', f: 'night_song5.m4a', e: '667667777786666676777677777687888888779889985', bpm: 91.2, map: [[0.0,0.463],[15.05,23.256],[27.5,42.185],[41.95,64.091],[67.25,102.55],[90.6,138.116]] }, { n: 'Halogen Heart', f: 'night_song6.m4a', e: '00356778877777988777777777758878777888877576788868888778776798998888888888886888888886', bpm: 138, map: [[0.0,0.513],[34.0,78.625],[71.95,165.907],[110.2,253.936],[173.55,399.931]] }];
const LEVEL = .5, TAIL = 1.3, AHEAD = .2;   // ファイルは、流す大きさの2倍で入れてある。最後の TAIL 秒は響きの余韻だけ
const GAP = 1.6, EARLY = 30;      // 終わってから頭に戻るまでの間(秒)と、次の回を予約する残り時間(秒)
// 曲の音量のつまみ。0〜100、60 が元の大きさ。その上は、目盛り1つごとに同じだけ大きく聞こえるように上げる(2026-12-29、「MAX音量ちっさ」)
// 曲とピンの音は別の出口から出て、端末の中で足される。割れないように、曲の山は TOP で抑え、60 より上げたぶんだけ、場内の音(ピン、球、拍手)の方を控える(under)。
// 曲は、ピンが弾けても引かない(2027-01-01、「小さくなるべきなのはリアルならピンの音の方だろ」。前は最大で3分の1まで引いていた)。.6 は、100 で割れない大きさ。測り方は bowling-cm/online/pinback.mjs
export const VOL = 60, MAX = 5, TOP = .58; export const under = v => v <= VOL ? 1 : .6 ** ((v - VOL) / (100 - VOL)); export const loud = v => v <= VOL ? (v / VOL) ** 1.6 : MAX ** ((v - VOL) / (100 - VOL));
export function stage(C) { const i = C.createGain(), q = C.createDynamicsCompressor(), m = C.createGain(), w = C.createWaveShaper(), cv = new Float32Array(4097), T = 20 * Math.log10(TOP) - 2, k = TOP * .85, r = TOP - k;
  for (const [n, v] of [['threshold', T], ['knee', 0], ['ratio', 20], ['attack', .001], ['release', .15]]) q[n].value = v; m.gain.value = Math.pow(10, .6 * .95 * T / 20);   // 抑える回路が自分で足すぶんを、戻す
  for (let j = 0; j < 4097; j++) { const x = (j - 2048) / 2048, a = Math.abs(x); cv[j] = Math.sign(x) * (a < k ? a : k + r * Math.tanh((a - k) / r)); } w.curve = cv; i.connect(q).connect(m).connect(w); return { in: i, out: w }; }
export class Music {
  // on: いま曲を流す場面か。出口は触った時に開く(iPhone は、触った時しか開けない)
  constructor(snd, store, on) { Object.assign(this, { snd, store, on, C: null, i: null, from: null, chg: 0, buf: null, src: null, nx: null, busy: false, want: false, turn: 0, bad: new Set() }); for (const e of ['pointerup', 'touchend', 'click']) addEventListener(e, () => this.open()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.C?.suspend(); else this.open(); }); }
  open() { if (!this.on() || !this.snd.lim || document.hidden) return; this.C ??= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: AHEAD }); if (this.C.state !== 'running') this.C.resume().catch(() => { }); }
  get vol() { const v = this.store?.get('songv', VOL); return Number.isInteger(v) && v >= 0 && v <= 100 ? v : VOL; }
  set vol(v) { this.store?.set('songv', v); if (this.want) this.snd.soft(under(v)); if (this.out) this.out.gain.setTargetAtTime(loud(v), this.C.currentTime, .03); }
  get shuf() { return this.store?.get('shuf', false) === true; }
  set shuf(v) { const t = this.C?.currentTime ?? 0, n = this.nx, i = this.src?.i ?? this.i; this.store?.set('shuf', !!v); if (v) this.store?.set('shufq', this.deal(i)); else if (i != null) this.store?.set('song', i); this.turn++; if (n && t < n.t0) { n.s.stop(); n.g.disconnect(); this.nx = null; } }   // 予約した次の曲は取り消して、決め直す
  deal(not) { const a = SONGS.map((_, j) => j).filter(j => j !== not && !this.bad.has(j)); for (let k = a.length - 1; k > 0; k--) { const r = Math.random() * (k + 1) | 0; [a[k], a[r]] = [a[r], a[k]]; } return a; }
  // 次にかける曲。cur は、いまの曲。続けて同じ曲にはしない
  deck(cur) { const q = this.store?.get('shufq', null), a = (Array.isArray(q) ? q : []).filter((j, k, b) => SONGS[j] && j !== cur && !this.bad.has(j) && b.indexOf(j) === k); if (a.length) return a[0]; const d = this.deal(null); if (d[0] === cur && d.length > 1) d.push(d.shift()); this.store?.set('shufq', d); return d[0] ?? null; }
  took(i) { if (this.shuf) this.store.set('shufq', (this.store.get('shufq', null) || []).filter(j => j !== i)); }
  get first() { if (this.shuf) return this.deck(null); const n = this.store?.get('song', -1); return Number.isInteger(n) && SONGS[n] && !this.bad.has(n) ? n : this.after(-1); }   // 開いて最初の曲。前に流していた曲
  after(i) { for (let k = 1; k <= SONGS.length; k++) { const j = (i + k) % SONGS.length; if (!this.bad.has(j)) return j; } return null; }
  async read(i) { try { const r = await fetch('snd/' + SONGS[i].f); if (!r.ok) throw new Error(SONGS[i].f); return await this.C.decodeAudioData(await r.arrayBuffer()); } catch (e) { this.bad.add(i); console.warn(ja('曲を読み込めませんでした'), e); return null; } }
  // 毎フレーム呼ぶ。音の回路ができてから(最初に触った後)鳴らし始める。読めない曲は飛ばし、全部読めなければ、曲なしでそのまま遊べる
  step() {
    if (!this.want || !this.C) { this.want = true; this.open(); } const C = this.C; if (!C) return; const q = this.src;
    if (q && this.nx && C.currentTime >= this.nx.t0) { const n = this.nx, one = n.i === q.i; this.from = one ? null : q.i; this.src = n; this.nx = null; if (one) this.lead = n; else { this.mark(n.i, n.s.buffer); this.took(n.i); } return; }
    if (q && !this.nx && C.currentTime > q.end + GAP) { this.src = null; if (this.shuf) Object.assign(this, { from: q.i, chg: performance.now(), i: this.deck(q.i), buf: null }); }   // 画面を閉じていた間に、終わっていた。シャッフルで次の曲を読み終えていない時も、ここを通る
    if (this.busy) return; if (this.src) { if (!this.nx && this.src.end - C.currentTime < EARLY) this.ready(this.shuf ? this.deck(this.i) : this.i, true); return; }
    if (this.i == null) this.i = this.first; if (this.i != null) this.ready(this.i, false);
  }
  async ready(i, next) { if (i == null) return; this.busy = true; const turn = this.turn, same = i === this.i && this.buf, b = same || await this.read(i), C = this.C; this.busy = false; if (turn !== this.turn) { if (b && i === this.i) this.buf = b; return; }   // 読んでいる間に、別の盤が選ばれた
    if (!b) { if (!next) this.i = this.shuf ? this.deck(i) : this.after(i); return; } if (!this.want) { if (!next) this.mark(i, b); return; }
    if (next && this.src) this.nx = this.play(i, b, Math.max(C.currentTime + .05, this.src.end + GAP)); else { const cold = this.from == null; this.src = this.play(i, b, C.currentTime + (cold ? .05 : .95)); if (cold) this.lead = this.src; this.mark(i, b); this.took(i); } }
  // 盤を選ぶ。いまの曲を絞り、選んだ曲を読めしだい鳴らす(もう読んであれば、すぐ)。読んでいる間や、入れ替わる間に選び直してもよい
  pick(j) { const q = this.src, C = this.C, cur = q ? q.i : this.i ?? this.first; if (j == null || j === cur || this.bad.has(j)) return false; const n = this.nx, t = C?.currentTime ?? 0, on = q && t >= q.t0, ms = performance.now();
    if (q) { q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, .12); q.s.stop(on ? t + .8 : t); } if (n) { n.s.stop(); n.g.disconnect(); }
    Object.assign(this, { src: null, nx: null, chg: on || this.from == null ? ms : this.chg, from: on ? q.i : this.from ?? cur, i: j, buf: n && n.i === j ? n.s.buffer : null, turn: this.turn + 1 }); this.store?.set('song', j); return true; }   // 覚えるのは、本人が選んだ曲だけ(読めずに飛ばした時に、覚えた曲を変えない)
  mark(i, b) { this.i = i; this.buf = b; }
  play(i, b, t0) {
    const C = this.C, s = C.createBufferSource(), g = C.createGain(); s.buffer = b; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(LEVEL, t0 + .6);
    if (!this.out) { const e = stage(C); this.out = e.in; this.out.gain.value = loud(this.vol); e.out.connect(C.destination); } this.snd.soft(under(this.vol)); s.connect(g).connect(this.out); s.start(t0); return { i, s, g, t0, end: t0 + b.duration - TAIL };
  }
  stop() { this.want = false; this.from = null; this.turn++; this.snd.soft(1); const t = this.C?.currentTime; for (const q of [this.src, this.nx]) if (q) { q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, .15); q.s.stop(t + 1); } this.src = this.nx = null; setTimeout(() => { if (!this.want) this.C?.suspend(); }, 1500); }
  // いま耳に届いている所(曲の時計、秒)。C.currentTime は、ためる量(AHEAD)ごとに飛び飛びにしか進まない(1秒に6回ほど)。そのまま使うと、盤も拍の光もコマ送りになるので、ふつうの時計で進めて、ずれを少しずつ合わせる
  get heard() { const C = this.C, p = performance.now() / 1000, r = C.currentTime - (C.outputLatency || C.baseLatency || 0) - p; if (this.off == null || Math.abs(r - this.off) > .5) this.off = r; else this.off += (r - this.off) * (1 - Math.exp((this.offP - p) / .8)); this.offP = p; return p + this.off; }
  // 盤と照明に使う、いまの様子。{ i 出ている盤, n 次の盤, sw 入れ替えの進み 0〜1, lit 照明 0〜1 }。選び直した時は暗くなり、新しい曲の頭で点く。同じ曲が頭に戻る時は、暗くしない
  now() { const q = this.src, C = this.C, c01 = x => Math.max(0, Math.min(1, x)), F = .10;
    if (!q) { if (this.from == null) { const i = this.i ?? this.first ?? 0; return { i, n: i, sw: 0, lit: 1 }; } const t = (performance.now() - this.chg) / 1000; return { i: this.from, n: this.i ?? this.from, sw: .5 * c01(t / .75), lit: Math.max(F, 1 - t / .35) }; }
    if (C.state !== 'running') return { i: q.i, n: q.i, sw: 0, lit: 1 }; const t = this.heard, up = Math.max(F, c01(.25 + (t - q.t0) / .16));
    if (t < q.t0) return this.from == null ? { i: q.i, n: q.i, sw: 0, lit: 1 } : { i: this.from, n: q.i, sw: .5 + .5 * c01(1 - (q.t0 - .12 - t) / .75), lit: F };
    const n = this.nx; if (n && n.i !== q.i && t > q.end) return { i: q.i, n: n.i, sw: t < q.end + .75 ? .5 * c01((t - q.end) / .75) : .5 + .5 * c01(1 - (n.t0 - .12 - t) / .75), lit: Math.max(F, 1 - (t - q.end) / .35) };   // シャッフルで次の曲へ移る間
    return { i: q.i, n: q.i, sw: 0, lit: this.alone(q) ? 1 : up }; }
  alone(q) { return this.lead === q; }
  // いま聞こえている所の盛り上がり(0〜1)。e は、2秒ごとの数字(曲/rise.py)
  get rise() { const q = this.src, C = this.C, e = q && SONGS[q.i].e; if (!e || C.state !== 'running') return .8; const t = Math.max(0, Math.min(e.length - 1.001, (this.heard - q.t0) / 2 - .5)), i = t | 0; return (+e[i] + (+e[i + 1] - +e[i]) * Math.min(1, (t - i) * 3)) / 9; }
  // いま聞こえている拍の番号(小数)。曲が鳴っていない時は、ふつうの時計で同じ速さに進む
  get beat() { const q = this.src, C = this.C, m = SONGS[q ? q.i : this.i ?? 0]; if (!q || C.state !== 'running') return performance.now() / 1000 * m.bpm / 60; const t = Math.max(0, this.heard - q.t0); if (m.map) { const M = m.map; let i = 1; while (i < M.length - 1 && M[i][0] < t) i++; const [a, x] = M[i - 1], [b, y] = M[i]; return x + (y - x) * (t - a) / (b - a); } return (t - m.head) * m.bpm / 60 + 1; }
}
;(globalThis.__bf ??= {})['music.js'] = '0ba9996224';
