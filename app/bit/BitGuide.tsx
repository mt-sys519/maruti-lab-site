import type { ReactNode } from "react";

// A game's longer read, under its HOW TO PLAY cards: what is in the game that the
// three cards have no room for (the rules as the game applies them, the names, the
// modes, how to win) and why it was made that way. Plain prose in one card, open on
// the page - not folded away - and each game's headings are its own, written from
// that game, not a shared template.
export function BitGuide({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bitGuide" aria-labelledby="bit-guide-title">
      <h2 id="bit-guide-title">{title}</h2>
      <div className="bitGuideBody">{children}</div>
    </section>
  );
}
