/* How the eye moves about in front of the picture, and all that can be set about
 * it: how far it goes to the side and how near it comes, what it keeps looking
 * at meanwhile, how long it stays there, and what is out of focus.
 *
 * Everything here is worked out for the page. The drawing itself is in peek.ts. */

import { type Vec, SIDE } from "./mesh";
import type { PeekLayers } from "./peek";
import type { Box } from "./picture";

export type LookWay = "none" | "side" | "up" | "round" | "dolly";
/* `near` is how close the eye comes where coming closer is the whole movement,
 * `closer` how close it comes besides, on one of the other ways. `rest` is in
 * seconds. `at` is the thing that is looked at, in shares of the picture, so it
 * stays where it is when the frame is changed; without it, the middle. */
export type Look = { way: LookWay; depth: number; speed: number; wide: number; near: number; closer: number; rest: number; blur: number; at?: Vec };
export const NO_LOOK: Look = { way: "none", depth: 50, speed: 50, wide: 50, near: 30, closer: 0, rest: 0, blur: 0 };
export const FIRST_LOOK: Look = { ...NO_LOOK, way: "side" };
export const WAYS: [LookWay, string][] = [["side", "左右"], ["up", "上下"], ["round", "ぐるっと"], ["dolly", "寄って引く"]];

export type LookKey = "depth" | "speed" | "wide" | "near" | "closer" | "rest" | "blur";
export type LookDial = { key: LookKey; name: string; lo: string; hi: string; min: number; max: number; step?: number; unit?: string };
export function lookDials({ way }: Look): LookDial[] {
  const closer = way === "dolly";
  return [
    { key: "depth", name: "深さ", lo: "浅い", hi: "深い", min: 0, max: 100 },
    { key: "speed", name: "速さ", lo: "ゆっくり", hi: "はやい", min: 10, max: 200 },
    { key: closer ? "near" : "closer", name: "寄る", lo: closer ? "少し" : "寄らない", hi: "近くまで", min: 0, max: 100 },
    ...(closer ? [] : [{ key: "wide", name: "幅", lo: "狭い", hi: "広い", min: 0, max: 100 } as const]),
    { key: "rest", name: "間", lo: "ない", hi: "長い", min: 0, max: 6, step: 0.5, unit: "秒" },
    { key: "blur", name: "ぼけ", lo: "ない", hi: "強い", min: 0, max: 100 },
  ];
}

/* The way of the eye ----------------------------------------------------- */

/* Where the eye is: to the side, up or down, and how far along it is on its way
 * towards what it looks at, from 0 to 1. */
export type Gaze = { x: number; y: number; push: number };
const SWAY_SECONDS = 8, TAU = Math.PI * 2;
/* A rest is not taken out of the movement but added to it. The eye rests where
 * it turns back: on both sides, or once, close by. */
const stopsOf = (way: LookWay) => way === "dolly" ? [0.5] : [0.25, 0.75];
const travelOf = (look: Look) => SWAY_SECONDS * 50 / Math.max(1, look.speed);
export const lookRound = (look: Look) => travelOf(look) + look.rest * stopsOf(look.way).length;
/* Up to the middle of the slider the eye goes as far as it always did. Beyond
 * it, it begins to walk round the picture as well as past it. */
const beyond = (look: Look) => look.way === "dolly" ? 0 : Math.max(0, look.wide - 50) / 50;
export const spanOf = (look: Look) => look.way === "dolly" ? 1 : Math.min(1, look.wide / 50) + beyond(look) * 1.2;

export function gazeAt(look: Look, turn: number): Gaze {
  const { way, rest } = look, travel = travelOf(look), time = (turn - Math.floor(turn)) * lookRound(look), stops = stopsOf(way);
  let part = time / travel;
  for (let i = 0; i < stops.length; i++) { const reached = stops[i] * travel + i * rest; if (time < reached) break; part = Math.max(stops[i], (time - (i + 1) * rest) / travel); }
  /* Going round, the eye would have to stop dead, so there it slows down first. */
  if (way === "round" && rest) { const leg = (part + 0.25) * 2, whole = Math.floor(leg), s = leg - whole; part = (whole + s + (s * s * (3 - 2 * s) - s) * Math.min(1, rest)) / 2 - 0.25; }
  const a = part * TAU, near = (1 - Math.cos(a)) / 2, k = spanOf(look), push = way === "dolly" || look.closer ? near : 0;
  if (way === "side") return { x: Math.sin(a) * 0.8 * k, y: near * 0.36 * k, push };
  if (way === "up") return { x: 0, y: Math.sin(a) * 0.72 * k, push };
  if (way === "round") return { x: Math.sin(a) * 0.7 * k, y: -Math.cos(a) * 0.5 * k, push };
  return { x: 0, y: 0, push };
}
const farthest = ({ way }: Look) => way === "side" ? [0.8, 0.36] : way === "up" ? [0, 0.72] : way === "round" ? [0.7, 0.5] : [0, 0];

/* How the picture answers ------------------------------------------------- */

