/* What can move in a picture, and everything there is to know about each motion
 * apart from how it is painted.
 *
 * A picture holds any number of motions at once. Each has its places - a traced
 * sleeve, a candle, the way a light goes - and a place carries all of its own
 * dials, its speed included. Over all of them lies the look: how the eye moves
 * about in front of the picture. */

import { type Vec, SIDE } from "./mesh";
import { MIRROR_SECONDS, curveOf } from "./mirror";
import { type LookWay, SWAY_SECONDS } from "./peek";
import { type Box, type Framing, PLAIN, areaOf } from "./picture";
import { LOOP_SECONDS } from "./snow";
import { type Outline, ringArea } from "./trace";

export type Kind = "breath" | "ripple" | "light" | "flutter" | "snow" | "mirror";
export type Focus = Kind | "look";
export type Place = {
  id: number; x: number; y: number;
  amplitude: number; stiffness: number; damping: number; radius: number; feather: number; outer: number; whole: number;
  speed: number; phaseOffset: number; gap?: number; impact?: number;
  /* An outline of its own has far more points than could be taken hold of;
   * `handles` says which of them can be. Without it every point can. */
  curve?: boolean; polygon?: Vec[]; handles?: number[]; path?: Vec[]; lightAspect?: number; lightAngle?: number;
  /* How much larger the picture has become since the place was set. The dials
   * stay as they were, and what they measure on the picture grows with it. */
  scale?: number;
};
export const scaleOf = (place: Place) => place.scale ?? 1;
export type Look = { way: LookWay; depth: number; speed: number };
export type Scene = { layers: Record<Kind, Place[]>; look: Look; frame: Framing };

export const KINDS: Kind[] = ["breath", "ripple", "light", "flutter", "snow", "mirror"];
export const NAMES: Record<Focus, string> = { look: "奥行き", breath: "呼吸", ripple: "波紋", light: "灯り", flutter: "たなびき", snow: "雪", mirror: "手鏡" };
/* The order they stand in along the foot of the screen. */
export const SHELF: Focus[] = ["look", "breath", "mirror", "flutter", "snow", "light", "ripple"];
export const isRegion = (kind: Focus) => kind === "breath" || kind === "flutter";
/* Those that are begun with a line rather than a touch. */
export const isTraced = (kind: Focus) => isRegion(kind) || kind === "mirror";
/* Those that need to know how far away things are. */
export const needsDepth = (scene: Scene) => scene.look.way !== "none" || scene.layers.snow.length > 0 || scene.layers.mirror.length > 0;

const NO_LOOK: Look = { way: "none", depth: 50, speed: 50 };
export const FIRST_LOOK: Look = { way: "side", depth: 50, speed: 50 };
export const emptyLayers = (): Record<Kind, Place[]> => ({ breath: [], ripple: [], light: [], flutter: [], snow: [], mirror: [] });
export const emptyScene = (look: boolean): Scene => ({ layers: emptyLayers(), look: look ? FIRST_LOOK : NO_LOOK, frame: PLAIN });
export const isUsed = (scene: Scene, focus: Focus) => focus === "look" ? scene.look.way !== "none" : scene.layers[focus].length > 0;

/* The samples ---------------------------------------------------------- */

const ring = (...n: number[]) => { const out: Vec[] = []; for (let i = 0; i < n.length; i += 2) out.push({ x: n[i], y: n[i + 1] }); return out; };
const middle = (list: Vec[]) => ({ x: list.reduce((n, v) => n + v.x, 0) / list.length, y: list.reduce((n, v) => n + v.y, 0) / list.length });
const region = (id: number, polygon: Vec[], more: Partial<Place>): Place => ({ id, ...middle(polygon), amplitude: 4, stiffness: 48, damping: 62, radius: 90, feather: 12, outer: 1, whole: 0, speed: 50, phaseOffset: 0, curve: true, polygon, ...more });

