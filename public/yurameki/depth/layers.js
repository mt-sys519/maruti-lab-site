/* Gets a picture ready to be looked into: settles where its edges are, makes
 * whoever stands in front one piece, and paints a second sheet with what may
 * lie behind them. Runs beside the page, on the device. */
const SPREAD = 0.1; // a step in depth this large counts as an edge

function prepare(rgb, d, w, h) {
  const n = w * h, R = Math.round(0.06 * Math.max(w, h)), near4 = [1, -1, w, -w];
  /* Edges are soft in the reading, and lie a little off the drawn ones. Every
   * place in the soft band takes the depth of a settled place close by whose
   * colours it shares: there may be three things there, not just two. */
  const B = Math.round(Math.max(w, h) / 90), P = Math.round(B * 0.4), lo = slide(d, w, h, B, Math.min), hi = slide(d, w, h, B, Math.max), sl = slide(d, w, h, P, Math.min), sh = slide(d, w, h, P, Math.max), D = d.slice(), band = new Uint8Array(n), wide0 = B + P;
  for (let i = 0; i < n; i++) if (hi[i] - lo[i] > SPREAD && sh[i] - sl[i] > 0.035) band[i] = 1;
  const costs = new Float32Array(5), found = new Float32Array(5), sorted = new Float32Array(5);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!band[i]) continue; const r = rgb[i * 4], g2 = rgb[i * 4 + 1], b = rgb[i * 4 + 2]; costs.fill(1e9); let got = 0;
    for (let v = -wide0; v <= wide0; v += 2) { const Y = y + v; if (Y < 0 || Y >= h) continue; for (let u = -wide0; u <= wide0; u += 2) { const X = x + u; if (X < 0 || X >= w) continue; const j = Y * w + X; const e = Math.max(0, sh[j] - sl[j] - 0.06) * 230 + Math.abs(rgb[j * 4] - r) + Math.abs(rgb[j * 4 + 1] - g2) + Math.abs(rgb[j * 4 + 2] - b) + (Math.abs(u) + Math.abs(v)) * 1.2 + Math.abs(d[j] - d[i]) * 110; if (e >= costs[4]) continue; let q = 4; while (q > 0 && costs[q - 1] > e) { costs[q] = costs[q - 1]; found[q] = found[q - 1]; q--; } costs[q] = e; found[q] = d[j]; got++; } }
    if (got >= 5) { sorted.set(found); sorted.sort(); D[i] = sorted[2]; } }
  for (let pass = 0; pass < 2; pass++) { const was = D.slice(), nine = new Float32Array(25); for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; if (!band[i]) continue; let k = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) nine[k++] = was[i + v * w + u]; nine.sort(); D[i] = nine[13]; } }
  /* The drawn outline belongs to the thing it outlines. */
  { const wide = slide(D, w, h, 3, Math.max); for (let i = 0; i < n; i++) if (wide[i] - D[i] > SPREAD) D[i] = wide[i]; }
  plates(D, w, h);
  /* What lies behind is the farthest scenery in reach, not the nearest fold of
   * the thing in front. */
  /* From every edge, walk in under the nearer thing, carrying the place on the
   * far side it started from. */
  const from = new Int32Array(n).fill(-1), dist = new Float32Array(n).fill(1e9), cost = new Float32Array(n).fill(1e9); let queue = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; for (const o of near4) if (D[i + o] > D[i] + SPREAD) { from[i] = i; dist[i] = 0; cost[i] = D[i] * R * 0.35; queue.push(i); break; } }
  const around = [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1];
  for (let step = 0; step < R * 1.5 && queue.length; step++) { const next = []; for (const i of queue) { const s = from[i], x = i % w, y = (i / w) | 0; if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue; for (const o of around) { const j = i + o; if (D[j] < D[s] + SPREAD * 0.8) continue; const dx = j % w - s % w, dy = ((j / w) | 0) - ((s / w) | 0), e = Math.hypot(dx, dy); const paid = e + D[s] * R * 0.35; if (e < R && paid < cost[j] - 0.01) { cost[j] = paid; dist[j] = e; from[j] = s; next.push(j); } } } queue = next; }
  /* The scenery is folded over the edge like a mirror: it keeps its grain,
   * where a blur would leave a smear. */
  const fill = new Float32Array(n * 3), D2 = D.slice(), hole = new Uint8Array(n), clear = 5;
  for (let i = 0; i < n; i++) { fill[i * 3] = rgb[i * 4]; fill[i * 3 + 1] = rgb[i * 4 + 1]; fill[i * 3 + 2] = rgb[i * 4 + 2]; }
  for (let i = 0; i < n; i++) { const s = from[i]; if (s < 0 || dist[i] <= 0) continue; hole[i] = 1; const x = i % w, y = (i / w) | 0, sx = s % w, sy = (s / w) | 0, len = Math.max(1, dist[i]), ux = (sx - x) / len, uy = (sy - y) / len; let best = s;
    for (let k = len + clear; k >= clear; k *= 0.7) { const qx = Math.round(sx + ux * k), qy = Math.round(sy + uy * k); if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue; const q = qy * w + qx; if (Math.abs(D[q] - D[s]) < SPREAD && !(from[q] >= 0 && dist[q] > 0)) { best = q; break; } }
    for (let k = 0; k < 3; k++) fill[i * 3 + k] = rgb[best * 4 + k]; D2[i] = D[s]; }
  /* Rough joins between neighbouring folds are eased, deeper in, more. */
  for (let pass = 0; pass < 6; pass++) { const was = fill.slice(), wd = D2.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!hole[i]) continue; const a = Math.min(0.75, dist[i] / 24), used = near4.filter(o => hole[i + o] || Math.abs(D[i + o] - D2[i]) < SPREAD); if (!used.length) continue; for (let k = 0; k < 3; k++) { let m = 0; for (const o of used) m += was[(i + o) * 3 + k]; fill[i * 3 + k] = was[i * 3 + k] * (1 - a) + m / used.length * a; } let m = 0; for (const o of used) m += wd[i + o]; D2[i] = wd[i] * 0.4 + m / used.length * 0.6; } }
  /* The third number is the nearest thing within reach of each place, so that a
   * line of sight need not be followed through empty air. */
  const ahead = slide(D, w, h, Math.round(0.05 * Math.max(w, h)), Math.max), back = new Uint8Array(n * 4), depth = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) back[i * 4 + k] = fill[i * 3 + k]; back[i * 4 + 3] = 255; depth[i * 4] = Math.round(D[i] * 255); depth[i * 4 + 1] = Math.round(D2[i] * 255); depth[i * 4 + 2] = Math.min(255, Math.ceil(ahead[i] * 255) + 1); depth[i * 4 + 3] = 255; }
  return { width: w, height: h, back, depth };
}

