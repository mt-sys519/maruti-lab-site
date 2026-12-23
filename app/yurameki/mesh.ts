/* The net a picture is pinned to while part of it breathes, flutters or ripples.
 *
 * Where each knot of the net is, and how much each traced region moves it, only
 * changes when a region does; so that is worked out once and kept, and a frame
 * is left with nothing but adding up. */

export type Vec = { x: number; y: number };
export type Net = { cells: number; rest: Float32Array; at: Float32Array; order: Uint16Array };
export type Region = { x: number; y: number; radius: number; feather: number; outer: number; polygon?: Vec[] };
export type Bounds = { x: number; y: number; width: number; height: number };
export const SIDE = 720;

const nets = new Map<number, Net>();
export function netOf(cells: number): Net {
  const known = nets.get(cells);
  if (known) return known;
  const across = cells + 1, rest = new Float32Array(across * across * 2), order = new Uint16Array(cells * cells * 6);
  for (let y = 0, i = 0; y < across; y++) for (let x = 0; x < across; x++) { rest[i++] = x / cells * SIDE; rest[i++] = y / cells * SIDE; }
  for (let y = 0, i = 0; y < cells; y++) for (let x = 0; x < cells; x++) { const a = y * across + x, b = a + 1, c = a + across, d = c + 1; for (const v of [a, b, c, b, d, c]) order[i++] = v; }
  const net = { cells, rest, at: rest.slice(), order };
  nets.set(cells, net);
  return net;
}

/* Nothing outside the picture is ever to be drawn in over its edge, so the net
 * is held still along it. */
const held = new Map<string, Float32Array>();
export function edgeHold(net: Net, bounds: Bounds) {
  const x0 = Math.max(0, bounds.x), y0 = Math.max(0, bounds.y), x1 = Math.min(SIDE, bounds.x + bounds.width), y1 = Math.min(SIDE, bounds.y + bounds.height), key = [net.cells, x0, y0, x1, y1].map(v => v.toFixed(1)).join(), known = held.get(key);
  if (known) return known;
  const made = new Float32Array(net.rest.length / 2);
  for (let i = 0; i < made.length; i++) { const x = net.rest[i * 2], y = net.rest[i * 2 + 1]; made[i] = Math.min(1, Math.max(0, Math.min(x - x0, y - y0, x1 - x, y1 - y) / 32)); }
  if (held.size > 6) held.clear();
  held.set(key, made);
  return made;
}

/* How much a region has hold of each knot. The knots stand closer together
 * than they once did, and the same easing between them is put back by hand:
 * the movement follows the traced line instead of the net, and is as soft. */
