import { ja } from './i18n.js';
// ナイトモードの店内BGM。原曲を1曲まるごと、いつも同じ大きさで流し続ける。場面で変えない(変えると不自然と言われた)。
// 店のスピーカーらしさは、場内の響き(ピンの音と同じもの)を薄く足すだけ。MP3 の作り方は ../../曲/make_bgm.py
const BPM = 155, HEAD = .041;   // HEAD: 原曲の中で、拍の頭がある時刻(秒)
const LEVEL = .25, ROOM = 2.6;   // 大きさと、響きへ送る量。先の回路で2倍になるので、.4 を超えると、ピンの音と重なった時に音がつぶれる
export class Music {
  constructor(snd) { this.snd = snd; this.src = null; this.busy = false; this.want = false; }
  load() { return this.raw ??= fetch('snd/night_bgm.mp3').then(r => { if (!r.ok) throw new Error('night_bgm'); return r.arrayBuffer(); }); }
  // 音の回路ができてから(最初に触った後)鳴らし始める。読めなければ、曲なしでそのまま遊べる
  async start() {
    this.want = true; const C = this.snd.ctx; if (this.src || this.busy || this.bad || !C || !this.snd.lim) return; this.busy = true;
    try { if (!this.buf) { this.buf = await C.decodeAudioData(await this.load()); this.raw = null; } } catch (e) { this.bad = true; this.busy = false; console.warn(ja('曲を読み込めませんでした'), e); return; }
    this.busy = false; if (!this.want) return;
    const s = C.createBufferSource(), g = C.createGain(), hp = C.createBiquadFilter(), hs = C.createBiquadFilter(), w = C.createGain(), t0 = C.currentTime + .05;
    s.buffer = this.buf; s.loop = true; hp.type = 'highpass'; hp.frequency.value = 70; hs.type = 'highshelf'; hs.frequency.value = 5000; hs.gain.value = -3; w.gain.value = ROOM; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(LEVEL, t0 + .6);
    s.connect(hp).connect(hs).connect(g); g.connect(this.snd.lim); g.connect(w).connect(this.snd.rev); s.start(t0); this.src = { s, g, w, t0 };
  }
  stop() { this.want = false; const q = this.src; if (!q) return; this.src = null; const t = this.snd.ctx.currentTime; q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, .15); q.s.stop(t + 1); }
  // いま聞こえている拍の番号(小数)。曲が鳴っていない時は、ふつうの時計で同じ速さに進む
  get beat() { const q = this.src, C = this.snd.ctx; if (!q || C.state !== 'running') return performance.now() / 1000 * BPM / 60; const t = Math.max(0, C.currentTime - q.t0 - (C.outputLatency || C.baseLatency || 0)) % this.buf.duration; return (t - HEAD) * BPM / 60 + 1; }
}
