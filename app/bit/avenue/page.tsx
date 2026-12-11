import { PlayCounter } from "../PlayCounter";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { BitCartridgeNav } from "../BitCartridgeNav";
import { BitFooter } from "../BitFooter";
import { BitHeader } from "../BitHeader";
import { BitHowToPlay } from "../BitHowToPlay";
import { BitSeriesNav } from "../BitSeriesNav";
import { RainChimeGame } from "../RainChimeGame";
import { WorkNotes } from "../../blog/NoteWork";
import { PrAds } from "../../PrAds";
import { AvenueGuide } from "../AvenueGuide";

const title = "雨音とチャイムのヒーリングアンビエント｜AVENUE";
const description = "雨音とウインドチャイムで癒やされるヒーリングアンビエント。1996年のニューヨークの部屋で、雨とSteel Tongue Drumを眺めて聴くピクセルアート。";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/bit/avenue" },
  openGraph: {
    title,
    description,
    url: "/bit/avenue",
    images: [
      { url: "/og/bit/avenue.png", width: 1200, height: 630, alt: "MarutiBit AVENUE" },
      { url: "/og/bit/avenue-square.png", width: 630, height: 630, alt: "MarutiBit AVENUE" },
    ],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/og/bit/avenue.png"] },
};

export default function AvenuePage() {
  return (
    <main className="bitPage" style={{ "--pkg-color": "#7B8CDE" } as CSSProperties}>
      <PlayCounter item="avenue" />
      <BitHeader current="AVENUE" />
      <BitSeriesNav active="avenue" />
      <section className="bitIntro bitRainChimeIntro">
        <p className="bitSerial">MB / GAME 007<span className="bitDevices">スマホ・PC</span></p>
        <h1>
          <svg className="bitAvenueLogo" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M7 5.5 H17" />
            <path d="M9 5.5 V16" />
            <path d="M12 5.5 V19" />
            <path d="M15 5.5 V14.5" />
            <circle className="bitAvenueLogoDot" cx="12" cy="21.3" r="1" />
          </svg>
          <span>AVENUE</span>
        </h1>
        <p><strong>眺めるアンビエント。</strong><br /><span className="bitIntroSub">雨、ウインドチャイム、タングドラムがつくる部屋の時間。</span></p>
      </section>
      <div className="bitGameShell">
        <RainChimeGame />
      </div>
      <BitHowToPlay
        aboutLead={<>雨とウインドチャイムを<strong>眺めて聴く</strong>アンビエント。</>}
        aboutSub="1996年、ニューヨークの部屋がテーマ。"
        playLead={<>操作は<strong>ありません</strong>。眺めるだけ。</>}
        playSub="SOUND / BGのオン・オフだけ切り替えられます。"
        rulesLead={<>音は<strong>毎回変化</strong>する生成アンビエント。</>}
        rulesSub="決まったループはありません。"
      />
      <AvenueGuide />
      <PrAds kind="a8" />

      <BitCartridgeNav current="avenue" />
      <WorkNotes href="/bit/avenue" />
      <BitFooter label="MARUTIBIT / GAME 007" />
    </main>
  );
}
