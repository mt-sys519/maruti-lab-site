// 音。素材はすべてCC0の実録(snd/ と credits.json)。強さ・距離・左右で鳴らし分ける。
const ONE = ['strike1', 'strike2', 'strike3', 'hit1', 'hit2', 'hit3', 'hit4', 'hit5', 'hit6', 'hit7', 'hit8', 'ring1', 'ring2', 'ring3', 'ring4', 'ring5', 'ring6', 'ring7', 'ring8', 'ring9', 'ring10', 'fall1', 'fall2', 'fall3', 'fall4', 'fall5', 'fall6', 'fall7', 'fall8', 'fall9', 'fall10', 'drop1', 'drop2', 'reset', 'clap', 'clap2', 'ooh', 'step1', 'step2', 'step3', 'sweep', 'cap', 'clink1', 'clink2', 'clink3', 'five', 'yell', 'heh'], LOOP = ['roll', 'rollbody', 'hall', 'far'];
// 録音ごとの大きさの違いを打ち消す倍率(いちばん大きい50ミリ秒を、同じ仲間の中でそろえる)
const EVEN = {hit1: 0.85, hit2: 0.77, hit3: 1.0, hit4: 1.6, hit5: 0.91, hit6: 0.94, hit7: 1.27, hit8: 1.07, ring1: 0.92, ring2: 0.83, ring3: 0.89, ring4: 0.82, ring5: 1.0, ring6: 1.28, ring7: 0.71, ring8: 1.62, ring9: 1.44, ring10: 1.18, fall1: 1.05, fall2: 1.3, fall3: 0.85, fall4: 0.92, fall5: 0.97, fall6: 0.87, fall7: 0.92, fall8: 1.16, fall9: 1.06, fall10: 1.06};
// 音をためておく長さ(秒)。最小(interactive)だと、ナイトでストライクの後など処理が詰まるたびに途切れて、バリバリ割れて聞こえた(2026-12-28)。
// 増えた遅れのぶんは、鳴る時刻が先に分かっている音(球が落ちる、ピンに当たる、足音)を lead 秒だけ早く出して消す
const ROOM = .08, USUAL = .012;
const LEN = {roll: 2.498549, rollbody: 4.794014, hall: 58.8};   // 輪の長さ(秒)
// 遠くのレーンの音(far.mp3 の中の場所、長さ、ざわめきより何dB大きいか)。前の10個がピン、後ろの6個が球の落ちる音
const FAR = [[0.2, 1.76, 18.1], [2.11, 2.06, 11.5], [4.32, 2.06, 13.9], [6.53, 2.06, 14], [8.74, 1.71, 13], [10.6, 1.61, 20], [12.36, 2.06, 15.1], [14.57, 1.21, 16.3], [15.93, 2.06, 16.7], [18.14, 2.06, 16.9], [20.35, 1.66, 10.2], [22.16, 2.06, 11.1], [24.37, 2.06, 12.9], [26.58, 1.51, 14.7], [28.24, 2.06, 21.5], [30.45, 2.06, 27.3]], FARPIN = 10;
export class Sound {
  constructor() { this.buf = {}; this.on = true; this.lx = 0; this.lz = 6; this.raw = Promise.all([...ONE, ...LOOP].map(async n => { try { return [n, await (await fetch(`snd/${n}.mp3`)).arrayBuffer()]; } catch { return null; } })).then(l => l.filter(Boolean)); }   // 1つ読めなくても、ほかの音は鳴らす
  async start() { // 最初のタップで呼ぶ
    if (this.ctx) { this.ctx.resume(); return; }
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: ROOM }); C.resume();
    // 場内の響き(録音ではなく計算)。天井と壁の初めの反射と、高い音ほど早く消える残り。種を決めてあるので、いつも同じ響きになる
    const sr = C.sampleRate, n = sr * 1.25 | 0, ir = C.createBuffer(2, n, sr); let sd = 20261223; const rnd = () => (sd = (sd * 48271) % 2147483647) / 2147483647, A = f => 1 - Math.exp(-2 * Math.PI * f / sr), aL = A(330), aM = A(2300), aH = A(6500);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0, m = 0, h = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = rnd() * 2 - 1, up = Math.min(1, Math.max(0, (t - .016) / .035)); l += (w - l) * aL; m += (w - m) * aM; h += (w - h) * aH; d[i] = up * (l * 2.1 * Math.exp(-t * 6.4) + (m - l) * .95 * Math.exp(-t * 6.6) + (h - m) * .62 * Math.exp(-t * 12.5)); }
      for (const [t, g] of [[.0085, .9], [.0137, -.7], [.0189, .62], [.0243, .55], [.0312, -.46], [.0405, .4], [.0527, -.3]]) { const k = (t * (1 + (c ? .07 : -.05) * (rnd() + .3))) * sr | 0; for (let q = 0; q < 9; q++) d[k + q] += g * .55 * Math.exp(-q * .55); } }
    this.ir = ir; this.wire(C);
    for (const [k, a] of await this.raw) try { this.buf[k] = await C.decodeAudioData(a.slice(0)); } catch { }
    this.loop('hall', .78, false, -.8); this.loop('hall', .78, false, .8, LEN.hall * .43);   // 同じざわめきを、ずらして左右から。前は30秒の輪に大きな当たりが焼き込まれていて、くり返しに聞こえた(2026-12-28)
    this.far = { w: 3 + Math.random() * 6, q: [], bag: [[], []] };
    this.rollA = this.loop('roll', 0, true); this.rollB = this.loop('rollbody', 0, true);
  }
  wire(C) { this.ctx = C; const comp = C.createDynamicsCompressor(); comp.threshold.value = -7; comp.knee.value = 5; comp.ratio.value = 14; comp.attack.value = .001; comp.release.value = .09;   // 割れを止めるだけ。ふだんの大小には触らない
    this.out = C.createGain(); this.out.gain.value = this.on ? PRE : 0; const lim = C.createWaveShaper(), cv = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i - 2048) / 1024, a = Math.abs(x); cv[i] = Math.sign(x) * (a < .7 ? a : .7 + .28 * Math.tanh((a - .7) / .28)); } lim.curve = cv; lim.oversample = '2x'; const pre = C.createGain(); pre.gain.value = .5; this.out.connect(comp).connect(pre).connect(lim); this.back = C.createGain(); lim.connect(this.back).connect(C.destination); this.lim = lim; this.rev = C.createConvolver(); this.rev.buffer = this.ir; const rg = C.createGain(); rg.gain.value = .5; this.rev.connect(rg).connect(this.out); }
  // 球が転がっている間に、同じ回路で先に一度鳴らして(音は出さない)大きさを測り、狙いの大きさへ合わせる。間に合わなければ見積もりのまま鳴る
  // 測り終えた回路は、すぐ手放す(drop)。響きの部品は1つで数MBあり、一投ごとに2つ作るので、片づけをブラウザに任せると、対戦の間に200MBほど積み上がっていた(2026-12-30)
  async tune(plan) {
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O || !this.ir || !this.buf.hit1 || !(plan.want > 0)) return; const t0 = plan[0].t, sr = this.ctx.sampleRate, goal = REAL.a * 20 * Math.log10(plan.want) + REAL.b;
    try { for (let i = 0; i < 2; i++) { const C = new O(2, sr * 1.1 | 0, sr), q = Object.create(this); q.on = true; q.lz = -18.288 + 7.4; q.wire(C); for (const p of plan) if (p.t - t0 < .9) q.play(p.n, { ...p, at: .02 + p.t - t0 }); const k = Math.pow(10, Math.max(-6, Math.min(6, goal - loudness(await C.startRendering().finally(() => drop(q))))) / 20); if (plan.used) return; for (const p of plan) { p.g *= k; } if (Math.abs(k - 1) < .03) return; } } catch { }
  }
  get lead() { return Math.max(0, Math.min(.1, (this.ctx?.baseLatency || 0) - USUAL)); }
  soft(g) { if (this.back) this.back.gain.setTargetAtTime(g, this.ctx.currentTime, .15); }   // 曲を大きくしたぶん、場内の音を控える(music.js の under)
  mute(v) { this.on = !v; if (this.out) this.out.gain.setTargetAtTime(this.on ? PRE : 0, this.ctx.currentTime, .03); }
  // 遠くのレーンの一投。球が落ちて、2.4〜3.2秒でピンに届く。間も、左右も、大きさも、音の種類もそのつど変わる。自分の球が転がっている間は、新しい一投を始めない
  hall(dt, busy) {
    const f = this.far; if (!f || this.ctx.state !== 'running') return; const R = (a, b) => a + Math.random() * (b - a); f.w -= dt;
    if (f.w <= 0) { if (busy) f.w = R(2, 8); else { f.w = R(7, 17); const x = R(-.9, .9), up = R(9, 16), t = R(2.4, 3.2); if (Math.random() < .75) f.q.push([0, 1, x, up - 2]); if (Math.random() < .85) f.q.push([t, 0, x, up]); } }
    for (const e of f.q) e[0] -= dt; while (f.q[0]?.[0] <= 0) { const [, k, x, up] = f.q.shift(), b = f.bag[k]; if (!b.length) { for (let i = k ? FARPIN : 0; i < (k ? FAR.length : FARPIN); i++) b.push(i); b.sort(() => Math.random() - .5); if (b[0] === f.last) b.push(b.shift()); } this.distant(f.last = b.shift(), x, up); }
  }
  distant(i, x, up) { const b = this.buf.far, [o, d, p] = FAR[i]; if (!b) return; const C = this.ctx, s = C.createBufferSource(), v = C.createGain(), q = C.createStereoPanner(); s.buffer = b; v.gain.value = 1.1 * Math.pow(10, (up - p) / 20); q.pan.value = x; s.connect(v).connect(q).connect(this.out); s.start(0, o, d); }
  loop(n, g, tone, x = 0, from = 0) { const b = this.buf[n]; if (!b) return null; const C = this.ctx, s = C.createBufferSource(), v = C.createGain(); s.buffer = b; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + LEN[n]; v.gain.value = g; let f = null, p = C.createStereoPanner(); p.pan.value = x; if (tone) { f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 5000; const h = C.createBiquadFilter(); h.type = 'highshelf'; h.frequency.value = 650; h.gain.value = 6; s.connect(h).connect(f).connect(p); } else s.connect(p); p.connect(v).connect(this.out); let w = null; if (tone) { w = C.createGain(); w.gain.value = 0; v.connect(w).connect(this.rev); } s.start(0, .1 + from); return { s, v, f, p, w }; }
  play(n, { g = 1, rate = 1, x = 0, z = this.lz, lp = 0, wet = .25, at = 0, off = 0, dur = 0, fade = .05, tau = 0, hold = 0, hs = 0 } = {}) {
    const b = this.buf[n]; if (!b || g < .004) return; const C = this.ctx, d = Math.hypot(x - this.lx, z - this.lz, 1), t = C.currentTime + at + d / 343, s = C.createBufferSource(), v = C.createGain(), p = C.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate;
    const k = g * (EVEN[n] ?? 1) / PRE * Math.min(1, 1.35 / Math.pow(Math.max(1, d / 3), .75)); v.gain.value = k; p.pan.value = Math.max(-.7, Math.min(.7, (x - this.lx) / (d * .35 + .6))); let o = s; const cut = lp || Math.max(2500, 16000 - d * 420); { const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f); o = f; } if (hs) { const f = C.createBiquadFilter(); f.type = 'highshelf'; f.frequency.value = 1300; f.gain.value = Math.max(-9, Math.min(8, hs)); o.connect(f); o = f; }
    o.connect(v).connect(p); p.connect(this.out); if (wet) { const w = C.createGain(); w.gain.value = wet * (.4 + d / 14); p.connect(w).connect(this.rev); }
    if (tau) { v.gain.setValueAtTime(k, t + hold); v.gain.setTargetAtTime(0, t + hold, tau); s.start(t, off); s.stop(t + hold + tau * 7); } else if (dur) { v.gain.setValueAtTime(k, t + Math.max(0, dur - fade)); v.gain.linearRampToValueAtTime(0, t + dur); s.start(t, off, dur * rate + .02); } else s.start(t, off);
  }
  rolling(v, z, x, gutter, on) { if (!this.rollA) return; const t = this.ctx.currentTime, d = Math.hypot(z - this.lz, 1.2), k = on ? Math.min(1.45, .80 * Math.pow(v / 7.4, 1.0)) : 0, u = Math.pow(Math.max(.2, v / 7.4), .6), hz = Math.pow(Math.max(.3, v / 7.4), .5), a = Math.min(1, 2.6 / Math.pow(Math.max(2, d), .7));
    const set = (l, g, r, f) => { if (!l) return; l.v.gain.setTargetAtTime(g, t, on ? .05 : .03); l.w.gain.setTargetAtTime(.10 + d * .022, t, .08); l.s.playbackRate.setTargetAtTime(r, t, .06); l.f.frequency.setTargetAtTime(f, t, .08); l.p.pan.setTargetAtTime(Math.max(-.5, Math.min(.5, (x - this.lx) * .5)), t, .05); };
    set(this.rollA, k * a * (gutter ? .62 : 1.0), 1.1 * u, (gutter ? 2100 : Math.max(2200, 8500 - d * 300)) * hz); set(this.rollB, k * a * (gutter ? 1.05 : .42), (gutter ? .97 : 1.05) * u, (gutter ? 2400 : 3000) * hz); }
}
// 当たりの記録(hits)と、画面で動くピンの姿(frames)から、鳴らす音の予定表を作る。
//   1. 当たり一つずつ: 強さ j に応じて、大きさ、明るさ、厚みが変わる「コン」「カコン」
//   2. ピンの群れが崩れる音: 動いたピンの数と勢いで、大きさ、明るさ、長さがなめらかに変わる。動いたのが3本までなら、ほとんど鳴らない
//   3. 全体の大きさ: 画面で見える弾け方(ピン一本ずつの、いちばん速い時の速さの合計)に合わせる。音だけが派手になることはない
// 録音と音の高さは、当たりの記録から決める。だから同じ投球なら同じ音になる
export function motion(frames) { const o = { sum: 0, n: 0, early: 0 }; if (!frames?.length) return o; for (let k = 0, N = frames[0].length / 7 - 1; k < N; k++) { let m = 0, e = 0; const q = k * 7; for (let i = 2; i < frames.length; i++) { const a = frames[i - 2], b = frames[i]; if (b[q + 1] < -.05) break; const v = Math.hypot(b[q] - a[q], b[q + 1] - a[q + 1], b[q + 2] - a[q + 2]) * 60; if (v < 20) { m = Math.max(m, v); if (i < 72) e = Math.max(e, v); } } if (m > .4) { o.n++; o.sum += m; o.early += e; } } return o; }
export function crashPlan(hits, standing, frames) { if (standing > 12 && frames?.[0]?.length > 80) return crowdPlan(hits, frames);
  const plan = [], first = hits.find(h => h.k === 'bp'); if (!first) return plan; const t0 = first.t;
  let seed = Math.round(first.j * 977 + first.x * 3571 + hits.length * 131) & 0x7fffffff; const rnd = () => (seed = (seed * 48271 + 11) % 2147483647) / 2147483647, one = (a, n) => a + (1 + rnd() * n | 0), near = w => 1 + (rnd() - .5) * w;
  let big = 0; for (const h of hits) if (h.k === 'bp') big = Math.max(big, h.j); const mv = motion(frames), few = clamp01((mv.n - 2.5) / 4);   // few: 動いたのが2本までなら0、7本からは1
  const lv = Math.min(1.25, few * (3 - 2 * few) * few * Math.max(0, Math.log(Math.max(1, mv.early) / 11) / Math.log(4.2))), hard = Math.max(.25, Math.min(1.5, big / 11));   // lv: 0=少しだけ、1=ふつうの速さのストライク
  // 2. 群れが崩れる音: 本物のストライクの録音を重ねる。強い球ほど明るい録音(1)が前へ、弱い球は丸い録音(3)が残る
  if (lv > .02) { const g = WASH.g * Math.pow(lv, WASH.p) * Math.pow(hard, 1.6), o = { t: t0, x: 0, z: first.z, wet: .10 + .10 * lv, hold: .10 + .25 * lv, tau: .08 + .36 * lv }, up = clamp01((hard * lv - .35) / .75), v = near(.05);
    plan.push({ ...o, n: 'strike1', g: g * (.66 + .60 * up), rate: (.95 + .05 * hard) * v, lp: 7000 + 9000 * lv * hard }); plan.push({ ...o, n: 'strike2', g: g * .45, rate: (.93 + .05 * hard) * v, lp: 8000 + 7000 * lv * hard, x: -.2 }); plan.push({ ...o, n: 'strike3', g: g * (.40 - .24 * up), rate: .96 * v, lp: 6000 + 7000 * lv * hard, x: .25 }); }
  // 1. 当たり一つずつ。強い順に選ぶので、込み合っても大事な音は消えない。ピン一本ごとに、少しずつ高さが違う
  const L = hits.filter(h => h.t >= t0 && VOICE[h.k]).map(h => ({ h, a: VOICE[h.k].g * Math.pow(h.j / 10, VOICE[h.k].p) })).filter(o => o.a > .02).sort((a, b) => b.a - a.a).slice(0, 36);
  for (const { h, a } of L) { const o = { t: h.t, x: h.x, z: h.z, wet: .24 }, b = Math.max(.15, Math.min(1.5, h.j / 9)), fk = FALL * .5;
    const cut = lv > .5 ? { hold: .12, tau: .12 } : {}, m = lv > .3 ? 8 : 5; const H = (P, sp, lp, m = 8) => { plan.push({ ...o, n: one('hit', m), g: P * .45, rate: near(sp), lp, ...cut }); plan.push({ ...o, n: one('ring', 10), g: P * .50, rate: near(sp * 1.2), lp, ...cut }); };
    if (h.k === 'bp') H(a * 1.5, .06, 8000 + 8000 * b, m); else if (h.k === 'pp') H(a * .8, .12, 6000 + 9000 * b, m); else if (h.k === 'kick') H(a * .45, .10, 2600 + 3000 * b, m);
    else if (h.k === 'deck' || h.k === 'gutter') plan.push({ ...o, n: one('fall', 10), g: a * fk, rate: 1.04 * near(.24), lp: 2600 + 8000 * b, hold: .06, tau: .08 + .10 * b });
    else if (h.k === 'pit') plan.push({ ...o, n: one('fall', 10), g: a * fk, rate: .84 * near(.18), lp: 1000 + 1700 * b, hold: .05, tau: .12, wet: .34 });
    else plan.push({ ...o, n: 'drop2', g: a, rate: h.k === 'b-back' ? .8 : 1.1, lp: h.k === 'b-back' ? 900 : 1100, wet: .34 }); }   // 球やピンが奥の幕に当たる
  // 見た目に合った大きさへそろえる
  let want = 0; if (mv.sum) { want = LOUD.g * Math.pow(mv.sum / LOUD.at, LOUD.p) * Math.pow(big / 11.5, .3); for (let i = 0; i < 8; i++) { const k = want / level(plan); if (Math.abs(k - 1) < .02) break; for (const p of plan) { p.g *= k; } } }
  for (const p of plan) p.g *= .76;   // 見積もりは、回路を通した実際より大きめに出る(31投で測った差)
  plan.sort((a, b) => a.t - b.t); plan.want = want; return plan;
}
// 予定表をそのまま鳴らした時の、いちばん大きい50ミリ秒の大きさを見積もる。録音ごとの大きさは、こもらせ方(lp)別に測ってある
const LPS = [400, 700, 1000, 1500, 2500, 4000, 8000], LEV = {'x': [0.091, 0.135, 0.16, 0.183, 0.198, 0.203, 0.205], 'r': [0.067, 0.164, 0.256, 0.328, 0.356, 0.362, 0.365], 'f': [0.092, 0.139, 0.163, 0.181, 0.191, 0.194, 0.196], 'd': [0.172, 0.197, 0.204, 0.208, 0.211, 0.212, 0.213], 's1': [0.104, 0.147, 0.189, 0.246, 0.275, 0.281, 0.282], 's2': [0.182, 0.244, 0.274, 0.306, 0.325, 0.331, 0.333], 's3': [0.144, 0.192, 0.213, 0.236, 0.254, 0.259, 0.26]};
export function level(plan) { const P = []; for (const p of plan) { const c = p.n[0] === 's' ? 's' + p.n[6] : p.n[0] === 'h' ? 'x' : p.n[0], T = LEV[c]; let i = 0; const f = Math.min(7999, Math.max(400, p.lp || 7999)); while (f >= LPS[i + 1]) i++; const a = p.g * (EVEN[p.n] ?? 1) * (T[i] + (T[i + 1] - T[i]) * (f - LPS[i]) / (LPS[i + 1] - LPS[i])), e = a * a * Math.pow(10, (p.hs || 0) * .025); if (c === 'x' || c === 'r') P.push([p.t + .012, e]); else if (c === 'f') P.push([p.t + .02, e]); else if (c === 'd') P.push([p.t + .03, e]); else for (let k = 0; k < 8; k++) { const t = k * .05, w = t < p.hold ? 1 : Math.exp(-2 * (t - p.hold) / p.tau); if (w > .02) P.push([p.t + t + .025, e * w * .8]); } }
  P.sort((a, b) => a[0] - b[0]); let m = 0, s = 0, j = 0; for (let i = 0; i < P.length; i++) { s += P[i][1]; while (P[i][0] - P[j][0] > .05) s -= P[j++][1]; m = Math.max(m, s); } return Math.sqrt(m); }
