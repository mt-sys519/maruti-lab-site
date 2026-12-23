/* Where the light of a hand mirror is at any moment.
 *
 * The line that was drawn is the way the light goes: out and back along an open
 * one, round and round a closed one. A single touch is a mirror held still, or
 * as still as a hand can. Everything it does closes within one loop. */

import { type Vec, SIDE } from "./mesh";
import type { PeekLayers } from "./peek";
import type { Spot } from "./stage";

type Box = { x: number; y: number; width: number; height: number };
export type MirrorPoint = { x: number; y: number; amplitude: number; stiffness: number; damping: number; radius: number; feather: number; whole: number; impact?: number; scale?: number; path?: Vec[] };
export type Finger = { x: number; y: number; depth: number; hold: number; on: boolean };
/* One trip, out and back, at the ordinary speed. */
export const MIRROR_SECONDS = 6;
const COUNT = 97, TAU = Math.PI * 2;

const length = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
export function curveOf(path: Vec[], closed: boolean) {
  if (path.length < 3) return path;
  const last = path.length - 1, at = (i: number) => closed ? path[(i + path.length) % path.length] : path[Math.max(0, Math.min(last, i))], out: Vec[] = [];
  for (let i = 0; i < (closed ? path.length : last); i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; for (let s = 0; s < 8; s++) { const t = s / 8, t2 = t * t, t3 = t2 * t, mix = (k: "x" | "y") => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3); out.push({ x: mix("x"), y: mix("y") }); } }
  out.push(closed ? path[0] : path[last]);
  return out;
}
/* A line that comes back to where it began is meant to be gone round. */
export function closes(path: Vec[]) { let long = 0; for (let i = 1; i < path.length; i++) long += length(path[i - 1], path[i]); return path.length > 3 && length(path[0], path[path.length - 1]) < Math.min(90, long * 0.22); }
function even(line: Vec[], count: number) {
  const walked = [0]; for (let i = 1; i < line.length; i++) walked.push(walked[i - 1] + length(line[i - 1], line[i]));
  const total = walked[walked.length - 1], out: Vec[] = []; let i = 1;
  for (let n = 0; n < count; n++) { const want = total * n / (count - 1); while (i < line.length - 1 && walked[i] < want) i++; const t = Math.min(1, (want - walked[i - 1]) / Math.max(1e-6, walked[i] - walked[i - 1])), a = line[i - 1], b = line[i]; out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
  return out;
}

/* What a finger drew, as a line of a few knots; null for a mere touch. */
export function traceToPath(raw: Vec[], unit: number): Vec[] | null {
  const xs = raw.map(p => p.x), ys = raw.map(p => p.y);
  if (raw.length < 3 || Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < 16 * unit) return null;
  let line = raw; for (let pass = 0; pass < 2; pass++) line = line.map((p, i) => i && i < line.length - 1 ? { x: (line[i - 1].x + p.x * 2 + line[i + 1].x) / 4, y: (line[i - 1].y + p.y * 2 + line[i + 1].y) / 4 } : p);
  let long = 0; for (let i = 1; i < line.length; i++) long += length(line[i - 1], line[i]);
  return even(line, Math.max(2, Math.min(12, Math.round(long / 75) + 1))).map(p => ({ x: Math.max(0, Math.min(SIDE, p.x)), y: Math.max(0, Math.min(SIDE, p.y)) }));
}

/* How near the thing under the light is, taken over a little ground so that a
 * thin line in the picture does not make the light jump. */
export function nearness(layers: PeekLayers | null, area: Box, spot: Vec) {
  if (!layers) return 0.5;
  const { width: w, height: h, relief } = layers, x = (spot.x - area.x) / area.width * w, y = (spot.y - area.y) / area.height * h, r = Math.max(w, h) / 50; let sum = 0;
  for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) sum += relief[(Math.round(Math.max(0, Math.min(h - 1, y + v * r / 2))) * w + Math.round(Math.max(0, Math.min(w - 1, x + u * r / 2)))) * 4 + 3];
  return sum / 25 / 255;
}

