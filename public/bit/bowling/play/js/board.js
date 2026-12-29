// 勝利数のランキング。数えるのは部屋のサーバー(room/board.js)で、知らない人との対戦の勝ちだけ。今日、今週、通算
import { ja } from './i18n.js';
import { SERVER } from './net.js';
import { rankAt } from './rank.js';
export const SPANS = [['day', ja('今日')], ['week', ja('今週')], ['all', ja('通算')]];
let got = null, at = 0, ask = null;
// 続けて開いた時は、少し前に届いた物を使う。届かない時は null
export const board = id => got && Date.now() - at < 15000 ? Promise.resolve(got) : ask ??= fetch(SERVER.replace(/^ws/, 'http') + '/board', { method: 'POST', body: JSON.stringify({ id }), signal: AbortSignal.timeout(8000) }).then(r => r.ok ? r.json() : null).then(b => { if (b) { got = b; at = Date.now(); } return b; }).catch(() => null).finally(() => { ask = null; });
export const stale = () => { at = 0; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ball = w => `<i style="background-image:url(card/${rankAt(Math.max(1, w)).k}.webp)"></i>`, wins = n => ja`<em>${n}<s>勝</s></em>`;
// オンライン対戦の画面の1行。b: 届いた物(まだなら undefined)
export const lineHTML = b => { const m = b?.day.me; return `<button type="button" class="bdg">${b ? ja`今日 <b>${m ? m[1] : 0}勝</b>` + (m ? `<u>${ja`${m[0]}位`}</u>` : '') : `<u>${ja('勝利数ランキング')}</u>`}<span>${b ? ja('ランキングを見る') : ja('一覧を見る')} ›</span></button>`; };
const NONE = { day: ja('今日は、まだ勝ちがありません'), week: ja('今週は、まだ勝ちがありません'), all: ja('まだ勝ちがありません') };
const NOTE = { day: ja('夜中の0時に、0勝へ戻ります'), week: ja('月曜の0時に、0勝へ戻ります'), all: ja('同じ相手からの勝ち星は、1日5つまでです') };
// 対戦の前と後に出す帯。勝ち星が付かない(または、ここまでの)相手だと、はっきり知らせる
export const nowin = t => `<b class="nowin">${t.split(/(?<=、)/).map(p => `<span>${p}</span>`).join('')}<small>${NOTE.all}</small></b>`;
// k: 見ている欄、b: 届いた物(undefined: 読み込み中、null: 届かない)、me: 自分の名前と全部の勝ち数
export function listHTML(b, k, me) { const L = b?.[k]; let p = 0, last = -1;
  const rows = L?.top.map(([n, w, c], i) => { if (c !== last) { p = i + 1; last = c; } return `<li${i === L.at ? ' class="you"' : ''}><b${p < 4 ? ` class="g${p}"` : ''}>${p}</b>${ball(w)}<span>${esc(n === 'ゲスト' ? ja('ゲスト') : n)}</span>${wins(c)}</li>`; }).join('');
  return `<ol tabindex="0">${rows || `<p>${b === undefined ? ja('読み込んでいます') : b ? ja('まだだれも勝っていません') : ja('いまは見られません。少したってから、開き直してください')}</p>`}</ol><div class="me">${L?.me ? `<b>${ja`${L.me[0]}位`}</b>${ball(me.w)}<span>${esc(me.name)}</span>${wins(L.me[1])}` : `<p>${b ? NONE[k] : ''}</p>`}</div><p class="note">${NOTE[k]}</p>`; }
;(globalThis.__bf ??= {})['board.js'] = '3d6ff596c7';
