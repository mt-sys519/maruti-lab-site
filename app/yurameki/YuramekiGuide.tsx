"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * How YURAMEKI is used, underneath the studio.
 *
 * The studio's own words are the labels on its controls. Someone arriving from
 * a search has never heard the name, so what the thing is, and how a picture
 * is made to move with it, is shown here, below the work rather than in front
 * of it.
 *
 * Everything that moves here was made with YURAMEKI. The films and the screens
 * come out of prototypes/yurameki-weather/guide (films.mjs, steps.mjs); run
 * those again when a motion or the studio's face changes.
 */

/* A film, and the still that stands in for it, is fetched only when it is about
 * to be seen, and runs only while it is. It is fetched whole and kept: left to
 * itself a browser lets go of a film that has gone out of sight and fetches it
 * again on the way back, and Safari will not play one from a server that does
 * not hand out parts of a file, as this site's does not. Whoever has asked for
 * less motion gets the still and a button. */
function Film({ name, label, tall = false }: { name: string; label: string; tall?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const film = ref.current; if (!film) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    film.controls = calm; let gone = false, held = ""; const from = `/yurameki/guide/${name}.mp4`;
    const fetchFilm = async () => { try { const answer = await fetch(from); if (!answer.ok) throw new Error(String(answer.status)); const blob = await answer.blob(); if (gone) return; held = URL.createObjectURL(blob); film.src = held; } catch { if (!gone) film.src = from; } };
    const leave = () => { gone = true; near.disconnect(); if (held) URL.revokeObjectURL(held); };
    const near = new IntersectionObserver(entries => { if (!entries.some(entry => entry.isIntersecting)) return; near.disconnect(); film.poster = `/yurameki/guide/${name}.webp`; void fetchFilm(); }, { rootMargin: "300px" });
    near.observe(film); if (calm) return leave;
    const seen = new IntersectionObserver(entries => { if (entries[0].isIntersecting) void film.play().catch(() => {}); else film.pause(); }, { threshold: 0.2 });
    /* It can come into sight before it has anything to play. */
    const ready = () => { const box = film.getBoundingClientRect(); if (box.bottom > 0 && box.top < window.innerHeight) void film.play().catch(() => {}); };
    seen.observe(film); film.addEventListener("canplay", ready, { once: true });
    return () => { leave(); seen.disconnect(); film.removeEventListener("canplay", ready); };
  }, [name]);
  return <video ref={ref} className="ygFilm" width={tall ? 560 : 480} height={tall ? 996 : 480} muted loop playsInline preload="none" aria-label={label} />;
}

const HOW: Record<"first" | "press" | "tap" | "ring" | "path", [string, string]> = {
  first: ["はじめから付く", "M4 12.5l5 5L20 7"],
  press: ["押すだけ", "M12 4v16M4 12h16"],
  tap: ["1か所を押す", "M12 12h.01M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14"],
  ring: ["なぞって囲む", "M8 5.5C3 8 3 16 8 18.5s13 0 12.5-6.5S14 3.5 11 5"],
  path: ["道をなぞる", "M4 17c3-9 6-9 8-4s5 4 8-6"],
};
const Way = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

const MOTIONS: { name: string; film: string; how: keyof typeof HOW; what: string; suits: string }[] = [
  { name: "奥行き", film: "look", how: "first", what: "手前と奥がずれて、絵の中をのぞき込むように動きます。", suits: "風景にも、人物にも" },
  { name: "呼吸", film: "breath", how: "ring", what: "囲んだ所が、息をするようにふくらんで戻ります。", suits: "人の胸元、丸くなった猫" },
  { name: "手鏡", film: "mirror", how: "path", what: "鏡で返した日ざしが、なぞった道を行き来します。", suits: "壁やふすまのある部屋" },
  { name: "たなびき", film: "flutter", how: "ring", what: "囲んだ所が、風を受けて横へうねります。", suits: "髪、袖、旗、木の枝" },
  { name: "雪", film: "snow", how: "press", what: "奥と手前に分かれて降り、遠くの雪は人や木の後ろを通ります。", suits: "冬の町、夜の景色" },
  { name: "灯り", film: "light", how: "tap", what: "押した所に、にじむような光がまたたきます。", suits: "ろうそく、窓、街灯" },
  { name: "波紋", film: "ripple", how: "tap", what: "押した所から、水の輪が広がります。", suits: "池、海、水たまり" },
];

