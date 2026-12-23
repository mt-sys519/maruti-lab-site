/* Making the file: every frame of it is painted afresh at the size asked for,
 * and handed to the encoder of its format. */

import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH, canEncodeVideo } from "mediabunny";
import { type Frames, evenDelays, makeApng, makeGif, makeWebp, turns } from "./encode";
import { depthOf, gazeAt, largest, lensOf } from "./look";
import { SIDE } from "./mesh";
import type { Scene } from "./motions";
import type { Ground, Painter } from "./paint";
import { areaOf, blank, cutOf, frameOf, layOut } from "./picture";
import { type FileKind, keyOf, planFile } from "./timing";

export type FileOrder = { file: FileKind; size: number; image: HTMLImageElement | null; scene: Scene; ground: Ground | null; painter: Painter; tell: (share: number, sheet: HTMLCanvasElement) => void };
export const typeOf = (file: FileKind) => file === "mp4" ? "video/mp4" : `image/${file}`;

async function encodeMp4(source: HTMLCanvasElement, seconds: number, frames: number, paint: (i: number) => void, pause: (done: number) => Promise<void>) {
  if (!await canEncodeVideo("avc", { width: source.width, height: source.height, quality: QUALITY_HIGH })) throw new Error("UNSUPPORTED video/mp4");
  const target = new BufferTarget(), output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target }), track = new CanvasSource(source, { codec: "avc", quality: QUALITY_HIGH, keyFrameInterval: 2, latencyMode: "quality" }), length = seconds / frames;
  output.addVideoTrack(track);
  try { await output.start(); for (let i = 0; i < frames; i++) { paint(i); await track.add(i * length, length, { keyFrame: i === 0 }); await pause(i + 1); } await output.finalize(); } catch (error) { await output.cancel(); throw error; }
  if (!target.buffer) throw new Error("MP4_EMPTY");
  return new Blob([target.buffer], { type: "video/mp4" });
}

/* Where the eye comes close, the picture is drawn larger than the file will be,
 * as far as the photograph has more to show: what is enlarged stays clear. */
const LARGEST = 1800;

export async function makeFile({ file, size, image, scene, ground, painter, tell }: FileOrder): Promise<Blob> {
  const { side: plain, crop } = cutOf(image, scene.frame, size, file === "mp4"), looking = scene.look.way !== "none" && Boolean(ground?.layers), lens = looking && image ? lensOf(scene.look, ground!.layers, areaOf(image, scene.frame, SIDE), frameOf(image, scene.frame, SIDE)) : null;
  const nearer = lens && image ? Math.min(2, largest(scene.look, lens), LARGEST / plain, image.width / areaOf(image, scene.frame, plain).width) : 1, side = nearer > 1.2 ? Math.round(plain * nearer) : plain, k = side / plain, source = image ? layOut(image, scene.frame, side) : blank(side), plan = planFile(looking ? scene : { ...scene, look: { ...scene.look, way: "none" } }, file), { frames, seconds } = plan;
  const sheet = document.createElement("canvas"), cut = document.createElement("canvas"); sheet.width = sheet.height = side; cut.width = crop.width; cut.height = crop.height;
  const g = sheet.getContext("2d")!, out = cut.getContext("2d", { willReadFrequently: file !== "mp4" })!; g.scale(side / SIDE, side / SIDE); if (k > 1) out.imageSmoothingQuality = "high";
  const paint = (i: number) => {
    const t = i / frames;
    painter.paint(g, { image, source, scene, ground, turnOf: (kind, place) => (plan.rounds.get(keyOf(kind, place.id)) ?? 0) * t, snowLoop: plan.snowLoop, gaze: gazeAt(scene.look, plan.look * t), lens, depth: looking ? depthOf(scene.look) : 0, fine: side > 1080 ? 1.3 : side > 720 ? 1.6 : 2 });
    out.drawImage(sheet, crop.x * k, crop.y * k, crop.width * k, crop.height * k, 0, 0, crop.width, crop.height);
  };
  const turn = turns(), pause = (done: number) => turn(() => tell(done / frames, sheet)), job = (delays: number[]): Frames => ({ count: frames, width: crop.width, height: crop.height, delays, draw: i => { paint(i); return cut; }, pause });
  try {
    if (file === "gif") return await makeGif(job(evenDelays(frames, seconds * 1000, 10, 20)), looking ? 160 : 255, looking ? 9 : 0);
    if (file === "apng") return await makeApng(job(evenDelays(frames, seconds * 1000, 1, 16)));
    if (file === "webp") return await makeWebp(job(evenDelays(frames, seconds * 1000, 1, 16)));
    return await encodeMp4(cut, seconds, frames, paint, pause);
  } finally { source.width = source.height = sheet.width = sheet.height = cut.width = cut.height = 1; }
}