const WOMAN = region(1, ring(354, 348, 384, 274, 454, 254, 529, 280, 548, 407, 410, 414), { x: 475, y: 335 });
const CAT = region(2, ring(126, 516, 170, 505, 202, 545, 190, 607, 145, 630, 98, 590), { x: 130, y: 560, damping: 66, feather: 10, phaseOffset: 2.2 });
const BLUE_KOI = region(1, ring(276, 178, 413, 178, 517, 184, 603, 184, 689, 195, 649, 241, 689, 299, 603, 316, 517, 322, 413, 310, 310, 287, 276, 235), { x: 500, y: 250, amplitude: 6, stiffness: 36, damping: 66, feather: 9, phaseOffset: 0 });
const RED_KOI = region(2, ring(258, 454, 356, 454, 459, 465, 557, 471, 591, 488, 551, 514, 580, 554, 517, 571, 436, 577, 356, 563, 287, 540, 258, 494), { x: 430, y: 515, amplitude: 6, stiffness: 40, damping: 70, feather: 9, phaseOffset: 1.35 });
const CANDLE: Place = { id: 1, x: 300, y: 485, amplitude: 24, stiffness: 72, damping: 68, radius: 170, feather: 28, outer: 0, whole: 8, speed: 50, phaseOffset: 0, lightAspect: 1.8, lightAngle: -0.35 };
const POND: Place = { id: 1, x: 418, y: 355, amplitude: 2.6, stiffness: 42, damping: 72, radius: 118, feather: 26, outer: 0, whole: 8, speed: 50, phaseOffset: 0, gap: 3.4, impact: 25 };
/* Snow is not put anywhere in particular, so it has one place that never shows
 * and only carries the dials: how much, how large, which way the wind goes. */
export const SNOWFALL: Place = { id: 1, x: 360, y: 360, amplitude: 50, stiffness: 48, damping: 62, radius: 90, feather: 12, outer: 0, whole: 50, speed: 50, phaseOffset: 0, impact: 50 };
/* The light keeps to the empty doors, just out of the boy's reach. */
const GLINT: Place = { id: 1, x: 300, y: 215, amplitude: 34, stiffness: 12, damping: 62, radius: 62, feather: 12, outer: 0, whole: 18, speed: 50, phaseOffset: 0, impact: 28, path: ring(214, 352, 232, 262, 282, 206, 352, 196, 336, 262) };

/* A sample shows its own motion and no other. */
export type Sample = { image: string; depth: string; scene: Scene };
const sample = (name: string, layers: Partial<Record<Kind, Place[]>>, look: Partial<Look> = {}): Sample => ({ image: `/yurameki/demo-${name}.webp`, depth: `/yurameki/demo-${name}-depth.png`, scene: { layers: { ...emptyLayers(), ...layers }, look: { ...NO_LOOK, ...look }, frame: PLAIN } });
export const SAMPLES: Record<Focus, Sample> = {
  look: sample("look", {}, FIRST_LOOK),
  snow: sample("snow", { snow: [SNOWFALL] }),
  breath: sample("breath", { breath: [WOMAN, CAT] }),
  flutter: sample("flutter", { flutter: [BLUE_KOI, RED_KOI] }),
  light: sample("light", { light: [CANDLE] }),
  ripple: sample("ripple", { ripple: [POND] }),
  mirror: sample("mirror", { mirror: [GLINT] }),
};

/* The dials ------------------------------------------------------------- */

/* `show` turns what a place holds into where the slider stands, `keep` the
 * other way about; most of them are the same number. */
