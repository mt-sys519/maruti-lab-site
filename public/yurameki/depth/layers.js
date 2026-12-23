/* Gets a picture ready to be looked into, or lit from the side: settles where
 * its edges are, makes whoever stands in front one piece, paints a second sheet
 * with what may lie behind them, and works out which way each part faces. Runs
 * beside the page, on the device. */
const SPREAD = 0.1; // a step in depth this large counts as an edge
const EVEN = 4, RIM = 5; // how far about an edge is evened out, and how much round a thing goes with it

function prepare(rgb, d, w, h) {
  const n = w * h, long = Math.max(w, h), D = even(settle(rgb, d, w, h), w, h), relief = facing(D, w, h);
  /* To be moved, the drawn outline belongs to the thing it outlines. To be lit
   * it does not: that thin rim is still the floor. */
  { const wide = most(D, w, h, RIM), slim = least(D, w, h, RIM); for (let i = 0; i < n; i++) if (wide[i] - slim[i] > SPREAD) D[i] = wide[i]; }
  plates(D, w, h);
  const { back, behind } = scenery(rgb, D, w, h);
  /* The third number is the nearest thing within reach of each place and the
   * fourth the farthest, so that a line of sight need not be followed through
   * empty air, nor looked for below the ground. */
  const reach = Math.round(0.05 * long), ahead = most(D, w, h, reach), below = least(D, w, h, reach), depth = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { depth[i * 4] = Math.round(D[i] * 255); depth[i * 4 + 1] = Math.round(behind[i] * 255); depth[i * 4 + 2] = Math.min(255, Math.ceil(ahead[i] * 255) + 1); depth[i * 4 + 3] = Math.max(0, Math.floor(below[i] * 255) - 1); }
  return { width: w, height: h, back, depth, relief };
}

/* Edges are soft in the reading, and lie a little off the drawn ones. Every
 * place in the soft band takes the depth of a settled place close by whose
 * colours it shares: there may be three things there, not just two. */
function settle(rgb, d, w, h) {
  const n = w * h, B = Math.round(Math.max(w, h) / 90), P = Math.round(B * 0.4), lo = least(d, w, h, B), hi = most(d, w, h, B), sl = least(d, w, h, P), sh = most(d, w, h, P), D = d.slice(), band = [], reach = B + P;
  for (let i = 0; i < n; i++) { if (hi[i] - lo[i] > SPREAD && sh[i] - sl[i] > 0.035) band.push(i); sh[i] = Math.max(0, sh[i] - sl[i] - 0.06) * 230; }
  /* Looked through from the closest outward, so that the search can stop as
   * soon as distance alone costs more than what has been found. */
  const steps = []; for (let v = -reach; v <= reach; v += 2) for (let u = -reach; u <= reach; u += 2) steps.push([u, v, (Math.abs(u) + Math.abs(v)) * 1.2]);
  steps.sort((a, b) => a[2] - b[2]);
  const U = Int32Array.from(steps, s => s[0]), V = Int32Array.from(steps, s => s[1]), far = Float32Array.from(steps, s => s[2]), costs = new Float32Array(5), found = new Float32Array(5);
  for (const i of band) {
    const x = i % w, y = (i / w) | 0, r = rgb[i * 4], g = rgb[i * 4 + 1], b = rgb[i * 4 + 2], own = d[i]; costs.fill(1e9); let got = 0;
    for (let k = 0; k < U.length; k++) {
      if (far[k] >= costs[4]) break;
      const X = x + U[k], Y = y + V[k]; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const j = Y * w + X; let e = far[k] + sh[j]; if (e >= costs[4]) continue;
      e += Math.abs(d[j] - own) * 110 + Math.abs(rgb[j * 4] - r) + Math.abs(rgb[j * 4 + 1] - g) + Math.abs(rgb[j * 4 + 2] - b); if (e >= costs[4]) continue;
      let q = 4; while (q > 0 && costs[q - 1] > e) { costs[q] = costs[q - 1]; found[q] = found[q - 1]; q--; } costs[q] = e; found[q] = d[j]; got++;
    }
    if (got >= 5) D[i] = nth(found, 5, 2);
  }
  const near = new Float32Array(25), was = D.slice();
  for (let pass = 0; pass < 2; pass++) {
    for (const i of band) { const x = i % w, y = (i / w) | 0; if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) continue; let k = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) near[k++] = was[i + v * w + u]; D[i] = nth(near, 25, 13); }
    for (const i of band) was[i] = D[i];
  }
  return D;
}

