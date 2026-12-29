// 言葉。元は日本語で、英語の時だけ訳の表(en.js)から引く。日本語の時は、書いてある文がそのまま出る
// 決め方: 前に選んだ言葉 → ブラウザの言葉。検索の巡回には日本語を出す。画面の無い所(確認の台本、対戦の部屋)でも日本語
import en from './en.js';
const KEY = 'marutibit:retro-lang';   // RETROのページと同じ記憶
const pick = () => { if (typeof document === 'undefined') return 'ja'; try { const s = localStorage.getItem(KEY); if (s === 'ja' || s === 'en') return s; } catch { } return /bot|crawl|spider|lighthouse|google-/i.test(navigator.userAgent) || /^ja\b/i.test(navigator.language || 'ja') ? 'ja' : 'en'; };
export const LANG = pick(), EN = LANG === 'en';
const fill = (s, v) => s.replace(/\{(\d+)\}/g, (_, i) => v[i]);
// ja('文') か ja`文 ${数} 文`。訳の中の {0}、{1} が、順番に入る値
export function ja(s, ...v) { if (typeof s === 'string') return EN ? en[s] ?? s : s; if (!EN) return s.reduce((a, q, i) => a + v[i - 1] + q); const k = s.reduce((a, q, i) => `${a}{${i - 1}}${q}`), e = en[k]; return typeof e === 'function' ? e(...v) : fill(e ?? k, v); }
export function choose(l) { try { localStorage.setItem(KEY, l); } catch { } }
// index.html に書いてある文
export function page(root = document) { document.documentElement.lang = LANG; if (!EN) return; const w = document.createTreeWalker(root.body, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { const t = n.data.trim(); if (t in en) n.data = n.data.replace(t, en[t]); } for (const e of root.querySelectorAll('[aria-label],[placeholder],[alt]')) for (const a of ['aria-label', 'placeholder', 'alt']) { const t = e.getAttribute(a); if (t && t in en) e.setAttribute(a, en[t]); } }
;(globalThis.__bf ??= {})['i18n.js'] = 'a678ddf4f6';
