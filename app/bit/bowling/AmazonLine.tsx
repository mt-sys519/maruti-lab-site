"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useBowlingLang } from "./BowlingLang";

// One line of advertising under the lane: Amazon's best-selling board games (Amazon Associates).
// The words about the holidays take themselves away when the holidays end; the link stays.
// Japan only, so the English page goes without.
const HOLIDAYS_END = Date.parse("2027-01-05T00:00:00+09:00");
const LINK = "https://www.amazon.co.jp/gp/bestsellers/toys/2189603051?tag=greenducks-22";

const still = () => () => {};

export function AmazonLine() {
  const { lang } = useBowlingLang();
  // the server always writes the holiday words, so a page made before the end still matches; the browser then decides
  const holidays = useSyncExternalStore(still, () => Date.now() < HOLIDAYS_END, () => true);
  if (lang === "en") return null;
  return (
    <aside className="bwAd" aria-label="広告">
      {/* eslint-disable-next-line react/jsx-no-target-blank -- no noreferrer: Amazon is to see where the click came from */}
      <a href={LINK} target="_blank" rel="nofollow sponsored noopener">
        <span className="bwAdMark">PR</span>
        <span className="bwAdText">
          {holidays && <span>年末年始に集まる人へ。</span>}<span>ボードゲームの売れ筋ランキング</span><small>Amazonで見る</small>
        </span>
      </a>
      {/* the same line is open to advertisers; until one comes, Amazon's stays */}
      <Link className="bwAdAsk" href="/contact">ここに広告を出す</Link>
    </aside>
  );
}
