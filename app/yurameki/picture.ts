/* The picture itself, and the frame it is seen through.
 *
 * Everything is worked out on a square, and the frame is the part of it that is
 * shown and goes into a file: as long as the square one way, and as narrow the
 * other way as its shape asks. The picture always fills it. Whatever does not
 * fit hangs over the edge, and which part that is can be chosen. */

import { SIDE, type Vec } from "./mesh";
import type { PeekLayers } from "./peek";

export type Box = { x: number; y: number; width: number; height: number };
export type Shape = "own" | "square" | "portrait" | "tall" | "wide";
/* `x` and `y` say which part is seen: 0 shows the left or the top of what there
 * is, 1 the right or the bottom. `zoom` is how much larger the picture is than
 * it has to be to fill the frame. */
export type Framing = { shape: Shape; x: number; y: number; zoom: number };
const CLOSEST = 4;
export const SHAPES: [Shape, string][] = [["own", "もとの形"], ["square", "1:1"], ["portrait", "4:5"], ["tall", "9:16"], ["wide", "16:9"]];
const RATIOS: Record<Exclude<Shape, "own">, number> = { square: 1, portrait: 4 / 5, tall: 9 / 16, wide: 16 / 9 };
export const PLAIN: Framing = { shape: "own", x: 0.5, y: 0.5, zoom: 1 };
/* What shows through a picture that has holes in it, in every file written so
 * far; changing it changes what people get. */
export const PAPER = "#f6f2e8";

export function blank(side: number) { const canvas = document.createElement("canvas"); canvas.width = canvas.height = side; const g = canvas.getContext("2d")!, glow = g.createRadialGradient(side / 2, side * 0.43, side * 0.03, side / 2, side / 2, side * 0.72); glow.addColorStop(0, "#fdfbf6"); glow.addColorStop(1, "#ece5d5"); g.fillStyle = glow; g.fillRect(0, 0, side, side); return canvas; }
export const ratioFor = (shape: Shape, own: number) => shape === "own" ? own : RATIOS[shape];
const ratioOf = (image: HTMLImageElement | null, { shape }: Framing) => ratioFor(shape, image?.width && image.height ? image.width / image.height : 1);
export function frameOf(image: HTMLImageElement | null, framing: Framing, side: number): Box { const ratio = ratioOf(image, framing), width = side * Math.min(1, ratio), height = side / Math.max(1, ratio); return { x: (side - width) / 2, y: (side - height) / 2, width, height }; }
/* How large the whole picture is and where it lies, behind its frame. */
export function areaOf(image: HTMLImageElement, framing: Framing, side: number): Box { const frame = frameOf(image, framing, side), scale = Math.max(frame.width / image.width, frame.height / image.height) * framing.zoom, width = image.width * scale, height = image.height * scale; return { x: frame.x - (width - frame.width) * framing.x, y: frame.y - (height - frame.height) * framing.y, width, height }; }
/* The picture taken hold of at one point, brought to another and grown by so much
 * on the way, as far as the frame stays full. */
export function movedBy(image: HTMLImageElement, framing: Framing, from: Vec, to: Vec, grow = 1): Framing {
  const next = { ...framing, zoom: Math.max(1, Math.min(CLOSEST, framing.zoom * grow)) }, was = areaOf(image, framing, SIDE), now = areaOf(image, next, SIDE), frame = frameOf(image, next, SIDE);
  const part = (kept: number, edge: number, start: number, before: number, after: number, room: number, at: number, goal: number) => after - room < 0.5 ? kept : Math.max(0, Math.min(1, (edge - goal + (at - start) / before * after) / (after - room)));
  return { ...next, x: part(framing.x, frame.x, was.x, was.width, now.width, frame.width, from.x, to.x), y: part(framing.y, frame.y, was.y, was.height, now.height, frame.height, from.y, to.y) };
}
export const sameFrame = (a: Framing, b: Framing) => a.shape === b.shape && Math.abs(a.zoom - b.zoom) < 1e-6 && Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;
export const holds = (box: Box, at: { x: number; y: number }) => at.x >= box.x && at.x <= box.x + box.width && at.y >= box.y && at.y <= box.y + box.height;
export const keyOfBox = (box: Box) => [box.x, box.y, box.width, box.height].map(value => value.toFixed(2)).join();

