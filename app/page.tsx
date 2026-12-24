/* eslint-disable @next/next/no-html-link-for-pages, @next/next/no-img-element -- vinext requires a document navigation for local routes */
import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { bitGames, newestRelease, retroGames } from "./bit/games";
import { formatDate, postBySlug } from "./blog/posts";
import { PrAds } from "./PrAds";
import { SiteFooter } from "./SiteFooter";
import type { Ranked } from "@/lib/usageCounter";
import { Compare } from "./home/Compare";
import { Gate } from "./home/Ticket";
import s from "./home/top.module.css";

// Only the canonical is set here; the title and description are the root
// layout's defaults, which are written for this page.
export const metadata: Metadata = { alternates: { canonical: "/" } };

// The top page is a weekly ranking of the games and photo tools together, ordered by
// how often each was played or used (lib/usageCounter). Only places and their change
// are shown, never the counts. Until there are counts, the newest come first.

type Item = { id: string; name: string; kind: string; copy: string; href: string; img: string; c: string; dev?: string; tool?: boolean };

// What each one runs on, from its own page: most run on both; AOGANE is PC only,
// 4TRACK recommends PC or tablet, CLOCK is a Windows app.
const BOTH = "スマホ・PC";
function Dev({ d }: { d?: string }) {
  const label = d ?? BOTH;
  return <span className={`${s.dev} ${label === BOTH ? "" : s.devOnly}`}>{label}</span>;
}

const square: Record<string, string> = { mixpop: "mixpop-v2", neonbreak: "neonbreak-v3", hyperprop: "hyperprop-v2" };
const shadow: Record<string, string> = { airhockey: "#2bb3a3", billiards: "#f6c445", bowling: "#7b8cde", hyperprop: "#f29bbb", nighttowngo: "#6f63d9", aogane: "#1d6fa5" };
// The podium's one-liners where the catalog's description is too long for it.
const podiumCopy: Record<string, string> = {
  airhockey: "ゲームセンターのエアホッケーを、指一本で。",
  billiards: "7フィートの台で、ナインボール。",
  bowling: "リアル志向のボウリング。",
  hyperprop: "ペダルを連打して、湖の向こうへ。",
  nighttowngo: "灯して、打ち上げて、夜汽車から跳ぶ。",
};

const games: Item[] = [
  ...bitGames.map((g) => ({ id: g.id, name: g.name, kind: g.kind, copy: podiumCopy[g.id] ?? g.description, href: g.href, img: `/og/bit/${square[g.id] ?? g.id}-square.png`, c: shadow[g.id] ?? g.color })),
  ...retroGames.map((g) => ({ id: g.id, name: g.name, kind: g.kind, copy: podiumCopy[g.id] ?? g.description, href: g.href, img: `/og/bit/${square[g.id] ?? g.id}-square.png`, c: shadow[g.id] ?? "#f29bbb" })),
  { id: "aogane", name: "蒼鉄 AOGANE", kind: "ヘッドトラッキングFPS", copy: "顔を向けた方へ視界が動く、WEBカメラ式のFPS。", href: "/aogane", img: "/blog/aogane-key-art.jpg", c: shadow.aogane, dev: "PC専用" },
];

const tools: Item[] = [
  { id: "piclea", name: "PICLEA", kind: "書体を見比べて選べる文字入れツール", copy: "自分の写真の上で、200以上の書体を仕上がりのまま見比べて選べる文字入れツール。", href: "/piclea/", img: "/piclea/og.png", c: "#f29bbb", tool: true },
  { id: "filmea", name: "FILMEA", kind: "撮って出しのように仕上がる写真フィルター", copy: "撮って出しのように仕上がる、FILMEA 独自の写真フィルター。", href: "/filmea/", img: "/filmea/og.png", c: "#8f7ff0", tool: true },
  { id: "color-refine", name: "COLOR RE:FINE", kind: "白黒写真に、もう一度、あの日の色を", copy: "白黒写真に、もう一度、あの日の色を。", href: "/color-refine", img: "/works/color-refine.png", c: "#c9a27a", tool: true },
  { id: "swiftcrop", name: "SwiftCrop", kind: "画像を外へ送らず、必要な比率とサイズへ", copy: "画像を外へ送らず、必要な比率とサイズへ。", href: "/swiftcrop", img: "/works/swiftcrop.png", c: "#8fb3d6", tool: true },
  { id: "yurameki", name: "YURAMEKI", kind: "一枚の絵に、息を宿す", copy: "一枚の絵に、息を宿す。風や衣、髪や光が静かに動き出します。", href: "/yurameki", img: "/yurameki/og.png", c: "#c8b98f", tool: true },
];