/* An edge that runs in and out from one point to the next would drag crumbs of
 * the scenery along with the thing in front, and leave dots of its outline
 * behind. Every place by an edge goes with the greater part of those about it. */
function even(D, w, h) {
  const n = w * h, r = EVEN, side = 2 * r + 1, near = new Float32Array(side * side), hi = most(D, w, h, r), lo = least(D, w, h, r), band = []; let was = D.slice(), now = D.slice();
  for (let i = 0; i < n; i++) if (hi[i] - lo[i] > SPREAD) band.push(i);
  for (let pass = 0; pass < 3; pass++) {
    for (const i of band) { const x = i % w, y = (i / w) | 0; let k = 0; for (let v = Math.max(-r, -y); v <= r && y + v < h; v++) for (let u = Math.max(-r, -x); u <= r && x + u < w; u++) near[k++] = was[i + v * w + u]; now[i] = nth(near, k, k >> 1); }
    for (const i of band) was[i] = now[i];
  }
  /* What was cut away and is more than a crumb is a tip, and is put back. */
  const cut = new Float32Array(n); for (const i of band) if (D[i] - now[i] > SPREAD * 0.7) cut[i] = 1;
  const core = least(cut, w, h, 1), whole = most(core, w, h, 3); for (const i of band) if (cut[i] && whole[i] > 0) now[i] = D[i];
  return now;
}

/* The value that would stand at `want` if the first `count` were in order. */
function nth(list, count, want) {
  let lo = 0, hi = count - 1;
  while (lo < hi) {
    const pivot = list[(lo + hi) >> 1]; let i = lo, j = hi;
    while (i <= j) { while (list[i] < pivot) i++; while (list[j] > pivot) j--; if (i <= j) { const t = list[i]; list[i] = list[j]; list[j] = t; i++; j--; } }
    if (want <= j) hi = j; else if (want >= i) lo = i; else break;
  }
  return list[want];
}

/* Which way each part of the picture faces, for a light that comes from one
 * side: two numbers for the slope and, last, the distance itself. Between one
 * thing and another there is no slope, only a drop; the places by a drop are
 * left out and take the slope of whatever is beside them. */
function facing(D, w, h) {
  const n = w * h, long = Math.max(w, h), r = Math.round(long / 80), hi = most(D, w, h, 4), lo = least(D, w, h, 4), across = new Float32Array(n), down = new Float32Array(n), known = new Float32Array(n), out = new Uint8Array(n * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (hi[i] - lo[i] > 0.05) continue; known[i] = 1; if (x < w - 1) across[i] = D[i + 1] - D[i]; if (y < h - 1) down[i] = D[i + w] - D[i]; }
  const twice = list => mean(mean(list, w, h, r), w, h, r), X = twice(across), Y = twice(down), K = twice(known);
  for (let i = 0; i < n; i++) {
    const k = long * 0.6 / (K[i] + 0.04), sx = X[i] * k, sy = Y[i] * k, ease = 1 / Math.sqrt(1 + sx * sx + sy * sy);
    out[i * 4] = Math.round(127.5 - sx * ease * 127.5); out[i * 4 + 1] = Math.round(127.5 - sy * ease * 127.5); out[i * 4 + 3] = Math.round(D[i] * 255);
  }
  return out;
}

/* What lies behind is the farthest scenery in reach, not the nearest fold of
 * the thing in front. */
