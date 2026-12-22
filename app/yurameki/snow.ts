/* Snow that knows how far away it is.
 *
 * Every flake falls at one of five distances, and shows only where the picture
 * is farther off than the flake: behind the umbrella, in front of the garden
 * wall. How far each part of a picture is comes from /yurameki/depth/reader.js,
 * which works on the device. */

export type DepthMap = { width: number; height: number; data: Uint8Array };
export type SnowDials = { amount: number; size: number; wind: number };
type Area = { x: number; y: number; width: number; height: number };
type Chain = { x: number; start: number; radius: number; sway: number; turn: number; waves: number; alpha: number };
type Layer = { at: number; seconds: number; flakes: number; radius: [number, number]; alpha: number; sway: number; soft: boolean };

/* `at` is on the depth map's own scale, 0 the farthest thing and 1 the nearest;
 * past 1 nothing in the picture can hide it. `seconds` is one fall, top to
 * bottom, at the ordinary speed. */
const LAYERS: Layer[] = [
  { at: 0.1, seconds: 40, flakes: 1150, radius: [1, 1.7], alpha: 0.6, sway: 5, soft: false },
  { at: 0.28, seconds: 32, flakes: 600, radius: [1.5, 2.4], alpha: 0.75, sway: 8, soft: false },
  { at: 0.5, seconds: 24, flakes: 264, radius: [2.2, 3.5], alpha: 0.85, sway: 12, soft: false },
  { at: 0.74, seconds: 16, flakes: 88, radius: [3.4, 5.2], alpha: 0.85, sway: 18, soft: true },
  { at: 1.2, seconds: 8, flakes: 13, radius: [6, 12], alpha: 0.5, sway: 26, soft: true },
];
export const LOOP_SECONDS = 8;
const SOFT = 0.05, SIDE = 720;

function seeded(seed: number) { let n = seed; return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; }; }
/* How many flakes follow one another down a path, so that by the end of the loop
 * each stands exactly where the next one stood and the seam cannot be seen. In
 * a loop of any length but the ordinary, falling is a little faster or slower
 * for it; `snowStrain` says by how much at worst. */
const queueOf = (layer: Layer, loop: number) => Math.max(1, Math.round(layer.seconds / loop));
export const snowStrain = (loop: number) => Math.max(...LAYERS.map(layer => Math.abs(Math.log(queueOf(layer, loop) * loop / layer.seconds))));
const fields = new Map<string, Chain[][]>();
/* A chain is one such queue. Twice the ordinary number are made; the amount dial
 * decides how many of them fall. */
function fieldFor(loop: number) {
  const key = LAYERS.map(layer => queueOf(layer, loop)).join(), known = fields.get(key);
  if (known) return known;
  const random = seeded(7), field = LAYERS.map(layer => Array.from({ length: Math.ceil(layer.flakes * 2 / queueOf(layer, loop)) }, () => ({ x: random(), start: random(), radius: layer.radius[0] + (layer.radius[1] - layer.radius[0]) * random(), sway: layer.sway * (0.5 + random()), turn: random() * Math.PI * 2, waves: 1 + Math.floor(random() * 2), alpha: layer.alpha * (0.65 + 0.35 * random()) })));
  if (fields.size > 3) fields.clear();
  fields.set(key, field);
  return field;
}

function canvasOf(width: number, height: number) { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; return canvas; }
let flakes: HTMLCanvasElement[] | null = null;
/* A little off white, to sit on the same paper as everything else. */
function flakeImages() {
  return flakes ??= [0.45, 0.25].map(core => { const canvas = canvasOf(64, 64), g = canvas.getContext("2d")!, fade = g.createRadialGradient(32, 32, 0, 32, 32, 32); fade.addColorStop(0, "rgba(252,250,244,1)"); fade.addColorStop(core, "rgba(252,250,244,.85)"); fade.addColorStop(1, "rgba(252,250,244,0)"); g.fillStyle = fade; g.fillRect(0, 0, 64, 64); return canvas; });
}

/* Whether the picture has a distance for snow to fall in. In a close portrait
 * the "farthest" place is the hollow of the neck, shut in by hair, and snow
 * put there would fall inside the person. Real distance runs out to the top or
 * the sides of the picture, so that is what is asked for. */