const apps = [
  { label: "WORLD GREETINGS", name: "HALLO TERRA", copy: "地図から場所を選ぶと、その土地の挨拶・お礼・お詫びが出てきます。", href: "/hallo-terra", img: "/og/hallo-terra-2.jpg", dev: undefined },
  { label: "BROWSER SAMPLER", name: "4TRACK CASSETTE SAMPLER", copy: "音を切る、並べる、録る。4トラックのサンプラーをブラウザで。", href: "/4track", img: "/og/4track.png", dev: "PC・タブレット推奨" },
  { label: "DESKTOP APP", name: "PromptTerm CLOCK", copy: "秒まで刻む6管の端末時計。無料のWindowsアプリです。", href: "/clock", img: "/works/promptterm-clock.png", dev: "Windows" },
];

// Newest first; the top one also dates the page's "last updated".
const news = [
  { date: "2026-12-24", text: "BOWLING を公開" },
  { date: "2026-12-23", text: "RETRO の2本目、NIGHT TOWN GO を公開" },
  { date: "2026-12-06", text: "トップページを、遊ばれた・使われた順のランキングに" },
  { date: "2026-12-06", text: "INPUT RAIN にランキング" },
  { date: "2026-12-05", text: "FILMEA の台紙に正方形と4:5" },
  { date: "2026-11-26", text: "FILMEA を公開" },
];

const banners = [
  { src: "/banner/marutilab.png", href: "/", alt: "Maruti Lab" },
  { src: "/banner/marutibit.png", href: "/bit", alt: "MarutiBit" },
  { src: "/banner/piclea.png", href: "/piclea/", alt: "PICLEA" },
  { src: "/banner/filmea.png", href: "/filmea/", alt: "FILMEA" },
  { src: "/banner/clock.png", href: "/clock", alt: "PromptTerm CLOCK" },
];

// The notes the top page points to: the ones written from making the thing, not the
// general how-tos. Chosen by hand, so the strongest stay here rather than the latest.
const picks = ["filmea", "billiards", "aogane-third-person", "airhockey-online-lag", "magnet-board", "alone-and-with-ai"];

const film = { filter: "sepia(.28) saturate(1.25) contrast(1.08) brightness(1.03) hue-rotate(-6deg)" };

// The picture each one gets on the podium: a moving game is shown moving, a photo tool
// as a before-and-after, anything else by its own artwork.
function Media({ item }: { item: Item }) {
  if (item.id === "airhockey" || item.id === "billiards" || item.id === "bowling") return <video src={`/home/${item.id}.mp4`} autoPlay muted loop playsInline preload="auto" />;
  if (item.id === "piclea") return <Compare src="/filmea/photos/macarons.jpg" overlay={<span className={s.say}>今日のごほうび、<br />ひとくち。</span>} left="元の写真" right="文字入れ後" />;
  if (item.id === "filmea") return <Compare src="/filmea/photos/person.jpg" afterStyle={film} phase={1.7} />;
  // The square game cards and the wide tool cards are shown whole; AOGANE's key art is a scene and can be cropped.
  if (item.id === "aogane") return <img src={item.img} alt="" />;
  return <img src={item.img} alt="" style={{ objectFit: "contain", background: item.tool ? item.c : "#ebe6d9" }} />;
}

function Trend({ r }: { r: Ranked }): ReactNode {
  if (r.prev === null) return null;
  if (r.prev === 0) return <span className={s.cnt}>初登場</span>;
  if (r.prev === r.rank) return <span className={s.cnt}>先週と同じ</span>;
  const up = r.prev > r.rank;
  return (
    <span className={s.cnt}>
      先週より<span className={up ? s.up : s.down}>{up ? "▲" : "▼"}{Math.abs(r.prev - r.rank)}</span>
    </span>
  );
}

const medal = ["var(--gold)", "var(--silver)", "var(--bronze)", "#fff"];

// Loaded on demand: the counter needs the Workers runtime, and a page that cannot reach
// it (the Node render in the tests) still renders, with the newest first.
async function live() {
  try {
    const { ranking } = await import("@/lib/usageCounter");
    return await ranking();
  } catch {
    return null;
  }
}

