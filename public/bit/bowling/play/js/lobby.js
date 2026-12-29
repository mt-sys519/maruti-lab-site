// 知らない人との対戦の相手探し。待機所(room/lobby.js)とつなぐ。相手が決まって部屋ができたら、あとは友だちとの対戦と同じ(net.js)
import { SERVER, withPass } from './net.js';
const HTTP = SERVER.replace(/^ws/, 'http'), HERE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), V = 1;
// Cloudflare の「人間かどうかの確認」の鍵(公開してよい方)。手元では、いつも通る試験用の鍵
const KEY = HERE ? '1x00000000000000000000AA' : '0x4AAAAAAHG0phu2sPocKs6N';
const j = r => r.ok ? r.json() : Promise.reject(Object.assign(new Error('http ' + r.status), { status: r.status }));
// いまの様子。open: 受け付けているか、wait: 待っている人がいるか、n: きょうの試合数。返事が無くても、探すボタンは出しておく。null は、まだ使えない(鍵が無い)
export const now = () => HERE || KEY ? fetch(HTTP + '/lobby/now', { signal: AbortSignal.timeout(8000) }).then(j).catch(() => ({ open: true, wait: false, n: 0 })) : Promise.resolve(null);
let lib = null, pass = null;
const load = () => lib ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true; const t = setTimeout(() => no(new Error('slow')), 12000); s.onload = () => { clearTimeout(t); window.turnstile ? ok(window.turnstile) : no(new Error('none')); }; s.onerror = () => { clearTimeout(t); no(new Error('blocked')); }; document.head.append(s); }).catch(e => { lib = null; throw e; });
// 人間かどうかの確認を通して、1時間使える通行証をもらう。box: 確認の印が要る時だけ、ここに出る
export async function getPass(id, box) {
  if (pass && pass.id === id && pass.exp - Date.now() > 6e4) return pass.pass; const T = await load(); let w = null;
  const token = await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('slow')), 6e4); w = T.render(box, { sitekey: KEY, appearance: 'interaction-only', theme: 'dark', size: innerWidth < 350 ? 'compact' : 'normal', callback: v => { clearTimeout(t); ok(v); }, 'error-callback': e => { clearTimeout(t); no(new Error('turnstile ' + e)); return true; } }); }).finally(() => { try { if (w != null) T.remove(w); } catch { } });
  const r = await fetch(HTTP + '/pass', { method: 'POST', body: JSON.stringify({ token, id }), signal: AbortSignal.timeout(12000) }).then(j); pass = { id, ...r }; return r.pass; }
export const query = id => pass && pass.id === id && pass.exp > Date.now() ? `?id=${id}&p=${pass.pass}` : '';
withPass(query);
// 待機所につながる。card: 自分のカード、sk: 組み合わせに使う腕前(solo.skill。相手には見せない)、on(m): 届いた物、rec(): 記録の番号(keep.js)。{ t: 'down' } は、つながらない
export class Seek {
  constructor(id, card, sk, on, rec) { Object.assign(this, { id, card, sk, on, rec, ws: null, dead: false, n: 0, since: Date.now() }); this.sees = () => { if (this.dead) return; if (document.hidden) this.send({ t: 'away' }); else if (this.ws?.readyState === 1) { this.send({ t: 'here' }); this.check(); } else this.open(); }; document.addEventListener('visibilitychange', this.sees); addEventListener('pageshow', this.sees); addEventListener('online', this.sees); this.beat = setInterval(() => this.check(), 25000); this.open(); }
  open() { clearTimeout(this.rt); if (this.dead || this.ws) return; const q = query(this.id); if (!q) return this.on({ t: 'pass' }); let ws; try { ws = this.ws = new WebSocket(SERVER + '/lobby' + q); } catch { this.ws = null; return this.retry(); } const late = setTimeout(() => { if (ws.readyState === 0) this.lost(ws); }, 8000);
    ws.onopen = () => { clearTimeout(late); if (this.ws !== ws) return; this.heard = Date.now(); ws.send(JSON.stringify({ t: 'seek', v: V, id: this.id, card: this.card, sk: this.sk, away: document.hidden, ...this.rec?.() })); };
    ws.onmessage = e => { if (this.ws !== ws || this.dead) return; this.heard = Date.now(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'wait') this.n = 0; this.on(m); };
    ws.onerror = () => { }; ws.onclose = () => { clearTimeout(late); this.lost(ws); }; }
  lost(ws) { if (this.ws !== ws || this.dead) return; this.ws = null; try { ws.close(); } catch { } this.on({ t: 'down' }); this.retry(); }
  retry() { clearTimeout(this.rt); if (this.dead || document.hidden) return; if (this.n >= 8) return this.on({ t: 'off' }); this.rt = setTimeout(() => this.open(), Math.min(8000, 500 * 2 ** this.n++)); }
  check() { const ws = this.ws; if (this.dead || ws?.readyState !== 1) return; const t = Date.now(); try { ws.send('ping'); } catch { return this.lost(ws); } setTimeout(() => { if (this.ws === ws && this.heard < t && !document.hidden) this.lost(ws); }, 5000); }
  send(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  close() { if (this.dead) return; this.dead = true; clearTimeout(this.rt); clearInterval(this.beat); document.removeEventListener('visibilitychange', this.sees); removeEventListener('pageshow', this.sees); removeEventListener('online', this.sees); const ws = this.ws; this.ws = null; try { ws?.close(1000); } catch { } }
}
;(globalThis.__bf ??= {})['lobby.js'] = '6f327d8c2f';
