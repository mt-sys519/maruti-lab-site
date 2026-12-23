/* A line drawn with a finger, turned into a region.
 *
 * What comes out has to be what was drawn. Most people go round the edge of a
 * thing, and often a little past where they started; the inside of that line is
 * the region, however thin or crooked it is. Some run once along a strand of
 * hair, or scrub over a whole sleeve; for them it is what the finger went over.
 *
 * The line is laid down on a fine grid, where it may cross itself as it likes,
 * and the outline is read back from there. That outline is far too fine to be
 * taken hold of, so a few points on it are picked out as handles; the shape
 * itself never depends on them. */

import { type Vec, SIDE } from "./mesh";

/* `seat` is where the number of the region goes. */
export type Outline = { polygon: Vec[]; handles?: number[]; seat?: Vec };

const span = (a: Vec, b: Vec) => Math.hypot(b.x - a.x, b.y - a.y);
const lengthOf = (line: Vec[]) => { let sum = 0; for (let i = 1; i < line.length; i++) sum += span(line[i - 1], line[i]); return sum; };
export function ringArea(list: Vec[]) { let sum = 0; list.forEach((a, i) => { const b = list[(i + 1) % list.length]; sum += a.x * b.y - b.x * a.y; }); return Math.abs(sum) / 2; }

/* Whoever goes round comes back past the beginning. The two ends are cut where
 * they meet, as long as only a little is lost by it. */
function meet(line: Vec[], near: number): { line: Vec[]; closed: boolean } {
  const total = lengthOf(line), end = line.length - 1; let head = 0, tail = end, least = Infinity, from = 0;
  for (let i = 0; i < end; i++) {
    if (i) from += span(line[i - 1], line[i]); if (from > total * 0.12) break;
    let to = 0;
    for (let j = end; j > i + 2; j--) { if (j < end) to += span(line[j], line[j + 1]); if (to > total * 0.2) break; const cost = span(line[i], line[j]) + (from + to) * 0.08; if (cost < least) { least = cost; head = i; tail = j; } }
  }
  return span(line[head], line[tail]) < near ? { line: line.slice(head, tail + 1), closed: true } : { line, closed: false };
}

/* How often the finger turned right round. Going about a thing does so hardly
 * ever, scrubbing over it at the end of every stroke. */
function reversals(line: Vec[], step: number) {
  const even: Vec[] = [line[0]]; for (const v of line) if (span(even[even.length - 1], v) >= step) even.push(v);
  let count = 0, last = -9;
  for (let i = 2; i + 2 < even.length; i++) { const ax = even[i].x - even[i - 2].x, ay = even[i].y - even[i - 2].y, bx = even[i + 2].x - even[i].x, by = even[i + 2].y - even[i].y; if (i - last > 3 && ax * bx + ay * by < -0.6 * Math.hypot(ax, ay) * Math.hypot(bx, by)) { count++; last = i; } }
  return count;
}

