/* Turning drawn frames into a file, for the three picture formats.
 *
 * All three are told only what changed since the frame before. Where one sleeve
 * breathes in a still room that is most of the work saved, and most of the
 * file. The slow part of APNG and WebP is left to the browser's own encoder,
 * which works beside the page instead of holding it up. */

import { GIFEncoder, quantize } from "gifenc";

/* `draw` paints frame i and hands back the canvas, the same one every time.
 * `delays` are in milliseconds. `pause` is asked after every frame. */
export type Frames = { count: number; width: number; height: number; delays: number[]; draw: (i: number) => HTMLCanvasElement; pause: (done: number) => Promise<void> };

/* Room to breathe: the page gets a turn whenever it has waited long enough. In
 * a tab that is out of sight no frame is ever painted, so that is not waited
 * for there. */
export function turns(every = 32) {
  let last = performance.now();
  return async (before?: () => void) => {
    if (performance.now() - last < every) return;
    before?.();
    await new Promise<void>(resolve => { if (document.hidden) { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); resolve(); }; port2.postMessage(0); return; } const late = setTimeout(resolve, 120); requestAnimationFrame(() => { clearTimeout(late); setTimeout(resolve, 0); }); });
    last = performance.now();
  };
}

/* Whole units that add up to the true length, instead of one rounded number
 * repeated: a GIF counts in hundredths of a second. */
export function evenDelays(count: number, total: number, unit: number, least: number) {
  const list: number[] = []; let told = 0;
  for (let i = 1; i <= count; i++) { const next = Math.max(told + least, Math.round(total * i / count / unit) * unit); list.push(next - told); told = next; }
  return list;
}

function reader(frames: Frames) {
  const { width, height } = frames;
  return (i: number) => frames.draw(i).getContext("2d")!.getImageData(0, 0, width, height);
}

const bin = (r: number, g: number, b: number) => (r >> 3) << 11 | (g >> 2) << 5 | b >> 3;
/* One set of colours for the whole loop, chosen from several moments of it. */
function paletteFrom(samples: Uint8ClampedArray[], colours: number) {
  const step = Math.max(1, Math.ceil(samples.reduce((n, s) => n + s.length / 4, 0) / 240_000)), some = new Uint8Array(samples.reduce((n, s) => n + Math.ceil(s.length / 4 / step), 0) * 4), sums = new Float64Array(65536 * 4); let at = 0;
  for (const s of samples) for (let i = 0; i < s.length; i += 4 * step) { const r = s[i], g = s[i + 1], b = s[i + 2], k = bin(r, g, b) * 4; some[at++] = r; some[at++] = g; some[at++] = b; some[at++] = 255; sums[k] += r; sums[k + 1] += g; sums[k + 2] += b; sums[k + 3]++; }
  const palette = quantize(some.subarray(0, at), colours, { format: "rgb444" }).map(c => c.slice(0, 3)), full: number[] = [];
  for (let k = 0; k < 65536; k++) if (sums[k * 4 + 3]) full.push(k);
  for (let pass = 0; pass < 3; pass++) {
    const next = palette.map(() => [0, 0, 0, 0]);
    for (const k of full) { const n = sums[k * 4 + 3], to = next[nearest(palette, sums[k * 4] / n, sums[k * 4 + 1] / n, sums[k * 4 + 2] / n)]; to[0] += sums[k * 4]; to[1] += sums[k * 4 + 1]; to[2] += sums[k * 4 + 2]; to[3] += n; }
    next.forEach((c, i) => { if (c[3]) palette[i] = [c[0] / c[3], c[1] / c[3], c[2] / c[3]]; });
  }
  return palette.map(c => c.map(v => Math.round(v)));
}
function nearest(palette: number[][], r: number, g: number, b: number) { let best = 0, least = Infinity; for (let i = 0; i < palette.length; i++) { const c = palette[i], dr = c[0] - r, dg = c[1] - g, db = c[2] - b, e = dr * dr * 0.9 + dg * dg * 1.5 + db * db * 0.6; if (e < least) { least = e; best = i; } } return best; }

/* `colours` leaves one place free for "as before". `near` is how far apart two
 * of the chosen colours may be and still pass for the same. */