export function hasDistance(map: DepthMap) {
  const step = Math.max(1, Math.round(Math.max(map.width, map.height) / 160)), w = Math.floor(map.width / step), h = Math.floor(map.height / step), limit = LAYERS[1].at * 255;
  const far = (x: number, y: number) => map.data[y * step * map.width + x * step] < limit, seen = new Uint8Array(w * h), queue: number[] = [], add = (x: number, y: number) => { if (x < 0 || y < 0 || x >= w || y >= h || seen[y * w + x] || !far(x, y)) return; seen[y * w + x] = 1; queue.push(y * w + x); };
  for (let x = 0; x < w; x++) add(x, 0);
  for (let y = 0; y < h * 0.8; y++) { add(0, y); add(w - 1, y); }
  let count = 0;
  for (; count < queue.length; count++) { const x = queue[count] % w, y = Math.floor(queue[count] / w); add(x - 1, y); add(x + 1, y); add(x, y - 1); add(x, y + 1); }
  return count > w * h * 0.03;
}

export type SnowScene = { map: DepthMap | null; open: boolean; masks: Map<string, HTMLCanvasElement[]> };
export function sceneFrom(map: DepthMap | null): SnowScene { return { map, open: Boolean(map && hasDistance(map)), masks: new Map() }; }

/* One mask to a distance, opaque where the picture is farther than it. */
function masksFor(scene: SnowScene, side: number, area: Area) {
  const map = scene.map!, key = [side, area.x, area.y, area.width, area.height].map(Math.round).join(), known = scene.masks.get(key);
  if (known) return known;
  const made = LAYERS.slice(0, 4).map(({ at }) => {
    const own = canvasOf(map.width, map.height), g = own.getContext("2d")!, image = g.createImageData(map.width, map.height);
    for (let i = 0; i < map.data.length; i++) { const t = Math.max(0, Math.min(1, (at + SOFT - map.data[i] / 255) / (2 * SOFT))); image.data[i * 4 + 3] = 255 * t * t * (3 - 2 * t); }
    g.putImageData(image, 0, 0);
    const mask = canvasOf(side, side), m = mask.getContext("2d")!; m.imageSmoothingQuality = "high"; m.drawImage(own, area.x, area.y, area.width, area.height); own.width = own.height = 1;
    return mask;
  });
  if (scene.masks.size > 2) scene.masks.clear();
  scene.masks.set(key, made);
  return made;
}

/* Where one distance's flakes are. `turn` runs 0 to 1 over one loop, and all is
 * measured in the pixels of a canvas `side` across. */
function eachFlake(index: number, side: number, turn: number, loop: number, dials: SnowDials, visit: (x: number, y: number, size: number, alpha: number) => void) {
  const layer = LAYERS[index], unit = side / SIDE, slant = (dials.wind - 50) / 50 * side * 0.75, spread = side + 80 * unit + Math.abs(slant), left = -40 * unit - Math.max(0, slant), grow = 0.5 + dials.size / 100, per = queueOf(layer, loop), chains = fieldFor(loop)[index], count = Math.round(chains.length * dials.amount / 100);
  for (let c = 0; c < count; c++) { const chain = chains[c], size = chain.radius * 2.7 * unit * grow;
    for (let i = 0; i < per; i++) { const fall = ((i + turn) / per + chain.start) % 1; visit(left + chain.x * spread + slant * fall + Math.sin(fall * Math.PI * 2 * chain.waves + chain.turn) * chain.sway * unit, -30 * unit + fall * (side + 60 * unit), size, chain.alpha); } }
}

let sheet: HTMLCanvasElement | null = null;
/* A 1080 export gets its own masks rather than enlarged ones. */
export function drawSnow(g: CanvasRenderingContext2D, scene: SnowScene, area: Area, turn: number, loop: number, dials: SnowDials) {
  const side = g.canvas.width, images = flakeImages(), masks = scene.open ? masksFor(scene, side, area) : null;
  if (!sheet || sheet.width !== side) { sheet = canvasOf(side, side); }
  const s = sheet.getContext("2d")!;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(area.x, area.y, area.width, area.height); g.clip();
  LAYERS.forEach((layer, index) => {
    if (!masks && index < 2) return;
    const mask = masks?.[index], target = mask ? s : g, image = images[layer.soft ? 1 : 0];
    if (mask) { s.globalCompositeOperation = "source-over"; s.clearRect(0, 0, side, side); }
    eachFlake(index, side, turn, loop, dials, (x, y, size, alpha) => { target.globalAlpha = alpha; target.drawImage(image, x - size / 2, y - size / 2, size, size); });
    target.globalAlpha = 1;
    if (mask) { s.globalCompositeOperation = "destination-in"; s.drawImage(mask, 0, 0); g.drawImage(sheet!, 0, 0); }
  });
  g.restore();
}

