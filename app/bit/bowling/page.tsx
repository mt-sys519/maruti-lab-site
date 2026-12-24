import { FramePlayCounter } from "../PlayCounter";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { BitCartridgeNav } from "../BitCartridgeNav";
import { BitFooter } from "../BitFooter";
import { BitHeader } from "../BitHeader";
import { BitHowToPlay } from "../BitHowToPlay";
import { BitSeriesNav } from "../BitSeriesNav";
import { BowlingGame } from "../BowlingGame";
import { BowlingGuide } from "../BowlingGuide";
import "../bowling.css";
import { WorkNotes } from "../../blog/NoteWork";
import { PrAds } from "../../PrAds";
import { CoffeeMark } from "../../icons";

const title = "ボウリングのブラウザゲーム｜BOWLING";
const description =
  "指でなぞって投げる、リアル志向の3Dボウリング。カーブもかけられます。シングル、大会、100ピン、ナイトモードのほか、リンクを送って友だちとオンライン対戦もできます。無料、登録不要。";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/bit/bowling" },
  openGraph: {
    title,
    description,
    url: "/bit/bowling",
    images: [
      { url: "/og/bit/bowling.png", width: 1200, height: 630, alt: "MarutiBit BOWLING" },
      { url: "/og/bit/bowling-square.png", width: 630, height: 630, alt: "MarutiBit BOWLING" },
    ],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/og/bit/bowling.png"] },
};

export default function BowlingPage() {
  return (
    <main className="bitPage bitPageDark bitPageBowling" style={{ "--pkg-color": "#7B8CDE" } as CSSProperties}>
      <FramePlayCounter item="bowling" />
      <BitHeader current="BOWLING" />
      <BitSeriesNav active="bowling" />
      <section className="bitIntro">
        <p className="bitSerial">MB / GAME 013<span className="bitDevices">スマホ・PC</span></p>
        <h1>
          {/* the ball from the game's own title */}
          <svg className="bwLogo" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <defs>
              <radialGradient id="bw-ball" cx=".34" cy=".28" r=".85">
                <stop offset="0" stopColor="#cfe6ff" />
                <stop offset=".16" stopColor="#6f9cf0" />
                <stop offset=".6" stopColor="#2a48b4" />
                <stop offset="1" stopColor="#16225e" />
              </radialGradient>
            </defs>
            <circle cx="12" cy="12" r="10.500" fill="url(#bw-ball)" />
            <g fill="#070b22">
              <circle cx="12.500" cy="6.500" r="1.500" />
              <circle cx="16.600" cy="7.900" r="1.500" />
              <circle cx="14" cy="11.400" r="1.800" />
            </g>
          </svg>
          <span>BOWLING</span>
        </h1>
        <p>
          <strong>リアル志向のボウリング。</strong>
          <br />
          <span className="bitIntroSub">指でなぞって投げて、カーブもかけられます。</span>
        </p>
      </section>

      <BowlingGame />

      <BitHowToPlay
        aboutLead={<><strong>本物のレーンのボウリング</strong>を、ブラウザで。</>}
        aboutSub="オイルの上をすべって奥で曲がる球の動きと、ピンの倒れ方を、本物のボウリングに近づけました。当たり方に運は入れていません。"
        playLead={<>指（マウス）で<strong>なぞって投げる</strong>。</>}
        playSub="球を下へ引くと、投げる人が歩き出します。ラインに着くころに、前へなぞって指を離します。まっすぐなぞればまっすぐ、ふくらませてなぞれば曲がる球になり、速くなぞるほど球も速くなります。"
        rulesLead={<>10フレームで、<strong>満点は300点</strong>。</>}
        rulesSub="1フレームに2投。1投目で全部倒せばストライク、2投目で残りを倒せばスペアです。ストライクには次の2投、スペアには次の1投の本数が足されるので、続けて取るほど点が伸びます。"
        chips={[
          "シングル：10級からマスターまで、12段の合格点",
          "大会：4人の相手と、1対1の勝ち抜き",
          "チャレンジ：スプリット10問 / 連続ストライク",
          "100ピン：ピンが100本のレーンで1ゲーム",
          "ナイトモード：暗い場内で球とピンが光る",
          "やさしい / ふつう / プロ",
          "右投げ / 左投げ",
          "オンライン対戦：リンクを送って友だちと1対1",
          "シェア：投げた一投をリンクで送る",
        ]}
      />

      <BowlingGuide />
      <PrAds kind="a8" />

      <BitCartridgeNav current="bowling" />
      <WorkNotes href="/bit/bowling" />
      <p className="bwCoffee">
        <a href="https://buymeacoffee.com/marutilab" target="_blank" rel="noreferrer"><CoffeeMark />Buy Me a Coffee</a>
      </p>
      <BitFooter label="MARUTIBIT / GAME 013" />
    </main>
  );
}
