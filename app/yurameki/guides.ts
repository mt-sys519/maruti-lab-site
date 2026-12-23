/* The marks on the picture while something is being placed or shaped.
 *
 * Panels and buttons are styled in studio.css and read var(--...). A canvas
 * cannot: it wants a real colour, so the few it needs are written out here, and
 * are meant to agree with the stylesheet's palette. */

import type { Vec } from "./mesh";
import { closes, curveOf } from "./mirror";
import type { Box } from "./picture";
import { type Kind, type Place, knotsOf, lightHandle, pondHandle, shapeOf } from "./motions";

const WHITE = "#ffffff", RED = "#e0402a", GOLD = "#c07c1b", WATER = "#1d7e86";
const INK: Record<Kind, { full: string; soft: string; pale: string }> = {
  breath: { full: RED, soft: "rgba(168,92,88,.62)", pale: WHITE }, flutter: { full: RED, soft: "rgba(168,92,88,.62)", pale: WHITE },
  light: { full: GOLD, soft: "rgba(176,138,62,.88)", pale: "#fff8e8" }, mirror: { full: GOLD, soft: "rgba(176,138,62,.88)", pale: WHITE },
  ripple: { full: WATER, soft: "rgba(29,126,134,.82)", pale: "#f4faf7" }, snow: { full: WATER, soft: WATER, pale: WHITE },
};
export type Draft = { line: Vec[]; drawing: boolean };
/* `unit` keeps every mark the same size under the finger, however large or small
 * the picture is shown; `touch` makes them large enough for one. */
export type Marks = { kind: Kind; frame: Box; places: Place[]; selected: number | null; draft: Draft | null; unit: number; touch: boolean; handles: boolean; strength: number };

export function drawGuides(g: CanvasRenderingContext2D, { kind, frame, places, selected, draft, unit: u, touch, handles, strength }: Marks) {
  if (kind === "snow" || strength <= 0) return;
  const ink = INK[kind], own = places.find(place => place.id === selected), trace = (line: Vec[], closed = false) => { g.beginPath(); line.forEach((v, i) => i ? g.lineTo(v.x, v.y) : g.moveTo(v.x, v.y)); if (closed) g.closePath(); }, stroke = (colour: string, width: number, dash?: number[]) => { g.setLineDash((dash ?? []).map(v => v * u)); g.strokeStyle = colour; g.lineWidth = width * u; g.stroke(); g.setLineDash([]); };
  const knob = (v: Vec, size: number) => { g.beginPath(); g.arc(v.x, v.y, size * u, 0, Math.PI * 2); g.fillStyle = ink.pale; g.fill(); stroke(ink.full, 2); };
  g.save(); g.globalAlpha = strength; g.lineCap = g.lineJoin = "round";
  if (own && (kind === "light" || kind === "ripple")) {
    const lit = kind === "light" ? lightHandle(own, frame) : null, pond = kind === "ripple" ? pondHandle(own, frame) : null, at = (lit ?? pond)!.at;
    g.beginPath(); if (lit) g.ellipse(own.x, own.y, own.radius * lit.aspect, own.radius, lit.angle, 0, Math.PI * 2); else g.arc(own.x, own.y, pond!.radius, 0, Math.PI * 2);
    stroke(ink.soft, 2, [8, 8]);
    if (handles) { trace([own, at]); stroke(ink.soft, 1.5); knob(at, touch ? 16 : 7); }
  }
  for (const place of places) {
    const mine = place.id === selected, shape = shapeOf(place);
    if (shape) { trace(shape, true); if (mine) { g.fillStyle = "#e0402a26"; g.fill(); stroke(ink.full, 3); } else stroke(ink.soft, 1.5, [6, 6]); }
    if (place.path) { const round = closes(place.path); trace(curveOf(round ? place.path.slice(0, -1) : place.path, round)); if (mine) { stroke(WHITE, 5); stroke(ink.full, 2.6); } else stroke(ink.soft, 1.8, [7, 7]); }
  }
  if (own && handles) for (const v of knotsOf(own)) knob(v, touch ? 12.5 : 6);
  if (draft?.line.length) {
    trace(draft.line);
    if (draft.drawing) { stroke(WHITE, touch ? 13 : 8); stroke(ink.full, touch ? 7 : 4); }
    else { stroke(ink.full, 3, [8, 6]); for (const v of draft.line) { g.beginPath(); g.arc(v.x, v.y, (touch ? 13 : 7) * u, 0, Math.PI * 2); g.fillStyle = ink.full; g.fill(); stroke(WHITE, 2); } }
  }
  if (!draft?.drawing) places.forEach((place, index) => {
    const mine = place.id === selected, size = touch ? mine ? 24 : 21 : mine ? 13 : 11;
    g.beginPath(); g.arc(place.x, place.y, size * u, 0, Math.PI * 2); g.fillStyle = mine ? ink.full : kind === "breath" || kind === "flutter" ? "rgba(20,21,15,.82)" : ink.soft; g.fill(); stroke(WHITE, 2);
    g.fillStyle = WHITE; g.font = `700 ${(touch ? 25 : 13) * u}px system-ui`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(index + 1), place.x, place.y + 0.5 * u);
  });
  g.restore();
}
/* The place that is looked at: a ring, so that the eye or the flower that was
 * chosen can still be seen in it. */