// Lay a list out in the order the counts give; anything the counts do not know keeps its place.
function byRank<T extends { id: string }>(list: T[], ranked: Ranked[] | undefined): T[] {
  if (!ranked) return list;
  const pos = new Map(ranked.map((r) => [r.item, r.rank]));
  return [...list].sort((a, b) => (pos.get(a.id) ?? 999) - (pos.get(b.id) ?? 999));
}

// Without the database (it should not happen) the podium falls back to the newest four.
const fallbackTop: Ranked[] = ["filmea", "billiards", "airhockey", "magnetboard"].map((item, i) => ({ item, rank: i + 1, prev: null }));

export default async function Home() {
  const data = await live();
  const gameList = byRank(games, data?.games);
  const toolList = byRank(tools, data?.tools);
  const everything = [...games, ...tools];
  const top = (data?.all ?? fallbackTop).slice(0, 4).map((r) => ({ r, item: everything.find((x) => x.id === r.item)! }));
  const card = (i: number) => {
    const { r, item } = top[i];
    return { r, item, style: { "--c": item.c, "--m": medal[i] } as CSSProperties, go: item.tool ? "使う ▶" : "遊ぶ ▶" };
  };
  const big = [card(0), card(1)];
  const small = [card(2), card(3)];
  const notes = picks.map((slug) => postBySlug(slug)).filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <main className={s.page}>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;800&family=Shippori+Mincho:wght@500&display=swap" />
      <div className={s.wrap}>
        <header className={s.header}>
          <a className={s.logo} href="/">Maruti Lab</a>
          <nav className={s.nav} aria-label="メインナビゲーション">
            <a href="#games">ゲーム<b>GAME</b></a>
            <a href="#tools">写真<b>PHOTO</b></a>
            <a href="/blog">読みもの<b>NOTE</b></a>
            <a href="/about">ABOUT</a>
            <a href="#link">LINK</a>
            <a className={s.coffee} href="https://buymeacoffee.com/marutilab" target="_blank" rel="noreferrer">Coffee</a>
          </nav>
          <div className={s.meter} title="ゲームが遊ばれた回数と、写真の道具が使われた回数の合計">
            <span className={s.meterLabel}>PLAYED<br />+ USED</span>
            <div className={s.nx}>{String(data?.total ?? 0).padStart(10, "0").split("").map((d, i) => <span key={i}>{d}</span>)}</div>
          </div>
        </header>

        <div className={s.rh}>
          <h1><small>WEEKLY RANKING</small>今週、よく遊ばれた・<br />使われたもの。</h1>
          <p>ゲームと写真の道具を、よく遊ばれた・使われた順に。<br /><b>毎日0時に入れ替わります</b></p>
        </div>

        <section className={s.podium} aria-label="ランキング上位">
          {big.map(({ r, item, style, go }) => (
            <div key={item.id} className={s.card} style={style}>
              <div className={s.rank}><span className={s.n}>{r.rank}</span><Trend r={r} /></div>
              <div className={s.media}><Media item={item} /></div>
              <div className={s.info}><div><h3>{item.name}</h3><div className={s.kind}>{item.copy}</div><Dev d={item.dev} /></div><a className={s.go} href={item.href}>{go}</a></div>
            </div>
          ))}
          <div className={s.col3}>
            {small.map(({ r, item, style, go }) => (
              <div key={item.id} className={s.card} style={style}>
                <div className={s.media}><Media item={item} /><div className={s.rank}><span className={s.n}>{r.rank}</span></div></div>
                <div className={s.info}><Trend r={r} /><div><h3>{item.name}</h3><div className={s.kind}>{item.copy}</div><Dev d={item.dev} /></div><a className={s.go} href={item.href}>{go}</a></div>
              </div>
            ))}
          </div>
        </section>

        <div className={s.band}>
          <div>
            <div className={s.bh}><span>{"WHAT'S NEW　更新履歴"}</span></div>
            <ul className={s.news}>
              {news.map((n) => (
                <li key={n.text}><time dateTime={n.date}>{n.date.slice(5).replace("-", ".")}</time>{n.text}</li>
              ))}
            </ul>
          </div>
          <Gate total={data?.visitors ?? 0} />
        </div>
      </div>

      <section className={s.all}>
        <div className={s.wrap}>
          <div className={s.sh} id="games"><h2>GAMES</h2><span>ぜんぶで{gameList.length}本{"　"}よく遊ばれている順</span><a className={s.shMore} href="/bit">MarutiBitの棚へ</a></div>
          <div className={s.grid}>
            {gameList.map((g, i) => (
              <a key={g.id} className={s.mini} href={g.href} style={{ "--c": g.c } as CSSProperties}>
                <span className={s.no}>{i + 1}</span>
                <div className={s.im}><img src={g.img} alt="" loading="lazy" /></div>
                <b>{g.name}</b><small>{g.kind}{g.id === newestRelease ? <span className={s.new}>NEW</span> : null}</small><Dev d={g.dev} />
              </a>
            ))}
          </div>
          <div className={s.sh} id="tools"><h2>PHOTO TOOLS</h2><span>ぜんぶで{toolList.length}つ{"　"}よく使われている順</span></div>
          <div className={`${s.grid} ${s.tools}`}>
            {toolList.map((t, i) => (
              <a key={t.id} className={s.mini} href={t.href} style={{ "--c": t.c } as CSSProperties}>
                <span className={s.no}>{i + 1}</span>
                <div className={s.im}><img src={t.img} alt="" loading="lazy" /></div>
                <b>{t.name}</b><small>{t.kind}</small><Dev d={t.dev} />
              </a>
            ))}
          </div>
          <div className={s.sh}><h2>MORE APPS</h2><span>ほかのアプリ</span></div>
          <div className={s.apps}>
            {apps.map((a) => (
              <a key={a.name} className={s.app} href={a.href}><img src={a.img} alt="" loading="lazy" /><div><span>{a.label}</span><b>{a.name}</b><p>{a.copy}</p><Dev d={a.dev} /></div></a>
            ))}
          </div>
          <p className={s.sticker}><span>LINE STICKER</span><a href="https://store.line.me/stickershop/product/35520055/ja" target="_blank" rel="noreferrer">PromptTerm StickerをLINE STOREで見る</a></p>

          {notes.length > 0 && (
            <>
              <div className={s.sh} id="notes" style={{ marginTop: 50 }}><h2>LabNote</h2><span>作りながら考えたこと。まず読んでほしい{notes.length}本</span><a className={s.shMore} href="/blog">すべての記事</a></div>
              <ol className={s.picks}>
                {notes.map((post) => (
                  <li key={post.slug}>
                    <a className={s.pick} href={`/blog/${post.slug}`}>
                      <img src={`/og/blog/${post.slug}-square.png`} alt="" loading="lazy" />
                      <div>
                        <time dateTime={post.date}>{formatDate(post.date)}</time>
                        <h3>{post.title}</h3>
                        <p>{post.description}</p>
                      </div>
                    </a>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </section>

      <div className={s.wrap}>
        <section className={s.about} id="about" aria-labelledby="about-title">
          <p>ABOUT</p>
          <div>
            <h2 id="about-title">ゲームと写真の道具を、<br />AIと一緒に作っています。</h2>
            <p>Maruti Labは、コードを書けない一人の作り手が、AIと話しながらゲームと写真の道具を作って公開している個人ラボです。2026年の夏から、ブラウザで遊べるミニゲームのMarutiBit、200以上の書体から選んで写真に文字を入れるPICLEA、撮って出しのように仕上がる写真フィルターのFILMEAなどを作ってきました。</p>
            <p>ブラウザで動くものは、インストールも会員登録もいりません。写真の道具は、写真を端末の外へ送らずに動きます。公開したあとも、自分や家族が使ってみて引っかかったところを直し続けています。LabNoteには、作るときに考えたことや、作り直した理由、遊び方と使い方のコツを書いています。</p>
            <a href="/about">運営者情報を見る</a>
          </div>
        </section>
        <section className={s.support} id="coffee">
          <div><p>KEEP THE LAB OPEN</p><h2>気に入ったら、コーヒーを一杯。</h2></div>
          <a className={s.coffeeBtn} href="https://buymeacoffee.com/marutilab" target="_blank" rel="noreferrer">コーヒーをおごる</a>
        </section>
      </div>
      <PrAds kind="rakuten" />
      <div className={s.wrap}>
        <div className={s.links} id="link">
          <div className={s.bh}><span>LINK{"　"}当サイトはリンクフリーです。バナーはご自由にお持ち帰りください</span></div>
          <div className={s.banners}>
            {banners.map((b) => (
              <a key={b.src} href={b.href}><img src={b.src} alt={b.alt} width={88} height={31} loading="lazy" /></a>
            ))}
          </div>
          <p className={s.linkUrl}>リンク先 <code>https://marutilab.com/</code></p>
          <div className={s.foot2}><span>SINCE 2026{"　/　"}最終更新 {news[0].date.replaceAll("-", ".")}</span><span>© 2026 Maruti Lab</span></div>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
