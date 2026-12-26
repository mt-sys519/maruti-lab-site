"use client";

import { useSyncExternalStore } from "react";
import { useBowlingLang } from "./BowlingLang";

// One line of advertising under the lane: Kindle+'s year-end offer (Amazon Associates).
// Amazon wants a timed offer's words gone when it ends, so the line takes itself away.
// Japan only, so the English page goes without.
const ENDS = Date.parse("2027-01-05T00:00:00+09:00");
const LINK = "https://www.amazon.co.jp/kindle-dbs/hz/subscribe/ku/?tag=greenducks-22";

const still = () => () => {};

export function KindleLine() {
  const { lang } = useBowlingLang();
  // the server always draws it, so a page made before the end still matches; the browser then decides
  const on = useSyncExternalStore(still, () => Date.now() < ENDS, () => true);
  if (!on || lang === "en") return null;
  return (
    <aside className="bwAd" aria-label="広告">
      {/* eslint-disable-next-line react/jsx-no-target-blank -- no noreferrer: Amazon is to see where the click came from */}
      <a href={LINK} target="_blank" rel="nofollow sponsored noopener">
        <span className="bwAdMark">PR</span>
        <span className="bwAdText">
          <span>Kindle+（旧Kindle Unlimited）が</span><span>最初の3か月99円。</span><small>1月4日まで、対象の方のみ</small>
        </span>
      </a>
    </aside>
  );
}