export async function makeGif(frames: Frames, colours: number, near: number) {
  const { count, width, height, delays } = frames, read = reader(frames), samples: Uint8ClampedArray[] = [];
  for (const share of [0, 0.25, 0.5, 0.75]) { const i = Math.floor(count * share); samples.push(read(i).data); }
  const palette = paletteFrom(samples, colours), clear = palette.length, known = new Int16Array(65536).fill(-1), same = new Uint8Array(clear * clear), gif = GIFEncoder({ initialCapacity: width * height }), shown = new Uint8Array(width * height), index = new Uint8Array(width * height);
  for (let a = 0; a < clear; a++) for (let b = 0; b < clear; b++) same[a * clear + b] = Math.abs(palette[a][0] - palette[b][0]) + Math.abs(palette[a][1] - palette[b][1]) + Math.abs(palette[a][2] - palette[b][2]) <= near ? 1 : 0;
  for (let i = 0; i < count; i++) {
    const data = read(i).data;
    for (let p = 0, k = 0; p < index.length; p++, k += 4) {
      const r = data[k], g = data[k + 1], b = data[k + 2], c = bin(r, g, b); let to = known[c];
      if (to < 0) to = known[c] = nearest(palette, r, g, b);
      if (i && same[to * clear + shown[p]]) index[p] = clear; else index[p] = shown[p] = to;
    }
    gif.writeFrame(index, width, height, i ? { delay: delays[i], transparent: true, transparentIndex: clear, dispose: 1 } : { palette: [...palette, [0, 0, 0]], delay: delays[i], dispose: 1 });
    await frames.pause(i + 1);
  }
  gif.finish();
  return new Blob([gif.bytes().buffer as ArrayBuffer], { type: "image/gif" });
}

/* What is different from the frame before, as the smallest box that holds it;
 * `even` keeps its corner on even pixels, which is all WebP can say. */
function changed(now: Uint32Array, before: Uint32Array, width: number, height: number, even: boolean) {
  let top = 0, bottom = height - 1, left = width, right = -1;
  const differs = (y: number) => { for (let i = y * width, end = i + width; i < end; i++) if (now[i] !== before[i]) return true; return false; };
  while (top < height && !differs(top)) top++;
  if (top === height) return { x: 0, y: 0, width: even ? 2 : 1, height: even ? 2 : 1 };
  while (!differs(bottom)) bottom--;
  for (let y = top; y <= bottom; y++) { const row = y * width; for (let x = 0; x < left; x++) if (now[row + x] !== before[row + x]) { left = x; break; } for (let x = width - 1; x > right; x--) if (now[row + x] !== before[row + x]) { right = x; break; } }
  if (even) { left -= left % 2; top -= top % 2; }
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

async function bytesOf(canvas: HTMLCanvasElement, type: string, quality?: number) {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));
  /* A browser that cannot write a format hands back a PNG and says nothing. */
  if (!blob || blob.type !== type) throw new Error(`UNSUPPORTED ${type}`);
  return new Uint8Array(await blob.arrayBuffer());
}
function join(parts: Uint8Array[]) { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; }

let crcs: Uint32Array | null = null;
function crc(bytes: Uint8Array) { crcs ??= Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1; return c >>> 0; }); let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = crcs[(c ^ bytes[i]) & 255] ^ c >>> 8; return (c ^ 0xffffffff) >>> 0; }
function pngChunk(name: string, body: Uint8Array) { const out = new Uint8Array(body.length + 12), view = new DataView(out.buffer); view.setUint32(0, body.length); for (let i = 0; i < 4; i++) out[4 + i] = name.charCodeAt(i); out.set(body, 8); view.setUint32(body.length + 8, crc(out.subarray(4, body.length + 8))); return out; }
function pngParts(bytes: Uint8Array) { const view = new DataView(bytes.buffer), data: Uint8Array[] = []; let head = new Uint8Array(0); for (let at = 8; at < bytes.length;) { const length = view.getUint32(at), name = String.fromCharCode(...bytes.subarray(at + 4, at + 8)), body = bytes.subarray(at + 8, at + 8 + length); if (name === "IHDR") head = body.slice(); else if (name === "IDAT") data.push(body); at += length + 12; } return { head, data: join(data) }; }