export type Dial = { key: keyof Place; name: string; lo: string; hi: string; min: number; max: number; step?: number; show?: (value: number) => number; keep?: (value: number) => number; unit?: string };
const speed = (min = 10): Dial => ({ key: "speed", name: "速さ", lo: "ゆっくり", hi: "はやい", min, max: 200 });
const blur = (min = 2, max = 60): Dial => ({ key: "feather", name: "ぼかし", lo: "くっきり", hi: "ぼかす", min, max });
/* Shallow breaths want a fine touch, so the lower part of the slider is slow. */
const breathShown = (value: number) => value <= 10 ? value * 6 : 60 + 40 * Math.sqrt((value - 10) / 50), breathKept = (value: number) => value <= 60 ? value / 6 : 10 + 50 * ((value - 60) / 40) ** 2;
const bounce: Dial = { key: "stiffness", name: "はずみ", lo: "少ない", hi: "多い", min: 5, max: 90, show: value => 95 - value, keep: value => 95 - value };
const spread: Dial = { key: "outer", name: "広がり", lo: "狭い", hi: "広い", min: 0, max: 120 };
const warmth: Dial = { key: "stiffness", name: "色あい", lo: "白い", hi: "赤い", min: 5, max: 90 };
export const DIALS: Record<Kind, Dial[]> = {
  breath: [{ key: "amplitude", name: "強さ", lo: "弱い", hi: "強い", min: 0, max: 100, show: breathShown, keep: breathKept }, speed(), { key: "whole", name: "ゆれ", lo: "少ない", hi: "多い", min: 0, max: 60 }, bounce, spread, blur()],
  flutter: [{ key: "amplitude", name: "強さ", lo: "弱い", hi: "強い", min: 0, max: 60 }, speed(), { key: "whole", name: "うねり", lo: "少ない", hi: "多い", min: 0, max: 60 }, bounce, spread, blur()],
  light: [{ key: "amplitude", name: "明るさ", lo: "弱い", hi: "強い", min: 0, max: 60 }, speed(), { key: "radius", name: "大きさ", lo: "小さい", hi: "大きい", min: 30, max: 240 }, warmth, { key: "damping", name: "ゆらぎ", lo: "静か", hi: "ゆれる", min: 30, max: 98 }, { key: "whole", name: "照り返し", lo: "少ない", hi: "多い", min: 0, max: 60 }, blur()],
  ripple: [{ key: "amplitude", name: "強さ", lo: "弱い", hi: "強い", min: 0, max: 12, step: 0.1 }, { key: "gap", name: "雫の間", lo: "短い", hi: "長い", min: 0.4, max: 8, step: 0.1, unit: "秒" }, speed(), { key: "radius", name: "大きさ", lo: "小さい", hi: "大きい", min: 40, max: 320 }, { key: "stiffness", name: "輪の間隔", lo: "狭い", hi: "広い", min: 16, max: 90 }, { key: "impact", name: "雫の跡", lo: "弱い", hi: "強い", min: 0, max: 100 }, blur(4, 80)],
  snow: [{ key: "amplitude", name: "量", lo: "少ない", hi: "多い", min: 5, max: 100 }, speed(), { key: "whole", name: "粒の大きさ", lo: "小さい", hi: "大きい", min: 0, max: 100 }, { key: "impact", name: "風", lo: "左へ", hi: "右へ", min: 0, max: 100 }],
  mirror: [{ key: "amplitude", name: "明るさ", lo: "弱い", hi: "強い", min: 0, max: 60 }, speed(), { key: "radius", name: "大きさ", lo: "小さい", hi: "大きい", min: 24, max: 200 }, { key: "impact", name: "鏡の位置", lo: "左", hi: "右", min: 0, max: 100 }, { key: "whole", name: "まわり", lo: "明るい", hi: "暗い", min: 0, max: 100 }, warmth, blur()],
};
/* What belongs to the motion and not to one place of it. */
export const SHARED: Partial<Record<Kind, (keyof Place)[]>> = { ripple: ["speed", "gap"], mirror: ["speed", "impact", "whole"] };

export const PROMPTS: Record<Exclude<Kind, "snow">, { title: string; hint: string }> = {
  breath: { title: "動かしたい所を、なぞる", hint: "指を離すと、そこが息をします" },
  flutter: { title: "なびかせたい所を、なぞる", hint: "指を離すと、そこに風が吹きます" },
  light: { title: "灯したい所を、タップ", hint: "タップした所に、灯りがともります" },
  ripple: { title: "広げたい所を、タップ", hint: "タップした所から、波紋が広がります" },
  mirror: { title: "光の通り道を、なぞる", hint: "指を離すと、光が道を行き来します" },
};

/* New places ------------------------------------------------------------ */

/* Kept apart from the ids of the samples, which are small. */
let last = 0;
const newId = () => last = Math.max(last + 1, Date.now());
/* Two of a kind that kept the same time would look like one. */
const later = (before: Place[]) => before.length ? before.length * 2.3 % (Math.PI * 2) : 0;
const paceOf = (before: Place[]) => before.length ? before[before.length - 1].speed : 50;

/* The number that marks a drawn way sits halfway between two of its knots, where
 * it covers neither. */