/* The same flakes as numbers, for the surface that paints them all at once: x,
 * y, size, alpha, distance, softness, and whether the picture can hide it. The
 * list is kept and written over, a new one sixty times a second being a lot to
 * throw away; it is only good until it is asked for again. */
let kept = new Float32Array(7 * 512);
export function snowList(scene: SnowScene, side: number, turn: number, loop: number, dials: SnowDials) {
  let n = 0;
  LAYERS.forEach((layer, index) => {
    if (!scene.open && index < 2) return;
    const hidden = scene.open && layer.at < 1 ? 1 : 0, soft = layer.soft ? 1 : 0;
    eachFlake(index, side, turn, loop, dials, (x, y, size, alpha) => {
      if (n + 7 > kept.length) { const more = new Float32Array(kept.length * 2); more.set(kept); kept = more; }
      kept[n] = x; kept[n + 1] = y; kept[n + 2] = size; kept[n + 3] = alpha; kept[n + 4] = layer.at; kept[n + 5] = soft; kept[n + 6] = hidden; n += 7;
    });
  });
  return kept.subarray(0, n);
}

const PICTURE_SIDE = 1080;
const REST_MS = 90_000;
let worker: Worker | null = null, lastId = 0, resting: ReturnType<typeof setTimeout> | undefined;
/* The reader holds on to a good deal of memory, which a phone would rather have
 * back for the picture. Left alone for a while it is let go; it comes back from
 * the browser's own store in a moment. */
function letRest() { clearTimeout(resting); resting = setTimeout(() => { worker?.terminate(); worker = null; }, REST_MS); }
/* For someone who would rather not wait. */
let quit: (() => void) | null = null;
export function stopReading() { quit?.(); }
export async function readDepth(image: HTMLImageElement, tell: (share: number) => void): Promise<DepthMap> {
  const longest = Math.max(image.naturalWidth, image.naturalHeight), k = Math.min(1, PICTURE_SIDE / longest), canvas = canvasOf(Math.max(2, Math.round(image.naturalWidth * k)), Math.max(2, Math.round(image.naturalHeight * k)));
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const picture = await createImageBitmap(canvas); clearTimeout(resting); canvas.width = canvas.height = 1; const id = ++lastId, reader = worker ??= new Worker("/yurameki/depth/reader.js");
  return new Promise((resolve, reject) => {
    const stop = () => { reader.removeEventListener("message", hear); reader.removeEventListener("error", broken); if (id === lastId) { quit = null; letRest(); } }, broken = () => { stop(); reader.terminate(); if (worker === reader) worker = null; reject(new Error("depth reader stopped")); };
    const hear = ({ data }: MessageEvent<{ id: number; share?: number; map?: DepthMap; failed?: boolean; passed?: boolean }>) => { if (data.id !== id) return; if (data.passed) { stop(); reject(new Error("another picture came")); } else if (data.map) { stop(); resolve(data.map); } else if (data.failed) broken(); else tell(data.share ?? 0); };
    reader.addEventListener("message", hear); reader.addEventListener("error", broken); quit = broken; reader.postMessage({ id, picture }, [picture]);
  });
}

/* The sample's distances were read once and are kept beside it, so looking at
 * the sample fetches a small picture and not the reader. */
export function depthFromPicture(url: string): Promise<DepthMap> {
  return new Promise((resolve, reject) => { const image = new Image(); image.onload = () => { const canvas = canvasOf(image.naturalWidth, image.naturalHeight), g = canvas.getContext("2d")!; g.drawImage(image, 0, 0); const pixels = g.getImageData(0, 0, canvas.width, canvas.height).data, data = new Uint8Array(canvas.width * canvas.height); for (let i = 0; i < data.length; i++) data[i] = pixels[i * 4]; resolve({ width: canvas.width, height: canvas.height, data }); }; image.onerror = () => reject(new Error(url)); image.src = url; });
}