/* The middle of the slider is the depth as it is, and three quarters of it are
 * as much as the scenery painted in behind things can bear. The last quarter is
 * for whoever likes to see it come apart. */
export function depthOf({ depth }: Look) { if (depth <= 50) return 0.25 + 0.75 * depth / 50; const more = (depth - 50) / 50; return 1 + more * 0.8 + more * more * 1.2; }

/* How far the eye may go, as a share of the picture. Ordinarily the picture is
 * not made larger for it: towards its own edge things move less and less, and
 * the edge itself stays where it is, so nothing from beyond it is ever wanted.
 * HEM is how wide the strip is in which they come to rest, and CALM as much as
 * can come to rest there without being squeezed. */
export const REACH = 0.045, HEM = 0.17;
const FOCUS = 0.45, CALM = 0.034, TURN = 0.15;

/* What the picture is looked at through. `x`, `y` and `focus` are the place that
 * does not move, in shares of the picture, and how near it is; `sharp` is how
 * near a thing has to be to be in focus. `turn` is how much the picture turns
 * with the eye, `close` how much closer the eye stays all the time so that no
 * edge shows. `grown` is how much larger everything is once the eye has come as
 * near as it will, `steep` how much more so whatever stands in front. */
export type Lens = { x: number; y: number; focus: number; sharp: number; turn: number; close: number; reachX: number; reachY: number; grown: number; steep: number; blur: number };
export const LENS_KEYS = ["x", "y", "focus", "sharp", "turn", "close", "reachX", "reachY", "grown", "steep", "blur"] as const;

/* How near the thing is that lies at one place. A thing in front goes as one
 * piece, so this is not quite what a light would find there. */
export function depthAt(layers: PeekLayers, x: number, y: number) { const { width: w, height: h, depth } = layers; return depth[(Math.max(0, Math.min(h - 1, Math.floor(y * h))) * w + Math.max(0, Math.min(w - 1, Math.floor(x * w)))) * 4] / 255; }
function mostly(layers: PeekLayers, x: number, y: number) { const found: number[] = []; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) found.push(depthAt(layers, x + u * 0.005, y + v * 0.005)); return found.sort((a, b) => a - b)[12]; }
export const sideways = (width: number, height: number) => { const span = Math.sqrt(width * height); return [Math.min(1, span / width), Math.min(1, span / height)]; };

/* Both boxes are on the square that everything is worked out on. */
export function lensOf(look: Look, layers: PeekLayers | null, area: Box, frame: Box): Lens {
  const middle = { x: (frame.x + frame.width / 2 - area.x) / area.width, y: (frame.y + frame.height / 2 - area.y) / area.height }, { x, y } = look.at ?? middle;
  const sharp = layers ? mostly(layers, x, y) : FOCUS, focus = look.at && layers ? sharp : FOCUS, turn = beyond(look) * TURN;
  const deep = depthOf(look) * REACH * Math.max(focus, 1 - focus) * spanOf(look), [aX, aY] = farthest(look), [sX, sY] = sideways(frame.width, frame.height), reachX = aX * sX * deep, reachY = aY * sY * deep;
  /* Turned, the far side of the picture draws in from the edge, and what goes
   * faster than can come to rest there needs room to go to. What the frame has
   * cut off is room; for the rest the eye has to stay a little closer. */
  const cx = Math.max(0, Math.min(1, (area.x + x * area.width - frame.x) / frame.width)), cy = Math.max(0, Math.min(1, (area.y + y * area.height - frame.y) / frame.height)), k = spanOf(look), shrink = 1 + turn * k * (aX * Math.max(cx, 1 - cx) + aY * Math.max(cy, 1 - cy));
  const spare = (from: number, to: number, start: number, end: number, room: number) => [Math.max(0, start - Math.max(0, from)) / room, Math.max(0, Math.min(SIDE, to) - end) / room], [left, right] = spare(area.x, area.x + area.width, frame.x, frame.x + frame.width, frame.width), [top, bottom] = spare(area.y, area.y + area.height, frame.y, frame.y + frame.height, frame.height);
  let close = 0; for (const [side, room, reach] of [[cx, left, reachX], [1 - cx, right, reachX], [cy, top, reachY], [1 - cy, bottom, reachY]]) if (side > 0.02) close = Math.max(close, 1 - (side + room) / (side * shrink) + Math.max(0, reach - CALM - room) * 2);
  const nearing = look.way === "dolly" ? look.near : look.closer, first = Math.min(1, nearing / 30), rest = Math.max(0, nearing - 30) / 70;
  return { x, y, focus, sharp, turn, close: Math.min(0.4, close), reachX, reachY, grown: 0.028 * first + 0.422 * rest ** 1.3, steep: 0.085 * first + 0.095 * rest, blur: look.blur / 100 };
}

/* How large the picture gets at most, so that a file can be made from enough of it. */
export const largest = (look: Look, lens: Lens) => 1 / ((1 - lens.close) * (1 - Math.min(0.8, lens.grown + lens.steep * depthOf(look) * lens.focus)));