export function middleOf(path: Vec[]): Vec {
  if (path.length < 3) return { x: (path[0].x + path[1].x) / 2, y: (path[0].y + path[1].y) / 2 };
  const line = curveOf(path, false), knots = path.length - 1, at = knots % 2 ? line.length / 2 : line.length / 2 + line.length / knots / 2, i = Math.min(line.length - 2, Math.max(0, Math.floor(at - 0.5)));
  return { x: (line[i].x + line[i + 1].x) / 2, y: (line[i].y + line[i + 1].y) / 2 };
}

export function newRegion(kind: Kind, { polygon, handles, seat }: Outline, curve: boolean, before: Place[]): Place {
  /* The same reach that suits a sleeve would tear an eye out of the face about
   * it, so a small region starts with a small movement. A long thin one, a lock
   * of hair, is not small: it has the length to swing. */
  const xs = polygon.map(v => v.x), ys = polygon.map(v => v.y), long = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), size = Math.sqrt(Math.sqrt(ringArea(polygon)) * long);
  const amplitude = Math.round((kind === "flutter" ? 12 : 7) * Math.max(0.2, Math.min(1, size / 170)) * 10) / 10;
  return region(newId(), polygon, { amplitude, damping: kind === "flutter" ? 68 : 62, feather: 14, outer: 2, speed: paceOf(before), phaseOffset: later(before), curve, handles, ...seat });
}
export function newSpot(kind: Kind, spot: Vec, path: Vec[] | undefined, before: Place[]): Place {
  const base = { id: newId(), ...(path ? middleOf(path) : spot), outer: 0, speed: paceOf(before), phaseOffset: later(before) }, first = before[0];
  if (kind === "light") return { ...base, amplitude: 34, stiffness: 72, damping: 64, radius: 142, feather: 30, whole: 18, lightAspect: 1, lightAngle: 0 };
  if (kind === "mirror") return { ...base, amplitude: 34, stiffness: 12, damping: 62, radius: 74, feather: 14, whole: first?.whole ?? 16, impact: first?.impact ?? 28, path };
  return { ...base, amplitude: 2.6, stiffness: 42, damping: 72, radius: 118, feather: 26, whole: 8, gap: first?.gap ?? 3.4, impact: 25 };
}
/* Drops that fall in turn are spread evenly over the time between two of them. */
export const addPlace = (kind: Kind, before: Place[], place: Place) => { const next = [...before, place]; return kind === "ripple" ? next.map((value, i) => ({ ...value, phaseOffset: i / next.length * Math.PI * 2 })) : next; };
/* The same places over again for another motion. */
export const borrow = (kind: Kind, from: Place[]) => from.reduce<Place[]>((made, place) => place.polygon ? [...made, newRegion(kind, { polygon: place.polygon.map(v => ({ ...v })), handles: place.handles, seat: { x: place.x, y: place.y } }, place.curve !== false, made)] : made, []);

/* Whether the places of a motion keep time together, and making them. */
export const inStep = (places: Place[]) => places.every(place => place.phaseOffset === places[0].phaseOffset && place.speed === places[0].speed);
export const keepStep = (places: Place[], together: boolean, pace: number): Place[] => places.map((place, i) => together ? { ...place, phaseOffset: 0, speed: pace } : { ...place, phaseOffset: i * Math.PI * 2 / places.length });

/* Time ------------------------------------------------------------------ */

/* Seconds in which a place comes round to where it began. */
export const roundOf = (kind: Kind, place: Place) => kind === "ripple" ? Math.max(0.4, place.gap ?? 3.4) : (kind === "snow" ? LOOP_SECONDS : kind === "mirror" ? MIRROR_SECONDS : 1.5) * 50 / Math.max(1, place.speed);
export const lookRound = (look: Look) => SWAY_SECONDS * 50 / Math.max(1, look.speed);
/* The middle of the slider is the depth as it is; the ends are a hint of it, and
 * as much as the scenery painted in behind things can bear. */
export const depthOf = (look: Look) => look.depth <= 50 ? 0.25 + 0.75 * look.depth / 50 : 1 + (look.depth - 50) / 50 * 0.7;

/* Shapes ---------------------------------------------------------------- */

