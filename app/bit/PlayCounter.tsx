"use client";

import { useEffect } from "react";
import { sendUsage } from "@/lib/sendUsage";

// One play for the top page's ranking, counted at the player's first touch, click or
// key on the page - opening the page alone does not count. Once per page view.
// A game played in an iframe (AIR HOCKEY, BILLIARDS) keeps its touches to itself, so
// its play page posts "ml-play" at the first one and that counts the same way.
export function PlayCounter({ item }: { item: string }) {
  useEffect(() => {
    const events = ["pointerdown", "keydown"] as const;
    const stop = () => {
      events.forEach((e) => window.removeEventListener(e, once, true));
      window.removeEventListener("message", onMessage);
    };
    const once = () => {
      stop();
      sendUsage(item);
    };
    const onMessage = (e: MessageEvent) => {
      if (e.origin === location.origin && e.data === "ml-play") once();
    };
    events.forEach((e) => window.addEventListener(e, once, { capture: true, passive: true }));
    window.addEventListener("message", onMessage);
    return stop;
  }, [item]);
  return null;
}

// For a game that is played on another page (AOGANE's /aogane/play is its own build):
// one play each time a link into it is followed.
export function PlayLinkCounter({ item, selector }: { item: string; selector: string }) {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.(selector)) sendUsage(item);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [item, selector]);
  return null;
}
