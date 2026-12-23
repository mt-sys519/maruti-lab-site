"use client";
/* eslint-disable @next/next/no-html-link-for-pages -- vinext requires a document navigation for local routes */
/* eslint-disable no-irregular-whitespace -- the wide spaces are ideographic
   spaces inside YURAMEKI's own Japanese copy, set deliberately. */

/* The studio: one picture, and whatever has been laid over it.
 *
 * There is one screen. The picture stays where it is; along the foot stand the
 * things that can move in it, and pressing one lays it over what is there
 * already. Above them are the places and the dials of the one that is held. A
 * picture that has only just come in starts to move by itself, because its
 * depth needs nobody to show it anything. */

import { sendUsage } from "@/lib/sendUsage";
import { type CSSProperties, ChangeEvent, Fragment, PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import YuramekiGuide from "./YuramekiGuide";
import { makeFile, typeOf } from "./film";
import { type Grip, drawCentre, drawGuides, gripAt, within } from "./guides";
import { type Lens, type LookKey, type LookWay, FIRST_LOOK, LENS_KEYS, WAYS, depthOf, gazeAt, lensOf, lookDials, lookRound, spanOf } from "./look";
import { SIDE, type Vec } from "./mesh";
import { type Finger, nearness, traceToPath } from "./mirror";
import { type Focus, type Kind, type Place, type Scene, DIALS, KINDS, NAMES, PROMPTS, SAMPLES, SHARED, SHELF, SNOWFALL, addPlace, borrow, emptyScene, inStep, inside, isRegion, isTraced, isUsed, keepStep, moveKnot, needsDepth, newRegion, newSpot, reframe, roundOf, scaleOf, shapeOf } from "./motions";
import { type Ground, type Painter, openPainter } from "./paint";
import { makeLayers, seenAt } from "./peek";
import { type Framing, type Shape, SHAPES, areaOf, blank, cutOf, frameOf, holds, layOut, movedBy, ratioFor, sameFrame } from "./picture";
import { depthFromPicture, readDepth, sceneFrom, stopReading } from "./snow";
import { type FileKind, keyOf, planFile } from "./timing";
import { supportUrl } from "./site-links";
import { traceToRegion } from "./trace";
import { PrAds } from "../PrAds";

type SaveHandle = { createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }>; remove?: () => Promise<void> };
type PickerWindow = Window & { showSaveFilePicker?: (options: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<SaveHandle> };
type ShareNavigator = Navigator & { canShare?: (data: ShareData) => boolean };
type ReadyFile = { url: string; blob: Blob; wide: number; high: number; name: string; revision: number };
type Placing = null | "trace" | "points" | "tap";
type Reading = "none" | "reading" | "ready" | "failed";
/* The work as it stood just before one thing was done to it. */
type Moment = { scene: Scene; focus: Focus; selected: number | null };

const FORMATS: { kind: FileKind; name: string; note: string }[] = [{ kind: "mp4", name: "MP4", note: "SNSに上げるならこれ" }, { kind: "gif", name: "GIF", note: "どこでも動く画像" }, { kind: "apng", name: "APNG", note: "色がきれい。ファイルは大きめ" }, { kind: "webp", name: "WebP", note: "軽くてきれい。使えない投稿先もある" }];
const SIZES = [[512, "軽い"], [720, "標準"], [1080, "高画質"]] as const;

const pad = (n: number) => String(n).padStart(2, "0");
function datedName(file: FileKind) { const d = new Date(); return `yurameki-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.${file}`; }
const weightOf = (blob: Blob) => blob.size < 1e6 ? `${Math.max(1, Math.round(blob.size / 1e3))}KB` : `${(blob.size / 1e6).toFixed(blob.size < 1e7 ? 1 : 0)}MB`;
const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const toward = (rate: number, elapsed: number) => 1 - Math.exp(-elapsed * rate);
const bend = (value: number) => Math.atanh(Math.max(-0.98, Math.min(0.98, value)));
/* Whether this device can hand a picture file to its share sheet. Asked with
 * an empty file, so nothing has to be made before the button is offered. */
const noSubscription = () => () => {};
function canShareFiles() { const device = navigator as ShareNavigator; try { return Boolean(typeof device.share === "function" && device.canShare?.({ files: [new File([new Uint8Array(1)], "yurameki.mp4", { type: "video/mp4" })] })); } catch { return false; } }
/* Someone counting their megabytes is not made to spend twenty-five of them. */
const isThrifty = () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
/* A page out of sight is given no more frames, so the wait has an end of its own. */
const yieldAfterPaint = () => new Promise<void>(resolve => { requestAnimationFrame(() => setTimeout(resolve, 0)); setTimeout(resolve, 120); });

function Slider({ name, lo, hi, min, max, step = 1, value, shown, on, disabled = false, onStart, onEnd, onValue }: { name: string; lo: string; hi: string; min: number; max: number; step?: number; value: number; shown: string; on: boolean; disabled?: boolean; onStart: () => void; onEnd: () => void; onValue: (value: number, at: number) => void }) {
  return <label className={`ykDial${on ? " on" : ""}`}><span className="ykDialName">{name}</span><span className="ykDialRow"><i>{lo}</i><input type="range" aria-label={name} min={min} max={max} step={step} value={value} disabled={disabled} onPointerDown={onStart} onPointerUp={onEnd} onPointerCancel={onEnd} onBlur={onEnd} onChange={event => onValue(+event.target.value, event.timeStamp)} /><i>{hi}</i></span><output>{shown}</output></label>;
}
function Pick<T extends string | number>({ label, list, now, off = false, onPick }: { label: string; list: readonly (readonly [T, string])[]; now: T; off?: boolean; onPick: (value: T) => void }) {
  return <div className="ykPick" role="group" aria-label={label}>{list.map(([value, name]) => <button type="button" key={value} aria-pressed={now === value} disabled={off} onClick={() => onPick(value)}>{name}</button>)}</div>;
}
const icon = (path: string) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>;

export default function YuramekiStudio() {
  const canvasRef = useRef<HTMLCanvasElement>(null), frameRef = useRef<HTMLDivElement>(null), studioRef = useRef<HTMLElement>(null), railRef = useRef<HTMLDivElement>(null), chipsRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null), sourceRef = useRef<{ image: HTMLImageElement | null; frame: Framing; side: number; canvas: HTMLCanvasElement } | null>(null), painterRef = useRef<Painter | null>(null), groundRef = useRef<Ground | null>(null), readingRef = useRef<{ image: HTMLImageElement } | null>(null), refusedRef = useRef(false);
  const sceneRef = useRef<Scene>(SAMPLES.look.scene), clocksRef = useRef(new Map<string, number>()), historyRef = useRef<Moment[]>([]), turnRef = useRef<{ was: Moment | null; held: boolean; at: number }>({ was: null, held: false, at: 0 }), revisionRef = useRef(0), liftedRef = useRef<{ way: LookWay; snow: Place[] }>({ way: FIRST_LOOK.way, snow: [SNOWFALL] }), readyRef = useRef<ReadyFile | null>(null);
  const draftRef = useRef<Vec[]>([]), strokeRef = useRef(false), tapRef = useRef<{ x: number; y: number; at: number } | null>(null), dragRef = useRef<(Grip & { x: number; y: number; fromX: number; fromY: number; started: boolean }) | null>(null), heldRef = useRef(new Map<number, Vec>()), pinchRef = useRef<{ distance: number; x: number; y: number } | null>(null), viewRef = useRef({ k: 1, x: 0, y: 0 }), slideRef = useRef<{ fingers: Map<number, Vec>; from: Framing; at: Vec; gap: number; started: boolean } | null>(null), wheeledRef = useRef(0);
  const eyeRef = useRef({ x: 0, y: 0, push: 0, toX: 0, toY: 0, toPush: 0, restX: 0, restY: 0, restPush: 0, free: 1, clock: 0, depth: 0, aim: 0, rise: 0 }), lensRef = useRef<Lens | null>(null), aimRef = useRef<{ x: number; y: number; moved: boolean } | null>(null), grabRef = useRef<{ x: number; y: number; fromX: number; fromY: number; span: number; at: number; lastX: number; lastY: number; vx: number; vy: number } | null>(null), fingerRef = useRef<Finger & { toX: number; toY: number }>({ x: 0, y: 0, toX: 0, toY: 0, depth: 0.5, hold: 0, on: false });
  const flashRef = useRef(0), seenRef = useRef(true), scrollingRef = useRef(false), exportingRef = useRef(false), paceRef = useRef({ level: 0, slow: 16, count: 0 }), shownRef = useRef<unknown[]>([]), dragDepthRef = useRef(0), wideRef = useRef(1);
  const [scene, setScene] = useState<Scene>(SAMPLES.look.scene), [focus, setFocus] = useState<Focus>("look"), [selected, setSelected] = useState<number | null>(null), [step, setStep] = useState<"open" | "work">("open"), [placing, setPlacing] = useState<Placing>(null), [shaping, setShaping] = useState(false), [aside, setAside] = useState<"frame" | "save" | null>(null), [draft, setDraft] = useState<Vec[]>([]), [curve, setCurve] = useState(true), [dialOn, setDialOn] = useState(""), [sliding, setSliding] = useState(false), [auto, setAuto] = useState(true), [zoomed, setZoomed] = useState(false);
  const [sample, setSample] = useState<Focus | null>("look"), [reading, setReading] = useState<Reading>("none"), [share, setShare] = useState(0), [status, setStatus] = useState(""), [historySize, setHistorySize] = useState(0), [file, setFile] = useState<FileKind>("mp4"), [size, setSize] = useState<512 | 720 | 1080>(720), [exporting, setExporting] = useState(false), [progress, setProgress] = useState(0), [ready, setReady] = useState<ReadyFile | null>(null), [isDragging, setIsDragging] = useState(false), [own, setOwn] = useState(1);
  const shareable = useSyncExternalStore(noSubscription, canShareFiles, () => true);
  const kind = focus === "look" ? null : focus, places = kind ? scene.layers[kind] : [], chosen = places.find(place => place.id === selected) ?? places[0], custom = sample === null;
  const ratio = ratioFor(scene.frame.shape, own), loose = Math.abs(own / ratio - 1) > 0.002 || scene.frame.zoom > 1.001;
  /* Two things are done to the picture as a whole, and take the panel for as long
   * as they last: choosing the shape of its frame, and saving it. */
  const framing = aside === "frame", saving = aside === "save";
  /* The marks are for placing and shaping, and are only true to the flat
   * picture, so while they are up the picture lies flat. They step aside while a
   * dial is being turned, because what the dial did is under them. */
  const lying = step === "work" && !aside && (placing !== null || shaping), marked = lying && !sliding;
  /* While the middle is being chosen, a finger on the picture means that. */
  const aiming = step === "work" && !aside && !placing && focus === "look" && scene.look.way !== "none" && dialOn === "centre";
  const uiRef = useRef({ focus, selected, lying, marked, aiming, shaping, auto, step, placing, aside });
  useEffect(() => { wideRef.current = Math.max(1, spanOf(scene.look)); uiRef.current = { focus, selected: chosen?.id ?? null, lying, marked, aiming, shaping, auto, step, placing, aside }; });

  const painter = useCallback(() => painterRef.current ??= openPainter(), []);
  useEffect(() => () => { painterRef.current?.close(); painterRef.current = null; readingRef.current = null; }, []);

  /* The work and taking it back --------------------------------------------- */
  const discard = useCallback(() => { if (readyRef.current) URL.revokeObjectURL(readyRef.current.url); readyRef.current = null; setReady(null); setProgress(0); }, []);
  const put = useCallback((next: Scene) => { sceneRef.current = next; setScene(next); revisionRef.current += 1; setStatus(""); discard(); }, [discard]);
  const putPlaces = (of: Kind, next: Place[]) => put({ ...sceneRef.current, layers: { ...sceneRef.current.layers, [of]: next } });
  const momentNow = (): Moment => ({ scene: sceneRef.current, focus, selected });
  const remember = (was: Moment = momentNow()) => { historyRef.current = [...historyRef.current.slice(-39), was]; setHistorySize(historyRef.current.length); };
  const forgetHistory = useCallback(() => { historyRef.current = []; setHistorySize(0); }, []);
  const clearDraft = useCallback(() => { strokeRef.current = false; tapRef.current = null; draftRef.current = []; setDraft([]); }, []);
  /* The outline of a place is shown for a moment, to say which one it is. */
  const flash = () => { flashRef.current = 1.5; };
  const hold = (next: Focus, id: number | null = null) => { if (next !== focus) setDialOn(""); setFocus(next); setSelected(id ?? (next === "look" ? null : sceneRef.current.layers[next][0]?.id ?? null)); };
  const settle = () => { clearDraft(); setPlacing(null); };

  /* Depth ------------------------------------------------------------------- */
  const restartEye = useCallback((fresh: boolean) => { const eye = eyeRef.current; Object.assign(eye, { restX: eye.x, restY: eye.y, restPush: eye.push, free: 0, clock: 0 }); if (fresh) lensRef.current = aimRef.current = null; if (fresh) Object.assign(eye, { x: 0, y: 0, push: 0, toX: 0, toY: 0, toPush: 0, restX: 0, restY: 0, restPush: 0, free: 1, depth: 0, aim: 0, rise: 0 }); }, []);
  const readGround = useCallback(async (image: HTMLImageElement, depthUrl: string | null) => {
    if (readingRef.current?.image === image) return;
    const work = { image }; readingRef.current = work; painter().forget(); setShare(depthUrl ? 1 : 0); setReading("reading");
    const mine = () => readingRef.current === work, start: Ground = { image, snow: sceneFrom(null), layers: null }; groundRef.current = start;
    try {
      const map = await (depthUrl ? depthFromPicture(depthUrl) : readDepth(image, value => { if (mine()) setShare(value); })); if (!mine()) return;
      const known: Ground = { ...start, snow: sceneFrom(map) }; groundRef.current = known;
      const layers = await makeLayers(image, map); if (!mine()) return;
      if (!painter().ready(layers)) throw new Error("no surface to look into");
      groundRef.current = { ...known, layers }; Object.assign(eyeRef.current, { rise: 0, clock: 0, free: 1 }); setReading("ready");
    } catch (error) { if (!mine()) return; console.error(error); readingRef.current = null; const now = sceneRef.current; if (now.look.way !== "none") put({ ...now, look: { ...now.look, way: "none" } }); setReading("failed"); }
  }, [painter, put]);
  const wantDepth = () => { const image = imageRef.current; if (image && needsDepth(sceneRef.current)) void readGround(image, sample ? SAMPLES[sample].depth : null); };
  const refuse = () => { readingRef.current = null; stopReading(); refusedRef.current = true; setReading("none"); const now = sceneRef.current; if (now.look.way !== "none") put({ ...now, look: { ...now.look, way: "none" } }); hold(anyFocus()); setStatus("「奥行き」を押すと、いつでも読めます"); };

  /* Which picture ----------------------------------------------------------- */
  const resetView = useCallback(() => { viewRef.current = { k: 1, x: 0, y: 0 }; if (canvasRef.current) canvasRef.current.style.transform = ""; setZoomed(false); }, []);
  const begin = useCallback((image: HTMLImageElement, next: Scene) => { imageRef.current = image; readingRef.current = null; slideRef.current = null; groundRef.current = { image, snow: sceneFrom(null), layers: null }; clocksRef.current.clear(); flashRef.current = 0; liftedRef.current = { way: FIRST_LOOK.way, snow: [SNOWFALL] }; restartEye(true); setOwn(image.width / image.height); put(next); forgetHistory(); clearDraft(); setPlacing(null); setShaping(false); setAside(null); setReading("none"); resetView(); }, [clearDraft, forgetHistory, put, resetView, restartEye]);
  useEffect(() => {
    if (!sample) return;
    let dropped = false; const image = new Image(), own = SAMPLES[sample];
    image.onload = () => { if (dropped) return; begin(image, own.scene); setFocus(sample); setSelected(null); setDialOn(""); void readGround(image, own.depth); };
    image.src = own.image;
    return () => { dropped = true; };
  }, [sample, begin, readGround]);
  const bringIntoView = useCallback(() => { if (window.matchMedia("(max-width:900px)").matches) requestAnimationFrame(() => studioRef.current?.scrollIntoView({ block: "start" })); }, []);
  /* A new picture starts to move at once, unless that was declined before. Snow
   * needs nothing shown to it either, so whoever was looking at the snowy
   * sample gets their own picture with snow in it, and nothing but snow. */
  const loadFile = useCallback((picked: File) => {
    if (!picked.type.startsWith("image/")) { setStatus("画像ファイルを選んでください"); return; }
    const image = new Image(), snowing = uiRef.current.step === "open" && uiRef.current.focus === "snow";
    image.onload = () => {
      sendUsage("yurameki"); const moving = !snowing && !refusedRef.current && !isThrifty(), next = emptyScene(moving); if (snowing) next.layers.snow = [SNOWFALL];
      setSample(null); begin(image, next); setFocus(snowing ? "snow" : "look"); setSelected(null); setDialOn(""); setAuto(true); setStep("work"); bringIntoView(); URL.revokeObjectURL(image.src);
      if (needsDepth(next)) void readGround(image, null);
    };
    image.onerror = () => { setStatus("画像を読み込めませんでした"); URL.revokeObjectURL(image.src); };
    image.src = URL.createObjectURL(picked);
  }, [begin, bringIntoView, readGround]);
  const upload = (event: ChangeEvent<HTMLInputElement>) => { const picked = event.target.files?.[0]; if (picked) loadFile(picked); event.target.value = ""; };
  useEffect(() => { const paste = (event: ClipboardEvent) => { const picked = [...(event.clipboardData?.items ?? [])].find(value => value.type.startsWith("image/"))?.getAsFile(); if (picked) { event.preventDefault(); loadFile(picked); } }; window.addEventListener("paste", paste); return () => window.removeEventListener("paste", paste); }, [loadFile]);
  const dragEnter = (event: React.DragEvent<HTMLElement>) => { if (!event.dataTransfer.types.includes("Files")) return; event.preventDefault(); dragDepthRef.current += 1; setIsDragging(true); };
  const dragLeave = (event: React.DragEvent<HTMLElement>) => { event.preventDefault(); dragDepthRef.current = Math.max(0, dragDepthRef.current - 1); if (!dragDepthRef.current) setIsDragging(false); };
  const drop = (event: React.DragEvent<HTMLElement>) => { event.preventDefault(); dragDepthRef.current = 0; setIsDragging(false); const picked = [...event.dataTransfer.files].find(value => value.type.startsWith("image/")); if (picked) loadFile(picked); else setStatus("画像ファイルをドロップしてください"); };
  const leave = () => {
    if (custom && historyRef.current.length && !window.confirm("つくりかけの動きは消えます。最初の画面に戻りますか？")) return;
    settle(); setShaping(false); setAside(null); resetView(); setAuto(true); setStatus(""); setStep("open");
    if (sample) { const own = SAMPLES[sample]; restartEye(false); put(own.scene); clocksRef.current.clear(); forgetHistory(); setFocus(sample); setSelected(null); setDialOn(""); wantDepth(); } else setSample("look");
  };

  /* A small screen shows large marks. The picture itself may be taller than such
   * a screen is wide, so it is not that alone that tells. */
  const isSmall = useCallback((canvas: HTMLCanvasElement) => Math.min(canvas.clientWidth, studioRef.current?.clientWidth ?? Infinity) <= 520, []);

  /* Painting ---------------------------------------------------------------- */
  const draw = useCallback(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const image = imageRef.current, now = sceneRef.current, ui = uiRef.current, eye = eyeRef.current, frame = now.frame, wide = canvas.clientWidth, touch = isSmall(canvas), level = paceRef.current.level;
    /* As many pixels as the screen can show of it, and no more than the device keeps up with. */
    const side = level ? SIDE : Math.min(1080, Math.max(SIDE, Math.ceil(wide * (window.devicePixelRatio || 1) / 60) * 60)); if (canvas.width !== side) canvas.width = canvas.height = side;
    const known = sourceRef.current; if (!known || known.image !== image || known.frame !== frame || known.side !== side) { sourceRef.current = { image, frame, side, canvas: image ? layOut(image, frame, side, true) : blank(side) }; if (known) known.canvas.width = known.canvas.height = 1; }
    const g = canvas.getContext("2d")!; g.setTransform(side / SIDE, 0, 0, side / SIDE, 0, 0);
    painter().paint(g, { image, source: sourceRef.current!.canvas, scene: now, ground: groundRef.current, turnOf: (of, place) => clocksRef.current.get(keyOf(of, place.id)) ?? 0, gaze: eye, lens: lensRef.current, depth: eye.depth, fine: level > 1 ? 0.75 : level ? 1 : Math.max(1, Math.min(2, (touch ? 1080 : 1440) / side)), finger: fingerRef.current });
    if (ui.step !== "work") return;
    const unit = (touch ? 375 / Math.max(200, wide) : 1) / viewRef.current.k;
    if (ui.focus === "look") {
      const lens = lensRef.current, strength = ui.aiming ? 1 : now.look.at && now.look.way !== "none" ? ease(flashRef.current / 0.7) : 0; if (!strength || !image) return;
      const area = areaOf(image, frame, SIDE), at = aimRef.current?.moved ? now.look.at : lens; if (at) drawCentre(g, { x: area.x + at.x * area.width, y: area.y + at.y * area.height }, unit, touch, strength); return;
    }
    const strength = ui.marked ? 1 : ease(flashRef.current / 0.7); if (!strength) return;
    drawGuides(g, { kind: ui.focus, frame: frameOf(image, frame, SIDE), places: now.layers[ui.focus], selected: ui.placing ? null : ui.selected, draft: draftRef.current.length ? { line: draftRef.current, drawing: strokeRef.current } : null, unit, touch, handles: ui.marked && ui.shaping, strength });
  }, [painter, isSmall]);
  /* Where the eye is, and how far into the picture it looks. A finger pulls the
   * near things along with it; let go, and the eye rests a moment, then drifts
   * back onto its own way. */
  const moveEye = useCallback((elapsed: number) => {
    const eye = eyeRef.current, ui = uiRef.current, finger = fingerRef.current, now = sceneRef.current, image = imageRef.current, ground = groundRef.current, look = now.look, on = look.way !== "none", deep = Boolean(ground?.image === image && ground?.layers);
    finger.hold += ((finger.on ? 1 : 0) - finger.hold) * toward(finger.on ? 14 : 3, elapsed); if (!finger.on && finger.hold < 0.002) finger.hold = 0;
    if (finger.on) { const k = toward(24, elapsed); finger.x += (finger.toX - finger.x) * k; finger.y += (finger.toY - finger.y) * k; if (image && deep) finger.depth += (nearness(ground!.layers, areaOf(image, now.frame, SIDE), finger) - finger.depth) * toward(12, elapsed); }
    if (deep) eye.rise = Math.min(1, eye.rise + elapsed / 1.8);
    /* The middle is moved about on the flat picture, where it is what it is. */
    const want = deep && on && !ui.lying && !aimRef.current ? depthOf(look) * ease(eye.rise) : 0; eye.aim += (want - eye.aim) * toward(9, elapsed); eye.depth += (eye.aim - eye.depth) * toward(9, elapsed); if (!want && eye.depth < 0.003) eye.depth = eye.aim = 0;
    /* What the picture is looked at through changes as gently as the eye moves. */
    if (image && on) { const next = lensOf(look, deep ? ground!.layers : null, areaOf(image, now.frame, SIDE), frameOf(image, now.frame, SIDE)), lens = lensRef.current; if (!lens || !deep) lensRef.current = next; else { const k = toward(8, elapsed); for (const key of LENS_KEYS) lens[key] = Math.abs(next[key] - lens[key]) < 1e-5 ? next[key] : lens[key] + (next[key] - lens[key]) * k; } }
    if (!on || !deep) return;
    if (!grabRef.current && ui.auto) {
      eye.clock += elapsed / lookRound(look); eye.free = Math.min(1, eye.free + elapsed / 1.6);
      const way = gazeAt(look, eye.clock), k = ease(eye.free); eye.toX = eye.restX + (way.x - eye.restX) * k; eye.toY = eye.restY + (way.y - eye.restY) * k; eye.toPush = eye.restPush + (way.push - eye.restPush) * k;
    }
    const k = toward(14, elapsed); eye.x += (eye.toX - eye.x) * k; eye.y += (eye.toY - eye.y) * k; eye.push += (eye.toPush - eye.push) * k;
  }, []);
  useEffect(() => {
    let frame = 0, last = performance.now();
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      /* Some sixty pictures a second are enough, whatever the screen could show. */
      const gap = time - last; if (gap < 11) return; last = time;
      if (!seenRef.current || scrollingRef.current || exportingRef.current) return;
      const elapsed = Math.min(gap / 1000, 0.25), pace = paceRef.current, ui = uiRef.current, now = sceneRef.current, clocks = clocksRef.current;
      /* Where the device cannot keep up, the picture is drawn coarser, not slower. */
      if (gap < 250 && ui.auto && (!readingRef.current || groundRef.current?.layers)) { pace.slow += (gap - pace.slow) * 0.05; pace.count += 1; if (pace.count > 90 && pace.slow > 30 && pace.level < 2) { pace.level += 1; pace.count = 0; pace.slow = 16; } }
      /* Every place keeps its own time, so a change of speed carries on from
       * where the movement is instead of leaping to where it would have been. */
      if (ui.auto) for (const of of KINDS) {
        const list = now.layers[of]; if (!list.length) continue;
        const lead = keyOf(of, list[0].id), before = clocks.get(lead) ?? 0, together = inStep(list);
        for (const place of list) { const key = keyOf(of, place.id); clocks.set(key, key !== lead && together ? clocks.get(lead)! : (clocks.get(key) ?? before) + elapsed / roundOf(of, place)); }
      }
      if (flashRef.current && !dragRef.current) flashRef.current = Math.max(0, flashRef.current - elapsed);
      moveEye(elapsed);
      /* Stopped, the picture is only drawn again when something about it changes. */
      if (ui.auto) shownRef.current = [];
      else {
        const eye = eyeRef.current, finger = fingerRef.current, near = (value: number) => Math.round(value * 2000), shown = shownRef.current, state = [now, ui.focus, ui.selected, ui.marked, ui.shaping, draftRef.current, draftRef.current.length, imageRef.current, groundRef.current, viewRef.current.k, canvasRef.current?.clientWidth, pace.level, near(flashRef.current), ui.aiming, ...LENS_KEYS.map(key => near(lensRef.current?.[key] ?? 0)), ...[eye.x, eye.y, eye.push, eye.depth, finger.hold, finger.x, finger.y, finger.depth].map(near)];
        if (shown.length === state.length && state.every((value, i) => value === shown[i])) return;
        shownRef.current = state;
      }
      draw();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [draw, moveEye]);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(entries => { seenRef.current = entries[0]?.isIntersecting ?? true; }, { threshold: 0.01 }), scrolled = () => { scrollingRef.current = true; clearTimeout(timer); timer = setTimeout(() => { scrollingRef.current = false; }, 180); };
    observer.observe(canvas); window.addEventListener("scroll", scrolled, { passive: true }); window.visualViewport?.addEventListener("scroll", scrolled, { passive: true });
    return () => { observer.disconnect(); window.removeEventListener("scroll", scrolled); window.visualViewport?.removeEventListener("scroll", scrolled); clearTimeout(timer); };
  }, []);

  /* The picture under the finger --------------------------------------------- */
  /* It can be brought closer with two fingers (or ctrl and the wheel). Only the
   * element is scaled: the canvas keeps its own coordinates, and pos() reads
   * them back through getBoundingClientRect, so nothing else has to know. */
  /* The canvas is square and hangs out over the frame on two sides, so where it
   * begins is reckoned in, and it is moved no further than keeps the frame full. */
  const overhang = () => { const box = frameRef.current!.getBoundingClientRect(), side = Math.max(box.width, box.height); return { box, x: (box.width - side) / 2, y: (box.height - side) / 2 }; };
  const applyView = useCallback(() => { const canvas = canvasRef.current; if (!canvas || !frameRef.current) return; const v = viewRef.current, { box, x, y } = overhang(); v.k = Math.max(1, Math.min(5, v.k)); const spare = 1 - v.k; v.x = Math.max(spare * (box.width - x), Math.min(spare * -x, v.x)); v.y = Math.max(spare * (box.height - y), Math.min(spare * -y, v.y)); canvas.style.transform = v.k === 1 ? "" : `translate(${v.x}px,${v.y}px) scale(${v.k})`; setZoomed(v.k > 1.01); }, []);
  const zoomAt = useCallback((clientX: number, clientY: number, factor: number) => { if (!frameRef.current) return; const { box, x: left, y: top } = overhang(), v = viewRef.current, k = Math.max(1, Math.min(5, v.k * factor)), x = clientX - box.left - left, y = clientY - box.top - top; viewRef.current = { k, x: x - (x - v.x) / v.k * k, y: y - (y - v.y) / v.k * k }; applyView(); }, [applyView]);
  const wheelRef = useRef<(event: WheelEvent) => void>(() => {});
  useEffect(() => {
    const frame = frameRef.current; if (!frame) return;
    const wheel = (event: WheelEvent) => { const { step, aside } = uiRef.current; if (step === "open" || aside === "save") return; if (aside === "frame") { event.preventDefault(); wheelRef.current(event); } else if (event.ctrlKey) { event.preventDefault(); zoomAt(event.clientX, event.clientY, Math.exp(-event.deltaY * 0.0035)); } else if (viewRef.current.k > 1.01) { event.preventDefault(); viewRef.current.x -= event.deltaX; viewRef.current.y -= event.deltaY; applyView(); } }, resize = () => applyView();
    frame.addEventListener("wheel", wheel, { passive: false }); window.addEventListener("resize", resize);
    return () => { frame.removeEventListener("wheel", wheel); window.removeEventListener("resize", resize); };
  }, [applyView, zoomAt]);
  const pos = (event: { clientX: number; clientY: number; currentTarget: HTMLCanvasElement }): Vec => { const box = event.currentTarget.getBoundingClientRect(); return { x: (event.clientX - box.left) * SIDE / box.width, y: (event.clientY - box.top) * SIDE / box.height }; };
  const unitOf = (canvas: HTMLCanvasElement) => SIDE / Math.max(1, canvas.clientWidth * viewRef.current.k);
  /* Handles are measured in canvas units, so they are kept the same size under
   * the finger whether the picture is shown small or brought close. */
  const reach = (canvas: HTMLCanvasElement) => { const small = isSmall(canvas), k = small ? 375 / Math.max(200, canvas.clientWidth) / viewRef.current.k : 1 / viewRef.current.k; return small ? { knot: 46 * k, number: 50 * k, handle: 52 * k } : { knot: 22 * k, number: 28 * k, handle: 16 * k }; };

  const placed = (of: Kind, place: Place) => { remember(); putPlaces(of, addPlace(of, sceneRef.current.layers[of], place)); settle(); setSelected(place.id); wantDepth(); flash(); };
  const startPlacing = (of: Kind, how: Placing = isTraced(of) ? "trace" : "tap") => { clearDraft(); setCurve(true); setFocus(of); if (of !== focus) setDialOn(""); setPlacing(how); setShaping(false); setAside(null); setStatus(""); };
  /* What is held when nothing in particular is: the first thing that is there. */
  const anyFocus = () => SHELF.find(value => isUsed(sceneRef.current, value)) ?? "look";
  const stopPlacing = () => { settle(); setStatus(""); if (!isUsed(sceneRef.current, focus)) hold(anyFocus()); };
  const finishPoints = () => { if (kind && draftRef.current.length >= 3) { placed(kind, newRegion(kind, { polygon: draftRef.current.map(v => ({ ...v })) }, curve, sceneRef.current.layers[kind])); setShaping(true); } };
  /* A motion taken off altogether. Whatever else is laid is held instead. The
   * depth and the snow have nothing drawn by hand in them, so they come back
   * with the dials as they were. */
  const lift = (of: Focus) => {
    const now = sceneRef.current; remember(); settle(); setShaping(false);
    if (of === "look") { liftedRef.current.way = now.look.way; restartEye(false); put({ ...now, look: { ...now.look, way: "none" } }); }
    else { if (of === "snow") liftedRef.current.snow = now.layers.snow; putPlaces(of, []); }
    hold(anyFocus());
  };
  /* Pressing something in the row lays it over the picture. Pressing it again
   * takes hold of it where something else was held, and takes it off where it is
   * held already. */
  const press = (next: Focus) => {
    if (exporting) return;
    const held = !aside && !placing && focus === next; setAside(null); setStatus("");
    if (isUsed(sceneRef.current, next)) { if (held) { lift(next); return; } settle(); setShaping(false); hold(next); flash(); return; }
    setShaping(false);
    if (next === "look") { settle(); remember(); restartEye(false); put({ ...sceneRef.current, look: { ...sceneRef.current.look, way: liftedRef.current.way } }); hold(next); refusedRef.current = false; wantDepth(); return; }
    if (next === "snow") { settle(); remember(); putPlaces("snow", liftedRef.current.snow); hold(next); wantDepth(); return; }
    startPlacing(next); setSelected(null);
  };
  const setWay = (way: LookWay) => { const now = sceneRef.current; if (way === now.look.way) return; remember(); restartEye(false); put({ ...now, look: { ...now.look, way } }); if (way !== "none") { refusedRef.current = false; wantDepth(); } };
  /* What is looked at. While a finger moves it only the picture is drawn again. */
  const aimAt = (at: Vec) => { const now = sceneRef.current; sceneRef.current = { ...now, look: { ...now.look, at } }; revisionRef.current += 1; };
  const placeUnder = (q: Vec): Vec => { const image = imageRef.current!, now = sceneRef.current, lens = lensRef.current, eye = eyeRef.current, area = areaOf(image, now.frame, SIDE), at = lens ? seenAt(groundRef.current?.layers ?? null, area, frameOf(image, now.frame, SIDE), SIDE, eye, lens, eye.depth, q) : { x: (q.x - area.x) / area.width, y: (q.y - area.y) / area.height }; return at; };
  const freeCentre = () => { const now = sceneRef.current; if (!now.look.at) return; remember(); put({ ...now, look: { ...now.look, at: undefined } }); };
  const takeOff = () => { if (!kind || !chosen || places.length < 2) { lift(focus); return; } remember(); const next = places.filter(place => place.id !== chosen.id); putPlaces(kind, next); setSelected(next[0].id); flash(); };
  const borrowFrom = kind && isRegion(kind) ? (["breath", "flutter"] as const).find(other => other !== kind && scene.layers[other].length) : undefined;
  const useSame = () => { if (!kind || !borrowFrom) return; remember(); const made = [...sceneRef.current.layers[kind], ...borrow(kind, sceneRef.current.layers[borrowFrom])]; putPlaces(kind, made); settle(); setSelected(made[made.length - 1].id); };
  /* A tap on the picture takes hold of whatever is there. */
  const pickAt = (q: Vec, canvas: HTMLCanvasElement) => {
    let best: { kind: Kind; id: number; span: number } | null = null; const slack = 26 * unitOf(canvas);
    for (const of of KINDS) if (of !== "snow") for (const place of sceneRef.current.layers[of]) {
      const shape = shapeOf(place), gap = Math.hypot(q.x - place.x, q.y - place.y), hit = shape ? inside(q.x, q.y, shape) : place.path ? place.path.some(v => Math.hypot(q.x - v.x, q.y - v.y) < slack * 1.5) : gap < Math.max(slack, place.radius * 0.6), span = shape ? Math.max(...shape.map(v => Math.hypot(v.x - place.x, v.y - place.y))) : place.path ? 60 : place.radius;
      if (hit && (!best || span < best.span)) best = { kind: of, id: place.id, span };
    }
    if (best) { hold(best.kind, best.id); flash(); }
  };
  const down = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (step === "open" || saving || exporting || event.button !== 0) return;
    if (framing) {
      const slide = slideRef.current && !event.isPrimary ? slideRef.current : slideRef.current = { fingers: new Map(), from: scene.frame, at: { x: 0, y: 0 }, gap: 0, started: false };
      if (slide.fingers.size < 2) { slide.fingers.set(event.pointerId, pos(event)); takeHold(slide); event.currentTarget.setPointerCapture(event.pointerId); if (loose) event.currentTarget.style.cursor = "grabbing"; } return;
    }
    /* A first finger with others already down means their leaving was never told. */
    const canvas = event.currentTarget, held = heldRef.current; if (event.isPrimary && held.size) { held.clear(); pinchRef.current = null; } held.set(event.pointerId, { x: event.clientX, y: event.clientY }); canvas.setPointerCapture(event.pointerId);
    if (held.size === 2) {
      /* A second finger means "closer", not "here". Whatever the first one had
       * begun is taken back before the picture starts to move. */
      if (strokeRef.current) { strokeRef.current = false; draftRef.current = []; }
      const aimed = aimRef.current; aimRef.current = null; if (aimed) { const before = historyRef.current.pop(); if (before) { put(before.scene); setHistorySize(historyRef.current.length); } }
      const drag = dragRef.current; tapRef.current = null; grabRef.current = null; fingerRef.current.on = false; dragRef.current = null;
      if (drag?.started) { const before = historyRef.current.pop(); if (before) { put(before.scene); setHistorySize(historyRef.current.length); } }
      const [a, b] = [...held.values()]; pinchRef.current = { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return;
    }
    if (held.size > 2 || pinchRef.current) return;
    const q = pos(event);
    if (placing) { if (placing === "trace") { strokeRef.current = true; draftRef.current = [q]; setStatus(""); } else tapRef.current = { x: event.clientX, y: event.clientY, at: event.timeStamp }; return; }
    if (shaping && kind) {
      const grip = gripAt(q, kind, frameOf(imageRef.current, scene.frame, SIDE), places, chosen?.id ?? null, reach(canvas));
      if (grip) { setSelected(grip.id); dragRef.current = { ...grip, x: q.x, y: q.y, fromX: event.clientX, fromY: event.clientY, started: false }; }
      else { const place = [...places].reverse().find(value => { const shape = shapeOf(value); return shape && inside(q.x, q.y, shape); }); if (place) setSelected(place.id); }
      return;
    }
    tapRef.current = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    if (aiming) { remember(); aimRef.current = { x: event.clientX, y: event.clientY, moved: false }; aimAt(placeUnder(q)); return; }
    /* The eye is taken up exactly where it is. With the mirror in hand it is the
     * light that follows the finger instead. */
    const eye = eyeRef.current, looking = scene.look.way !== "none" && groundRef.current?.layers;
    if (scene.layers.mirror.length && (kind === "mirror" || !looking)) { const finger = fingerRef.current, image = imageRef.current; finger.toX = q.x; finger.toY = q.y; if (finger.hold < 0.02) { finger.x = q.x; finger.y = q.y; finger.depth = image ? nearness(groundRef.current?.layers ?? null, areaOf(image, scene.frame, SIDE), q) : 0.5; } finger.on = true; canvas.style.cursor = "grabbing"; }
    else if (looking) { grabRef.current = { x: event.clientX, y: event.clientY, fromX: bend(eye.x / wideRef.current), fromY: bend(eye.y / 0.6 / wideRef.current), span: Math.max(200, canvas.clientWidth), at: event.timeStamp, lastX: event.clientX, lastY: event.clientY, vx: 0, vy: 0 }; eye.toX = eye.x; eye.toY = eye.y; canvas.style.cursor = "grabbing"; }
  };
  const move = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget, held = heldRef.current, pinch = pinchRef.current, slide = slideRef.current; if (slide) { if (slide.fingers.has(event.pointerId)) { slide.fingers.set(event.pointerId, pos(event)); slidePicture(slide, 3 * unitOf(canvas)); } return; } if (held.has(event.pointerId)) held.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch) { if (held.size < 2) return; const [a, b] = [...held.values()], distance = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; viewRef.current.x += x - pinch.x; viewRef.current.y += y - pinch.y; zoomAt(x, y, distance / pinch.distance); pinchRef.current = { distance, x, y }; return; }
    const grab = grabRef.current, eye = eyeRef.current;
    if (grab) { const gap = Math.max(1, event.timeStamp - grab.at); grab.vx += ((event.clientX - grab.lastX) / gap - grab.vx) * 0.4; grab.vy += ((event.clientY - grab.lastY) / gap - grab.vy) * 0.4; grab.at = event.timeStamp; grab.lastX = event.clientX; grab.lastY = event.clientY; eye.toX = Math.tanh(grab.fromX - (event.clientX - grab.x) / grab.span * 2.6) * wideRef.current; eye.toY = Math.tanh(grab.fromY - (event.clientY - grab.y) / grab.span * 2.6) * 0.6 * wideRef.current; return; }
    const aim = aimRef.current; if (aim) { if (!aim.moved && Math.hypot(event.clientX - aim.x, event.clientY - aim.y) < 6) return; aim.moved = true; const image = imageRef.current; if (image) { const area = areaOf(image, sceneRef.current.frame, SIDE), v = within(pos(event), frameOf(image, sceneRef.current.frame, SIDE), 4); aimAt({ x: (v.x - area.x) / area.width, y: (v.y - area.y) / area.height }); } return; }
    const q = pos(event), finger = fingerRef.current; if (finger.on) { finger.toX = q.x; finger.toY = q.y; return; }
    /* A quick finger is told of only now and then; what lay between is asked for,
     * so that a curve drawn fast does not come out with corners. */
    if (strokeRef.current) { const line = draftRef.current, box = canvas.getBoundingClientRect(), all = event.nativeEvent.getCoalescedEvents?.() ?? []; for (const { clientX, clientY } of all.length ? all : [event]) { const v = { x: (clientX - box.left) * SIDE / box.width, y: (clientY - box.top) * SIDE / box.height }, last = line[line.length - 1]; if (!last || Math.hypot(v.x - last.x, v.y - last.y) > 3 * unitOf(canvas)) line.push(v); } return; }
    const drag = dragRef.current;
    if (!drag) { canvas.style.cursor = step === "open" || saving ? "default" : framing ? loose ? "grab" : "default" : placing || aiming ? "crosshair" : shaping && kind ? gripAt(q, kind, frameOf(imageRef.current, scene.frame, SIDE), places, chosen?.id ?? null, reach(canvas)) ? "grab" : "default" : scene.look.way !== "none" || scene.layers.mirror.length ? "grab" : "default"; return; }
    if (!kind) return;
    if (!drag.started) { if (Math.hypot(event.clientX - drag.fromX, event.clientY - drag.fromY) < (drag.what === "whole" ? 6 : 2)) return; remember(); drag.started = true; canvas.style.cursor = "grabbing"; }
    const frame = frameOf(imageRef.current, scene.frame, SIDE);
    putPlaces(kind, sceneRef.current.layers[kind].map(place => {
      if (place.id !== drag.id) return place;
      if (drag.what === "handle") { const long = Math.hypot(q.x - place.x, q.y - place.y); return kind === "light" ? { ...place, lightAspect: Math.max(0.35, Math.min(2.5, long / Math.max(20, place.radius))), lightAngle: Math.atan2(q.y - place.y, q.x - place.x) } : { ...place, radius: Math.max(40, Math.min(320, long / scaleOf(place))) * scaleOf(place) }; }
      if (drag.what === "knot") return moveKnot(place, drag.knot ?? 0, within(q, frame));
      const to = within({ x: place.x + q.x - drag.x, y: place.y + q.y - drag.y }, frame, 28), by = (v: Vec) => ({ x: v.x + to.x - place.x, y: v.y + to.y - place.y }); return { ...place, ...to, polygon: place.polygon?.map(by), path: place.path?.map(by) };
    }));
    drag.x = q.x; drag.y = q.y;
  };
  const up = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget, held = heldRef.current, cancelled = event.type === "pointercancel", eye = eyeRef.current, grab = grabRef.current, tap = tapRef.current, q = pos(event); if (slideRef.current) { const slide = slideRef.current; if (!slide.fingers.delete(event.pointerId)) return; if (slide.fingers.size) { takeHold(slide); return; } if (slide.started) put(sceneRef.current); slideRef.current = null; canvas.style.cursor = sceneRef.current.frame.zoom > 1.001 || loose ? "grab" : "default"; return; } held.delete(event.pointerId); tapRef.current = null;
    if (pinchRef.current) { if (!held.size) pinchRef.current = null; return; }
    if (aimRef.current) { aimRef.current = null; put(sceneRef.current); restartEye(false); return; }
    const tapped = Boolean(tap && !cancelled && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 10);
    /* Let go in passing, the eye glides on a little. */
    if (grab) { grabRef.current = null; canvas.style.cursor = "grab"; if (!cancelled && !tapped && event.timeStamp - grab.at < 90) { const wide = wideRef.current; eye.toX = Math.tanh(bend(eye.toX / wide) - grab.vx * 110 / grab.span * 2.6) * wide; eye.toY = Math.tanh(bend(eye.toY / 0.6 / wide) - grab.vy * 110 / grab.span * 2.6) * 0.6 * wide; } Object.assign(eye, { restX: eye.toX, restY: eye.toY, restPush: eye.toPush, free: tapped ? 0 : -0.25 }); }
    if (fingerRef.current.on) { fingerRef.current.on = false; canvas.style.cursor = "grab"; }
    dragRef.current = null;
    if (strokeRef.current && kind) {
      strokeRef.current = false; const line = draftRef.current; draftRef.current = []; if (cancelled) return;
      const before = sceneRef.current.layers[kind];
      if (kind === "mirror") { if (line[0]) placed(kind, newSpot(kind, line[0], traceToPath(line, unitOf(canvas)) ?? undefined, before)); return; }
      const shape = traceToRegion(line, unitOf(canvas)); if (shape) placed(kind, newRegion(kind, shape, false, before)); else setStatus("指を離さずに、ぐるっとなぞってください"); return;
    }
    if (!tapped || !tap) return;
    const image = imageRef.current;
    if (placing === "points") { const next = [...draftRef.current, q]; draftRef.current = next; setDraft(next); }
    else if (placing === "tap" && kind && image && !holds(areaOf(image, scene.frame, SIDE), q)) setStatus("絵の中をタップしてください");
    else if (placing === "tap" && kind) placed(kind, newSpot(kind, q, undefined, sceneRef.current.layers[kind]));
    else if (!placing && !shaping && event.timeStamp - tap.at < 400) pickAt(q, canvas);
  };

  /* Dials ------------------------------------------------------------------- */
  /* A dial is remembered as it was when it was taken hold of, and only once it
   * has turned: a touch that changes nothing leaves nothing to take back. From
   * the keyboard, a run of presses is one turn. */
  const startSlide = () => { if (aiming) setDialOn(""); turnRef.current = { was: momentNow(), held: true, at: 0 }; setSliding(true); }, endSlide = () => { turnRef.current.was = null; turnRef.current.held = false; setSliding(false); };
  const turned = (at: number) => { const turn = turnRef.current; if (turn.was) { remember(turn.was); turn.was = null; } else if (!turn.held && at - turn.at > 800) remember(); turn.at = at; };
  const turnDial = (key: string, value: number, at: number) => {
    const now = sceneRef.current, dial = kind && DIALS[kind].find(known => known.key === key);
    if (!kind) { turned(at); put({ ...now, look: { ...now.look, [key]: value } }); return; }
    if (!dial || !chosen) return;
    turned(at); const kept = dial.keep ? dial.keep(value) : value, list = now.layers[kind], all = SHARED[kind]?.includes(dial.key) || (dial.key === "speed" && inStep(list)); putPlaces(kind, list.map(place => all || place.id === chosen.id ? { ...place, [dial.key]: dial.key === "radius" ? kept * scaleOf(place) : kept } : place));
  };
  const setTogether = (together: boolean) => { if (!kind || !chosen || inStep(places) === together) return; remember(); putPlaces(kind, keepStep(places, together, chosen.speed)); };
  const turnTo = (next: "frame" | "save") => { settle(); setShaping(false); setStatus(""); if (!aside && placing && !isUsed(sceneRef.current, focus)) hold(anyFocus()); resetView(); setAside(aside === next ? null : next); };
  /* The shape of the frame, and which part of the picture is seen through it.
   * The part that was chosen for one shape is kept for the next. */
  const setFrame = (frame: Framing) => { const image = imageRef.current; if (image) put(reframe(sceneRef.current, frame, image)); };
  const changeShape = (shape: Shape) => { if (shape === sceneRef.current.frame.shape) return; remember(); resetView(); slideRef.current = null; setFrame({ ...sceneRef.current.frame, shape }); };
  /* One finger slides the picture behind its frame and two enlarge it as well.
   * Whenever one comes down or leaves, it is taken hold of anew. */
  const handsOf = (fingers: Map<number, Vec>) => { const [a, b] = [...fingers.values()]; return b ? { at: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, gap: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) } : { at: a, gap: 0 }; };
  const takeHold = (slide: NonNullable<typeof slideRef.current>) => { Object.assign(slide, handsOf(slide.fingers), { from: sceneRef.current.frame }); };
  /* While it lasts only the picture is drawn again. The controls hear of it when
   * it is let go, which keeps a slow telephone with the finger. */
  const slidePicture = (slide: NonNullable<typeof slideRef.current>, least: number) => {
    const image = imageRef.current; if (!image) return; const { at, gap } = handsOf(slide.fingers), next = movedBy(image, slide.from, slide.at, at, gap && slide.gap ? gap / slide.gap : 1);
    if (!slide.started) { if (sameFrame(next, slide.from) || (!gap && Math.hypot(at.x - slide.at.x, at.y - slide.at.y) < least)) return; slide.started = true; wheeledRef.current = 0; remember(); }
    sceneRef.current = reframe(sceneRef.current, next, image); revisionRef.current += 1;
  };
  useEffect(() => { wheelRef.current = event => {
    const image = imageRef.current, canvas = canvasRef.current; if (!image || !canvas || slideRef.current) return;
    const at = pos({ clientX: event.clientX, clientY: event.clientY, currentTarget: canvas }), next = movedBy(image, sceneRef.current.frame, at, at, Math.exp(-event.deltaY * (event.deltaMode ? 33 : 1) * (event.ctrlKey ? 0.0035 : 0.0015))); if (sameFrame(next, sceneRef.current.frame)) return;
    const time = performance.now(); if (time - wheeledRef.current > 600) remember(); wheeledRef.current = time; setFrame(next);
  }; });
  /* One press takes back the last thing done, whatever it was. A place that has
   * only been begun is simply left again. */
  const undo = () => {
    if (exporting || dragRef.current || strokeRef.current || grabRef.current || slideRef.current || aimRef.current) return;
    if (placing) { if (draftRef.current.length) { const next = draftRef.current.slice(0, -1); draftRef.current = next; setDraft(next); } else stopPlacing(); return; }
    const last = historyRef.current.pop(); if (!last) return;
    setHistorySize(historyRef.current.length); if (last.scene.look.way !== sceneRef.current.look.way) restartEye(false); put(last.scene); wantDepth();
    const next = isUsed(last.scene, last.focus) ? last.focus : anyFocus(); setShaping(value => value && next === focus && next !== "look"); hold(next, last.selected);
  };
  const undoRef = useRef(undo);
  useEffect(() => { undoRef.current = undo; });
  useEffect(() => { const key = (event: KeyboardEvent) => { if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== "z" || uiRef.current.step === "open") return; event.preventDefault(); undoRef.current(); }; window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key); }, []);
  /* Whatever is held is kept in sight in a row that scrolls. */
  useEffect(() => { for (const rail of [railRef.current, chipsRef.current]) { const button = rail?.querySelector<HTMLElement>('[aria-pressed="true"]'); if (!rail || !button) continue; const left = button.offsetLeft - rail.offsetLeft, right = left + button.offsetWidth; if (left < rail.scrollLeft + 24 || right > rail.scrollLeft + rail.clientWidth - 24) rail.scrollTo({ left: left - (rail.clientWidth - button.offsetWidth) / 2, behavior: "smooth" }); } }, [focus, places.length, selected, dialOn]);

  /* Files ------------------------------------------------------------------- */
  const waiting = reading === "reading" && needsDepth(scene);
  const make = async (): Promise<ReadyFile | null> => {
    const revision = revisionRef.current, painted = painterRef.current; if (!painted) return null; let awake: { release: () => Promise<void> } | null = null;
    discard(); setExporting(true); exportingRef.current = true; setStatus("");
    try {
      awake = await (navigator as Navigator & { wakeLock?: { request: (what: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").catch(() => null) ?? null; await yieldAfterPaint();
      /* Meanwhile the studio shows the frame that is being made. */
      const tell = (done: number, sheet: HTMLCanvasElement) => { setProgress(Math.round(done * 100)); const canvas = canvasRef.current, g = canvas?.getContext("2d"); if (canvas && g) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(sheet, 0, 0, canvas.width, canvas.height); } };
      const blob = await makeFile({ file, size, image: imageRef.current, scene: sceneRef.current, ground: groundRef.current, painter: painted, tell });
      if (revisionRef.current !== revision) { setProgress(0); setStatus("途中で内容が変わりました。もう一度押してください"); return null; }
      const { crop } = cutOf(imageRef.current, sceneRef.current.frame, size, file === "mp4"), made: ReadyFile = { url: URL.createObjectURL(blob), blob, wide: crop.width, high: crop.height, name: datedName(file), revision }; readyRef.current = made; setReady(made); setProgress(100); return made;
    } catch (error) { console.error(error); if (error instanceof Error && error.message.startsWith("UNSUPPORTED")) { setFile("gif"); setStatus(`${file === "mp4" ? "MP4" : "WebP"}を作れない端末なので、GIFを選び直しました`); } else setStatus("書き出せませんでした。別の形式でお試しください"); return null; }
    finally { exportingRef.current = false; setExporting(false); void awake?.release().catch(() => {}); }
  };
  const upToDate = () => { const made = readyRef.current; return made && made.revision === revisionRef.current ? made : null; };
  const countSample = () => { if (!custom) sendUsage("yurameki"); };
  /* Asking where to save has to happen while the press is still fresh, so the
   * question comes first and the picture is made afterwards. */
  const save = async () => {
    const askWhere = (window as PickerWindow).showSaveFilePicker; let handle: SaveHandle | null = null; setStatus("");
    if (askWhere) try { handle = await askWhere.call(window, { suggestedName: upToDate()?.name ?? datedName(file), types: [{ description: `${file.toUpperCase()} animation`, accept: { [typeOf(file)]: [`.${file}`] } }] }); } catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
    const made = upToDate() ?? await make(); if (!made) { await handle?.remove?.().catch(() => {}); return; }
    countSample();
    if (handle) { try { const writable = await handle.createWritable(); await writable.write(made.blob); await writable.close(); setStatus(`保存しました（${made.wide}×${made.high}、${weightOf(made.blob)}）`); } catch (error) { console.error(error); setStatus("保存できませんでした。もう一度お試しください"); } return; }
    const link = document.createElement("a"); link.href = made.url; link.download = made.name; document.body.appendChild(link); link.click(); link.remove(); setStatus(`ダウンロードしました（${made.wide}×${made.high}、${weightOf(made.blob)}）`);
  };
  /* A share sheet only opens on a fresh press, and making the picture can take
   * longer than a press stays fresh. When it does, the button asks once more
   * and the second press opens the sheet straight away. */
  const shareWork = async () => {
    setStatus(""); const made = upToDate() ?? await make(); if (!made) return;
    const ask = "できました。もう一度押すと、共有先を選べます"; if (navigator.userActivation && !navigator.userActivation.isActive) { setStatus(ask); return; }
    const files = [new File([made.blob], made.name, { type: made.blob.type, lastModified: Date.now() })], device = navigator as ShareNavigator; if (!device.share || !device.canShare?.({ files })) { setStatus("この形式は共有できません。保存してお使いください"); return; }
    try { await device.share({ files, title: "YURAMEKI", text: "静かな気配を、一枚の絵に。\nYURAMEKIでつくりました。\nhttps://marutilab.com/yurameki" }); countSample(); setStatus("共有先へ渡しました"); } catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; if (error instanceof DOMException && error.name === "NotAllowedError") { setStatus(ask); return; } console.error(error); setStatus("共有できませんでした。保存してお使いください"); }
  };

  /* What is on the panel ------------------------------------------------------ */
  const used = SHELF.filter(value => isUsed(scene, value)), together = places.length > 1 ? inStep(places) : null, prompt = placing && kind && kind !== "snow" ? PROMPTS[kind] : null, canUndo = historySize > 0 || placing !== null;
  const dials = kind ? chosen ? DIALS[kind].map(dial => { const held = Number(chosen[dial.key] ?? 0) / (dial.key === "radius" ? scaleOf(chosen) : 1), value = dial.show ? dial.show(held) : held; return { id: String(dial.key), name: dial.name, lo: dial.lo, hi: dial.hi, min: dial.min, max: dial.max, step: dial.step, value, shown: `${dial.step ? value.toFixed(1) : Math.round(value)}${dial.unit ?? ""}` }; }) : [] : scene.look.way === "none" ? [] : lookDials(scene.look).map(({ key, unit, ...dial }) => ({ ...dial, id: key as string, value: scene.look[key as LookKey], shown: dial.step ? `${scene.look[key as LookKey].toFixed(1)}${unit ?? ""}` : String(Math.round(scene.look[key as LookKey])) }));
  const onDial = dials.some(dial => dial.id === dialOn) || (dialOn === "timing" && together !== null) || aiming ? dialOn : dials[0]?.id ?? "";
  const pressable = KINDS.reduce((sum, value) => value === "snow" ? sum : sum + scene.layers[value].length, 0) > 1;
  const note = status || (waiting && custom ? share < 1 ? "はじめの1回だけ、約25MBを読み込みます" : "絵の奥行きを読んでいます" : framing ? <><span className="ykTouch">{loose ? "1本指でずらし、2本指で拡大できます" : "2本指で拡大できます"}</span><span className="ykMouse">{loose ? "ドラッグでずらし、ホイールで拡大できます" : "ホイールで拡大できます"}</span></> : reading === "failed" && (kind === "snow" || kind === "mirror" || focus === "look") ? kind === "snow" ? "奥行きを読めなかったので、手前にだけ降らせています" : kind === "mirror" ? "奥行きを読めなかったので、平らに照らしています" : "この絵の奥行きは読めませんでした" : prompt ? placing === "points" ? draft.length < 3 ? `絵をタップして、あと${3 - draft.length}点打ってください` : "続けて打つか、この形で決めてください" : prompt.hint : shaping ? `点で${kind === "ripple" ? "大きさ" : "形"}が、番号で場所が変わります` : aiming ? "目や顔を押すと、そこだけ動かなくなります" : !used.length || (used.length === 1 && focus === "look") ? "動きを押すと、絵に重なります" : kind === "mirror" ? "絵をなぞると、光がついてきます" : focus === "look" && used.includes("look") ? "絵をなぞると、のぞき込めます" : pressable ? "絵の中を押しても選べます" : "ほかの動きも、押すと重なります");
  const format = FORMATS.find(value => value.kind === file)!;
  const picker = (className: string, label: ReactNode) => <label className={className}><input type="file" accept="image/*" onChange={upload} />{label}</label>;
  const shelf = (samples: boolean) => <div className="ykShelf" role="group" aria-label={samples ? "お手本" : "重ねる動き"}>{SHELF.map(value => { const laid = !samples && used.includes(value), held = samples ? sample === value : !aside && focus === value && (laid || placing !== null), lifting = laid && held && !placing; return <button type="button" key={value} data-kind={value} className={laid ? "ykLaid" : undefined} aria-pressed={held} aria-label={lifting ? `${NAMES[value]}を外す` : laid ? `${NAMES[value]}（重ねています）` : NAMES[value]} disabled={exporting} onClick={() => samples ? setSample(value) : press(value)}><span className="ykThumb"><img src={`/yurameki/thumb-${value}.webp`} width={240} height={192} alt="" />{laid && icon(lifting ? "M7 7l10 10M17 7 7 17" : "M6 12.5l4 4 8-9")}</span>{NAMES[value]}</button>; })}</div>;

  return <main onDragEnter={dragEnter} onDragOver={event => event.preventDefault()} onDragLeave={dragLeave} onDrop={drop}>
    {isDragging && <div className="dropOverlay"><div><b>ここに画像をドロップ</b><span>JPG・PNG・WebP　／　画像は外部へ送信されません</span></div></div>}
    <section className="ykStudio" ref={studioRef} data-step={step} data-kind={focus} aria-label="YURAMEKIの制作画面">
      <div className="ykHead">
        {step === "open" ? <h1>一枚の絵に、<em>息を宿す。</em></h1> : <>
          <button type="button" className="ykBack" aria-label="最初の画面に戻る" disabled={exporting} onClick={leave}>‹</button>
          <button type="button" className="ykUndo" aria-label="ひとつ前に戻す" disabled={!canUndo || exporting} onClick={undo}>{icon("M9 14.5 4 9.5l5-5M4.5 9.5h10a5 5 0 0 1 0 10H11")}<span>戻す</span></button>
          {!exporting && <>{picker("ykSwap", <>画像<span>{custom ? "を替える" : "を選ぶ"}</span></>)}
          <button type="button" className="ykShape" aria-pressed={framing} aria-label={`形を選ぶ（いまは${SHAPES.find(([value]) => value === scene.frame.shape)![1]}）`} onClick={() => turnTo("frame")}><i style={{ width: Math.max(6, 15 * Math.min(1, ratio)), height: Math.max(6, 15 / Math.max(1, ratio)) }} />形</button></>}
          <button type="button" className="ykPause" aria-pressed={!auto} aria-label={auto ? "動きを止める" : "動かす"} disabled={exporting} onClick={() => setAuto(value => !value)}>{icon(auto ? "M8 6v12M16 6v12" : "M8 5l11 7-11 7z")}</button>
          <button type="button" className={`ykSave${saving ? " on" : ""}`} aria-expanded={saving} disabled={exporting} onClick={() => turnTo("save")}>{saving ? "とじる" : "保存"}</button>
        </>}
      </div>
      <div className="ykBoard"><div className="ykFrame" ref={frameRef} style={step === "work" ? { "--ratio": ratio } as CSSProperties : undefined}>
        <canvas ref={canvasRef} style={step === "work" ? { width: `${Math.max(1, 1 / ratio) * 100}%`, height: `${Math.max(1, ratio) * 100}%`, left: `${(1 - Math.max(1, 1 / ratio)) * 50}%`, top: `${(1 - Math.max(1, ratio)) * 50}%` } : undefined} width={SIDE} height={SIDE} aria-label="画像アニメーション編集キャンバス" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        {zoomed && <button type="button" className="ykWhole" onClick={resetView}>全体を見る</button>}
        {framing && scene.frame.zoom > 1.001 && <button type="button" className="ykWhole" onClick={() => { remember(); setFrame({ ...sceneRef.current.frame, zoom: 1 }); }}>拡大をやめる</button>}
        {step === "work" && waiting && custom && <div className="ykReading" role="progressbar" aria-label="奥行きを読む進み具合" aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100}><i className={share < 1 ? undefined : "ykCreep"} style={share < 1 ? { width: `${share * 100}%` } : undefined} /></div>}
      </div></div>
      <div className="ykPanel">
        {step === "open" ? <div className="ykOpen">
          {shelf(true)}
          {picker("ykMain", "＋ 画像を選ぶ")}
          <p className="ykNote" aria-live="polite">{status || <><span className="ykDropWord">ここにドロップでも。</span>写真・イラスト｜この端末内だけで処理</>}</p>
          <div className="ykTry"><button type="button" className="ykText" onClick={() => { setStatus(""); setStep("work"); bringIntoView(); }}>このお手本で試してみる</button><a className="ykText" href="#guide">使い方を見る</a></div>
        </div> : saving ? <div className="ykSheet">
          <b>形式</b><Pick label="形式" list={FORMATS.map(value => [value.kind, value.name] as const)} now={file} off={exporting} onPick={value => { setFile(value); setStatus(""); discard(); }} />
          <b>大きさ</b><Pick label="大きさ" list={SIZES.map(([value, name]) => [value, `${value} ${name}`] as const)} now={size} off={exporting} onPick={value => { setSize(value); setStatus(""); discard(); }} />
          {waiting || exporting ? <div className="ykMaking" role="progressbar" aria-label={exporting ? "書き出しの進み具合" : "奥行きを読む進み具合"} aria-valuenow={exporting ? progress : Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100}><i className={!exporting && share >= 1 ? "ykCreep" : undefined} style={exporting ? { width: `${progress}%` } : share < 1 ? { width: `${share * 100}%` } : undefined} /><span>{exporting ? `書き出しています　${progress}%` : "奥行きを読んでいます"}</span></div> : <div className="ykOut">{shareable && <button type="button" className="ykMain" onClick={shareWork}>{ready ? "共有先を選ぶ" : "共有する"}</button>}<button type="button" className="ykMain ykDark" onClick={save}>保存する</button></div>}
          <p className="ykNote" aria-live="polite">{status || `約${Math.round(planFile(scene, file).seconds)}秒のループ。${format.note}`}</p>
        </div> : <>
          <div className="ykHeld">{framing ? <div className="ykPlace">
            <h2>{loose ? "絵をずらして、合わせる" : "絵の形を選ぶ"}</h2>
            <div className="ykRow"><Pick label="形" list={SHAPES} now={scene.frame.shape} onPick={changeShape} /></div>
            <button type="button" className="ykText" onClick={() => turnTo("frame")}>決める</button>
          </div> : prompt ? <div className="ykPlace">
            <h2>{placing === "points" ? "点を打って、囲む" : prompt.title}</h2>
            {placing === "points" ? <div className="ykRow"><Pick label="線の種類" list={[["curve", "曲線"], ["line", "直線"]] as const} now={curve ? "curve" : "line"} onPick={value => setCurve(value === "curve")} /><button type="button" className="ykGo" disabled={draft.length < 3} onClick={finishPoints}>この形で決める</button></div> : <div className="ykRow">{borrowFrom && <button type="button" className="ykSoft" onClick={useSame}>{NAMES[borrowFrom]}と同じ所を使う</button>}{kind && isRegion(kind) && <button type="button" className="ykSoft" onClick={() => startPlacing(kind, "points")}>点で囲む</button>}</div>}
            <button type="button" className="ykText" onClick={stopPlacing}>やめる</button>
          </div> : <>
            {!isUsed(scene, focus) ? <p className="ykIdle">まだ何も重ねていません</p> : <><div className="ykSpots">{focus === "look" ? <><Pick label="奥行きの動き方" list={WAYS} now={scene.look.way} onPick={setWay} /><button type="button" className="ykText" onClick={takeOff}>外す</button></> : focus === "snow" ? <><p>絵の奥と手前に降っています</p><button type="button" className="ykText" onClick={takeOff}>外す</button></> : <>
              <div className="ykRail" ref={railRef}>{places.map((place, index) => <button type="button" key={place.id} aria-label={`${index + 1}か所目を選ぶ`} aria-pressed={place.id === chosen?.id} onClick={() => { setSelected(place.id); flash(); }}>{index + 1}</button>)}<button type="button" className="ykMore" onClick={() => { if (kind) startPlacing(kind); }}>＋ 足す</button></div>
              <button type="button" className="ykText" aria-pressed={shaping} onClick={() => setShaping(value => !value)}>{shaping ? "直しおわる" : "形を直す"}</button><button type="button" className="ykText" onClick={takeOff}>{places.length > 1 ? `${places.findIndex(place => place.id === chosen?.id) + 1}を外す` : "外す"}</button></>}</div>
            <div className="ykChips" ref={chipsRef} role="group" aria-label="調整するもの">{dials.map((dial, i) => <Fragment key={dial.id}>{focus === "look" && i === 2 && <button type="button" aria-pressed={aiming} onClick={() => setDialOn("centre")}>中心</button>}<button type="button" aria-pressed={onDial === dial.id} onClick={() => setDialOn(dial.id)}>{dial.name}</button></Fragment>)}{together !== null && <button type="button" aria-pressed={onDial === "timing"} onClick={() => setDialOn("timing")}>タイミング</button>}</div>
              <div className="ykDials">{dials.map(({ id, ...dial }, i) => <Fragment key={id}>{focus === "look" && i === 2 && <div className={`ykTiming ykAim${aiming ? " on" : ""}`}><span className="ykDialName">中心</span><span><button type="button" className="ykSoft ykChoose" aria-pressed={aiming} onClick={() => setDialOn(aiming ? "" : "centre")}>絵の中で選ぶ</button><button type="button" className="ykSoft" disabled={!scene.look.at} onClick={freeCentre}>真ん中に戻す</button></span></div>}<Slider {...dial} on={onDial === id} onStart={startSlide} onEnd={endSlide} onValue={(value, at) => turnDial(id, value, at)} /></Fragment>)}{together !== null && <div className={`ykTiming${onDial === "timing" ? " on" : ""}`}><span className="ykDialName">タイミング</span><Pick label="タイミング" list={[["same", "そろえる"], ["apart", "ずらす"]] as const} now={together ? "same" : "apart"} onPick={value => setTogether(value === "same")} /></div>}</div></>}
          </>}</div>
          <div className="ykNoteRow"><p className="ykNote" aria-live="polite">{note}</p>{waiting && custom && !status && <button type="button" className="ykText" onClick={refuse}>やめる</button>}</div>
          {shelf(false)}
        </>}
      </div>
    </section>
    <section className="ykCare" aria-label="画像の取り扱い"><div className="localOnlyNotice" role="note"><i aria-hidden="true"/><div><b>画像はアップロードされません</b><p>読み込み・加工・書き出しは、このブラウザ内だけで行われます。</p><a href="/privacy#images">画像の取扱い</a></div></div><div className="rightsNotice"><b>作品と権利を大切に</b><p>ご自身が権利を持つ画像、または加工・利用の許可を得た画像をお使いください。</p><div><a href="/terms#rights">画像利用の注意</a><a href="/privacy#images">画像の取扱い</a></div></div></section>
    <YuramekiGuide/><aside className="supportStrip"><div><span>SUPPORT YURAMEKI</span><h2>静かな道具を、育てていく。</h2><p>YURAMEKIが制作の余白であり続けられるよう、Maruti Labの開発を支援できます。</p></div>{supportUrl?<a href={supportUrl} target="_blank" rel="noreferrer"><span className="coffeeMark" aria-hidden="true">☕︎</span><span className="supportLinkCopy"><b>Buy Me a Coffee</b><small>外部の支援ページへ</small></span></a>:<span className="supportPending">SUPPORT PAGE<br/>COMING SOON</span>}</aside><section className="landscapes"><div><p className="eyebrow">NEXT BREATHSCAPES</p><h2>これからの景色</h2><p>静止画の中にある、まだ見えない気配。</p></div><div className="landscapeGrid" aria-label="準備中の動き">{/* What YURAMEKI is for: moving what the picture already holds, not drawing
    something new into it. きらめき was promising "光をひと粒添える" - a grain of
    light added - which is the other kind of tool, so it is gone, and ゆらぎ
    with it. 雨 and うつろい take their places; 陽炎 and 霞 were already
    distortions of what is there and stay. Falling snow is the one thing that
    is added rather than moved, let in on purpose in December 2026. */}
    {([["︙","雨","AME","水面に次々と輪が生まれる"],["◐","うつろい","UTSUROI","光と色がゆるやかに巡る"],["⌇","陽炎","KAGERO","熱の向こうで揺れる"],["◌","霞","KASUMI","淡く流れてほどける"]] as const).map(([icon,name,latin,copy])=><button type="button" disabled className="pending" key={name}><span aria-hidden="true">{icon}</span><b>{name}<em>{latin}</em></b><small>{copy}</small><i aria-hidden="true">準備中</i></button>)}</div></section><PrAds kind="rakuten" /><footer><span>YURAMEKI — A MARUTI LAB PROJECT</span><nav aria-label="サイト情報"><a href="/yurameki/faq">FAQ</a><a href="/terms">利用規約</a><a href="/privacy">プライバシー</a><a href="/yurameki/credits">Credits</a><a href="/contact">お問い合わせ</a><a href="/">Maruti Lab</a></nav><span>制作画像はブラウザ内で処理されます</span></footer>
  </main>;
}
