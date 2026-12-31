// 対戦カード。知らない人と当たった時に、2人の姿、名前、段位、アベレージ、称号を並べて見せる
import { ja } from './i18n.js';
import { STAGES, BASE } from './solo.js';
import { avgOn, rankAt } from './rank.js';
const pro = id => STAGES.findIndex(s => s.id === id), PRO = ['p-1k', 'p-3d', 'p-5d', 'p-m'];
// 称号。並びが番号なので、足す時は最後に足す。o: 強さの順(大きいほど上)、has: もう取っているか
export const TITLES = [null,
  { n: ja('パーフェクト達成'), o: 1, has: q => q.d.best.all?.s === 300 }, { n: ja('メダル36個'), o: 2, has: q => q.open },
  ...PRO.map((id, i) => ({ n: ja`プロ ${STAGES[pro(id)].n}`, o: 3 + i, has: q => q.open && !!(q.d.m[pro(id)] & 1) })),
  { n: ja('300合格'), o: 7, has: q => q.open && !!(q.d.m[pro('p-300')] & 1) }, { n: ja('プロモード制覇'), o: 8, has: q => q.open && q.d.m.slice(BASE).every(b => b === 7) }];
// out と of: 最近の of 試合(20まで)のうち、途中で抜けた回数。1回でもあれば、相手に見せる
// 送る物は数字だけ。言葉は、見せる側の端末が持っている。pub: 名前がランキングにも出ることを、画面で伝えてある
export const cardOf = (solo, name, fig, wear, won, q = '', avg = solo.avg) => { let rank = 0, title = 0; for (let i = 0; i < BASE; i++) if (solo.d.m[i] & 1) rank = i + 1; TITLES.forEach((t, i) => { if (t?.has(solo) && t.o > (TITLES[title]?.o ?? 0)) title = i; }); return { name, rank, avg, title, fig: fig === 'f' ? 1 : 0, wear, won: Math.min(9999, won), out: q.split('1').length - 1, of: q.length, pub: 1 }; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const picOf = (c, night) => `card/${night ? 'night' : 'day'}-${c.fig ? 'f' : 'm'}-${c.wear > 0 && c.wear < 6 ? c.wear - 1 : c.wear > 5 && c.wear < 10 ? c.wear : 5}.webp`;
export const preload = (c, night) => new Promise(r => { const i = new Image(); i.onload = i.onerror = () => r(); i.src = picOf(c, night); });
// 名前の長さ。全角を1、幅の広い半角を.8、ほかを.58 と数えて、字の大きさを決める
const wide = s => Math.max(5, [...s].reduce((n, c) => n + (/[\u0000-\u00ff]/.test(c) ? /[MW@%]/.test(c) ? 1 : /[A-Z&mw]/.test(c) ? .78 : .58 : 1), 0)).toFixed(1);
const side = (c, k, night) => `<section class="${k}">${k === 'you' ? `<button class="hide">${ja('名前を隠す')}</button>` : ''}<img src="${picOf(c, night)}" alt=""><div class="who"><h3 style="--n:${wide(c.name)}"><b>${esc(c.name)}</b></h3>${rankAt(c.won) ? `<p class="wn"><i style="background-image:url(card/${rankAt(c.won).k}.webp)"></i><b>${rankAt(c.won).n}</b><span>${ja`${c.won}勝`}</span></p>` : ''}<p class="rk"><span>${c.rank && c.rank <= BASE ? STAGES[c.rank - 1].n : ja('段位なし')}</span>${TITLES[c.title] ? `<em>${TITLES[c.title].n}</em>` : ''}</p><p class="av"><small>${avgOn() ? ja('対戦アベレージ') : ja('アベレージ')}</small>${c.avg ? `<i>${c.avg}</i>` : `<u>${ja('まだなし')}</u>`}</p>${c.out > 0 && c.of >= c.out ? `<p class="lf"><b>${ja`途中で抜けた ${c.out}回`}</b><small>${ja`最近${c.of}試合`}</small></p>` : ''}</div></section>`;
const VS = '<svg class="vs" viewBox="0 0 150 92" aria-label="VS"><g fill="none" stroke-linejoin="round" stroke-linecap="round"><g stroke="#16100c" stroke-width="31"><path d="M18 18L42 74L66 18"/><path d="M128 27C120 15 92 13 91 30C90 47 130 42 129 61C128 79 98 79 88 64"/></g><g stroke="#ff8a4c" stroke-width="23"><path d="M18 18L42 74L66 18"/><path d="M128 27C120 15 92 13 91 30C90 47 130 42 129 61C128 79 98 79 88 64"/></g><g stroke="#fff3dc" stroke-width="14"><path d="M18 18L42 74L66 18"/><path d="M128 27C120 15 92 13 91 30C90 47 130 42 129 61C128 79 98 79 88 64"/></g></g></svg>';
export const cardHTML = (me, you, night) => `<div class="mc${night ? ' nt' : ''}">${side(you, 'you', night)}${side(me, 'me', night)}${VS}</div>`;
;(globalThis.__bf ??= {})['card.js'] = 'c2824be3d3';
