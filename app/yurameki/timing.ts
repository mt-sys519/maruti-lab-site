/* How long a file has to be for everything in it to come round at once.
 *
 * A sleeve breathes in a second and a half, snow falls in eight, and a file that
 * is played over and over must end where it began for both. So a length is looked
 * for in which every motion can make whole rounds with its own speed changed as
 * little as may be, and it is kept short where that costs nothing. */

import { lookRound } from "./look";
import { type Kind, type Scene, KINDS, roundOf } from "./motions";
import { LOOP_SECONDS, snowStrain } from "./snow";

export type Timing = { seconds: number; frames: number; rounds: Map<string, number>; look: number; snowLoop: number };
export type FileKind = "mp4" | "gif" | "apng" | "webp";
export const keyOf = (kind: Kind, id: number) => `${kind}:${id}`;
const FILM_RATE = 30, MOST_FILM_FRAMES = 900;

export function planFile(scene: Scene, file: FileKind): Timing {
  const film = file === "mp4", looking = scene.look.way !== "none", snowing = scene.layers.snow.length > 0, whole = looking || snowing;
  const parts = KINDS.filter(kind => kind !== "snow").flatMap(kind => scene.layers[kind].map(place => ({ key: keyOf(kind, place.id), round: roundOf(kind, place) }))), snow = scene.layers.snow[0], snowRound = snow ? roundOf("snow", snow) : 0, eye = looking ? lookRound(scene.look) : 0;
  /* A picture format holds every frame as a picture of its own, so there the
   * eye may go round up to twice as fast rather than the file grow longer. */
  const eyeCost = (off: number) => film ? off * 0.6 : off < 0.7 ? off * 0.25 : off - 0.525, dear = film ? 0.01 : whole ? 0.06 : 0.025, longest = Math.max(eye, snowRound, ...parts.map(part => part.round)), least = film ? 5 : whole ? 4 : 1, most = film ? Math.min(40, Math.max(16, longest * 1.02)) : whole ? Math.min(20, Math.max(8, longest * 0.6)) : Math.min(20, Math.max(12, longest * 1.02));
  const fit = (seconds: number, round: number) => Math.max(1, Math.round(seconds / round)), strain = (seconds: number, round: number) => Math.abs(Math.log(fit(seconds, round) * round / seconds));
  /* Snow may also fall for part of a round, as long as every flake then stands
   * where another one stood. */
  const loopOf = (seconds: number) => LOOP_SECONDS * seconds / snowRound / fit(seconds, snowRound);
  let seconds = least, best = Infinity;
  for (let i = Math.round(least * 10); i <= Math.round(most * 10); i++) {
    const t = i / 10; let worst = 0;
    for (const part of parts) worst = Math.max(worst, strain(t, part.round));
    if (looking) worst = Math.max(worst, eyeCost(strain(t, eye)));
    if (snowing) worst = Math.max(worst, snowStrain(loopOf(t)) * 0.6);
    const cost = worst + t * dear;
    if (cost < best - 1e-6) { best = cost; seconds = t; }
  }
  const frames = film ? Math.min(MOST_FILM_FRAMES, Math.round(seconds * FILM_RATE)) : Math.max(12, Math.min(whole ? file === "apng" ? 40 : 60 : scene.layers.mirror.length ? 72 : 96, Math.round(seconds * (whole ? 15 : scene.layers.breath.length || scene.layers.flutter.length || scene.layers.light.length ? 16 : 12))));
  const rounds = new Map(parts.map(part => [part.key, fit(seconds, part.round)]));
  if (snow) rounds.set(keyOf("snow", snow.id), fit(seconds, snowRound));
  return { seconds, frames, rounds, look: looking ? fit(seconds, eye) : 0, snowLoop: snowing ? loopOf(seconds) : LOOP_SECONDS };
}