export function drawCentre(g: CanvasRenderingContext2D, at: Vec, u: number, touch: boolean, strength: number) {
  const radius = (touch ? 25 : 14) * u, line = (from: number, to: number) => { g.beginPath(); for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { g.moveTo(at.x + x * from, at.y + y * from); g.lineTo(at.x + x * to, at.y + y * to); } };
  g.save(); g.globalAlpha = strength; g.lineCap = "round"; g.setLineDash([]);
  for (const [colour, width] of [["rgba(20,21,15,.45)", touch ? 8 : 4.6], [WHITE, touch ? 4.6 : 2.6]] as const) { g.strokeStyle = colour; g.lineWidth = width * u; g.beginPath(); g.arc(at.x, at.y, radius, 0, Math.PI * 2); g.stroke(); line(radius, radius * 1.42); g.stroke(); }
  g.beginPath(); g.arc(at.x, at.y, (touch ? 5 : 2.8) * u, 0, Math.PI * 2); g.fillStyle = RED; g.fill(); g.strokeStyle = WHITE; g.lineWidth = (touch ? 2.6 : 1.5) * u; g.stroke();
  g.restore();
}
/* What a finger has hold of. */
export type Grip = { id: number; what: "whole" | "handle" | "knot"; knot?: number };
export function gripAt(q: Vec, kind: Kind, frame: Box, places: Place[], selected: number | null, near: { knot: number; number: number; handle: number }): Grip | null {
  const own = places.find(place => place.id === selected), gap = (v: Vec) => Math.hypot(q.x - v.x, q.y - v.y);
  if (own && kind === "light" && gap(lightHandle(own, frame).at) < near.handle) return { id: own.id, what: "handle" };
  if (own && kind === "ripple" && gap(pondHandle(own, frame).at) < near.handle) return { id: own.id, what: "handle" };
  let knot = -1, least = near.knot; if (own) knotsOf(own).forEach((v, i) => { if (gap(v) < least) { least = gap(v); knot = i; } });
  const place = [...places].reverse().find(place => gap(place) < near.number);
  if (own && knot >= 0 && (!place || least <= gap(place))) return { id: own.id, what: "knot", knot };
  return place ? { id: place.id, what: "whole" } : null;
}
/* Nothing is to be dragged out from behind the frame, where it could not be
 * taken hold of again. */
export const within = (v: Vec, frame: Box, margin = 0): Vec => ({ x: Math.max(frame.x + margin, Math.min(frame.x + frame.width - margin, v.x)), y: Math.max(frame.y + margin, Math.min(frame.y + frame.height - margin, v.y)) });
