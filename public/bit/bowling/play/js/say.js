// 対戦の一言とハイタッチ。相手が投げ終わると、その結果に合う一言が1つ出て、さわると相手に届く。友だちとの対戦では、ストライクとスペアの時に手を上げていて、相手がその手にさわると、2人の画面で手が合う(知らない人とは言葉だけ。本人、2026-12-29)
// 自由な文は送れない(番号だけを送り、文は受け取った側の言葉で出る)。1投に1回まで。サーバー(room/room.js)も同じ数え方で止める
import { ja } from './i18n.js';
const SAY = [ja('ナイスストライク！'), ja('ナイスカバー！'), ja('おしい！'), ja('ドンマイ！')], HAND = 2;   // 並びが送る番号なので、足す時は最後に足す。頭から HAND 個は、手を上げる
export const sayFor = (left, first, gutter, split) => left === 0 ? first ? 0 : 1 : gutter ? 3 : first ? split ? 3 : left <= 2 ? 2 : null : left === 1 ? 2 : 3;
const img = (f, s) => `<img src="card/five-${f}-${s}.webp" alt="" draggable="false">`, esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
// o: { hands(): 手を上げる対戦か, pill: 左上の小さい欄, big: 下の大きい欄, send(m), hit(): 手が合った音と振動, me(), foe(): 'm' か 'f', name(): 相手の名前, free(): いま出してよいか, aim(): 自分が構えているか }
export function sayer(o) {
  const up = k => k < HAND && o.hands(); let my = null, got = null, seen = -1, tm = {}; const at = (k, f, ms) => { clearTimeout(tm[k]); tm[k] = setTimeout(f, ms); }, off = k => clearTimeout(tm[k]);
  const pillOff = () => { off('pill'); o.pill.hidden = true; o.pill.innerHTML = ''; }, bigOff = () => { off('big'); o.big.hidden = true; o.big.innerHTML = ''; o.big.className = ''; };
  // 球を見ている間は出さない。12秒待っても空かなければ、出さずに終わる
  const when = (k, f, n = 0) => { off(k); if (o.free()) return f(); if (n < 60) at(k, () => when(k, f, n + 1), 200); };
  const fold = s => s.replace(/^(ナイス|さわると)/, '$1<wbr>');   // 小さい時に折ってよい所
  const pill = (k, small, side, f, tag = 'button') => { o.pill.innerHTML = `<${tag} class="${up(k) ? 'h' : ''}">${up(k) ? img(side === 'palm' ? o.foe() : o.me(), side) : ''}<b>${fold(SAY[k])}</b><small>${fold(small)}</small></${tag}>`; fit(); o.pill.hidden = false; if (f) o.pill.firstChild.onclick = f; };
  // 自分の番の間は小さくして、奥のピンと左上の図にかからない所へ移す(本人「プレイの邪魔になってないよね？」、2026-12-30)
  const fit = () => o.pill.classList.toggle('sm', o.aim());
  function clap() { my = got = null; pillOff(); bigOff(); o.big.className = 'clap'; o.big.innerHTML = `<div>${img(o.foe(), 'palm')}${img(o.me(), 'back')}<svg viewBox="-100 -100 200 200" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<path d="M0 ${i & 1 ? -66 : -60}V${i & 1 ? -82 : -96}" transform="rotate(${i * 30 + 8})"/>`).join('')}</svg></div>`; o.big.hidden = false; at('hit', o.hit, 170); at('big', bigOff, 1150); }
  const five = () => { if (!got) return; o.send({ t: 'five', n: got.n, i: got.i }); clap(); };
  return {
    fit,
    load() { if (o.hands()) for (const f of ['m-palm', 'f-palm', o.me() + '-back']) new Image().src = `card/five-${f}.webp`; },
    // 相手の一投が終わった。i: 何投目か
    offer(n, i, k) { if (k == null || !(i >= 0)) return; my = { n, i, k }; pill(k, ja('相手に送る'), 'back', () => { if (!my || my.sent) return; my.sent = true; o.send({ t: 'say', n, i, k }); const b = o.pill.firstChild; b.classList.add('sent'); b.lastChild.textContent = ja('送りました'); at('pill', pillOff, 1600); }); at('pill', pillOff, 14000); },
    // 相手から届いた
    hear(m, ok) {
      if (m.t === 'five') { if (my?.sent && my.n === m.n && my.i === m.i && up(my.k)) when('clap', clap); return; }
      if (!ok || !SAY[m.k] || m.n * 1000 + m.i <= seen) return; seen = m.n * 1000 + m.i; got = { n: m.n, i: m.i, k: m.k }; const g = got;
      when('got', () => { if (got !== g) return; const h = up(g.k); o.soft(); if (o.aim()) { pill(g.k, h ? ja('さわるとハイタッチ') : esc(o.name()), 'palm', h ? five : null, h ? 'button' : 'div'); return at('pill', pillOff, h ? 9000 : 3500); }
        bigOff(); o.big.className = 'got'; o.big.innerHTML = `<p><small>${esc(o.name())}</small><b>${SAY[g.k]}</b></p>` + (h ? `<button aria-label="${ja('ハイタッチ')}">${img(o.foe(), 'palm')}</button><em>${ja('さわるとハイタッチ')}</em>` : ''); o.big.hidden = false; if (h) o.big.querySelector('button').onclick = five; at('big', () => { got = null; bigOff(); }, h ? 9000 : 3500); }); },
    // 自分が投げ始めた、相手の次の一投が始まった
    quiet() { if (!my?.sent) my = null; if (!o.pill.hidden) pillOff(); if (o.big.className === 'got') { got = null; bigOff(); } },
    end() { my = got = null; for (const k in tm) off(k); pillOff(); bigOff(); },
  };
}
;(globalThis.__bf ??= {})['say.js'] = '4633a98b82';