function scenery(rgb, D, w, h) {
  const n = w * h, R = Math.round(0.06 * Math.max(w, h)), near4 = [1, -1, w, -w];
  /* From every edge, walk in under the nearer thing, carrying the place on the
   * far side it started from. */
  const from = new Int32Array(n).fill(-1), dist = new Float32Array(n).fill(1e9), cost = new Float32Array(n).fill(1e9); let queue = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, edge = D[i] + SPREAD; if (D[i + 1] > edge || D[i - 1] > edge || D[i + w] > edge || D[i - w] > edge) { from[i] = i; dist[i] = 0; cost[i] = D[i] * R * 0.35; queue.push(i); } }
  const around = [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1];
  for (let step = 0; step < R * 1.5 && queue.length; step++) {
    const next = [];
    for (const i of queue) {
      const s = from[i], x = i % w, y = (i / w) | 0; if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
      const sx = s % w, sy = (s / w) | 0, floor = D[s] + SPREAD * 0.8, dear = D[s] * R * 0.35;
      for (let k = 0; k < 8; k++) { const j = i + around[k]; if (D[j] < floor) continue; const dx = j % w - sx, dy = ((j / w) | 0) - sy, e = Math.sqrt(dx * dx + dy * dy); if (e < R && e + dear < cost[j] - 0.01) { cost[j] = e + dear; dist[j] = e; from[j] = s; next.push(j); } }
    }
    queue = next;
  }
  /* The scenery is folded over the edge like a mirror: it keeps its grain,
   * where a blur would leave a smear. */
  let fill = new Float32Array(n * 3), behind = D.slice(); const hole = new Uint8Array(n), holes = [], clear = 9;
  for (let i = 0; i < n; i++) { fill[i * 3] = rgb[i * 4]; fill[i * 3 + 1] = rgb[i * 4 + 1]; fill[i * 3 + 2] = rgb[i * 4 + 2]; if (from[i] >= 0 && dist[i] > 0) { hole[i] = 1; holes.push(i); } }
  for (const i of holes) {
    const s = from[i], x = i % w, y = (i / w) | 0, sx = s % w, sy = (s / w) | 0, len = Math.max(1, dist[i]), ux = (sx - x) / len, uy = (sy - y) / len; let best = s;
    for (let k = len + clear; k >= clear; k *= 0.7) { const qx = Math.round(sx + ux * k), qy = Math.round(sy + uy * k); if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue; const q = qy * w + qx; if (Math.abs(D[q] - D[s]) < SPREAD && !hole[q]) { best = q; break; } }
    for (let k = 0; k < 3; k++) fill[i * 3 + k] = rgb[best * 4 + k]; behind[i] = D[s];
  }
  /* Rough joins between neighbouring folds are eased, deeper in, more. */
  let fill2 = fill.slice(), behind2 = behind.slice();
  for (let pass = 0; pass < 6; pass++) {
    for (const i of holes) {
      if (i < w || i >= n - w || i % w === 0 || i % w === w - 1) continue;
      const own = behind[i], a = Math.min(0.75, dist[i] / 24); let used = 0, r = 0, g = 0, b = 0, m = 0;
      for (let k = 0; k < 4; k++) { const j = i + near4[k]; if (!hole[j] && Math.abs(D[j] - own) >= SPREAD) continue; used++; r += fill[j * 3]; g += fill[j * 3 + 1]; b += fill[j * 3 + 2]; m += behind[j]; }
      if (!used) { for (let k = 0; k < 3; k++) fill2[i * 3 + k] = fill[i * 3 + k]; behind2[i] = own; continue; }
      const share = a / used; fill2[i * 3] = fill[i * 3] * (1 - a) + r * share; fill2[i * 3 + 1] = fill[i * 3 + 1] * (1 - a) + g * share; fill2[i * 3 + 2] = fill[i * 3 + 2] * (1 - a) + b * share; behind2[i] = own * 0.4 + m / used * 0.6;
    }
    [fill, fill2] = [fill2, fill]; [behind, behind2] = [behind2, behind];
  }
  const back = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { back[i * 4] = fill[i * 3]; back[i * 4 + 1] = fill[i * 3 + 1]; back[i * 4 + 2] = fill[i * 3 + 2]; back[i * 4 + 3] = 255; }
  return { back, behind };
}

/* Whoever stands in front of the scenery is moved in one piece, like a figure
 * cut from card. Left with a depth of its own for hand, sleeve and umbrella, a
 * body bends as the eye moves, and on a person that is seen at once. Ground and
 * walls run off into the distance without a step and keep all their depth. */