/* Whoever stands in front of the scenery is moved in one piece, like a figure
 * cut from card. Left with a depth of its own for hand, sleeve and umbrella, a
 * body bends as the eye moves, and on a person that is seen at once. Ground and
 * walls run off into the distance without a step and keep all their depth. */
const FLAT = 0.06, STEP = 0.15, SAME = 0.32;
function plates(D, w, h) {
  const n = w * h, near4 = [1, -1, w, -w], lo = slide(D, w, h, 1, Math.min), hi = slide(D, w, h, 1, Math.max), label = new Int32Array(n).fill(-1), sizes = [], stack = [];
  for (let i = 0; i < n; i++) { if (label[i] >= 0 || hi[i] - lo[i] > 0.1) continue; const id = sizes.length; let size = 0; label[i] = id; stack.push(i); while (stack.length) { const c = stack.pop(), x = c % w; size++; for (const o of near4) { const j = c + o; if (j < 0 || j >= n || (o === 1 && x === w - 1) || (o === -1 && x === 0) || label[j] >= 0 || hi[j] - lo[j] > 0.1 || Math.abs(D[j] - D[c]) > 0.03) continue; label[j] = id; stack.push(j); } } sizes.push(size); }
  /* Edges and crumbs go to whichever real piece beside them is nearest in depth. */
  for (let i = 0; i < n; i++) if (label[i] >= 0 && label[i] >= 0 && sizes[label[i]] < n * 0.0008) label[i] = -1;
  const owner = new Float32Array(n); for (let i = 0; i < n; i++) owner[i] = D[i];
  for (let round = 0, left = 1; round < 200 && left; round++) { left = 0; const add = []; for (let i = 0; i < n; i++) { if (label[i] >= 0) continue; let best = -1, gap = round < 40 ? 0.12 : 9; const x = i % w; for (const o of near4) { const j = i + o; if (j < 0 || j >= n || (o === 1 && x === w - 1) || (o === -1 && x === 0) || label[j] < 0) continue; const e = Math.abs(owner[j] - D[i]); if (e < gap) { gap = e; best = label[j]; } } if (best >= 0) add.push(i, best); else left++; } if (!add.length && round >= 40) break; for (let k = 0; k < add.length; k += 2) label[add[k]] = add[k + 1]; }
  const count = sizes.length, bins = new Map(); for (let i = 0; i < n; i++) { const l = label[i]; if (l < 0) continue; let b = bins.get(l); if (!b) bins.set(l, b = new Uint32Array(256)); b[Math.round(D[i] * 255)]++; }
  const level = (b, part) => { let t = 0, m = 0; for (const v of b) t += v; for (let k = 0; k < 256; k++) { m += b[k]; if (m >= t * part) return k / 255; } return 0; }, middle = b => level(b, 0.5), mid = new Map([...bins].map(([l, b]) => [l, middle(b)]));
  /* How each pair of pieces meets: how long the join, and which side is nearer. */
  const joins = new Map(); for (let i = 0; i < n - w; i++) for (const o of [1, w]) { if (o === 1 && i % w === w - 1) continue; const a = label[i], b = label[i + o]; if (a === b || a < 0 || b < 0) continue; const [p, q, d] = a < b ? [a, b, D[i] - D[i + o]] : [b, a, D[i + o] - D[i]], key = p * count + q, j = joins.get(key) || { p, q, long: 0, drop: 0 }; j.long++; j.drop += d; joins.set(key, j); }
  const stands = (own) => { let all = 0, over = 0; for (const j of joins.values()) { const p = own(j.p), q = own(j.q); if (p === q) continue; const d = j.drop / j.long; if (p) { all += j.long; if (d > STEP) over += j.long; } else if (q) { all += j.long; if (-d > STEP) over += j.long; } } return all ? over / all : 0; };
  const root = new Map([...bins.keys()].map(l => [l, l])), find = l => { while (root.get(l) !== l) l = root.get(l); return l; }, alone = new Map([...bins.keys()].map(l => [l, stands(k => k === l)]));
  for (const j of [...joins.values()].sort((a, b) => b.long - a.long)) if (alone.get(j.p) > 0.3 && alone.get(j.q) > 0.3 && j.long > 12 && Math.abs(mid.get(j.p) - mid.get(j.q)) < SAME) { const a = find(j.p), b = find(j.q); if (a !== b) root.set(a, b); }
  const groups = new Map(); for (const l of bins.keys()) { const g = find(l); groups.set(g, [...(groups.get(g) || []), l]); }
  const flat = new Map(); for (const [, list] of groups) { const set = new Set(list), share = stands(l => set.has(l)), total = new Uint32Array(256); for (const l of list) bins.get(l).forEach((v, k) => total[k] += v); const m = middle(total); /* A piece that also holds things far behind it has leaked out through a soft edge, and is let be. */ if (share > 0.7 && m - level(total, 0.04) < 0.36) for (const l of list) flat.set(l, m); }
  for (let i = 0; i < n; i++) { const m = flat.get(label[i]); if (m !== undefined) D[i] = m + (D[i] - m) * FLAT; }
 
}
/* The least or greatest value within r of each place, in time that does not grow
 * with r: running values from both ends of blocks as long as the window. */
