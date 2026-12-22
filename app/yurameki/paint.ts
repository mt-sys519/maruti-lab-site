/* Painting one moment of a picture with everything that moves in it.
 *
 * The motions are laid over one another in the order in which they happen to a
 * thing: first it moves, then light falls on it, then snow falls in front of it,
 * and last of all the eye goes past. Whatever bends the picture is added up in
 * one net, so breath, wind and water in one place cost no more than one of them
 * does. */

import { SIDE, edgeHold, gripOf, netOf, paintNet } from "./mesh";
import { type Finger, mirrorSide, spotsAt } from "./mirror";
import { type Kind, type Place, type Scene, shapeOf } from "./motions";
import { type Gaze, type Peek, type PeekLayers, openPeek } from "./peek";
import { type Behind, type Box, areaOf, layBehind } from "./picture";
import { type SnowScene, LOOP_SECONDS, drawSnow, snowList } from "./snow";
import { type Stage, openStage } from "./stage";

const TAU = Math.PI * 2;
/* Everything that was read out of a picture: where snow may fall, and what is
 * needed to light it from the side or to look into it. */
export type Ground = { image: HTMLImageElement; snow: SnowScene; layers: PeekLayers | null };
export type Moment = {
  image: HTMLImageElement | null; source: HTMLCanvasElement; scene: Scene; ground: Ground | null;
  /* How many rounds a place has made, and how many the snow has. */
  turnOf: (kind: Kind, place: Place) => number; snowLoop?: number;
  gaze: Gaze; depth: number; fine: number;
  /* How much the picture is enlarged while its depth is still being read. */
  closeness?: number; finger?: Finger | null;
};
export type Painter = { paint: (g: CanvasRenderingContext2D, moment: Moment) => void; ready: (layers: PeekLayers) => boolean; forget: () => void; close: () => void };

type Wave = { progress: number; life: number };
/* The rings that are out on the water: how far each has come, and how strong it
 * still is. */
function wavesOf(place: Place, turn: number): Wave[] {
  const gap = Math.max(0.4, place.gap ?? 3.4), travel = Math.max(0.35, 2.35 * 50 / Math.max(1, place.speed)), waves: Wave[] = [], own = turn - place.phaseOffset / TAU;
  for (let age = (own - Math.floor(own)) * gap; age < travel && waves.length < 24; age += gap) { const progress = age / travel, life = Math.max(0, Math.min(1, progress / 0.07, (1 - progress) / 0.13)); if (life > 0) waves.push({ progress, life }); }
  return waves;
}

function bend(scene: Scene, bounds: Box, turnOf: Moment["turnOf"], waves: Wave[][]) {
  const { breath, flutter, ripple } = scene.layers, net = netOf(ripple.length ? 80 : 50), hold = edgeHold(net, bounds), { rest, at, cells } = net, count = rest.length / 2;
  at.set(rest);
  for (const kind of ["breath", "flutter"] as const) for (const p of kind === "breath" ? breath : flutter) {
    const grip = gripOf(net, p, shapeOf(p)), phase = turnOf(kind, p) * TAU + p.phaseOffset, spring = (90 - p.stiffness) / 85 * (0.14 + (p.damping - 30) / 68 * 0.38), drift = Math.sin(phase) * p.whole;
    if (kind === "flutter") for (let i = 0; i < count; i++) {
      const k = grip[i] * hold[i]; if (k < 0.0004) continue;
      const x = rest[i * 2] / SIDE, wave = (Math.sin(phase - x * Math.PI * 2.2) + Math.sin(phase * 2 - x * Math.PI * 1.15 + rest[i * 2 + 1] / SIDE * 0.65) * spring) * p.amplitude;
      at[i * 2] += (wave + drift * 0.45) * k; at[i * 2 + 1] += wave * 0.18 * k;
    } else {
      const wave = (Math.sin(phase) + Math.sin(phase * 2 - 0.45) * spring) * p.amplitude, x = wave * 0.28 + drift;
      for (let i = 0; i < count; i++) { const k = grip[i] * hold[i]; if (k < 0.0004) continue; at[i * 2] += x * k; at[i * 2 + 1] += wave * k; }
    }
  }
  ripple.forEach((p, index) => {
    if (!waves[index].length) return;
    const extent = Math.max(28, p.radius), spacing = Math.max(12, p.stiffness), packet = Math.max(6, spacing * (0.45 + Math.max(0, Math.min(80, p.feather)) / 80 * 0.65)), impact = Math.max(0, Math.min(1, (p.impact ?? 25) / 100)), cell = SIDE / cells, from = (v: number) => Math.max(0, Math.ceil((v - extent) / cell)), to = (v: number) => Math.min(cells, Math.floor((v + extent) / cell));
    for (let row = from(p.y); row <= to(p.y); row++) for (let column = from(p.x); column <= to(p.x); column++) {
      const i = row * (cells + 1) + column, rx = rest[i * 2] - p.x, ry = rest[i * 2 + 1] - p.y, distance = Math.hypot(rx, ry);
      if (distance >= extent || distance < 0.001) continue;
      const calm = Math.min(1, distance / Math.max(6, spacing * 0.35)); let wave = 0;
      for (const { progress, life } of waves[index]) {
        const offset = distance - progress * (extent + spacing * 1.15);
        wave += Math.sin(offset / spacing * TAU) * Math.exp(-((offset / packet) ** 2) * 1.35) * p.amplitude * life * calm;
        if (impact > 0 && progress < 0.13) wave -= Math.exp(-((distance / Math.max(5, spacing * (0.16 + progress * 2))) ** 2) * 1.8) * Math.sin(progress / 0.13 * Math.PI) * impact * 4.5;
      }
      wave = Math.max(-p.amplitude * 1.8, Math.min(p.amplitude * 1.8, wave)) * hold[i];
      at[i * 2] += rx / distance * wave; at[i * 2 + 1] += ry / distance * wave;
    }
  });
  return net;
}