const DIALS: { name: string; film: string; what: string }[] = [
  { name: "中心", film: "centre", what: "絵の中を押すと、そこが動かなくなり、まわりだけが動きます。この例では狐に合わせています。" },
  { name: "寄る・間", film: "close", what: "「寄る」を強めると、中心へ近づいていきます。「間」を足すと、近づいた所でしばらく止まります。" },
  { name: "幅", film: "wide", what: "横や縦に動く大きさです。広げるほど、人や物の横へ回り込むように見えます。" },
  { name: "ぼけ", film: "blur", what: "中心と同じくらいの距離にある物だけがくっきり残り、手前と奥がぼけます。" },
];

const RECIPES: { title: string; film: string; steps: ReactNode[] }[] = [
  { title: "顔へ、ゆっくり近づく", film: "gaze", steps: [
    <>「奥行き」で<b>寄って引く</b>を選ぶ</>,
    <><b>中心</b>を押してから、絵の中の顔を押す</>,
    <><b>寄る</b>を強め、<b>間</b>を3秒、<b>ぼけ</b>を半分くらいにする</>,
    <><b>呼吸</b>を押して、胸元を囲む</>,
  ] },
  { title: "雪の夜に、家の明かりをともす", film: "snownight", steps: [
    <>「奥行き」は<b>左右</b>のままにする</>,
    <><b>雪</b>を押す</>,
    <><b>灯り</b>を押してから、家の窓を押す</>,
  ] },
  { title: "袖と枝に、風を通す", film: "breeze", steps: [
    <><b>たなびき</b>を押して、袖を囲む</>,
    <><b>＋ 足す</b>を押して、枝も囲む</>,
    <>ばらばらに揺れるのが気になるときは、<b>タイミング</b>を「そろえる」にする</>,
  ] },
];

/* What it is for, the frame, the kind of file, and how large. */
const OUTPUTS: [string, string, number, string, string][] = [
  ["リール、ストーリーズ、ショート", "9:16", 9 / 16, "MP4", "1080"],
  ["Instagramの投稿", "4:5", 4 / 5, "MP4", "1080"],
  ["YouTube、Xの横長の投稿", "16:9", 16 / 9, "MP4", "1080"],
  ["ブログやサイトに貼る", "もとの形", 4 / 3, "WebP", "720"],
  ["チャットで送る", "1:1", 1, "GIF", "512"],
];

const TROUBLES: [string, ReactNode][] = [
  ["間違えた", <>左上の「戻す」で、ひとつずつ取り消せます。</>],
  ["動きを外したい", <>「外す」を押します。選ばれている動きをもう一度押しても外れます。</>],
  ["細かい所をなぞりにくい", <>2本指で絵を拡大してから、なぞります。パソコンでは、Ctrlキーを押しながらホイールを回します。あとから「形を直す」で、囲んだ形を整えられます。</>],
  ["人や物の輪郭がにじむ", <>奥行きの「深さ」と「幅」を小さくします。</>],
  ["はじめの読み込みが長い", <>絵の奥行きを読み取るための約25MBを、最初の1回だけ読み込んでいます。「やめる」を押せば、奥行きなしで使えます。</>],
  ["保存に時間がかかる", <>大きさを720か512に下げます。</>],
];

