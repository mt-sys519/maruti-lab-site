"use client";

import { useEffect, useRef, useState } from "react";
import { ShareButton } from "./shared/ShareButton";
import { XShareButton } from "./shared/XShareButton";
import { useBowlingLang } from "./bowling/BowlingLang";

declare global {
  // iOS Safari only gained unprefixed element.requestFullscreen() in 16.4; the
  // webkit-prefixed pair is still needed as a fallback for older versions.
  interface Document {
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => Promise<void>;
  }
  interface HTMLElement {
    webkitRequestFullscreen?: () => Promise<void>;
  }
}

// The lane is its own static page (public/bit/bowling/play), copied in from the
// prototype as BOWLING' was: three.js, its own physics, its recordings. It owns
// the whole of its window, so it sits in an iframe rather than being remounted into
// React. A shared throw is this page's address with ?s= (the frame looks at its
// parent's address, and makes its links from it), and an invitation to an online game is
// the same with ?room=. web-share and clipboard-write are
// for the frame's own share sheet.
const PLAY_URL = "/bit/bowling/play/index.html";

export function BowlingGame() {
  const en = useBowlingLang().lang === "en";
  const pitch = en ? "Realistic 3D bowling. Swipe to throw, and hook the ball if you like." : "リアル志向のボウリング。指でなぞって投げて、カーブもかけられます。";
  // links sent in English say so, and the card under them is in English (worker/index.ts)
  const link = `https://marutilab.com/bit/bowling${en ? "?l=en" : ""}`;
  const stageRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pseudoFullscreen, setPseudoFullscreen] = useState(false);
  const fullscreenActive = isFullscreen || pseudoFullscreen;
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [gameHasExit, setGameHasExit] = useState(false);

  useEffect(() => {
    function handleFullscreenChange() {
      const current = document.fullscreenElement ?? document.webkitFullscreenElement ?? null;
      setIsFullscreen(current === stageRef.current);
      if (current) setPseudoFullscreen(false);
    }
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
    };
  }, []);

  // On a phone the page's title leaves the bottom of the lane below the first screen,
  // and a drag on the lane throws rather than scrolls. So the page moves the least it
  // must to show the whole lane when a game begins ("ml-stage", from the play page) and
  // when someone arrives with a shared throw or an invitation, whose button is at the lane's foot.
  useEffect(() => {
    const show = (behavior: ScrollBehavior) => stageRef.current?.scrollIntoView({ block: "nearest", behavior });
    const onMessage = (e: MessageEvent) => {
      if (e.origin === location.origin && e.data === "ml-stage") show("smooth");
    };
    window.addEventListener("message", onMessage);
    const query = new URLSearchParams(location.search);
    if (query.has("s") || query.has("room")) show("auto");
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // The way out of full screen is drawn by the game, where its own menu button goes,
  // rather than floating over the lane. The game says "ml-full-hi" when it is up and
  // "ml-full-ok" once it is showing the button; until then the page keeps its own.
  useEffect(() => {
    const say = () => frameRef.current?.contentWindow?.postMessage(fullscreenActive ? "ml-full-on" : "ml-full-off", location.origin);
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin) return;
      if (e.data === "ml-full-hi") say();
      if (e.data === "ml-full-ok") setGameHasExit(true);
      if (e.data === "ml-full-exit") {
        setPseudoFullscreen(false);
        if (document.fullscreenElement) void document.exitFullscreen();
        else if (document.webkitFullscreenElement) document.webkitExitFullscreen?.();
      }
    };
    window.addEventListener("message", onMessage);
    say();
    return () => window.removeEventListener("message", onMessage);
  }, [fullscreenActive]);

  // The pseudo fullscreen pins the stage over the page, so the page under it
  // must not scroll away beneath a finger swinging the ball.
  useEffect(() => {
    if (!pseudoFullscreen) return;
    const html = document.documentElement;
    const previous = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = previous;
    };
  }, [pseudoFullscreen]);

  // Same as PAKU: where the native request is missing or refused (iPhone
  // Safari), fall back to a CSS-only fullscreen rather than a dead button.
  // Some browsers neither grant nor refuse - the promise just sits there - so
  // a request that has not taken hold shortly after is treated as refused.
  function toggleFullscreen() {
    if (pseudoFullscreen) {
      setPseudoFullscreen(false);
      return;
    }
    const stage = stageRef.current;
    if (!stage) return;
    const current = document.fullscreenElement ?? document.webkitFullscreenElement ?? null;
    if (current) {
      if (document.exitFullscreen) void document.exitFullscreen();
      else document.webkitExitFullscreen?.();
      return;
    }
    const request = stage.requestFullscreen?.bind(stage) ?? stage.webkitRequestFullscreen?.bind(stage);
    if (!request) {
      setPseudoFullscreen(true);
      return;
    }
    request().catch(() => setPseudoFullscreen(true));
    window.setTimeout(() => {
      if (!(document.fullscreenElement ?? document.webkitFullscreenElement)) setPseudoFullscreen(true);
    }, 400);
  }

  return (
    <section className="bwPanel" aria-label="BOWLING">
      <div ref={stageRef} className={`bwStage ${pseudoFullscreen ? "isPseudoFullscreen" : ""}`}>
        <iframe ref={frameRef} className="bwFrame" src={PLAY_URL} title="BOWLING" allow="fullscreen; autoplay; web-share; clipboard-write" />
        {fullscreenActive && !gameHasExit && (
          // Fullscreen shows only the stage's own subtree, so the button below
          // it disappears; this one stays inside, for as long as the game has none of its own.
          <button className="bwExitFullscreen" type="button" onClick={toggleFullscreen} aria-label={en ? "Exit full screen" : "全画面表示を終了"}>
            <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
              <path d="M7 2v5H2M13 2v5h5M7 18v-5H2M13 18v-5h5" />
            </svg>
          </button>
        )}
      </div>
      <div className="bwBar">
        {/* The page's share, as the older games have it: left of the full
            screen button, in the same round outline (2026-11-18). */}
        <div className="bwShare">
          <ShareButton title={en ? "MarutiBit BOWLING" : "MarutiBit「BOWLING」"} text={pitch} url={link} copiedText={en ? "Copied" : undefined} />
          <XShareButton variant="compact" text={`${en ? "MarutiBit BOWLING" : "MarutiBit「BOWLING」"}\n${pitch}`} url={link} />
        </div>
        <button className="bwFullscreen" type="button" aria-pressed={fullscreenActive} onClick={toggleFullscreen}>
          <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <path d="M2 7V2h5M18 7V2h-5M2 13v5h5M18 13v5h-5" />
          </svg>
          {en ? "Full screen" : "全画面"}
        </button>
      </div>
    </section>
  );
}
