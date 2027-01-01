// 対戦のランク。知らない人に勝った数で上がり、負けても下がらない。ランクも、間に入るネタの柄も、そのまま使える球の柄になる(絵は prize.js、欄の小さい絵は card/<k>.webp)
import { ja } from './i18n.js';
export const RANKS = [{ k: 'w1', w: 1, n: ja('ブロンズ') }, { k: 'w2', w: 5, n: ja('シルバー') }, { k: 'w3', w: 15, n: ja('ゴールド') }, { k: 'w4', w: 40, n: ja('プラチナ') }, { k: 'w5', w: 100, n: ja('ダイヤ') }];
// 次のランクまでが遠い所に、1つずつ
export const JOKES = [{ k: 'j1', w: 10, n: ja('スイカ') }, { k: 'j2', w: 25, n: ja('地球') }, { k: 'j3', w: 70, n: ja('8番ボール') }];
// ダイヤの先。ダイヤを取った人にだけ見せる。区切りは Claude の案
export const STARS = [{ k: 'w6', w: 200, n: ja('ダイヤ★1') }, { k: 'w7', w: 300, n: ja('ダイヤ★2') }, { k: 'w8', w: 500, n: ja('ダイヤ★3') }, { k: 'w9', w: 1000, n: ja('ダイヤ★4') }];
const BASE = [...RANKS, ...JOKES].sort((a, b) => a.w - b.w), ALL = [...BASE, ...STARS], TOP = RANKS[4].w;
export const rankAt = w => [...RANKS, ...STARS].filter(r => w >= r.w).pop() || null, nextAt = w => ALL.find(g => g.w > w) || null, lastAt = w => ALL.filter(g => g.w <= w).pop() || null;
// 対戦中、相手の名前の横に付ける印。勝ちがまだなら何も付けない
export const markHTML = w => { const r = rankAt(w || 0); return r ? `<small class="mk ${r.k}"><i style="background-image:url(card/${r.k}.webp)"></i>${r.n}</small>` : ''; };
const isJoke = g => g.k[0] === 'j', pic = g => `<i style="background-image:url(card/${g.k}.webp)"></i>`;
export const goalText = (w, x) => goal(w, x);
const goal = (w, x) => isJoke(x) ? ja`あと${x.w - w}勝で「${x.n}」の柄` : ja`あと${x.w - w}勝で${x.n}`;
// 対戦アベレージ: 知らない人との対戦で、最後まで投げた直近10試合の平均。3試合投げるまでは 0(まだなし)。2027年1月1日の0時(日本)に、全員そろって始まる
export const ONAVG = Date.UTC(2026, 11, 31, 15), avgOn = () => Date.now() >= ONAVG, LEAST = 3;
export const onAvg = o => { const a = o.a || []; return a.length < LEAST ? 0 : Math.round(a.reduce((x, y) => x + y, 0) / a.length); };
export const noteAvg = (o, s) => { if (o && avgOn()) o.a = [...(o.a || []), s].slice(-10); };
// オンライン対戦の画面の一列: 知らない人との勝ち負け(やめた時の負けも、ここに付く)と、もらえる柄の全部。まだの柄は暗く、次の柄は輪で囲む
export function shelfHTML({ w, l, d, a }) { const played = w + l + d > 0, r = rankAt(w), x = nextAt(w), v = onAvg({ a }), left = LEAST - (a?.length || 0);
  return `<section class="wsh"><div class="gl">${pic(x || r)}<div><b>${x ? goal(w, x).replace('「', '<wbr>「') : r.n}</b>${x ? `<u><s style="width:${Math.round(100 * w / x.w)}%"></s></u>` : ''}<p>${played ? `<span>${r ? r.n : ''}</span><span>${x ? ja`${w} / ${x.w}勝` : ja`${w}勝`}</span>` : `<span>${ja('相手を探して勝つともらえる球の柄')}</span>`}</p></div></div><ul${w >= TOP ? ' class="more"' : ''}>${(w >= TOP ? ALL : BASE).map(g => `<li class="${w >= g.w ? 'on' : g === x ? 'nx' : ''}" aria-label="${g.n} ${ja`${g.w}勝`}">${pic(g)}<b aria-hidden="true">${g.w}</b></li>`).join('')}</ul>${played ? `<p class="oa"><span>${ja`${w}勝${l}敗`}${d ? ja`${d}分` : ''}</span>${avgOn() ? `<span>${ja('対戦アベレージ')} ${v ? `<b>${v}</b>` : `<small>${ja`あと${left}試合で出ます`}</small>`}</span>` : ''}</p>` : ''}</section>`; }
// いまのランクと、次までの棒。was: この試合の前の勝ち数(何かもらった時だけ、もらった物を大きく出す)。use: もらった柄を、ここで選べるか
export function rankHTML(w, was = w, use = false) { const r = rankAt(w), x = nextAt(w), g = w > was && lastAt(w)?.w > was ? lastAt(w) : null, from = lastAt(w)?.w ?? 0;
  const bar = x ? `<u><s style="width:${Math.round(100 * (w - from) / (x.w - from))}%"></s></u><small>${goal(w, x)}</small>` : '';
  if (g) return `<section class="wr up">${pic(g)}<div><b>${isJoke(g) ? ja`「${g.n}」の柄をもらいました` : ja`${g.n}に上がりました`}</b>${use ? `<div class="b2"><button data-skin="${g.k}">${ja('この柄にする')}</button><button class="keep">${ja('記録を保存')}</button></div>` : `<small>${ja('球の欄の「色」で選べます')}</small>`}</div></section>`;
  return `<section class="wr${r ? '' : ' no'}">${pic(r || x)}<div><p>${r ? `<b>${r.n}</b>` : ''}<span>${ja`${w}勝`}</span></p>${bar}</div></section>`; }
;(globalThis.__bf ??= {})['rank.js'] = 'a1082244a4';
