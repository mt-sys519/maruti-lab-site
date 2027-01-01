// 画面の寸法、カメラ、画面に重ねる線。投げ心地のページと同じ決まりで、指の線がそのままレーンの上の線になる
import { HEAD_Z, BALL_R } from './spec.js';
import * as K from './stroke.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), DEG = 180 / Math.PI;
const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const V = { W: 1, H: 1, G: {}, wide: false, camS: 0, camV: 0, hd: false, hw: .53, push: 0 };   // hd: 100ピンの場
let st, ov, ox, P3, L3; export function bind(stage, canvas) { st = stage; ov = canvas; ox = ov.getContext('2d'); P3 = new st.T3.Vector3(); L3 = new st.T3.Vector3(); }
// カメラは、画面の上の向きがそのままレーンの上の向きになる位置に置く
export function size() { const W = V.W = innerWidth, H = V.H = innerHeight, wide = V.wide = W > H, d = K.CAM.d, h = K.CAM.h, f = Math.min((wide ? .5 : .90) * W * d / 1.054, (wide ? .70 : .68) * H * d / h), U = f * h / d, yF = wide ? H * .80 : H * .745; V.G = { f, U, cx: W / 2, yF, hy: yF - U }; st.resize(W, H); const r = Math.min(devicePixelRatio || 1, 2); ov.width = W * r; ov.height = H * r; ox.setTransform(r, 0, 0, r, 0, 0); }
export const toU = (px, py) => [(px - V.G.cx) / V.G.U, (V.G.yF - py) / V.G.U], toPx = (u, q) => [V.G.cx + u * V.G.U, V.G.yF - q * V.G.U], lanePx = (x, z) => toPx(K.uOf(x, z), K.qOf(z));
// 地平線の高さ hy を保ったまま、レンズをずらして見下ろす(縦の線が傾かない)
function view(z, h, f, hy, near) { const { W, H } = V, half = Math.max(hy, H - hy), full = half * 2, cam = st.cam; cam.near = near; cam.far = 60; cam.aspect = W / full; cam.setViewOffset(W, full, 0, half - hy, W, H); P3.set(0, h, z); L3.set(0, h, z - 10); st.aim(P3, L3, 2 * Math.atan(half / f) * DEG); }
// 欄で隠れていない所(幅 w、高さ h の左上)の真ん中に写す
export function lookIn(p, l, f, w, h) { const cam = st.cam; cam.near = .1; cam.far = 60; cam.aspect = w / h; cam.setViewOffset(w, h, 0, 0, V.W, V.H); st.aim({ x: p[0], y: p[1], z: p[2] }, { x: l[0], y: l[1], z: l[2] }, f); }
// ふつうのカメラ(題字の後ろ、リプレイ)
// down: 画面の高さのうち、どれだけ下へずらして写すか(最初の画面で、題名の下に人物が来るように)
export function look(p, l, f, down = 0) { const cam = st.cam; if (down) cam.setViewOffset(V.W, V.H, 0, -Math.round(V.H * down), V.W, V.H); else cam.clearViewOffset(); cam.near = .1; cam.far = 60; cam.aspect = V.W / V.H; st.aim({ x: p[0], y: p[1], z: p[2] }, { x: l[0], y: l[1], z: l[2] }, f); }
const lensAt = s => { const { W, H, G, wide, hd } = V, k = ease(clamp(s, 0, 1)), fe = hd ? Math.min(3.7 * W, 2.9 * H) : Math.min(4.3 * W, 3.6 * H); return { z: lerp(K.CAM.d, HEAD_Z + (hd ? 5.9 - .7 * ease(V.push) : 7.4), k), h: lerp(K.CAM.h, hd ? 2.16 - .06 * ease(V.push) : 1.8, k), f: Math.exp(lerp(Math.log(G.f), Math.log(fe), k)), hy: lerp(G.hy, hd ? (wide ? H * -.34 : H * .07) : wide ? H * -.06 : H * .03, k) }; };
// 投げる人が立っている間は、後ろの高い所から見る(b: 1=構え、0=投げる所)。人は画面の下に小さく収まり、狙うピンは頭の上に見える。
// ピンの足もとの高さと横の位置は、どの b でも画面の同じ所に止めてある。だから、指でなぞる先のピンは歩いている間も動かない
export const FAR = { z: 12, h: 3.35, k: .15 }, PINQ = -HEAD_Z;
export function camAt(s, b = 0) { const c = lensAt(s); let { z, h, f, hy } = c; if (b > 1e-4) { const sp = f / (z + PINQ), y = hy + sp * h, q = sp * (1 - FAR.k * b); z += FAR.z * b; h += FAR.h * b; f = q * (z + PINQ); hy = y - q * h; }
  view(z, h, f, hy, Math.max(.3, .62 * h * f / Math.max(1, V.H - hy) * (1 - ease(Math.min(1, s * 1.6))))); } // s: 0=投げる所から、1=ピンの前
