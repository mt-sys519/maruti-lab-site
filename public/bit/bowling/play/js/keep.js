// 記録の保存と読み込み。1つの文字のファイルに入れて、本人が持っておく。サーバーには送らない。
// rec: { id: 記録の番号, claim: 読み込んだばかり }。番号はファイルにも入る。知らない人との対戦では、その番号を最後に読み込んだスマホだけが使える(room/lobby.js の r:)
import { ja } from './i18n.js';
import { STAGES } from './solo.js';
const HEAD = 'BOWL1', RID = /^[0-9a-f]{32}$/, enc = new TextEncoder(), dec = new TextDecoder();
const int = (v, a, b, d = 0) => Number.isInteger(v) && v >= a && v <= b ? v : d, list = (v, n, a, b) => Array.isArray(v) ? v.slice(0, n).map(x => int(x, a, b)) : [], obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, pick = (v, all, d) => all.includes(v) ? v : d;
const count = v => { const o = obj(v); return { w: int(o.w, 0, 99999), l: int(o.l, 0, 99999), d: int(o.d, 0, 99999) }; }, online = v => { const q = obj(v).q; return { ...count(v), ...(typeof q === 'string' && /^[01]{1,20}$/.test(q) ? { q } : {}), ...(obj(v).v === 1 ? { v: 1 } : {}), ...(Array.isArray(obj(v).a) ? { a: list(obj(v).a, 10, 0, 300) } : {}) }; };
const top = v => { const o = obj(v), r = list(o.r, 21, 0, 10); return { s: int(o.s, 0, 300), ...(r.length ? { r } : {}) }; };
// 読み込むファイルは、人が作った物かもしれない。決まった形の数だけを通す
const SHAPE = {
  solo: v => { const d = obj(v); return { at: int(d.at, 0, STAGES.length - 1), m: STAGES.map((_, i) => int(Array.isArray(d.m) ? d.m[i] : 0, 0, 7)), best: Object.fromEntries(Object.entries(obj(d.best)).filter(([k]) => /^[\w-]{1,16}$/.test(k) && k !== '__proto__').slice(0, 60).map(([k, b]) => [k, top(b)])), last: list(d.last, 20, 0, 300), nm: list(d.nm, 10, 0, 300), n: int(d.n, 0, 1e7), st: int(d.st, 0, 1e8), ball: int(d.ball, 0, 1e8), sp: int(d.sp, 0, 1e8), tr: int(d.tr, 0, 1e8) }; },
  chal: v => { const d = obj(v); return { s: list(d.s, 200, 0, 3), run: int(d.run, 0, 1e6), at: int(d.at, 0, 199), w: list(d.w, 200, 0, 3), wat: int(d.wat, 0, 199), x: list(d.x, 200, 0, 3), xat: int(d.xat, 0, 199) }; },
  best: v => int(v, 0, 300), h100: v => int(v, 0, 3000), cups: v => int(v, 0, 1e6), n: v => int(v, 0, 1e8), n8: v => int(v, 0, 1e8), tour: v => ({ r: int(obj(v).r, 0, 20), lap: int(obj(v).lap, 0, 1e6) }),
  vs: count, on: online, gift: v => v === true, name: v => typeof v === 'string' ? v.slice(0, 48) : '', gst: v => v === true,
  bag: v => { const b = obj(v), w = k => /^[\w-]{1,12}$/.test(b[k]) ? b[k] : undefined; return { ball: w('ball'), lb: int(b.lb, 1, 20, 15), pow: int(b.pow, 0, 9, 2), skin: w('skin') }; },
  fig: v => pick(v, ['m', 'f'], 'm'), arm: v => pick(v, ['r', 'l'], 'r'), wear: v => int(v, 0, 99), lv: v => pick(v, ['easy', 'normal', 'pro'], 'normal')
};
const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16).padStart(8, '0'); };
const b64 = s => { let r = ''; for (const c of enc.encode(s)) r += String.fromCharCode(c); return btoa(r).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, un64 = s => dec.decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
const day = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// 画面に出す分: 名前、勝ち数、メダル、最高点
const medals = m => m.slice(0, 12).reduce((n, b) => n + (b & 1) + (b >> 1 & 1) + (b >> 2 & 1), 0), brief = (d, t) => ({ t, name: d.name || '', w: d.on?.w ?? 0, m: medals(d.solo?.m ?? []), s: Math.max(d.best ?? 0, d.solo?.best?.all?.s ?? 0), n: d.solo?.n ?? 0 });
const all = store => Object.fromEntries(Object.keys(SHAPE).map(k => [k, store.get(k, null)]).filter(([, v]) => v !== null).map(([k, v]) => [k, SHAPE[k](v)]));
export const recOf = store => { const r = obj(store.get('rec', null)); return RID.test(r.id) ? { id: r.id, claim: !!r.claim } : null; };
export const mine = store => brief(all(store), Date.now()), some = b => b.w + b.m + b.s + b.n > 0;
export function write(store) { let r = recOf(store); if (!r) store.set('rec', r = { id: [...crypto.getRandomValues(new Uint8Array(16))].map(v => v.toString(16).padStart(2, '0')).join(''), claim: false }); const t = Date.now(), d = all(store), b = brief(d, t), body = b64(JSON.stringify({ t, id: r.id, d }));
  const text = [ja('BOWLINGの記録'), `https://marutilab.com/bit/bowling`, '', `${day(t)}　${ja`${b.w}勝`}　${ja`メダル${b.m}個`}　${ja`最高${b.s}点`}`, ja('設定の「記録を読み込む」でこのファイルを選ぶと、記録が戻ります。'), '', `${HEAD}.${body}.${hash(body)}`, ''].join('\r\n'); return new File([text], `bowling-${day(t)}.txt`, { type: 'text/plain' }); }
// 記録のファイルでなければ null
export async function read(file) { try { if (!file || file.size > 2e5) return null; const m = /BOWL1\.([\w-]+)\.([0-9a-f]{8})/.exec(await file.text()); if (!m || hash(m[1]) !== m[2]) return null; const o = JSON.parse(un64(m[1])); if (!RID.test(o.id) || !o.d || typeof o.d !== 'object') return null; const d = {}; for (const k in SHAPE) if (Object.hasOwn(o.d, k)) d[k] = SHAPE[k](o.d[k]); if (!Object.keys(d).length) return null; return { id: o.id, d, b: brief(d, int(o.t, 0, 4e12)) }; } catch { return null; } }
// 今の記録と入れ替える。途中の試合と、入っていた部屋は残さない
export function put(store, r) { for (const k in SHAPE) localStorage.removeItem('bowl.' + k); for (const k of ['save', 'room', 'vsd']) localStorage.removeItem('bowl.' + k); for (const k in r.d) store.set(k, r.d[k]); store.set('rec', { id: r.id, claim: true }); }
export const claimed = store => { const r = recOf(store); if (r?.claim) store.set('rec', { id: r.id, claim: false }); };
// 記録が別のスマホへ移った後、ここでは勝ち数を0から始める
export const anew = store => { store.set('on', { w: 0, l: 0, d: 0 }); const b = store.get('bag', null); if (/^[wj]\d$/.test(b?.skin)) store.set('bag', { ...b, skin: 'a' }); localStorage.removeItem('bowl.rec'); };
// ブラウザに、勝手に消さないように頼む(画面には何も出ない。Firefox は聞いてくるので頼まない)
export const hold = () => { try { if (!/Firefox/.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => { }); } catch { } };
export const dayOf = day;
;(globalThis.__bf ??= {})['keep.js'] = '9569e155ec';