function slide(src, w, h, r, pick) {
  const span = 2 * r + 1, mid = new Float32Array(w * h), out = new Float32Array(w * h), none = pick(0, 1) === 0 ? 2 : -1;
  const pass = (from, to, lines, length, step, next) => {
    const size = length + 2 * r, line = new Float32Array(size), left = new Float32Array(size), right = new Float32Array(size);
    for (let l = 0; l < lines; l++) {
      const base = l * next; line.fill(none); for (let i = 0; i < length; i++) line[i + r] = from[base + i * step];
      for (let i = 0; i < size; i++) left[i] = i % span ? pick(left[i - 1], line[i]) : line[i];
      for (let i = size - 1; i >= 0; i--) right[i] = i === size - 1 || (i + 1) % span === 0 ? line[i] : pick(right[i + 1], line[i]);
      for (let i = 0; i < length; i++) to[base + i * step] = pick(right[i], left[i + 2 * r]);
    }
  };
  pass(src, mid, h, w, 1, w); pass(mid, out, w, h, w, 1);
  return out;
}

self.onmessage = ({ data: { id, rgb, depth, width, height } }) => {
  try { const layers = prepare(rgb, depth, width, height); self.postMessage({ id, layers }, [layers.back.buffer, layers.depth.buffer]); }
  catch (error) { console.error(error); self.postMessage({ id, failed: true }); }
};
