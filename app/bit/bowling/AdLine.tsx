"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useBowlingLang } from "./BowlingLang";

// One line of advertising under the lane, from A8.net: Audible, or Rakuten Mobile when the page was
// opened from its icon on the home screen, as Audible's rules keep its links out of apps that can be
// installed. bowling.css picks the set; its lazy banner is the only one fetched. The 1×1 images are
// put in once the set is known, as browsers fetch images that small even when hidden, and a set that
// is not on show must not be counted.
// Links, pictures, words and the 1×1 images that count views are as A8 issues them; A8 does not allow
// a banner to be shown at another size or its text to be reworded. AudibleNote, at the foot of the
// page, is what its rules ask for word for word (article 10, and 6 of the trademark guidelines).
// In full screen the page is hidden, and the game shows Rakuten Mobile itself (public/bit/bowling/play).
// Japan only, so the English page goes without.
type Ad = { a8: string; name: string; text: string; img: string; pic: [string, number]; words: [string, number] };
const audible: Ad = {
  a8: "4BE68L+929O56+5TB0+",
  name: "Audible",
  text: "Audibleプレミアムプラン 30日間無料体験",
  img: "https://www20.a8.net/svt/bgt?aid=261001749548&wid=006&eno=01&mid=s00000027126001007000&mc=1",
  pic: ["5ZU29", 11],
  words: ["5Z6WY", 16],
};
const rakuten: Ad = {
  a8: "4BELTJ+9DKWMY+5W58+",
  name: "楽天モバイル",
  text: "データ無制限・国内通話無料・楽天ポイントでお得に使える【楽天モバイル】",
  img: "https://www22.a8.net/svt/bgt?aid=261021943567&wid=006&eno=01&mid=s00000027494001008000&mc=1",
  pic: ["601S1", 12],
  words: ["5YJRM", 13],
};

/* eslint-disable @next/next/no-img-element -- served and counted by A8 */
function Row({ ad, className, on }: { ad: Ad; className: string; on: boolean }) {
  const link = (id: string) => ({
    href: `https://px.a8.net/svt/ejp?a8mat=${ad.a8}${id}`,
    target: "_blank",
    rel: "nofollow sponsored noopener",
  });
  return (
    <div className={`bwAdRow ${className}`}>
      <a className="bwAdPic" {...link(ad.pic[0])}>
        <img src={ad.img} width={120} height={60} alt={ad.name} loading="lazy" />
      </a>
      <a className="bwAdText" {...link(ad.words[0])}>{ad.text}</a>
      {on && [ad.pic, ad.words].map(([id, n]) => (
        <img key={id} className="bwAdDot" src={`https://www${n}.a8.net/0.gif?a8mat=${ad.a8}${id}`} width={1} height={1} alt="" />
      ))}
    </div>
  );
}

// how the page was opened, read once: full screen reports another display mode
let mode: "web" | "app" | undefined;
const opened = () => (mode ??= window.matchMedia("(display-mode: standalone)").matches ? "app" : "web");
const never = () => () => {};

export function AdLine() {
  const { lang } = useBowlingLang();
  const set = useSyncExternalStore(never, opened, () => null);
  if (lang === "en") return null;
  return (
    <aside className="bwAd" aria-label="広告">
      <Row ad={audible} className="bwAdWeb" on={set === "web"} />
      <Row ad={rakuten} className="bwAdApp" on={set === "app"} />
      <div className="bwAdFoot">
        <span>広告</span>
        <Link href="/contact">ここに広告を出す</Link>
      </div>
    </aside>
  );
}

export function AudibleNote() {
  return <p className="bwAdNote bwAdWeb">私は Audible アフィリエイト・プログラムの参加者として、適格な販売から収益を得ています。Audible 及び Audible のロゴは、Audible, Inc.又はその関連会社の商標です。</p>;
}