// 球の追い方。球は、放した所からピンまで、画面の上でも奥へ走り続ける(小さくなり続け、手前へ戻らない)。速い球ほど、カメラは置いていかれる
const leave = v => lerp(.66, .46, clamp((v - 5) / 5.5, 0, 1));
function chase(zb, z0, v) { const S0 = V.G.f / (K.CAM.d - z0), R = leave(v), s0 = (K.CAM.d - z0) / (K.CAM.d - zb), want = S0 * Math.pow((s0 ** 4 + R ** 4) / (1 + R ** 4), .25); let a = 0, b = 1; const S = s => { const c = lensAt(s); return c.f / Math.max(.5, c.z - zb); }; if (S(1) <= want) return 1; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (S(m) < want) a = m; else b = m; } return a; }
export function follow(z, s, dt) { V.push = 0; const c0 = V.camS; V.camS = Math.max(c0, chase(Math.max(z, HEAD_Z), s.z, s.v)); if (dt > 0) V.camV = lerp(V.camV, (V.camS - c0) / dt, .5); }
export function rush(dt) { if (V.hd && V.camS > .9) V.push = Math.min(1, V.push + dt / 2.6); const w = CALM ? 90 : 10, e = Math.exp(-w * dt), d = 1 - V.camS, q = w * d - V.camV; V.camS = clamp(1 - (d + q * dt) * e, 0, 1); V.camV = Math.max(0, (V.camV + w * q * dt) * e); } // 当たった瞬間に寄る

// ── 重ねて描く線。水色=指の線と、その先。橙=球が通った道 ──
export const INK = { f: '#8ce8ff', b: '#ff9a56', s: '#fff4d8' };
let drew = false, seen = true; export const wipe = () => { ox.clearRect(0, 0, V.W, V.H); drew = false; }, show = () => { if (drew !== seen) { seen = drew; ov.style.visibility = drew ? 'visible' : 'hidden'; } };   // 何も描いていない時は、重ねの面ごと隠す(前のこまの線が残らない)
export function poly(P, col, w, a = 1, dash) { if (P.length < 2 || a <= 0) return; drew = true; ox.globalAlpha = a; ox.lineJoin = ox.lineCap = 'round'; ox.setLineDash(dash || []); for (const [c, k] of [['rgba(4,8,16,.55)', w + 3], [col, w]]) { ox.strokeStyle = c; ox.lineWidth = k; ox.beginPath(); P.forEach((p, i) => i ? ox.lineTo(p[0], p[1]) : ox.moveTo(p[0], p[1])); ox.stroke(); } ox.setLineDash([]); ox.globalAlpha = 1; }
export const pen = () => { drew = true; return ox; };   // 重ねの面へ、じかに描く時に使う
export function label(s, x, y, col, al = 'left', a = 1) { if (a <= 0) return; drew = true; ox.globalAlpha = a; ox.font = '600 13px "Hiragino Sans","Noto Sans JP",sans-serif'; ox.textAlign = al; ox.textBaseline = 'middle'; const w = ox.measureText(s).width, l = al === 'left' ? x : al === 'right' ? x - w : x - w / 2, e = clamp(l, 6, V.W - w - 6) - l; ox.fillStyle = 'rgba(8,10,16,.78)'; ox.beginPath(); ox.roundRect(l + e - 6, y - 11, w + 12, 22, 6); ox.fill(); ox.fillStyle = col; ox.fillText(s, x + e, y); ox.globalAlpha = 1; }
export function ring(x, y, r, a) { drew = true; ox.globalAlpha = a; ox.fillStyle = 'rgba(255,255,255,.35)'; ox.strokeStyle = '#fff'; ox.lineWidth = 2; ox.beginPath(); ox.arc(x, y, r, 0, 7); ox.fill(); ox.stroke(); ox.globalAlpha = 1; }
export const tracePx = line => line.map(p => toPx(p[1], p[2])), extPx = f => { const k = clamp((K.Q_PIN - f.B[1]) / Math.cos(f.psi), 0, 9); return [toPx(f.B[0], f.B[1]), toPx(f.B[0] + k * Math.sin(f.psi), f.B[1] + k * Math.cos(f.psi))]; };
export function pathPx(s, path, at) { const o = [lanePx(s.x, s.z)]; for (const p of path) if (p[1] > HEAD_Z - .05 && Math.abs(p[0]) < V.hw + .07) o.push(lanePx(p[0], p[1])); if (at != null) o.push(lanePx(at, HEAD_Z + .12)); return o; }
// 画面に引いた線を、レーンに引いた線として、いまのカメラで写し直す(カメラが下がっている間も、線はレーンから離れない)
export const onLane = P => P.map(p => { const [u, q] = toU(p[0], p[1]), z = K.zOf(Math.min(q, K.Q_PIN)); P3.set(K.xOf(u, Math.min(q, K.Q_PIN)), 0, z).project(st.cam); return [(P3.x + 1) / 2 * V.W, (1 - P3.y) / 2 * V.H]; });
// 置いてある線は今のカメラのレーンの上に、指がなぞる間は、なぞる通りの画面の位置に描く(w: 1=画面の位置)
export const mixLane = (P, w) => { if (w >= 1) return P; const L = onLane(P); return w <= 0 ? L : P.map((p, i) => [lerp(L[i][0], p[0], w), lerp(L[i][1], p[1], w)]); };
;(globalThis.__bf ??= {})['view.js'] = '08346fb4ff';