/* The bright and the dark side of each ring, and the drop that makes it. */
function gloss(g: CanvasRenderingContext2D, p: Place, waves: Wave[]) {
  const radius = Math.max(28, p.radius), spacing = Math.max(12, p.stiffness), strength = Math.max(0, Math.min(1, p.whole / 60)), impact = Math.max(0, Math.min(1, (p.impact ?? 25) / 100));
  const ring = (r: number, blend: GlobalCompositeOperation, colour: string, width: number) => { g.save(); g.globalCompositeOperation = blend; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.strokeStyle = colour; g.lineWidth = width; g.stroke(); g.restore(); };
  for (const { progress, life } of waves) {
    const front = progress * (radius + spacing * 1.15), dark = front - spacing * 0.22, bright = front + spacing * 0.22;
    if (impact > 0 && progress < 0.13) {
      const felt = Math.sin(progress / 0.13 * Math.PI) * impact, drop = 2.5 + progress * spacing * 0.8, dimple = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, drop * 2.4);
      dimple.addColorStop(0, `rgba(24,72,78,${0.12 * felt})`); dimple.addColorStop(0.55, `rgba(24,72,78,${0.045 * felt})`); dimple.addColorStop(1, "rgba(24,72,78,0)");
      g.fillStyle = dimple; g.beginPath(); g.arc(p.x, p.y, drop * 2.4, 0, TAU); g.fill(); ring(drop, "screen", `rgba(248,253,247,${0.16 * felt})`, 1 + impact * 1.2);
    }
    if (dark > 2 && dark < radius) ring(dark, "source-over", `rgba(27,82,87,${(0.018 + strength * 0.035) * life})`, 1.4 + strength * 1.8);
    if (bright > 2 && bright < radius) ring(bright, "screen", `rgba(244,251,242,${(0.028 + strength * 0.06) * life})`, 1.1 + strength * 1.7);
  }
}

function glow(g: CanvasRenderingContext2D, p: Place, phase: number) {
  const aspect = Math.max(0.35, Math.min(2.5, p.lightAspect ?? 1)), uneven = (Math.sin(phase * 2) + Math.sin(phase * 4 + 1.2) * 0.45 + Math.sin(phase * 7 + 0.4) * 0.18) / 1.63, flicker = Math.max(0, Math.min(1, (p.damping - 30) / 68)), strength = Math.max(0, p.amplitude / 60) * (1 + uneven * (0.18 + flicker * 0.28)), warmth = Math.max(0, Math.min(1, (p.stiffness - 5) / 85));
  const radius = Math.max(20, p.radius) * (1 + uneven * (0.05 + flicker * 0.07)), x = p.x + Math.sin(phase * 5 + 0.8) * (1 + flicker * 2.2), y = p.y + uneven * (-3 - flicker * 8), colour = `255,${Math.round(236 - warmth * 56)},${Math.round(190 - warmth * 96)}`, alpha = Math.min(0.78, 0.1 + strength * 0.62), softness = Math.max(0.2, Math.min(0.58, 0.2 + p.feather / 158)), spill = Math.max(0, Math.min(1, p.whole / 60)), tint = Math.min(0.38, 0.05 + strength * 0.42);
  const lay = (blend: GlobalCompositeOperation, reach: number, stops: [number, number][]) => { g.save(); g.globalCompositeOperation = blend; g.translate(x, y); g.rotate(p.lightAngle ?? 0); g.scale(aspect, 1); const fade = g.createRadialGradient(0, 0, 0, 0, 0, reach); for (const [at, a] of stops) fade.addColorStop(at, `rgba(${colour},${a})`); g.fillStyle = fade; g.fillRect(-reach, -reach, reach * 2, reach * 2); g.restore(); };
  lay("screen", radius, [[0, alpha], [softness, alpha * (0.36 + spill * 0.22)], [0.72, alpha * (0.08 + spill * 0.12)], [1, 0]]);
  lay("source-over", radius * 0.82, [[0, tint], [0.42, tint * 0.38], [1, 0]]);
}