type Grid = { w: number; h: number; x: number; y: number; cell: number };
function drawn(line: Vec[], { w, h, x, y, cell }: Grid) {
  const on = new Uint8Array(w * h);
  for (let i = 0; i < line.length; i++) { const a = line[Math.max(0, i - 1)], b = line[i], steps = Math.max(1, Math.ceil(span(a, b) / cell * 1.5)); for (let s = 0; s <= steps; s++) { const t = s / steps; on[Math.round((a.y + (b.y - a.y) * t - y) / cell) * w + Math.round((a.x + (b.x - a.x) * t - x) / cell)] = 1; } }
  return on;
}
/* Everything the line goes round, however many times. */
function filled(line: Vec[], { w, h, x, y, cell }: Grid) {
  const on = new Uint8Array(w * h);
  for (let row = 0; row < h; row++) {
    const at = y + row * cell, hits: [number, number][] = [];
    for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const a = line[j], b = line[i]; if ((a.y <= at) !== (b.y <= at)) hits.push([a.x + (at - a.y) / (b.y - a.y) * (b.x - a.x), b.y > a.y ? 1 : -1]); }
    hits.sort((a, b) => a[0] - b[0]);
    for (let i = 0, turns = 0; i + 1 < hits.length; i++) { turns += hits[i][1]; if (turns) for (let c = Math.ceil((hits[i][0] - x) / cell), to = (hits[i + 1][0] - x) / cell; c <= to; c++) on[row * w + c] = 1; }
  }
  return on;
}
/* The distance of every cell from the nearest that is `on`, in cells. */
function away(on: Uint8Array, w: number, h: number, value = 1) {
  const W = w + 2, d = new Float32Array(W * (h + 2)).fill(1e6), D = Math.SQRT2, out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on[y * w + x] === value) d[(y + 1) * W + x + 1] = 0;
  for (let y = 1; y <= h; y++) for (let x = 1, i = y * W + 1; x <= w; x++, i++) { let v = d[i]; if (!v) continue; if (d[i - 1] + 1 < v) v = d[i - 1] + 1; if (d[i - W] + 1 < v) v = d[i - W] + 1; if (d[i - W - 1] + D < v) v = d[i - W - 1] + D; if (d[i - W + 1] + D < v) v = d[i - W + 1] + D; d[i] = v; }
  for (let y = h; y >= 1; y--) for (let x = w, i = y * W + w; x >= 1; x--, i--) { let v = d[i]; if (v) { if (d[i + 1] + 1 < v) v = d[i + 1] + 1; if (d[i + W] + 1 < v) v = d[i + W] + 1; if (d[i + W + 1] + D < v) v = d[i + W + 1] + D; if (d[i + W - 1] + D < v) v = d[i + W - 1] + D; d[i] = v; } out[(y - 1) * w + x - 1] = v; }
  return out;
}
const where = (d: Float32Array, is: (v: number) => boolean) => { const on = new Uint8Array(d.length); for (let i = 0; i < d.length; i++) if (is(d[i])) on[i] = 1; return on; };
const grown = (on: Uint8Array, w: number, h: number, by: number) => where(away(on, w, h), v => v <= by);
/* Narrow gaps closed, and the outside left where it is. */
const joined = (on: Uint8Array, w: number, h: number, by: number) => where(away(grown(on, w, h, by), w, h, 0), v => v > by);
const count = (on: Uint8Array) => { let sum = 0; for (let i = 0; i < on.length; i++) sum += on[i]; return sum; };

/* The edge of the largest piece, going round it from cell to cell. */
function edgeOf(on: Uint8Array, { w, h, x, y, cell }: Grid): Vec[] {
  const seen = new Uint8Array(w * h); let first = -1, most = 0;
  for (let i = 0; i < on.length; i++) if (on[i] && !seen[i]) { const pile = [i]; seen[i] = 1; let size = 0; while (pile.length) { const at = pile.pop()!; size++; const cx = at % w, cy = (at - cx) / w; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, ny = cy + dy, n = ny * w + nx; if (nx >= 0 && nx < w && ny >= 0 && ny < h && on[n] && !seen[n]) { seen[n] = 1; pile.push(n); } } } if (size > most) { most = size; first = i; } }
  const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], has = (cx: number, cy: number) => cx >= 0 && cx < w && cy >= 0 && cy < h && on[cy * w + cx];
  const out: Vec[] = []; let cx = first % w, cy = (first - cx) / w, way = 6; const sx = cx, sy = cy;
  for (let n = 0; n < w * h; n++) {
    out.push({ x: x + cx * cell, y: y + cy * cell }); let found = -1;
    for (let k = 0; k < 8; k++) { const d = (way + 6 + k) % 8; if (has(cx + DX[d], cy + DY[d])) { found = d; break; } }
    if (found < 0) break; cx += DX[found]; cy += DY[found]; way = found;
    if (cx === sx && cy === sy) break;
  }
  return out;
}
/* The steps of the grid and the shaking of the hand taken out, and nothing more. */
function calm(ring: Vec[], reach: number, gap: number): Vec[] {
  const n = ring.length, total = lengthOf([...ring, ring[0]]), sigma = Math.max(0.6, reach / (total / n)), side = Math.min(Math.floor(n / 4), Math.ceil(sigma * 2.5)), weights = Array.from({ length: side * 2 + 1 }, (_, i) => Math.exp(-((i - side) ** 2) / (2 * sigma * sigma))), sum = weights.reduce((a, b) => a + b, 0);
  const soft = ring.map((_, i) => { let x = 0, y = 0; for (let k = -side; k <= side; k++) { const v = ring[(i + k + n) % n], weight = weights[k + side]; x += v.x * weight; y += v.y * weight; } return { x: x / sum, y: y / sum }; });
  const long = lengthOf([...soft, soft[0]]), many = Math.max(16, Math.min(160, Math.round(long / gap))), out: Vec[] = [];
  for (let i = 0, walked = 0; i < n && out.length < many; i++) { const a = soft[i], b = soft[(i + 1) % n], step = span(a, b); while (out.length < many && out.length * long / many <= walked + step) { const t = step ? (out.length * long / many - walked) / step : 0; out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); } walked += step; }
  return out;
}
/* Handles go where the outline turns, first where it turns most, and never so
 * close together that a finger could not tell them apart. */