const FLAT = 0.06, STEP = 0.15, SAME = 0.32;
function plates(D, w, h) {
  const n = w * h, near4 = [1, -1, w, -w], lo = least(D, w, h, 1), hi = most(D, w, h, 1), label = new Int32Array(n).fill(-1), sizes = [], stack = new Int32Array(n);
  const beside = (i, x, o) => !(i + o < 0 || i + o >= n || (o === 1 && x === w - 1) || (o === -1 && x === 0));
  for (let i = 0; i < n; i++) {
    if (label[i] >= 0 || hi[i] - lo[i] > 0.1) continue;
    const id = sizes.length; let size = 0, top = 0; label[i] = id; stack[top++] = i;
    while (top) { const c = stack[--top], x = c % w; size++; for (let k = 0; k < 4; k++) { const o = near4[k], j = c + o; if (!beside(c, x, o) || label[j] >= 0 || hi[j] - lo[j] > 0.1 || Math.abs(D[j] - D[c]) > 0.03) continue; label[j] = id; stack[top++] = j; } }
    sizes.push(size);
  }
  /* Edges and crumbs go to whichever real piece beside them is nearest in depth. */
  let open = []; for (let i = 0; i < n; i++) { if (label[i] >= 0 && sizes[label[i]] < n * 0.0008) label[i] = -1; if (label[i] < 0) open.push(i); }
  for (let round = 0; round < 200 && open.length; round++) {
    const left = [], add = [];
    for (const i of open) { let best = -1, gap = round < 40 ? 0.12 : 9; const x = i % w; for (let k = 0; k < 4; k++) { const o = near4[k], j = i + o; if (!beside(i, x, o) || label[j] < 0) continue; const e = Math.abs(D[j] - D[i]); if (e < gap) { gap = e; best = label[j]; } } if (best >= 0) add.push(i, best); else left.push(i); }
    if (!add.length) { if (round >= 40) break; round = 39; continue; }
    for (let k = 0; k < add.length; k += 2) label[add[k]] = add[k + 1];
    open = left;
  }
  const count = sizes.length, bins = new Map(); { let last = -1, b = null; for (let i = 0; i < n; i++) { const l = label[i]; if (l < 0) continue; if (l !== last) { b = bins.get(l); if (!b) bins.set(l, b = new Uint32Array(256)); last = l; } b[Math.round(D[i] * 255)]++; } }
  const level = (b, part) => { let t = 0, m = 0; for (const v of b) t += v; for (let k = 0; k < 256; k++) { m += b[k]; if (m >= t * part) return k / 255; } return 0; }, middle = b => level(b, 0.5), mid = new Map([...bins].map(([l, b]) => [l, middle(b)]));
  /* How each pair of pieces meets: how long the join, and which side is nearer. */
  const joins = new Map(); for (let i = 0; i < n - w; i++) for (let k = 0; k < 2; k++) { const o = k ? w : 1; if (!k && i % w === w - 1) continue; const a = label[i], b = label[i + o]; if (a === b || a < 0 || b < 0) continue; const p = Math.min(a, b), q = Math.max(a, b), key = p * count + q; let j = joins.get(key); if (!j) joins.set(key, j = { p, q, long: 0, drop: 0 }); j.long++; j.drop += a < b ? D[i] - D[i + o] : D[i + o] - D[i]; }
  const stands = (own) => { let all = 0, over = 0; for (const j of joins.values()) { const p = own(j.p), q = own(j.q); if (p === q) continue; const d = j.drop / j.long; if (p) { all += j.long; if (d > STEP) over += j.long; } else if (q) { all += j.long; if (-d > STEP) over += j.long; } } return all ? over / all : 0; };
  const root = new Map([...bins.keys()].map(l => [l, l])), find = l => { while (root.get(l) !== l) l = root.get(l); return l; }, alone = new Map([...bins.keys()].map(l => [l, stands(k => k === l)]));
  for (const j of [...joins.values()].sort((a, b) => b.long - a.long)) if (alone.get(j.p) > 0.3 && alone.get(j.q) > 0.3 && j.long > 12 && Math.abs(mid.get(j.p) - mid.get(j.q)) < SAME) { const a = find(j.p), b = find(j.q); if (a !== b) root.set(a, b); }
  const groups = new Map(); for (const l of bins.keys()) { const g = find(l); groups.set(g, [...(groups.get(g) || []), l]); }
  /* A piece that also holds things far behind it has leaked out through a soft
   * edge, and is let be. */
  const flat = new Map(); for (const [, list] of groups) { const set = new Set(list), share = stands(l => set.has(l)), total = new Uint32Array(256); for (const l of list) bins.get(l).forEach((v, k) => total[k] += v); const m = middle(total); if (share > 0.7 && m - level(total, 0.04) < 0.36) for (const l of list) flat.set(l, m); }
  if (!flat.size) return;
  const held = new Float32Array(n).fill(-1);
  for (let i = 0; i < n; i++) { const m = flat.get(label[i]); if (m !== undefined) { D[i] = m + (D[i] - m) * FLAT; held[i] = m; } }
  tips(D, held, w, h);
}

/* An ear, a ribbon's end or a tuft of hair is often read as lying somewhere
 * between its owner and the scenery, and would be pulled out long as the eye
 * moves. A small thing that touches a figure, and stands well clear of what is
 * behind, belongs to it. */