/* Making a large photograph small takes time, so that is done once for a size;
 * moving it about behind the frame only lays it down again. While it is being
 * enlarged one copy twice as large serves for every size up to that, and past
 * it the photograph itself, which has little left to be made smaller by. */
const shrunk = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
function sized(image: HTMLImageElement, width: number, height: number) {
  const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round(height)), known = shrunk.get(image); if (known?.width === w && known.height === h) return known;
  const canvas = known ?? document.createElement("canvas"); canvas.width = w; canvas.height = h; const g = canvas.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(image, 0, 0, w, h);
  shrunk.set(image, canvas); return canvas;
}
function copyFor(image: HTMLImageElement, area: Box, zoom: number) {
  if (zoom <= 1) return sized(image, area.width, area.height);
  const width = area.width / zoom * 2; return zoom > 2 || width >= image.width ? image : sized(image, width, area.height / zoom * 2);
}
export function layOut(image: HTMLImageElement, framing: Framing, side: number, keep = false) {
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d")!, area = areaOf(image, framing, side), from = keep ? copyFor(image, area, framing.zoom) : image;
  canvas.width = canvas.height = side; g.imageSmoothingQuality = "high";
  /* The frame may end between two pixels. The picture is laid a little larger
   * under itself, so that it is the picture that shows there and not paper. */
  g.drawImage(from, area.x - 1.5, area.y - 1.5, area.width + 3, area.height + 3);
  g.fillStyle = PAPER; g.fillRect(area.x, area.y, area.width, area.height); g.drawImage(from, area.x, area.y, area.width, area.height);
  return canvas;
}

/* What is cut out of the square for a file, in even numbers, which film needs.
 *
 * Film goes to the places where a clip has to be so many pixels wide, 1080 by
 * 1920 for a tall one, so there the size is that of the shorter side. A picture
 * format holds every frame as a picture of its own and grows heavy at once, so
 * there it is that of the longer one. */
export function cutOf(image: HTMLImageElement | null, framing: Framing, size: number, film: boolean): { side: number; crop: Box } {
  const ratio = ratioOf(image, framing), slim = Math.min(ratio, 1 / ratio), even = (value: number) => Math.max(2, Math.round(value / 2) * 2), side = film ? even(Math.min(size / slim, size * 16 / 9)) : size, short = Math.min(side, even(side * slim)), gap = Math.round((side - short) / 2);
  return { side, crop: ratio < 1 ? { x: gap, y: 0, width: short, height: side } : { x: 0, y: gap, width: side, height: short } };
}

/* What lies behind things, laid out like the picture, to be lit like it. */
export type Behind = { layers: PeekLayers; at: string; small: HTMLCanvasElement; base: HTMLCanvasElement; g: CanvasRenderingContext2D };
export function layBehind(was: Behind | null, layers: PeekLayers, area: Box, side: number): Behind {
  const at = keyOfBox(area); if (was && was.layers === layers && was.base.width === side && was.at === at) return was;
  let small = was?.layers === layers ? was.small : null;
  if (!small) { small = document.createElement("canvas"); small.width = layers.width; small.height = layers.height; const pixels = new Uint8ClampedArray(layers.back); for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255; small.getContext("2d")!.putImageData(new ImageData(pixels, layers.width, layers.height), 0, 0); }
  /* A new sheet each time: the surface knows a picture by the sheet it is on. */
  const base = document.createElement("canvas"); base.width = base.height = side; const b = base.getContext("2d")!; b.fillStyle = PAPER; b.fillRect(0, 0, side, side); b.drawImage(small, area.x, area.y, area.width, area.height);
  let g = was?.g; if (was) was.base.width = was.base.height = 1;
  if (!g || g.canvas.width !== side) { const lit = g?.canvas ?? document.createElement("canvas"); lit.width = lit.height = side; g = lit.getContext("2d")!; g.setTransform(side / SIDE, 0, 0, side / SIDE, 0, 0); }
  return { layers, at, small, base, g };
}