export default function YuramekiGuide() {
  return (
    <section className="guide" id="guide" aria-labelledby="guide-title">
      <div className="ygHead">
        <h2 id="guide-title">YURAMEKIの使い方</h2>
        <p>イラストや写真に奥行きの動きをつけ、髪や水面など好きな所だけを動かして、GIF・APNG・アニメーションWebP・MP4として書き出せる、無料のブラウザツールです。会員登録は要らず、スマホでもパソコンでも使えます。画像が端末の外へ送られることはありません。</p>
        <nav aria-label="使い方の目次"><a href="#guide-start">はじめかた</a><a href="#guide-motions">7つの動き</a><a href="#guide-depth">奥行きの整え方</a><a href="#guide-recipes">組み合わせの例</a><a href="#guide-save">形と保存</a><a href="#guide-trouble">困ったとき</a></nav>
      </div>

      <div className="ygPart" id="guide-start">
        <h3>はじめかた</h3>
        <ol className="ygSteps">
          <li><div className="ygScreen"><img src="/yurameki/guide/step-open.webp" alt="はじめの画面。絵と7つの動きの下に「画像を選ぶ」ボタンがある" width={560} height={996} loading="lazy" /></div><div><h4><i>1</i>画像を選ぶ</h4><p>「画像を選ぶ」から、手元のイラストや写真を選びます。絵の奥行きを読み取って、ひとりでに動き始めます。パソコンでは、画面へドロップしても入ります。</p></div></li>
          <li><div className="ygScreen"><Film name="step-lay" tall label="「呼吸」を押し、女性の胸元を指でなぞって囲むと、そこが動き出すところ" /></div><div><h4><i>2</i>動きを重ねる</h4><p>絵の下に並ぶ動きを押してから、動かしたい所を指でなぞります。囲んだ所だけが動き、つまみで強さや速さを変えられます。パソコンでは、動きとつまみは絵の右に並びます。</p></div></li>
          <li><div className="ygScreen"><img src="/yurameki/guide/step-save.webp" alt="保存の画面。形式と大きさを選び「共有する」か「保存する」を押す" width={560} height={996} loading="lazy" /></div><div><h4><i>3</i>保存する</h4><p>右上の「保存」を押します。迷ったら、はじめに選ばれているMP4の720のままで大丈夫です。スマホでは「共有する」から、ほかのアプリへそのまま渡せます。</p></div></li>
        </ol>
      </div>

      <div className="ygPart" id="guide-motions">
        <h3>7つの動き</h3>
        <p className="ygLead">動きはいくつでも重ねられます。同じ動きを何か所にも置けて、強さや速さは場所ごとに変えられます。</p>
        <ul className="ygCards">
          {MOTIONS.map(({ name, film, how, what, suits }) => <li key={name}><Film name={film} label={`${name}の見本`} /><div><h4>{name}</h4><span className="ygHow"><Way d={HOW[how][1]} />{HOW[how][0]}</span><p>{what}</p><p className="ygSuits"><b>合う絵</b>{suits}</p></div></li>)}
        </ul>
      </div>

      <div className="ygPart" id="guide-depth">
        <h3>奥行きの整え方</h3>
        <p className="ygLead">動き方は4つあります。左右、上下、ぐるっとは絵のまわりから眺める動き、寄って引くは絵の中へ入っていく動きです。そこへ、つまみで表情をつけます。</p>
        <ul className="ygWays">{[["左右", "M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"], ["上下", "M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"], ["ぐるっと", "M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5"], ["寄って引く", "M9 9 4 4M4 8V4h4M15 15l5 5M20 16v4h-4M15 9l5-5M16 4h4v4M9 15l-5 5M4 16v4h4"]].map(([name, d]) => <li key={name}><Way d={d} />{name}</li>)}</ul>
        <ul className="ygCards ygFour">
          {DIALS.map(({ name, film, what }) => <li key={name}><Film name={film} label={`${name}を変えた見本`} /><div><h4>{name}</h4><p>{what}</p></div></li>)}
        </ul>
        <p className="ygAlso"><b>深さ</b>は、手前と奥のずれの大きさです。人物は浅め、風景は深めが合います。<b>速さ</b>は、ひと回りにかかる時間です。つまみを使わなくても、絵を指でなぞれば、その向きへのぞき込めます。</p>
      </div>

      <div className="ygPart" id="guide-recipes">
        <h3>組み合わせの例</h3>
        <ul className="ygRecipes">
          {RECIPES.map(({ title, film, steps }) => <li key={title}><Film name={film} label={`${title}の見本`} /><div><h4>{title}</h4><ol>{steps.map((step, i) => <li key={i}>{step}</li>)}</ol></div></li>)}
        </ul>
      </div>

      <div className="ygPart" id="guide-save">
        <h3>形と保存</h3>
        <p className="ygLead">画面の上の「形」で枠を選び、絵を動かしたり拡大したりして、見せたい所を合わせます。枠の中に見えているものが、そのまま保存されます。</p>
        <table className="ygTable">
          <thead><tr><th scope="col">使いみち</th><th scope="col">形</th><th scope="col">形式</th><th scope="col">大きさ</th></tr></thead>
          <tbody>{OUTPUTS.map(([use, shape, ratio, kind, size]) => <tr key={use}><th scope="row">{use}</th><td><i aria-hidden="true" style={{ width: 20 * Math.min(1, ratio), height: 20 / Math.max(1, ratio) }} />{shape}</td><td>{kind}</td><td>{size}</td></tr>)}</tbody>
        </table>
        <p className="ygAlso">色をきれいに残したいときは<b>APNG</b>も選べます。ファイルは大きめです。WebPを受け付けない投稿先では、GIFかMP4にします。1080は、画面の絵を引き伸ばさず、元の画像から作り直します。</p>
      </div>

      <div className="ygPart" id="guide-trouble">
        <h3>困ったとき</h3>
        <dl className="ygTroubles">{TROUBLES.map(([what, then]) => <div key={what}><dt>{what}</dt><dd>{then}</dd></div>)}</dl>
        <p className="ygMore"><a href="/yurameki/faq">よくある質問</a><a href="/yurameki/about">YURAMEKIについて詳しく</a><a href="/yurameki/gallery">動きのサンプル</a></p>
      </div>
    </section>
  );
}