/* A PNG for every frame, taken apart and put together again as one. */
export async function makeApng(frames: Frames) {
  const { count, width, height, delays } = frames, read = reader(frames), cell = document.createElement("canvas"), g = cell.getContext("2d", { willReadFrequently: true })!, chunks: Uint8Array[] = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])];
  let before: Uint32Array | null = null, head: Uint8Array | null = null, order = 0;
  for (let i = 0; i < count; i++) {
    const image = read(i), now = new Uint32Array(image.data.buffer), box = before ? changed(now, before, width, height, false) : { x: 0, y: 0, width, height };
    cell.width = box.width; cell.height = box.height;
    if (!before) g.putImageData(image, 0, 0);
    else { const part = g.createImageData(box.width, box.height), to = new Uint32Array(part.data.buffer); for (let y = 0; y < box.height; y++) for (let x = 0, a = (box.y + y) * width + box.x, b = y * box.width; x < box.width; x++, a++, b++) if (now[a] !== before[a]) to[b] = now[a]; g.putImageData(part, 0, 0); }
    before = now;
    const { head: own, data } = pngParts(await bytesOf(cell, "image/png"));
    if (!head) { head = own; const loop = new Uint8Array(8); new DataView(loop.buffer).setUint32(0, count); chunks.push(pngChunk("IHDR", own), pngChunk("acTL", loop)); }
    else if (own.subarray(8).join() !== head.subarray(8).join()) throw new Error("PNG frames do not match");
    const control = new Uint8Array(26), view = new DataView(control.buffer);
    view.setUint32(0, order++); view.setUint32(4, box.width); view.setUint32(8, box.height); view.setUint32(12, box.x); view.setUint32(16, box.y); view.setUint16(20, delays[i]); view.setUint16(22, 1000); control[25] = i ? 1 : 0;
    chunks.push(pngChunk("fcTL", control));
    if (!i) chunks.push(pngChunk("IDAT", data)); else { const body = new Uint8Array(data.length + 4); new DataView(body.buffer).setUint32(0, order++); body.set(data, 4); chunks.push(pngChunk("fdAT", body)); }
    await frames.pause(i + 1);
  }
  chunks.push(pngChunk("IEND", new Uint8Array(0)));
  return new Blob(chunks as BlobPart[], { type: "image/apng" });
}

function webpChunk(name: string, body: Uint8Array) { const out = new Uint8Array(8 + body.length + body.length % 2); for (let i = 0; i < 4; i++) out[i] = name.charCodeAt(i); new DataView(out.buffer).setUint32(4, body.length, true); out.set(body, 8); return out; }
function write24(view: DataView, at: number, value: number) { view.setUint16(at, value & 0xffff, true); view.setUint8(at + 2, value >> 16); }

export async function makeWebp(frames: Frames) {
  const { count, width, height, delays } = frames, read = reader(frames), cell = document.createElement("canvas"), g = cell.getContext("2d")!, body: Uint8Array[] = [];
  let before: Uint32Array | null = null, alpha = false;
  for (let i = 0; i < count; i++) {
    const image = read(i), now = new Uint32Array(image.data.buffer), box = before ? changed(now, before, width, height, true) : { x: 0, y: 0, width, height }; before = now;
    cell.width = box.width; cell.height = box.height; g.putImageData(image, -box.x, -box.y);
    const bytes = await bytesOf(cell, "image/webp", 0.88), view = new DataView(bytes.buffer), parts: Uint8Array[] = [];
    for (let at = 12; at + 8 <= bytes.length;) { const name = String.fromCharCode(...bytes.subarray(at, at + 4)), length = view.getUint32(at + 4, true), end = at + 8 + length + length % 2; if (name === "ALPH" || name === "VP8 " || name === "VP8L") parts.push(bytes.slice(at, end)); if (name === "ALPH") alpha = true; at = end; }
    if (!parts.length) throw new Error("WebP frame could not be read");
    const control = new Uint8Array(16), c = new DataView(control.buffer); write24(c, 0, box.x / 2); write24(c, 3, box.y / 2); write24(c, 6, box.width - 1); write24(c, 9, box.height - 1); write24(c, 12, delays[i]); control[15] = 2;
    body.push(webpChunk("ANMF", join([control, ...parts])));
    await frames.pause(i + 1);
  }
  const sheet = new Uint8Array(10), s = new DataView(sheet.buffer); sheet[0] = alpha ? 0x12 : 0x02; write24(s, 4, width - 1); write24(s, 7, height - 1);
  const whole = join([webpChunk("VP8X", sheet), webpChunk("ANIM", new Uint8Array(6)), ...body]), file = new Uint8Array(12 + whole.length); file.set([82, 73, 70, 70], 0); new DataView(file.buffer).setUint32(4, file.length - 8, true); file.set([87, 69, 66, 80], 8); file.set(whole, 12);
  return new Blob([file], { type: "image/webp" });
}