export function inside(x: number, y: number, polygon: Vec[]) { let within = false; for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) { const a = polygon[i], b = polygon[j]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) within = !within; } return within; }
function smooth(points: Vec[]) {
  if (points.length < 3) return points;
  const out: Vec[] = [], n = points.length;
  for (let i = 0; i < n; i++) { const a = points[(i - 1 + n) % n], b = points[i], c = points[(i + 1) % n], d = points[(i + 2) % n]; for (let s = 0; s < 8; s++) { const t = s / 8, t2 = t * t, t3 = t2 * t, mix = (k: "x" | "y") => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3); out.push({ x: mix("x"), y: mix("y") }); } }
  return out;
}
const smoothed = new WeakMap<Vec[], Vec[]>();
export function shapeOf(place: Place) { if (!place.polygon) return undefined; if (!place.curve) return place.polygon; let shape = smoothed.get(place.polygon); if (!shape) smoothed.set(place.polygon, shape = smooth(place.polygon)); return shape; }
/* What a finger can take hold of on the outline of a place, or along its way. */
export const knotsOf = (place: Place): Vec[] => place.polygon && place.handles ? place.handles.map(i => place.polygon![i]) : place.polygon ?? place.path ?? [];
/* Kept on the square, unless it lay outside already with a part of the picture
 * that is not to be seen just now. */
const inSquare = (at: number, by: number) => at < 0 || at > SIDE ? at + by : Math.max(0, Math.min(SIDE, at + by));
/* One of them moved. A fine outline comes along on both sides, less and less
 * towards the next handle, and keeps its own small shape while it does. */
export function moveKnot(place: Place, knot: number, to: Vec): Place {
  const swap = (list: Vec[]) => list.map((v, i) => i === knot ? to : v), { polygon, handles } = place;
  if (place.path) { const path = swap(place.path); return { ...place, path, ...middleOf(path) }; }
  if (!polygon || !handles) return { ...place, polygon: swap(polygon ?? []) };
  const n = polygon.length, at = handles[knot], x = to.x - polygon[at].x, y = to.y - polygon[at].y, back = (at - handles[(knot - 1 + handles.length) % handles.length] + n) % n || n, on = (handles[(knot + 1) % handles.length] - at + n) % n || n;
  return { ...place, polygon: polygon.map((v, i) => { const after = (i - at + n) % n, before = (at - i + n) % n, far = after < on ? after / on : before < back ? before / back : 1; if (far >= 1) return v; const k = 0.5 + 0.5 * Math.cos(far * Math.PI); return { x: inSquare(v.x, x * k), y: inSquare(v.y, y * k) }; }) };
}
/* Where the handle that sizes a light or a pond is, on whichever side has room
 * within the frame. */
export function lightHandle(place: Place, frame: Box) {
  const aspect = Math.max(0.35, Math.min(2.5, place.lightAspect ?? 1)), angle = place.lightAngle ?? 0, reach = place.radius * aspect, a = { x: place.x + Math.cos(angle) * reach, y: place.y + Math.sin(angle) * reach }, b = { x: place.x - Math.cos(angle) * reach, y: place.y - Math.sin(angle) * reach };
  const out = (v: Vec) => Math.max(0, frame.x + 18 - v.x) + Math.max(0, v.x - (frame.x + frame.width - 18)) + Math.max(0, frame.y + 18 - v.y) + Math.max(0, v.y - (frame.y + frame.height - 18));
  return { aspect, angle, at: out(b) < out(a) ? b : a };
}
export function pondHandle(place: Place, frame: Box) { const radius = Math.max(28, place.radius), right = place.x + radius; return { radius, at: { x: right > frame.x + frame.width - 18 && place.x - radius >= frame.x + 18 ? place.x - radius : right, y: place.y } }; }

/* Another frame shows the picture at another size and in another place, so every
 * place is carried along with the thing it was drawn round. */
export function reframe(scene: Scene, frame: Framing, image: HTMLImageElement): Scene {
  const was = areaOf(image, scene.frame, SIDE), now = areaOf(image, frame, SIDE), k = now.width / was.width, carry = (v: Vec) => ({ x: (v.x - was.x) * k + now.x, y: (v.y - was.y) * k + now.y }), layers = emptyLayers();
  for (const kind of KINDS) layers[kind] = kind === "snow" ? scene.layers.snow : scene.layers[kind].map(place => ({ ...place, ...carry(place), radius: place.radius * k, scale: scaleOf(place) * k, polygon: place.polygon?.map(carry), path: place.path?.map(carry) }));
  return { ...scene, layers, frame };
}