const grips = new WeakMap<Vec[], { key: string; grip: Float32Array }>(), round = new Map<string, Float32Array>();
export function gripOf(net: Net, region: Region, shape: Vec[] | undefined): Float32Array {
  const across = net.cells + 1, count = across * across;
  if (!shape) {
    const key = [net.cells, region.x, region.y, region.radius].join(), known = round.get(key);
    if (known) return known;
    const made = new Float32Array(count);
    for (let i = 0; i < count; i++) made[i] = Math.exp(-((net.rest[i * 2] - region.x) ** 2 + (net.rest[i * 2 + 1] - region.y) ** 2) / (2 * region.radius * region.radius));
    if (round.size > 8) round.clear();
    round.set(key, made);
    return made;
  }
  const key = [net.cells, region.feather, region.outer].join(), known = grips.get(shape);
  if (known?.key === key) return known.grip;
  /* Only close to the line does it matter how far away it is, so each stretch of
   * it is measured to the knots about it and to no others. */
  const raw = new Float32Array(count), cell = SIDE / net.cells, out = Math.max(0, region.outer), soft = Math.max(1, region.feather), far = Math.max(out, soft), gaps = new Float32Array(count).fill(Infinity), low = (v: number) => Math.max(0, Math.ceil((v - far) / cell)), high = (v: number) => Math.min(net.cells, Math.floor((v + far) / cell));
  for (let i = 0; i < shape.length; i++) {
    const a = shape[i], b = shape[(i + 1) % shape.length], dx = b.x - a.x, dy = b.y - a.y, length = dx * dx + dy * dy || 1;
    for (let y = low(Math.min(a.y, b.y)); y <= high(Math.max(a.y, b.y)); y++) for (let x = low(Math.min(a.x, b.x)); x <= high(Math.max(a.x, b.x)); x++) { const px = x * cell - a.x, py = y * cell - a.y, t = Math.max(0, Math.min(1, (px * dx + py * dy) / length)), e = Math.hypot(px - t * dx, py - t * dy), at = y * across + x; if (e < gaps[at]) gaps[at] = e; }
  }
  for (let y = 0; y <= net.cells; y++) {
    const py = y * cell, hits: number[] = []; for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) { const a = shape[i], b = shape[j]; if ((a.y > py) !== (b.y > py)) hits.push((b.x - a.x) * (py - a.y) / (b.y - a.y) + a.x); }
    hits.sort((a, b) => a - b);
    for (let x = 0, passed = 0; x <= net.cells; x++) { while (passed < hits.length && hits[passed] <= x * cell) passed++; const at = y * across + x, gap = gaps[at]; raw[at] = passed % 2 ? Math.min(1, 0.5 + gap / (soft * 2)) : out > 0 ? Math.max(0, 0.5 * (1 - gap / out)) : 0; }
  }
  const half = new Float32Array(count), grip = new Float32Array(count), last = net.cells;
  for (let y = 0; y <= last; y++) for (let x = 0; x <= last; x++) { const i = y * across + x; half[i] = raw[i] * 0.5 + raw[x ? i - 1 : i] * 0.25 + raw[x < last ? i + 1 : i] * 0.25; }
  for (let y = 0; y <= last; y++) for (let x = 0; x <= last; x++) { const i = y * across + x; grip[i] = half[i] * 0.5 + half[y ? i - across : i] * 0.25 + half[y < last ? i + across : i] * 0.25; }
  grips.set(shape, { key, grip });
  return grip;
}

/* For the rare device without WebGL. Only the parts that have moved are laid
 * over the still picture. */
export function paintNet(g: CanvasRenderingContext2D, source: CanvasImageSource, net: Net) {
  const { rest, at, order } = net;
  for (let t = 0; t < order.length; t += 3) {
    const [a, b, c] = [order[t] * 2, order[t + 1] * 2, order[t + 2] * 2];
    if (Math.abs(at[a] - rest[a]) + Math.abs(at[a + 1] - rest[a + 1]) + Math.abs(at[b] - rest[b]) + Math.abs(at[b + 1] - rest[b + 1]) + Math.abs(at[c] - rest[c]) + Math.abs(at[c + 1] - rest[c + 1]) < 0.02) continue;
    const ux = rest[b] - rest[a], uy = rest[b + 1] - rest[a + 1], vx = rest[c] - rest[a], vy = rest[c + 1] - rest[a + 1], den = ux * vy - vx * uy, Ux = at[b] - at[a], Uy = at[b + 1] - at[a + 1], Vx = at[c] - at[a], Vy = at[c + 1] - at[a + 1];
    const m11 = (Ux * vy - Vx * uy) / den, m12 = (Uy * vy - Vy * uy) / den, m21 = (Vx * ux - Ux * vx) / den, m22 = (Vy * ux - Uy * vx) / den, cx = (at[a] + at[b] + at[c]) / 3, cy = (at[a + 1] + at[b + 1] + at[c + 1]) / 3;
    g.save(); g.beginPath();
    for (const i of [a, b, c]) g.lineTo(cx + (at[i] - cx) * 1.12, cy + (at[i + 1] - cy) * 1.12);
    g.closePath(); g.clip(); g.transform(m11, m12, m21, m22, at[a] - m11 * rest[a] - m21 * rest[a + 1], at[a + 1] - m12 * rest[a] - m22 * rest[a + 1]); g.drawImage(source, 0, 0, SIDE, SIDE); g.restore();
  }
}