/* For the rare device that can only paint flat. */
function plainShine(g: CanvasRenderingContext2D, spots: { x: number; y: number; radius: number; strength: number }[]) {
  g.save(); g.globalCompositeOperation = "overlay";
  for (const spot of spots) { const fade = g.createRadialGradient(spot.x, spot.y, 0, spot.x, spot.y, spot.radius); for (const [at, a] of [[0, 1], [0.8, 0.8], [1, 0]]) fade.addColorStop(at, `rgba(255,240,205,${spot.strength * a})`); g.fillStyle = fade; g.fillRect(spot.x - spot.radius, spot.y - spot.radius, spot.radius * 2, spot.radius * 2); }
  g.restore();
}

export function openPainter(): Painter {
  let stage: Stage | null | undefined, peek: { layers: PeekLayers; screen: Peek } | null = null, behind: Behind | null = null;
  /* The one surface for whatever moves. It is opened when first wanted, and
   * again if the device has taken it back; where there is none, the older and
   * slower ways are used. */
  const onStage = (work: (stage: Stage) => void) => {
    if (stage?.lost()) { stage.close(); stage = undefined; }
    if (stage === undefined) try { stage = openStage(); } catch (error) { console.error(error); stage = null; }
    if (!stage) return false;
    try { work(stage); return true; } catch (error) { console.error(error); stage.close(); stage = null; return false; }
  };
  const forget = () => { peek?.screen.close(); peek = null; behind = null; };
  const ready = (layers: PeekLayers) => { if (peek?.layers === layers) return true; forget(); const screen = openPeek(layers); if (screen) peek = { layers, screen }; return Boolean(screen); };
  return {
    ready, forget,
    paint(g, { image, source, scene, ground, turnOf, snowLoop = LOOP_SECONDS, gaze, depth, fine, closeness = 1, finger = null }) {
      const { breath, flutter, ripple, light, mirror, snow } = scene.layers, cover = scene.fit === "cover", side = g.canvas.width, area = image ? areaOf(image, cover, side) : null, bounds = image ? areaOf(image, cover, SIDE) : { x: 0, y: 0, width: SIDE, height: SIDE }, own = ground && ground.image === image ? ground : null;
      /* Light falls on the picture, not on the paper round it. */
      const inPicture = (work: () => void) => { g.save(); g.beginPath(); g.rect(bounds.x, bounds.y, bounds.width, bounds.height); g.clip(); work(); g.restore(); };
      const looking = depth > 0.003 && own?.layers && peek?.layers === own.layers ? peek : null; let flakes: Float32Array | null = null, far: Behind | null = null, moved = false;
      if (looking && image && (mirror.length || light.length)) {
        if (!behind || behind.layers !== looking.layers || behind.cover !== cover || behind.base.width !== side) behind = layBehind(looking.layers, image, cover, side);
        far = behind; far.g.drawImage(far.base, 0, 0, SIDE, SIDE);
      }
      g.drawImage(source, 0, 0, SIDE, SIDE);
      if (breath.length || flutter.length || ripple.length) {
        const waves = ripple.map(p => wavesOf(p, turnOf("ripple", p))), net = bend(scene, bounds, turnOf, waves);
        if (!onStage(stage => stage.warp(g, source, net))) paintNet(g, source, net);
        inPicture(() => ripple.forEach((p, i) => gloss(g, p, waves[i]))); moved = true;
      }
      if (mirror.length && area) {
        const spots = spotsAt(mirror, mirror.map(p => turnOf("mirror", p) + p.phaseOffset / TAU), own?.layers ?? null, bounds, finger), from = mirrorSide(mirror[0].impact ?? 28), around = 1 - mirror[0].whole / 60 * 0.62;
        if (!onStage(stage => { stage.shine(g, moved ? g.canvas : source, area, own?.layers ?? null, spots, from, around, moved); if (far) stage.shine(far.g, far.base, area, far.layers, spots, from, around, false, true); })) plainShine(g, spots);
      }
      if (light.length) inPicture(() => { for (const p of light) { const phase = turnOf("light", p) * TAU + p.phaseOffset; glow(g, p, phase); if (far) glow(far.g, p, phase); } });
      if (snow.length && area && own) {
        const dials = { amount: snow[0].amplitude, size: snow[0].whole, wind: snow[0].impact ?? 50 }, turn = turnOf("snow", snow[0]) % 1, list = snowList(own.snow, side, turn, snowLoop, dials);
        if (looking) flakes = list; else if (!onStage(stage => stage.snow(g, area, own.snow.open ? own.snow.map : null, list))) drawSnow(g, own.snow, area, turn, snowLoop, dials);
      }
      /* The motion is finished; now the eye moves. */
      if (looking && area) { if (!looking.screen.draw(g, area, gaze, depth, fine, flakes, far?.g.canvas, closeness)) { looking.screen.close(); const screen = openPeek(looking.layers); peek = screen ? { layers: looking.layers, screen } : null; } }
      else if (closeness > 1.0005 && area) {
        const x = Math.max(0, area.x), y = Math.max(0, area.y), w = Math.min(side, area.x + area.width) - x, h = Math.min(side, area.y + area.height) - y, sw = w / closeness, sh = h / closeness;
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = "high"; g.drawImage(g.canvas, x + (w - sw) / 2, y + (h - sh) / 2, sw, sh, x, y, w, h); g.restore();
      }
    },
    close() { forget(); stage?.close(); stage = undefined; },
  };
}
