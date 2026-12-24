"use client";

import { useEffect } from "react";
import { sendUsage } from "@/lib/sendUsage";

// The top page's ranking counts one play per round: a match, a stage, a set of questions,
// a drink. The games that have rounds call sendUsage themselves where one begins, so a
// rematch counts again. The two below are for the ones that cannot.

// A toy with no beginning or end (PAKU, LILT ORB, AVENUE, MAGNET BOARD): one play per
// page view, at the first touch, click or key - opening the page alone does not count.
export function PlayCounter({ item }: { item: string }) {
  useEffect(() => {
    const events = ["pointerdown", "keydown"] as const;
    const stop = () => events.forEach((e) => window.removeEventListener(e, once, true));
    const once = () => {
      stop();
      sendUsage(item);
    };
    events.forEach((e) => window.addEventListener(e, once, { capture: true, passive: true }));
    return stop;
  }, [item]);
  return null;
}

// A game that runs in an iframe (AIR HOCKEY, BILLIARDS, BOWLING): its play page posts "ml-play"
// each time a match begins.
export function FramePlayCounter({ item }: { item: string }) {
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === location.origin && e.data === "ml-play") sendUsage(item);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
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
