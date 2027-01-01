import { FramePlayCounter } from "../PlayCounter";
import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import { BitCartridgeNav } from "../BitCartridgeNav";
import { BitFooter } from "../BitFooter";
import { BitHeader } from "../BitHeader";
import { BitHowToPlay } from "../BitHowToPlay";
import { BitSeriesNav } from "../BitSeriesNav";
import { BowlingGame } from "../BowlingGame";
import { BowlingGuide } from "../BowlingGuide";
import { BowlingMain, LangSwitch, T } from "./BowlingLang";
import { HomeIcon } from "./HomeIcon";
import { AdLine, AudibleNote } from "./AdLine";
import "../bowling.css";
import { WorkNotes } from "../../blog/NoteWork";
import { PrAds } from "../../PrAds";

const title = "ボウリングのブラウザゲーム｜BOWLING";
const description =
  "指でなぞって投げる、リアル志向の3Dボウリング。カーブもかけられます。ボウリング検定、大会、100ピン、ナイトモードのほか、リンクを送って友だちとオンライン対戦もできます。無料、登録不要。";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/bit/bowling" },
  // the game as an icon on the home screen; it opens this page, not the bare game
  manifest: "/bit/bowling/manifest.webmanifest",
  icons: { apple: [{ url: "/bit/bowling/apple-touch-icon.png", sizes: "180x180", type: "image/png" }] },
  appleWebApp: { capable: true, title: "BOWLING", statusBarStyle: "black" },
  openGraph: {
    title,
    description,
    url: "/bit/bowling",
    images: [
      { url: "/og/bit/bowling-v2.png", width: 1200, height: 630, alt: "MarutiBit BOWLING" },
      { url: "/og/bit/bowling-square.png", width: 630, height: 630, alt: "MarutiBit BOWLING" },
    ],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/og/bit/bowling-v2.png"] },
};

export const viewport: Viewport = { themeColor: "#05080e" };

export default function BowlingPage() {
  return (
    <BowlingMain className="bitPage bitPageDark bitPageBowling" style={{ "--pkg-color": "#7B8CDE" } as CSSProperties}>
      <FramePlayCounter item="bowling" />
      <BitHeader current="BOWLING" support={<T ja="MarutiBitを支援" en="Support MarutiBit" />} />
      <BitSeriesNav active="bowling" />
      <section className="bitIntro">
        <p className="bitSerial">MB / GAME 013<span className="bitDevices"><T ja="スマホ・PC" en="Phone / PC" /></span><LangSwitch /></p>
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
          <strong><T ja="リアル志向のボウリング。" en="Realistic 3D bowling." /></strong>
          <br />
          <span className="bitIntroSub"><T ja="指でなぞって投げて、カーブもかけられます。" en="Swipe to throw, and hook the ball if you like." /></span>
        </p>
      </section>

      <BowlingGame />
      <AdLine />
      <HomeIcon />

      <BitHowToPlay
        heading={<T ja="遊び方" en="How to play" />}
        aboutLead={<T ja={<><strong>本物のレーンのボウリング</strong>を、ブラウザで。</>} en={<><strong>Bowling like on a real lane</strong>, in your browser.</>} />}
        aboutSub={<T ja="オイルの上をすべって奥で曲がる球の動きと、ピンの倒れ方を、本物のボウリングに近づけました。当たり方に運は入れていません。" en="The ball skids on the oil and hooks at the end, and the pins fall much as they do on a real lane. Luck plays no part in how they are hit." />}
        playLead={<T ja={<>指（マウス）で<strong>なぞって投げる</strong>。</>} en={<><strong>Swipe to throw</strong>, with a finger or the mouse.</>} />}
        playSub={<T ja="球を下へ引くと、投げる人が歩き出します。ラインに着くころに、前へなぞって指を離します。まっすぐなぞればまっすぐ、ふくらませてなぞれば曲がる球になり、速くなぞるほど球も速くなります。" en="Pull the ball down and the bowler starts to walk. As they reach the line, swipe forward and let go. A straight swipe rolls straight, a curved one hooks, and a faster swipe makes a faster ball." />}
        rulesLead={<T ja={<>10フレームで、<strong>満点は300点</strong>。</>} en={<>10 frames, and <strong>300 is a perfect game</strong>.</>} />}
        rulesSub={<T ja="1フレームに2投。1投目で全部倒せばストライク、2投目で残りを倒せばスペアです。ストライクには次の2投、スペアには次の1投の本数が足されるので、続けて取るほど点が伸びます。" en="You get two balls a frame. Knock everything down with the first for a strike, or clear the rest with the second for a spare. A strike adds the pins of your next two balls and a spare those of the next one, so runs of them score high." />}
        chips={([
          ["ボウリング検定：10級からマスターまで、12段の合格点", "Rank Test: 12 ranks to pass, Kyu 10 to Master"],
          ["プロモード：メダル36個で開く、ヒントなしの5段", "Pro Mode: five ranks without hints, opened by 36 medals"],
          ["大会：4人の相手と、1対1の勝ち抜き", "Tournament: four opponents, one at a time"],
          ["チャレンジ：スプリット、壁、スプリット＋壁が10問ずつ / 連続ストライク", "Challenge: 10 splits, 10 walls, 10 of both / strike streak"],
          ["100ピン：ピンが100本のレーンで1ゲーム", "100 Pins: one game against 100 pins"],
          ["ナイトモード：暗い場内で球とピンが光る、曲は6曲", "Night mode: glowing ball and pins, six songs"],
          ["やさしい / ふつう / プロ", "Easy / Normal / Pro"],
          ["右投げ / 左投げ", "Right-handed / Left-handed"],
          ["着せ替え：ボウリングシャツとユニフォーム、5色ずつ", "Outfits: bowling shirts and uniforms, five colors each"],
          ["オンライン対戦：相手を探す / リンクを送って友だちと", "Online match: find an opponent / send a friend a link"],
          ["シェア：投げた一投をリンクで送る", "Share: send any throw as a link"],
        ]).map(([ja, en]) => <T key={en} ja={ja} en={en} />)}
      />

      {/* on here while the rest of the site waits for the AdSense review; the shops are in Japan */}
      <T ja={<PrAds kind="rakuten" always />} en={null} />
      <BowlingGuide />

      <BitCartridgeNav current="bowling" />
      <WorkNotes href="/bit/bowling" />
      <T ja={<><PrAds kind="a8" always /><AudibleNote /></>} en={null} />
      <BitFooter label="MARUTIBIT / GAME 013" />
    </BowlingMain>
  );
}