function handlesOf(ring: Vec[], apart: number, fine: number): number[] {
  const n = ring.length, step = lengthOf([...ring, ring[0]]) / n, room = Math.max(1, Math.round(apart / step)); let far = 0;
  ring.forEach((v, i) => { if (span(ring[0], v) > span(ring[0], ring[far])) far = i; }); let start = far;
  ring.forEach((v, i) => { if (span(ring[far], v) > span(ring[far], ring[start])) start = i; });
  const at = [far, start].sort((a, b) => a - b);
  while (at.length < 14) {
    let best = -1, most = 0;
    at.forEach((from, k) => { const to = k + 1 < at.length ? at[k + 1] : at[0] + n, a = ring[from], b = ring[to % n], long = span(a, b) || 1; for (let i = from + room; i <= to - room; i++) { const v = ring[i % n], off = Math.abs((b.x - a.x) * (v.y - a.y) - (b.y - a.y) * (v.x - a.x)) / long + (to - from) * step * 0.02; if (off > most) { most = off; best = i % n; } } });
    if (best < 0 || (most < fine && at.length >= 6)) break;
    at.push(best); at.sort((a, b) => a - b);
  }
  return at;
}

/* The middle of a thing, unless it is bent about its middle; then where it is
 * broadest, as near to there as can be. */
function seatOf(on: Uint8Array, { w, h, x, y, cell }: Grid, room: number): Vec {
  const deep = away(on, w, h, 0); let mx = 0, my = 0, n = 0; for (let i = 0; i < on.length; i++) if (on[i]) { mx += i % w; my += Math.floor(i / w); n++; } mx /= n; my /= n;
  let best = Math.round(my) * w + Math.round(mx);
  if (deep[best] < room) { let most = -Infinity; for (let i = 0; i < on.length; i++) if (on[i]) { const v = Math.min(deep[i], room) * 4 - Math.hypot(i % w - mx, Math.floor(i / w) - my); if (v > most) { most = v; best = i; } } }
  return { x: Math.max(0, Math.min(SIDE, x + best % w * cell)), y: Math.max(0, Math.min(SIDE, y + Math.floor(best / w) * cell)) };
}

/* `unit` is how much of the picture one pixel on the screen covers, so that a
 * line means the same drawn small on a phone or brought close. */
export function traceToRegion(path: Vec[], unit: number): Outline | null {
  const xs = path.map(p => p.x), ys = path.map(p => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys), wide = Math.max(...xs) - x0, high = Math.max(...ys) - y0;
  if (path.length < 3 || Math.max(wide, high) < 16 * unit) return null;
  const { line, closed } = meet(path, 40 * unit), long = lengthOf(line), gap = closed ? 0 : span(line[0], line[line.length - 1]);
  const margin = 44 * unit, cell = Math.max(0.5 * unit, (Math.max(wide, high) + margin * 2) / 260), grid: Grid = { cell, x: x0 - margin, y: y0 - margin, w: Math.ceil((wide + margin * 2) / cell) + 1, h: Math.ceil((high + margin * 2) / cell) + 1 }, { w, h } = grid;
  const within = filled(line, grid), area = count(within) * cell * cell, stroke = drawn(line, grid), turns = reversals(line, 5 * unit), body = 8 * unit / cell;
  /* As round as a circle is 1, a line that never comes back is next to 0. */
  const round = area * 4 * Math.PI / (long + gap) ** 2;
  let on: Uint8Array;
  const over = turns >= 2 && !(closed && turns < 3) ? (() => { const swept = grown(stroke, w, h, body).map((v, i) => v | within[i]), close = Math.max(12 * unit, Math.min(38 * unit, 0.75 * wide * high / long)) / cell; return joined(swept, w, h, close); })() : null;
  if (over && area < count(over) * cell * cell * 0.62) on = over;
  else if (gap > long * 0.8 || (gap > long * 0.25 && round < 0.35) || area / long < 2.5 * unit) on = joined(grown(stroke, w, h, body), w, h, 4 * unit / cell);
  else on = within.map((v, i) => v | stroke[i]);
  const ring = edgeOf(on, grid); if (ring.length < 8) return null;
  const polygon = calm(ring, 2 * unit, Math.max(3 * unit, 4)).map(p => ({ x: Math.max(0, Math.min(SIDE, p.x)), y: Math.max(0, Math.min(SIDE, p.y)) }));
  return { polygon, handles: handlesOf(polygon, 30 * unit, 5 * unit), seat: seatOf(on, grid, 16 * unit / cell) };
}
