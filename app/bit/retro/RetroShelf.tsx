import { retroGames } from "../games";
import { RetroCart } from "./RetroCart";
import type { RetroLang } from "./retroLang";

// The foot of every RETRO page: the whole series in the order it came out, each cartridge
// the way to its own page, and blank ones for what is still to come.
export function RetroShelf({ here, lang }: { here: string; lang: RetroLang }) {
  const series = [...retroGames].reverse();
  const alt = (name: string) => (lang === "en" ? `The ${name} cartridge` : `${name} のカートリッジ`);
  return (
    <section className="rtShelf">
      <h2>RETRO SERIES</h2>
      <div className="rtRow">
        {series.map((game) =>
          game.id === here ? (
            <RetroCart key={game.id} label={game.label} alt={alt(game.name)} />
          ) : (
            <a key={game.id} className="rtBitCart" href={game.href} aria-label={lang === "en" ? `Play ${game.name}` : `${game.name}で遊ぶ`}>
              <RetroCart label={game.label} alt={alt(game.name)} />
            </a>
          ),
        )}
        {Array.from({ length: Math.max(1, 3 - series.length) }, (_, i) => (
          <RetroCart key={i} soon="COMING SOON" />
        ))}
      </div>
    </section>
  );
}
