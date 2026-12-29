"use client";

import Link from "next/link";
import { useBowlingLang } from "./BowlingLang";

// One line of advertising under the lane: Rakuten Mobile (A8.net). Links, pictures, words and the
// 1×1 images that count views are as A8 issues them; A8 does not allow a banner to be shown at
// another size, so wide pages get the 750×96 one and narrow pages the 120×60 one beside A8's text.
// Pictures are lazy: the set that is not on show is never fetched, so it is not counted either.
// In full screen the page is hidden, and the game shows the small set itself (public/bit/bowling/play).
// Japan only, so the English page goes without.
const A8 = "4BELTJ+9DKWMY+5W58+";
const img = (n: number, material: string) =>
  `https://www${n}.a8.net/svt/bgt?aid=261021943567&wid=006&eno=01&mid=s00000027494001${material}000&mc=1`;
const link = (id: string) => ({
  href: `https://px.a8.net/svt/ejp?a8mat=${A8}${id}`,
  target: "_blank",
  rel: "nofollow sponsored noopener",
});

/* eslint-disable @next/next/no-img-element -- served and counted by A8 */
function Dot({ n, id }: { n: number; id: string }) {
  return <img className="bwAdDot" src={`https://www${n}.a8.net/0.gif?a8mat=${A8}${id}`} width={1} height={1} alt="" loading="lazy" />;
}

export function AdLine() {
  const { lang } = useBowlingLang();
  if (lang === "en") return null;
  return (
    <aside className="bwAd" aria-label="広告">
      <div className="bwAdWide">
        <a {...link("60OXD")}>
          <img src={img(23, "011")} width={750} height={96} alt="楽天モバイル" loading="lazy" />
        </a>
        <Dot n={10} id="60OXD" />
      </div>
      <div className="bwAdSmall">
        <a className="bwAdPic" {...link("601S1")}>
          <img src={img(22, "008")} width={120} height={60} alt="楽天モバイル" loading="lazy" />
        </a>
        <a className="bwAdText" {...link("5YJRM")}>
          データ無制限・国内通話無料・楽天ポイントでお得に使える【楽天モバイル】
        </a>
        <Dot n={12} id="601S1" />
        <Dot n={13} id="5YJRM" />
      </div>
      <div className="bwAdFoot">
        <span>広告</span>
        <Link href="/contact">ここに広告を出す</Link>
      </div>
    </aside>
  );
}
