/* The picture itself: how it lies on the square it is worked on, and what of
 * that square goes into a file. */

import { SIDE } from "./mesh";
import type { PeekLayers } from "./peek";

export type Box = { x: number; y: number; width: number; height: number };
/* The paper a picture lies on. An export is filled with it, so it is the ground
 * of every file written so far; changing it changes what people get. */
export const PAPER = "#f6f2e8";

export function blank(side: number) { const canvas = document.createElement("canvas"); canvas.width = canvas.height = side; const g = canvas.getContext("2d")!, glow = g.createRadialGradient(side / 2, side * 0.43, side * 0.03, side / 2, side / 2, side * 0.72); glow.addColorStop(0, "#fdfbf6"); glow.addColorStop(1, "#ece5d5"); g.fillStyle = glow; g.fillRect(0, 0, side, side); return canvas; }
export function areaOf(image: HTMLImageElement, cover: boolean, side: number): Box { const scale = (cover ? Math.max : Math.min)(side / image.width, side / image.height), width = image.width * scale, height = image.height * scale; return { x: (side - width) / 2, y: (side - height) / 2, width, height }; }
export const holds = (box: Box, at: { x: number; y: number }) => at.x >= box.x && at.x <= box.x + box.width && at.y >= box.y && at.y <= box.y + box.height;
export function layOut(image: HTMLImageElement, cover: boolean, side: number) {
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d")!, area = areaOf(image, cover, side);
  canvas.width = canvas.height = side; g.imageSmoothingQuality = "high"; g.fillStyle = PAPER; g.fillRect(0, 0, side, side); g.drawImage(image, area.x, area.y, area.width, area.height);
  return canvas;
}
/* A file takes the shape of the picture, in even numbers, which film needs. */
export function cropOf(image: HTMLImageElement | null, cover: boolean, side: number): Box {
  const w = image?.naturalWidth || image?.width || 0, h = image?.naturalHeight || image?.height || 0, even = (value: number) => Math.max(2, Math.floor(value / 2) * 2);
  if (cover || !w || !h || w === h) return { x: 0, y: 0, width: side, height: side };
  if (w > h) { const height = even(side * h / w); return { x: 0, y: Math.ceil((side - height) / 2), width: side, height }; }
  const width = even(side * w / h);
  return { x: Math.ceil((side - width) / 2), y: 0, width, height: side };
}

/* What lies behind things, laid out like the picture, to be lit like it. */
export type Behind = { layers: PeekLayers; cover: boolean; base: HTMLCanvasElement; g: CanvasRenderingContext2D };
export function layBehind(layers: PeekLayers, image: HTMLImageElement, cover: boolean, side: number): Behind {
  const small = document.createElement("canvas"), base = document.createElement("canvas"), lit = document.createElement("canvas"), pixels = new Uint8ClampedArray(layers.back), area = areaOf(image, cover, side);
  small.width = layers.width; small.height = layers.height; base.width = base.height = lit.width = lit.height = side;
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
  small.getContext("2d")!.putImageData(new ImageData(pixels, layers.width, layers.height), 0, 0);
  const g = base.getContext("2d")!, lights = lit.getContext("2d")!;
  g.fillStyle = PAPER; g.fillRect(0, 0, side, side); g.drawImage(small, area.x, area.y, area.width, area.height); lights.scale(side / SIDE, side / SIDE);
  return { layers, cover, base, g: lights };
}