function tips(D, held, w, h) {
  const n = w * h, far = least(D, w, h, Math.round(Math.max(w, h) / 32)), seen = new Uint8Array(n), stack = new Int32Array(n), near4 = [1, -1, w, -w], small = n * 0.0035;
  for (let i = 0; i < n; i++) {
    if (seen[i] || held[i] >= 0 || D[i] - far[i] < SPREAD) continue;
    let top = 0, size = 0, touch = 0, drop = 0, level = 0, floor = 0, owner = 0; const list = []; seen[i] = 1; stack[top++] = i;
    while (top) { const c = stack[--top], x = c % w; size++; level += D[c]; floor += far[c]; if (size <= small) list.push(c); for (let k = 0; k < 4; k++) { const o = near4[k], j = c + o; if (j < 0 || j >= n || (o === 1 && x === w - 1) || (o === -1 && x === 0)) continue; if (held[j] >= 0) { touch++; owner += held[j]; continue; } if (D[j] - far[j] < SPREAD) { drop++; continue; } if (!seen[j]) { seen[j] = 1; stack[top++] = j; } } }
    if (size > small || !touch) continue;
    owner /= touch; level /= size; floor /= size;
    if (touch > drop * 0.15 && (level - floor) / Math.max(0.01, owner - floor) > 0.3) for (const c of list) D[c] = owner;
  }
}

/* Running mean over a square, both ways in one pass each. */
function mean(source, w, h, r) {
  const mid = new Float32Array(w * h), out = new Float32Array(w * h);
  const pass = (from, to, lines, length, step, next) => { for (let l = 0; l < lines; l++) { const base = l * next; let sum = 0, n = 0; for (let i = 0; i < Math.min(r, length); i++) { sum += from[base + i * step]; n++; } for (let i = 0; i < length; i++) { if (i + r < length) { sum += from[base + (i + r) * step]; n++; } if (i - r - 1 >= 0) { sum -= from[base + (i - r - 1) * step]; n--; } to[base + i * step] = sum / n; } } };
  pass(source, mid, h, w, 1, w); pass(mid, out, w, h, w, 1);
  return out;
}

/* The greatest or least value within r of each place, in time that does not
 * grow with r: running values from both ends of blocks as long as the window.
 * The two are written out one by one because a shared one runs at half speed. */
function most(src, w, h, r) {
  const span = 2 * r + 1, mid = new Float32Array(w * h), out = new Float32Array(w * h);
  const pass = (from, to, lines, length, step, next) => {
    const size = length + 2 * r, line = new Float32Array(size), left = new Float32Array(size), right = new Float32Array(size); line.fill(-1);
    for (let l = 0; l < lines; l++) {
      const base = l * next; for (let i = 0; i < length; i++) line[i + r] = from[base + i * step];
      for (let i = 0, at = 0; i < size; i++) { const v = line[i], was = at ? left[i - 1] : v; left[i] = v > was ? v : was; if (++at === span) at = 0; }
      for (let i = size - 1; i >= 0; i--) { const v = line[i], was = i === size - 1 || (i + 1) % span === 0 ? v : right[i + 1]; right[i] = v > was ? v : was; }
      for (let i = 0; i < length; i++) { const a = right[i], b = left[i + 2 * r]; to[base + i * step] = a > b ? a : b; }
    }
  };
  pass(src, mid, h, w, 1, w); pass(mid, out, w, h, w, 1);
  return out;
}
function least(src, w, h, r) {
  const span = 2 * r + 1, mid = new Float32Array(w * h), out = new Float32Array(w * h);
  const pass = (from, to, lines, length, step, next) => {
    const size = length + 2 * r, line = new Float32Array(size), left = new Float32Array(size), right = new Float32Array(size); line.fill(2);
    for (let l = 0; l < lines; l++) {
      const base = l * next; for (let i = 0; i < length; i++) line[i + r] = from[base + i * step];
      for (let i = 0, at = 0; i < size; i++) { const v = line[i], was = at ? left[i - 1] : v; left[i] = v < was ? v : was; if (++at === span) at = 0; }
      for (let i = size - 1; i >= 0; i--) { const v = line[i], was = i === size - 1 || (i + 1) % span === 0 ? v : right[i + 1]; right[i] = v < was ? v : was; }
      for (let i = 0; i < length; i++) { const a = right[i], b = left[i + 2 * r]; to[base + i * step] = a < b ? a : b; }
    }
  };
  pass(src, mid, h, w, 1, w); pass(mid, out, w, h, w, 1);
  return out;
}

self.onmessage = ({ data: { id, rgb, depth, width, height } }) => {
  try { const layers = prepare(rgb, depth, width, height); self.postMessage({ id, layers }, [layers.back.buffer, layers.depth.buffer, layers.relief.buffer]); }
  catch (error) { console.error(error); self.postMessage({ id, failed: true }); }
};
