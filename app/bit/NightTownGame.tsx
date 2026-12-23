"use client";

import { useEffect, useRef } from "react";
import { loadArt } from "./nighttowngo/engine/gfx.js";
import { mountNight } from "./nighttowngo/engine/game.js";
import { sendUsage } from "@/lib/sendUsage";

// NIGHT TOWN GO in the MB-01 RETRO: HYPER PROP's handheld as it is, only the captions
// under the buttons change. The engine finds its parts by data-hp / data-k, reads the
// language from data-lang, and hands back a cleanup. It draws from pictures, so those are
// fetched first; the sub display says so meanwhile.
export function NightTownGame({ lang = "ja" }: { lang?: "ja" | "en" }) {
  const stage = useRef<HTMLDivElement>(null);
  const en = lang === "en";

  useEffect(() => {
    const root = stage.current;
    if (!root) return;
    const say = (ja: string, e: string) => {
      const line = root.querySelector('[data-hp="l1"]');
      if (line) line.textContent = root.dataset.lang === "en" ? e : ja;
    };
    let off: (() => void) | undefined;
    let gone = false;
    say("よみこみ中…", "Loading...");
    loadArt("/bit/nighttowngo/art/")
      .then((art: unknown) => {
        if (!gone) off = mountNight(root, art, () => sendUsage("nighttowngo"));
      })
      .catch(() => {
        if (!gone) say("読み込めませんでした", "It could not be loaded");
      });
    return () => {
      gone = true;
      off?.();
    };
  }, []);

  return (
    <div className="hpStage" ref={stage} data-lang={lang}>
      <div className="hpDevice">
        <span className="hpScrew" style={{ left: 9, top: 32 }} />
        <span className="hpScrew" style={{ right: 9, top: 32 }} />
        <span className="hpScrew" style={{ left: 9, bottom: 16 }} />
        <div className="hpUpper">
          <div className="hpSeam">
            <button className="hpSwitch" data-hp="sound" type="button" aria-label={en ? "Sound" : "サウンド"} aria-pressed="false">
              <svg className="hpSoundMark" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
                <path className="hpSoundCone" d="M1.5 4.5h2L6.2 2.2v7.6L3.5 7.5h-2z" />
                <path className="hpSoundWave" d="M8 4.4a2.5 2.5 0 0 1 0 3.2" />
                <path className="hpSoundWave" d="M9.7 3a4.6 4.6 0 0 1 0 6" />
              </svg>
              SOUND<span className="hpSwitchGap" />OFF<b />ON
            </button>
          </div>
          <div className="hpBezel" data-hp="bezel">
            <span className="hpRule">MB-01 RETRO</span>
            <span className="hpLed"><i />POWER</span>
            <div className="hpScreen" data-hp="wrap">
              <canvas data-hp="c" width={256} height={192} aria-label={en ? "NIGHT TOWN GO game screen" : "NIGHT TOWN GO のゲーム画面"} />
            </div>
          </div>
          <div className="hpPlate" aria-live="polite">
            <span data-hp="l1" />
            <span data-hp="l2" />
          </div>
        </div>
        <div className="hpLower">
          <div className="hpPad">
            <div className="hpRocker">
              <div className="hpWell hpRockerWell">
                <div className="hpRockerBody">
                  <button className="hpBtn" data-k="up" type="button" aria-label={en ? "Up: hold and let go" : "上：長押しして離す"}>▲</button>
                  <button className="hpBtn" data-k="down" type="button" aria-label={en ? "Down" : "下"}>▼</button>
                </div>
              </div>
              <span className="hpCap">HOLD</span>
            </div>
            <div className="hpWell hpPedals">
              <div className="hpPbox">
                <button className="hpBtn hpPedal" data-k="L" type="button" aria-label={en ? "Left red button" : "左の赤ボタン"} />
                <span className="hpCap">TAP</span>
              </div>
              <div className="hpPbox">
                <button className="hpBtn hpPedal" data-k="R" type="button" aria-label={en ? "Right red button" : "右の赤ボタン"} />
                <span className="hpCap">TAP</span>
              </div>
            </div>
          </div>
          <div className="hpFoot">
            <div className="hpWell hpStartBox">
              <button className="hpBtn hpStart" data-k="start" type="button" aria-label={en ? "Start" : "スタート"} />
              <span className="hpCap">START</span>
            </div>
            <div className="hpSpeaker" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
