"use client";

import { createContext, useContext, useEffect, type CSSProperties, type ReactNode } from "react";
import { useRetroLang, type RetroLang } from "../retro/retroLang";

// BOWLING's page in Japanese or English, on the RETRO pages' switch and its one memory
// (the game in the frame reads the same: public/bit/bowling/play/js/i18n.js). The server
// draws Japanese and the page turns on arrival, so there is one address for both.
const Lang = createContext<{ lang: RetroLang; choose: (lang: RetroLang) => void }>({ lang: "ja", choose: () => {} });

export const useBowlingLang = () => useContext(Lang);

export function BowlingMain({ className, style, children }: { className: string; style: CSSProperties; children: ReactNode }) {
  const [lang, choose] = useRetroLang();

  // The game has its own switch, in its settings: it writes the choice down, says so, and reloads.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data !== "ml-lang") return;
      const saved = localStorage.getItem("marutibit:retro-lang");
      if (saved === "ja" || saved === "en") choose(saved);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [choose]);

  return (
    <Lang.Provider value={{ lang, choose }}>
      <main className={className} style={style} lang={lang}>
        {children}
      </main>
    </Lang.Provider>
  );
}

/** One piece of the page in both languages. */
export function T({ ja, en }: { ja: ReactNode; en: ReactNode }) {
  return <>{useBowlingLang().lang === "en" ? en : ja}</>;
}

export function LangSwitch() {
  const { lang, choose } = useBowlingLang();
  const pick = (next: RetroLang) => {
    if (next === lang) return;
    choose(next);
    // the game takes its language as it loads; a game under way is kept and can be continued
    document.querySelector<HTMLIFrameElement>(".bwFrame")?.contentWindow?.location.reload();
  };
  return (
    <span className="bwLang" role="group" aria-label={lang === "en" ? "Language" : "言語"}>
      <button type="button" lang="ja" aria-label="日本語" aria-pressed={lang === "ja"} onClick={() => pick("ja")}>JP</button>
      <button type="button" lang="en" aria-label="English" aria-pressed={lang === "en"} onClick={() => pick("en")}>EN</button>
    </span>
  );
}
