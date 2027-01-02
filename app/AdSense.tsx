"use client";

import { useEffect } from "react";

// Google AdSense's Auto ads: Google picks the places, and the AdSense settings say which kinds are
// on. On the articles and the games' pages, opened in a browser or from their icon on the home
// screen alike: it is the same web page either way. Not on NEON BREAK, whose cast would not suit
// every advertiser, nor on the tools and the home page.
const SRC = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4193413238740568";

export function AutoAds() {
  useEffect(() => {
    if (document.querySelector(`script[src="${SRC}"]`)) return;
    document.head.append(Object.assign(document.createElement("script"), { src: SRC, async: true, crossOrigin: "anonymous" }));
  }, []);
  return null;
}
