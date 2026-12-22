"use client";

import { useEffect, useState } from "react";

/* What shows when a page could not be drawn at all. Nearly always that is a
 * page opened in the minute a new version was going up, and FreshLoad's reload
 * is already on its way, so it says so first and offers the button only when
 * that has not helped. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const [waiting, setWaiting] = useState(true);

  useEffect(() => {
    console.error(error);
    const again = (window as { __marutiAgain?: () => boolean }).__marutiAgain;
    const trying = again?.() ?? false;
    const later = setTimeout(() => setWaiting(false), trying ? 9000 : 0);
    return () => clearTimeout(later);
  }, [error]);

  return (
    <html lang="ja">
      <body style={{ margin: 0, background: "#f6f1e7", color: "#1d1b18", fontFamily: '"Yu Gothic UI","Hiragino Sans","Noto Sans JP",system-ui,sans-serif' }}>
        <main style={{ minHeight: "100dvh", display: "grid", placeContent: "center", justifyItems: "center", gap: 20, padding: 24, textAlign: "center", boxSizing: "border-box" }}>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>{waiting ? "ページを読み直しています" : "ページを開けませんでした"}</h1>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.8, visibility: waiting ? "hidden" : "visible" }}>少し待ってから、もう一度開いてみてください。</p>
          <div style={{ display: "flex", gap: 12, visibility: waiting ? "hidden" : "visible" }}>
            <button type="button" onClick={() => location.reload()} style={{ minHeight: 48, padding: "0 24px", border: 0, borderRadius: 8, background: "#c83a2b", color: "#fff", font: "inherit", fontWeight: 700, cursor: "pointer" }}>もう一度開く</button>
            {/* A full load on purpose: the scripts that would do it the light way are what is missing. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ minHeight: 48, padding: "0 20px", display: "grid", placeItems: "center", border: "1px solid #cfc6b4", borderRadius: 8, color: "inherit", textDecoration: "none" }}>トップへ</a>
          </div>
        </main>
      </body>
    </html>
  );
}