const clamp01 = x => Math.max(0, Math.min(1, x)), LOUD = { at: 20, g: .275, p: .78 };
// 種類ごとの大きさ(強さ10の時)と、強さへの効き方
const VOICE = { bp: { g: .51, p: 1.15 }, pp: { g: .85, p: .95 }, kick: { g: .5, p: .9 }, deck: { g: .18, p: .8 }, gutter: { g: .18, p: .8 }, pit: { g: .14, p: .9 }, 'b-back': { g: .10, p: .7 }, back: { g: .12, p: 1 } };
const WASH = { g: .84, p: 1.4 }, PRE = .74, FALL = 1.7;

// 聞こえ方に近い重みをかけた、いちばん大きい50ミリ秒の大きさ(dB)
const drop = q => { try { q.rev.buffer = null; } catch { } for (const n of [q.rev, q.out, q.lim, q.back]) try { n.disconnect(); } catch { } };
export function loudness(b) { const L = b.getChannelData(0), R = b.getChannelData(1), sr = b.sampleRate, n = sr * .05 | 0, e = new Float32Array(L.length), a1 = Math.exp(-2 * Math.PI * 60 / sr), a2 = Math.exp(-2 * Math.PI * 1500 / sr); let x1 = 0, y1 = 0, y2 = 0, h1 = 0, h = 0, h2 = 0, s = 0, m = 0; for (let i = 0; i < L.length; i++) { const x = (L[i] + R[i]) / 2; y1 = a1 * (y1 + x - x1); x1 = x; const u = y1; y2 = a1 * (y2 + u - h1); h1 = u; h = a2 * (h + y2 - h2); h2 = y2; const v = y2 + .58 * h; s += e[i] = v * v; if (i >= n) s -= e[i - n]; m = Math.max(m, s); } return 10 * Math.log10(m / n + 1e-12); }
const REAL = { a: 1.04, b: -4.5 };   // 見積もりの大きさと、回路を通した後の大きさの関係(137投で測った)