type Way = { layers: PeekLayers | null; area: string; closed: boolean; spots: Vec[]; depths: number[] };
const ways = new WeakMap<Vec[], Way>();
function wayOf(path: Vec[], layers: PeekLayers | null, area: Box): Way {
  const where = [area.x, area.y, area.width].join(), known = ways.get(path);
  if (known && known.layers === layers && known.area === where) return known;
  const closed = closes(path), spots = even(curveOf(closed ? path.slice(0, -1) : path, closed), COUNT); let depths = spots.map(spot => nearness(layers, area, spot));
  /* Climbing from the floor onto a knee is a movement, not a leap. */
  for (let pass = 0; pass < 3; pass++) { const was = depths, at = (i: number) => was[closed ? (i + COUNT - 1) % (COUNT - 1) : Math.max(0, Math.min(COUNT - 1, i))]; depths = was.map((_, i) => { let sum = 0; for (let k = -3; k <= 3; k++) sum += at(i + k); return sum / 7; }); }
  const way = { layers, area: where, closed, spots, depths };
  ways.set(path, way);
  return way;
}

/* `turns` says how many trips each light has made. */
export function spotsAt(points: MirrorPoint[], turns: number[], layers: PeekLayers | null, area: Box, finger: Finger | null): Spot[] {
  return points.map((point, index) => {
    const t = turns[index], a = t * TAU, s = point.scale ?? 1; let x: number, y: number, depth: number;
    if (point.path && point.path.length > 1) {
      const way = wayOf(point.path, layers, area), share = way.closed ? ((t % 1) + 1) % 1 : 0.5 - 0.5 * Math.cos(a), at = share * (COUNT - 1), i = Math.min(COUNT - 2, Math.floor(at)), k = at - i;
      x = way.spots[i].x * (1 - k) + way.spots[i + 1].x * k; y = way.spots[i].y * (1 - k) + way.spots[i + 1].y * k; depth = way.depths[i] * (1 - k) + way.depths[i + 1] * k;
    } else { x = point.x + (Math.sin(a) * 15 + Math.sin(a * 2 + 0.7) * 6) * s; y = point.y + Math.sin(a * 2) * 6 * s; depth = nearness(layers, area, point); }
    if (finger && !index && finger.hold > 0.001) { const k = finger.hold; x += (finger.x - x) * k; y += (finger.y - y) * k; depth += (finger.depth - depth) * k; }
    /* A hand is never quite still. */
    x += (Math.sin(a * 5 + 0.4) * 1.5 + Math.sin(a * 11 + 2) * 0.7) * s; y += (Math.sin(a * 7 + 1.1) * 1.4 + Math.sin(a * 13) * 0.5) * s;
    return { x, y, depth, radius: Math.max(10, point.radius) * (0.74 + 0.52 * depth), strength: Math.max(0, point.amplitude) / 60, soft: Math.min(0.95, (0.03 + point.feather / 60 * 0.75) * (1.3 - 0.6 * depth)), turn: 0.35 + 0.2 * Math.sin(a), flat: 0.86 + 0.06 * Math.sin(a * 2 + 1), heat: Math.max(0, Math.min(1, (point.stiffness - 5) / 85)), ripple: 1, clock: a * 2 };
  });
}
/* Where the glass is held, to the left or the right of the eye and a little
 * below it, and how far that shifts near things against far ones. */
export function mirrorSide(impact: number) { const a = (impact - 50) / 50 * 1.25; return { x: -Math.sin(a) * 0.17, y: -Math.cos(a) * 0.17 * 0.8 }; }
/* How much of the picture's own light is left about the mirror's. At the end of
 * the slider next to nothing is, and only what the mirror finds can be seen. */
export const dimness = (whole: number) => 0.012 + 0.988 * Math.max(0, 1 - whole / 100) ** 1.15;
