import type { ReactNode } from "react";

type BitHowToPlayProps = {
  heading?: ReactNode;
  aboutLead: ReactNode;
  aboutSub?: ReactNode;
  playLead: ReactNode;
  playSub?: ReactNode;
  rulesLead: ReactNode;
  rulesSub?: ReactNode;
  chips?: ReactNode[];
  // a caution under everything, e.g. a game that tires the eyes
  note?: ReactNode;
};

export function BitHowToPlay({ heading = "遊び方", aboutLead, aboutSub, playLead, playSub, rulesLead, rulesSub, chips, note }: BitHowToPlayProps) {
  return (
    <section className="bitHowToPlay" aria-labelledby="bit-howtoplay-title">
      <h2 id="bit-howtoplay-title" className="srOnly">{heading}</h2>
      <div className="bitHowToPlayGrid">
        <article className="bitHowToPlayCard">
          <span className="bitHowToPlayNum" aria-hidden="true">01</span>
          <div className="bitHowToPlayHead">
            <h3>ABOUT</h3>
            <span className="bitHowToPlayIcon" aria-hidden="true">ℹ️</span>
          </div>
          <p className="bitHowToPlayLead">{aboutLead}</p>
          {aboutSub && <p className="bitHowToPlaySub">{aboutSub}</p>}
        </article>
        <article className="bitHowToPlayCard">
          <span className="bitHowToPlayNum" aria-hidden="true">02</span>
          <div className="bitHowToPlayHead">
            <h3>PLAY</h3>
            <span className="bitHowToPlayIcon" aria-hidden="true">▶️</span>
          </div>
          <p className="bitHowToPlayLead">{playLead}</p>
          {playSub && <p className="bitHowToPlaySub">{playSub}</p>}
        </article>
        <article className="bitHowToPlayCard">
          <span className="bitHowToPlayNum" aria-hidden="true">03</span>
          <div className="bitHowToPlayHead">
            <h3>RULES</h3>
            <span className="bitHowToPlayIcon" aria-hidden="true">📋</span>
          </div>
          <p className="bitHowToPlayLead">{rulesLead}</p>
          {rulesSub && <p className="bitHowToPlaySub">{rulesSub}</p>}
        </article>
      </div>
      {chips && chips.length > 0 && (
        <div className="bitHowToPlayChips">
          {chips.map((chip, i) => <span key={typeof chip === "string" ? chip : i}>{chip}</span>)}
        </div>
      )}
      {note && <p className="bitHowToPlayNote">{note}</p>}
    </section>
  );
}
