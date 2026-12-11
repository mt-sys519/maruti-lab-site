import { PlayCounter } from "../PlayCounter";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { SequenceGame } from "../SequenceGame";
import { BitCartridgeNav } from "../BitCartridgeNav";
import { BitFooter } from "../BitFooter";
import { BitHeader } from "../BitHeader";
import { BitHowToPlay } from "../BitHowToPlay";
import { SequenceGuide } from "../SequenceGuide";
import { BitSeriesNav } from "../BitSeriesNav";
import { WorkNotes } from "../../blog/NoteWork";
import { PrAds } from "../../PrAds";

export const metadata: Metadata = {
  title: { absolute: "数列の規則を当てるパズル｜SEQUENCE" },
  description: "数の並びに隠れた規則を見抜く数列パズル。全5問、初級・中級・上級の3段階。",
  alternates: { canonical: "/bit/sequence" },
  openGraph: {
    title: "数列の規則を当てるパズル｜SEQUENCE", description: "数の並びに隠れた規則を見抜く順番推理ゲーム。全5問の数列パズル。", url: "/bit/sequence",
    images: [
      { url: "/og/bit/sequence.png", width: 1200, height: 630, alt: "MarutiBit SEQUENCE" },
      { url: "/og/bit/sequence-square.png", width: 630, height: 630, alt: "MarutiBit SEQUENCE" },
    ],
  },
  twitter: { card: "summary_large_image", title: "数列の規則を当てるパズル｜SEQUENCE", description: "数の並びに隠れた規則を見抜く順番推理ゲーム。全5問の数列パズル。", images: ["/og/bit/sequence.png"] },
};

export default function SequencePage() {
  return (
    <main className="bitPage" style={{ "--pkg-color": "#7B8CDE" } as CSSProperties}>
      <PlayCounter item="sequence" />
      <BitHeader current="SEQUENCE" />
      <BitSeriesNav active="sequence" />
      <section className="bitIntro bitSequenceIntro">
        <p className="bitSerial">MB / GAME 003<span className="bitDevices">スマホ・PC</span></p>
        <h1>
          <svg className="bitSequenceLogo" viewBox="0 0 72 64" aria-hidden="true" focusable="false">
            <path d="M17 42.6 32 33.4M40 28.6 55 19.4M9 56h12" />
            <circle cx="13" cy="45" r="4" /><circle cx="36" cy="31" r="4" /><circle cx="59" cy="17" r="4" />
          </svg>
          <span>SEQUENCE</span>
        </h1>
        <p><strong>順番推理ゲーム。</strong><br /><span className="bitIntroSub">数の並びに隠れた規則を見つけて「？」を求める、全5問のミニゲーム。</span></p>
      </section>
      <SequenceGame />
      <BitHowToPlay
        aboutLead={<>数の並びに隠れた<strong>規則</strong>を見抜くパズル。</>}
        aboutSub="全5問の数列パズル。"
        playLead={<>数値キーパッドで<strong>「？」の数</strong>を入力し決定。</>}
        playSub="等間隔や交互の規則を読み取ります。"
        rulesLead={<><strong>正解数×回答速度</strong>でスコアが決まる。</>}
        rulesSub="時間制限なし。答えはすべて正の整数。"
        chips={["初級：等間隔", "中級：交互", "上級：2系列"]}
      />
      <SequenceGuide />
      <PrAds kind="a8" />

      <BitCartridgeNav current="sequence" />
      <WorkNotes href="/bit/sequence" />
      <BitFooter label="MARUTIBIT / GAME 003" />
    </main>
  );
}
