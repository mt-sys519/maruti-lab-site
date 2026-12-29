"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { T } from "./BowlingLang";

// One line on phones and tablets: put BOWLING's icon on the home screen. Where the browser can do
// it from the page (Chrome on Android) a tap asks right away; elsewhere the tap says how. Opened
// from that icon, the line is gone. There is no service worker, so a new version is never held back.
type Offer = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type Phone = "ios" | "other" | null;

const still = () => () => {};
function phone(): Phone {
  if (matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone) return null;
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
  return /Android|Mobi/i.test(navigator.userAgent) ? "other" : null;
}

export function HomeIcon() {
  const kind = useSyncExternalStore<Phone>(still, phone, () => null);
  const offer = useRef<Offer | null>(null);
  const [how, setHow] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    // The game, in its frame, shows its own "make it an app" button while this is here (page/js/main.js)
    const page = window as Window & { bowlApp?: () => void };
    const onOffer = (e: Event) => {
      e.preventDefault();
      offer.current = e as Offer;
      page.bowlApp = () => { offer.current?.prompt().catch(() => {}); offer.current = null; delete page.bowlApp; };
    };
    const onDone = () => { delete page.bowlApp; setDone(true); };
    window.addEventListener("beforeinstallprompt", onOffer);
    window.addEventListener("appinstalled", onDone);
    return () => {
      delete page.bowlApp;
      window.removeEventListener("beforeinstallprompt", onOffer);
      window.removeEventListener("appinstalled", onDone);
    };
  }, []);

  if (!kind || done) return null;
  const tap = async () => {
    const o = offer.current;
    if (!o) return setHow((v) => !v);
    offer.current = null; // an offer can be used once
    delete (window as Window & { bowlApp?: () => void }).bowlApp;
    await o.prompt().catch(() => setHow(true));
  };
  return (
    <div className="bwHome">
      <button type="button" onClick={tap} aria-expanded={how}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the icon itself, already small */}
        <img src="/bit/bowling/icon-192.png" alt="" width={40} height={40} loading="lazy" />
        <span><b><T ja="ホーム画面に置く" en="Add to Home Screen" /></b><small><T ja="次からアイコンで開けます" en="Open it from an icon next time" /></small></span>
      </button>
      {how && (kind === "ios" ? (
        <p>
          <T
            ja={<>右下の「…」から「共有」を押して、<b>「ホーム画面に追加」</b>を選びます。画面に共有ボタン（□に↑）がある時は、そこからです。見当たらない時は「その他」の中を見るか、Safariで開き直してください。アプリの方で遊ぶと、しばらく遊ばなくても記録が消えません。記録は最初からになります。</>}
            en={<>Tap … at the bottom right, then Share, and choose <b>Add to Home Screen</b>. If you see a Share button (a box with an arrow), start there. If it is not listed, look under More, or open this page in Safari. Played from the app, your records stay even after a long break. They start fresh there.</>}
          />
        </p>
      ) : (
        <p>
          <T
            ja={<>ブラウザのメニュー（︙）から<b>「ホーム画面に追加」</b>か「インストール」を選びます。出てこない時は、Chromeで開き直してください。</>}
            en={<>Choose <b>Add to Home screen</b> or Install in the browser&apos;s menu (⋮). If it is not there, open this page in Chrome.</>}
          />
        </p>
      ))}
    </div>
  );
}
