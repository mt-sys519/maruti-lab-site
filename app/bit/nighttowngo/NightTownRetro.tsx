"use client";

/* eslint-disable @next/next/no-img-element -- small fixed pixel-art screenshots, served as is */
import { NightTownGame } from "../NightTownGame";
import { NightTownGuide } from "../NightTownGuide";
import { RetroBar, RetroFooter } from "../retro/RetroBar";
import { RetroCart } from "../retro/RetroCart";
import { RetroShelf } from "../retro/RetroShelf";
import { useRetroLang } from "../retro/retroLang";
import { ShareButton } from "../shared/ShareButton";
import { XShareButton } from "../shared/XShareButton";
import { PrAds } from "../../PrAds";
import { WorkNotes } from "../../blog/NoteWork";

const LABEL = "/bit/retro/nighttowngo-label.jpg";
const URL = "https://marutilab.com/bit/nighttowngo";

// Every word on the page, in both languages. The game's own words live in the engine.
const TEXT = {
  ja: {
    kind: "夜の町の連打ゲーム",
    lead: "自転車をこいで町に灯りをともし、花火を打ち上げ、流れ星を撮って、最後は夜汽車の屋根から大ジャンプ。夜の町を駆けぬける、4種目の連打ゲーム。",
    goal: "合格ラインを越えると次の種目へ。4種目とも越えると、合格ラインの上がった次の晩が始まります。",
    feat: ["1 PLAYER", "4 EVENTS", "RAPID TAP", "JP / EN"],
    how: [
      ["TOWN LIGHTS", "赤いボタンを左右交互に連打。10秒でどこまで灯せるか"],
      ["FIREWORKS", "▲を長押しして、雲の切れ間の高さで離す"],
      ["SHOOTING STARS", "流れ星が枠に入ったら、その側の赤いボタンで撮る"],
      ["NIGHT TRAIN", "連打で走り、▲を長押し。屋根の端で離して跳ぶ"],
    ],
    spec: [
      ["ジャンル", "連打アクション"],
      ["プレイ人数", "1人"],
      ["種目", "4"],
      ["対応機種", "MB-01 RETRO"],
      ["セーブ", "種目ごとのベスト記録"],
    ],
    care: "連打は指や手首に負担がかかります。続けて長く遊ばず、痛みやしびれを感じたらすぐに休んでください。",
    shots: ["2種目め、雲の切れ間で花火がひらいたところ", "4種目め、夜汽車の屋根を走っているところ"],
    label: "NIGHT TOWN GO のカートリッジ",
    share: "MarutiBit RETRO 02「NIGHT TOWN GO」\n灯して、打ち上げて、撮って、夜汽車から跳ぶ。夜の町の連打ゲーム",
  },
  en: {
    kind: "Rapid-tapping events in a town at night",
    lead: "Pedal the town's lights on, send up fireworks, photograph shooting stars, and finish with a giant leap from the roof of the night train. Four events about drumming, holding and timing.",
    goal: "Pass the mark and the next event begins. Pass all four and the next night starts, with the marks set higher.",
    feat: ["1 PLAYER", "4 EVENTS", "RAPID TAP", "JP / EN"],
    how: [
      ["TOWN LIGHTS", "Drum the red buttons, left and right in turn. Ten seconds to light the town"],
      ["FIREWORKS", "Hold ▲, and let go at the height of a gap in the cloud"],
      ["SHOOTING STARS", "When a star is in a frame, press the red button on that side"],
      ["NIGHT TRAIN", "Drum to run, hold ▲, and let go at the end of the roof"],
    ],
    spec: [
      ["GENRE", "Rapid-tapping action"],
      ["PLAYERS", "1"],
      ["EVENTS", "4"],
      ["SYSTEM", "MB-01 RETRO"],
      ["SAVE", "Best of each event"],
    ],
    care: "Drumming is hard on fingers and wrists. Don't play for too long at a stretch, and stop right away if anything hurts or goes numb.",
    shots: ["Event 2, a firework opening in a gap in the cloud", "Event 4, running along the roof of the night train"],
    label: "The NIGHT TOWN GO cartridge",
    share: "MarutiBit RETRO 02 \"NIGHT TOWN GO\"\nLight the town, send up fireworks, shoot the stars, leap from the night train. Four rapid-tapping events.",
  },
} as const;

export function NightTownRetro() {
  const [lang, setLang] = useRetroLang();
  const t = TEXT[lang];

  return (
    <main className="rtPage" lang={lang}>
      <RetroBar serial="RETRO 02" lang={lang} onLang={setLang} />

      <section className="rtStage">
        <NightTownGame lang={lang} />
        <div className="rtSide">
          <p className="rtSideTitle">
            RETRO 02<span>NIGHT TOWN GO</span>
          </p>
          <RetroCart label={LABEL} alt={t.label} />
          <div className="rtInfo">
            <dl className="rtSpec">
              {t.spec.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <div className="rtShare">
              <ShareButton title="MarutiBit RETRO 02 NIGHT TOWN GO" text={t.share} url={URL} />
              <XShareButton variant="compact" text={t.share} url={URL} />
            </div>
          </div>
        </div>
      </section>

      <section className="rtBack">
        <h1>NIGHT TOWN GO</h1>
        <p className="rtKind">{t.kind}</p>
        <p className="rtLead">{t.lead}</p>
        <p className="rtGoal">{t.goal}</p>
        <ul className="rtFeat">
          {t.feat.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <div className="rtShots">
          <img src="/bit/retro/nighttowngo-shot-fireworks.webp" alt={t.shots[0]} width={512} height={384} />
          <img src="/bit/retro/nighttowngo-shot-train.webp" alt={t.shots[1]} width={512} height={384} />
        </div>
        <ol className="rtHow">
          {t.how.map(([k, v]) => (
            <li key={k}>
              <b>{k}</b>
              {v}
            </li>
          ))}
        </ol>
        <p className="rtCare">{t.care}</p>
      </section>

      <RetroShelf here="nighttowngo" lang={lang} />

      <NightTownGuide />
      <PrAds kind="a8" />
      <WorkNotes href="/bit/nighttowngo" className="rtNotes" />
      <RetroFooter />
    </main>
  );
}
