import type { Metadata } from "next";
import { NightTownRetro } from "./NightTownRetro";
import "../hyperProp.css";
import "../retro/retro.css";

const title = "夜の町を駆けぬける連打ゲーム｜NIGHT TOWN GO";
const description = "町に灯りをともし、花火を打ち上げ、流れ星を撮って、夜汽車の屋根から大ジャンプ。夜の町で遊ぶ4種目の連打ゲーム。無料、登録不要。Four rapid-tapping events in a town at night. Free, no sign-up.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/bit/nighttowngo" },
  openGraph: {
    title,
    description,
    url: "/bit/nighttowngo",
    images: [
      { url: "/og/bit/nighttowngo.png", width: 1200, height: 630, alt: "MarutiBit RETRO 02 NIGHT TOWN GO" },
      { url: "/og/bit/nighttowngo-square.png", width: 630, height: 630, alt: "MarutiBit RETRO 02 NIGHT TOWN GO" },
    ],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/og/bit/nighttowngo.png"] },
};

// The second RETRO cartridge, on the same page as the first: see app/bit/retro/retro.css.
export default function NightTownPage() {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DotGothic16&family=Press+Start+2P&display=swap" />
      <NightTownRetro />
    </>
  );
}