// 100本の崩れ。波が前から奥へ進むので、0.12秒ごとに区切り、その間に画面で動いている勢いに、音の数と大きさを合わせる
const CD = .12; export function crowd(frames) { const N = frames[0].length / 7 - 1, o = []; for (let i = 2; i < frames.length; i += 2) { const k = i / 120 / CD | 0, a = frames[i - 2], b = frames[i]; let s = 0; for (let p = 0; p < N; p++) { const q = p * 7; if (b[q + 1] < -.05) continue; const v = Math.hypot(b[q] - a[q], b[q + 1] - a[q + 1], b[q + 2] - a[q + 2]) * 60; if (v < 20 && v > .3) s += v; } o[k] = Math.max(o[k] ?? 0, s); } return o; }
export function crowdPlan(hits, frames) {
  const plan = [], first = hits.find(h => h.k === 'bp'); if (!first) return plan; const t0 = first.t, E = crowd(frames); let seed = Math.round(first.j * 977 + first.x * 3571 + hits.length * 131) & 0x7fffffff; const rnd = () => (seed = (seed * 48271 + 11) % 2147483647) / 2147483647, one = (a, n) => a + (1 + rnd() * n | 0), near = w => 1 + (rnd() - .5) * w; let big = 0; for (const h of hits) if (h.k === 'bp') big = Math.max(big, h.j); const hard = Math.max(.5, Math.min(1.4, big / 11)); let top = 0, all = 0;
  E.forEach((e, k) => { const a = k * CD, H = hits.filter(h => h.t >= Math.max(a, t0) && h.t < a + CD && VOICE[h.k]).map(h => ({ h, a: VOICE[h.k].g * Math.pow(h.j / 10, VOICE[h.k].p) })).sort((x, y) => y.a - x.a).slice(0, Math.min(9, 1 + e / 6 | 0)); if (e < 1.5 || !H.length || all > 190) return; const L = [], f = Math.min(1, e / 45), far = Math.max(0, Math.min(1, (HZ - H[0].h.z) / 3.4));
    for (const { h, a } of H) { const b = Math.max(.15, Math.min(1.5, h.j / 9)), o = { t: h.t, x: h.x, z: h.z, wet: .24 + .14 * far }, kn = h.k === 'bp' || h.k === 'pp' || h.k === 'kick'; if (kn) { if (H.length && a >= H[Math.min(2, H.length - 1)].a) L.push({ ...o, n: one('hit', 8), g: a * .4, rate: near(.14), lp: h.k === 'kick' ? 3000 : 6000 + 9000 * b * (1 - .3 * far), hold: .08, tau: .09 }); L.push({ ...o, n: one('ring', 10), g: a * .4, rate: near(.16), lp: h.k === 'kick' ? 3000 : 6000 + 9000 * b * (1 - .3 * far), hold: .06, tau: .07 }); } else L.push({ ...o, n: one('fall', 10), g: a * FALL * .5, rate: .96 * near(.28), lp: 2600 + 8000 * b * (1 - .3 * far), hold: .04, tau: .06 + .06 * b }); }
    // 崩れの波: 0.36秒ごとに、本物のストライクの録音を薄く重ねて、木の厚みと明るさを足す
    if (e > 16 && k % 3 === 0 && k) L.push({ t: Math.max(t0, a + CD * .2 * rnd()), n: 'strike' + (1 + (k / 3 & 1)), g: .42 * f, rate: near(.14), x: H[0].h.x * .4, z: H[0].h.z, wet: .24, lp: 2600 + 6000 * f * (1 - .4 * far), hold: .06, tau: .11 });
    if (plan.length === 0) { L.push({ t: t0, n: 'strike1', g: .5 * f * hard, rate: .95 * near(.04), x: 0, z: first.z, wet: .20, lp: 3000 + 8000 * f * hard, hold: .08, tau: .18 }); L.push({ t: t0, n: 'strike2', g: .4 * f * hard, rate: .92 * near(.04), x: 0, z: first.z, wet: .20, lp: 2000 + 5000 * f * hard, hold: .08, tau: .18 }); }
    const want = Math.min(1.5 * LOUD.g * 1.9, LOUD.g * Math.pow(1.22 * e / LOUD.at, 1.0) * Math.pow(hard, .3)); for (let i = 0; i < 6; i++) { const q = want / level(L); if (Math.abs(q - 1) < .03) break; for (const p of L) { p.g *= q; } } if (a < t0 + .85) top = Math.max(top, want); all += L.length; plan.push(...L); });
  for (const p of plan) p.g *= .66;   // 重なりが多い分、見積もりは約3.6dB大きめに出る(回路を通して測った差)
  plan.sort((a, b) => a.t - b.t); plan.want = top; return plan;
}
const HZ = -18.288;
;(globalThis.__bf ??= {})['audio.js'] = 'c7ff63ea14';
