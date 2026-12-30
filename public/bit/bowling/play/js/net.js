// オンライン対戦の通信。部屋(room/room.js)とつなぎ、切れたら同じ部屋へ入り直す。対戦の進み方は main.js の「オンライン対戦」
const HERE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const ASK = () => { try { return top.location.search; } catch { return location.search; } };
export const SERVER = (HERE && new URLSearchParams(ASK()).get('ws')) || 'wss://bowling-room.mt-kiryu.workers.dev';   // ?ws= は手元で確かめる時だけ
// 部屋の名前。読み違えやすい字(0とO、1とI)は使わない
const MARK = { easy: '1', normal: 'I', pro: '0' };   // 頭の字は、ホストが決めた難しさのしるし(2人とも同じになる)。しるしの無い名前は「各自」。どれも、ふつうの部屋の名前には出ない字で、サーバーはそのまま名前として扱う
export const roomLv = c => Object.keys(MARK).find(k => MARK[k] === c?.[0]) || null;
export const newCode = lv => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(8))].map((v, i) => !i && MARK[lv] || A[v & 31]).join(''); }, isCode = c => /^[A-Z0-9]{8}$/.test(c || '');
let query = () => ''; export const withPass = f => { query = f; };   // 通行証(lobby.js)。持っていれば、部屋を開く時に添える
export class Link {
  // hello: つながるたびに最初に送る物を返す。on: 届いた物を受け取る({ t: 'down' } は、切れて、つなぎ直している)
  constructor(code, hello, on) { Object.assign(this, { code, hello, on, ws: null, dead: false, n: 0, heard: 0 }); this.wake = () => { if (document.hidden) return; if (!this.ws) this.n = 0; this.check(true); }; document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake); addEventListener('pageshow', this.wake); this.beat = setInterval(() => this.check(), 25000); this.since = 0; this.open(); }
  open() {
    clearTimeout(this.rt); if (this.dead || this.ws) return; let ws; try { ws = this.ws = new WebSocket(`${SERVER}/room/${this.code}${query(this.hello().id)}`); } catch { this.ws = null; return this.retry(); }
    const late = setTimeout(() => { if (ws.readyState === 0) this.lost(ws); }, 8000);
    ws.onopen = () => { clearTimeout(late); if (this.ws !== ws) return; this.since = this.heard = Date.now(); ws.send(JSON.stringify(this.hello())); };
    ws.onmessage = e => { if (this.ws !== ws) return; this.heard = Date.now(); if (this.heard - this.since > 10000) this.n = 0; if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; } this.on(m); };
    ws.onerror = () => { }; ws.onclose = e => { clearTimeout(late); if (this.ws !== ws) return; if (e.code === 4002) { this.close(); this.on({ t: 'moved' }); } else this.lost(ws); }; }
  lost(ws) { if (this.ws !== ws || this.dead) return; this.ws = null; try { ws.close(); } catch { } this.on({ t: 'down' }); this.retry(); }
  // 間を広げながらつなぎ直す(0.4秒から8秒、8回を過ぎたら30秒ごと)。40回(約17分)でやめる。画面を閉じている間はつながない。画面に戻った時と、電波が戻った時に、また始める
  // つながってすぐ切られる時も間が広がるように、10秒以上つながっていた時だけ数え直す
  retry() { clearTimeout(this.rt); if (this.dead || document.hidden || this.n >= 40) return; const k = this.n++; this.rt = setTimeout(() => this.open(), k < 8 ? Math.min(8000, 400 * 2 ** k) : 30000); }
  // 生きているかを確かめる。画面を閉じていた間に切れていても、知らせが来ないことがある
  check(now) { if (this.dead) return; const ws = this.ws; if (!ws) { if (now) this.open(); return; } if (ws.readyState > 1) return this.lost(ws); if (ws.readyState < 1) return; const t = Date.now(); try { ws.send('ping'); } catch { return this.lost(ws); } setTimeout(() => { if (this.ws === ws && this.heard < t && !document.hidden) this.lost(ws); }, 5000); }
  send(o) { if (this.ws?.readyState !== 1) return false; this.ws.send(JSON.stringify(o)); return true; }
  close(bye) { if (this.dead) return; if (bye) this.send({ t: 'bye', ...bye.late ? { late: 1 } : {} }); this.dead = true; clearTimeout(this.rt); clearInterval(this.beat); document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake); removeEventListener('pageshow', this.wake); const ws = this.ws; this.ws = null; try { ws?.close(1000); } catch { } }
}
// 相手が早く抜けた後、続きを投げて勝った(main.js の netOver)。もう終わった部屋に、それだけを伝える。電波が切れていたら、つながるまで試す
export function tellWin(code, id, n) { const k = new Link(code, () => ({ t: 'join', id, won: n }), m => { if (m.t !== 'down') k.close(); }); }
;(globalThis.__bf ??= {})['net.js'] = 'd54025b476';
