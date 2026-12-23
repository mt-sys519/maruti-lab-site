/* Looking into a flat picture.
 *
 * Whatever motion the picture has is drawn first, flat as ever, and the result
 * is then seen from a little to one side: near things shift one way, far things
 * the other. For every point a line of sight is followed from near to far until
 * it meets the picture. Where it slips in behind an edge, what it meets was
 * never in the picture, and comes from the sheet that /yurameki/depth/layers.js
 * painted for the purpose. */

import type { DepthMap } from "./snow";
import { QUAD, buildProgram, makeQuad, makeTexture } from "./gl";
import { FLAKE_SHAPE } from "./stage";

export type PeekLayers = { width: number; height: number; back: Uint8Array; depth: Uint8Array; relief: Uint8Array };
/* Where the eye is: to the side, up or down, and how far it has come closer. */
export type Gaze = { x: number; y: number; push: number };
export type LookWay = "none" | "side" | "up" | "round" | "dolly";
type Box = { x: number; y: number; width: number; height: number };

/* How far the eye may go, as a share of the picture. The picture is never made
 * larger for it: towards its own edge things move less and less, and the edge
 * itself stays where it is, so nothing from beyond it is ever wanted. HEM is how
 * wide the strip is in which they come to rest. */
const REACH = 0.045, FOCUS = 0.45, HEM = 0.17;
export const SWAY_SECONDS = 8;
/* Coming closer, everything grows, and what stands in front grows more. */
const NEARER = 0.028, NEAREST = 0.085;
/* The eye's own slow travel, one round of it. */
export function gazeAt(way: LookWay, turn: number): Gaze {
  const a = turn * Math.PI * 2;
  if (way === "side") return { x: Math.sin(a) * 0.8, y: (1 - Math.cos(a)) * 0.18, push: 0 };
  if (way === "up") return { x: 0, y: Math.sin(a) * 0.72, push: 0 };
  if (way === "round") return { x: Math.sin(a) * 0.7, y: -Math.cos(a) * 0.5, push: 0 };
  return { x: 0, y: 0, push: way === "dolly" ? (1 - Math.cos(a)) / 2 : 0 };
}

const LAYER_SIDE = 800;
let worker: Worker | null = null, lastId = 0;
export function makeLayers(image: HTMLImageElement, map: DepthMap): Promise<PeekLayers> {
  const k = Math.min(1, LAYER_SIDE / Math.max(map.width, map.height)), width = Math.round(map.width * k), height = Math.round(map.height * k), canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
  const g = canvas.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; g.drawImage(image, 0, 0, width, height);
  const rgb = g.getImageData(0, 0, width, height).data, depth = new Float32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const fx = Math.min(map.width - 1.001, Math.max(0, (x + 0.5) * map.width / width - 0.5)), fy = Math.min(map.height - 1.001, Math.max(0, (y + 0.5) * map.height / height - 0.5)), ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, p = iy * map.width + ix, v = map.data; depth[y * width + x] = ((v[p] * (1 - ax) + v[p + 1] * ax) * (1 - ay) + (v[p + map.width] * (1 - ax) + v[p + map.width + 1] * ax) * ay) / 255; }
  canvas.width = canvas.height = 1;
  const id = ++lastId, maker = worker ??= new Worker("/yurameki/depth/layers.js");
  return new Promise((resolve, reject) => {
    const stop = () => { maker.removeEventListener("message", hear); maker.removeEventListener("error", broken); }, broken = () => { stop(); maker.terminate(); if (worker === maker) worker = null; reject(new Error("layers could not be made")); };
    const hear = ({ data }: MessageEvent<{ id: number; layers?: PeekLayers }>) => { if (data.id !== id) return; if (data.layers) { stop(); resolve(data.layers); } else broken(); };
    maker.addEventListener("message", hear); maker.addEventListener("error", broken); maker.postMessage({ id, rgb, depth, width, height }, [rgb.buffer, depth.buffer]);
  });
}

/* p and q run over the part of the picture in view, from its top left. `flat_`
 * is where that part lies on the drawn canvas, `whole` where it lies in the
 * picture, which the distances belong to. The line of sight is only followed
 * between the nearest and the farthest thing about, and in no finer steps than
 * the eye has moved aside for: looking straight on there is little to follow. */
const LOOK = `precision highp float;varying vec2 p;uniform sampler2D drawn,back,dep;uniform vec2 view;uniform float push,steps,lit;uniform vec4 flat_,whole;
const float FOCUS=${FOCUS};
vec2 aside;
vec2 at(float z){return .5+(p-.5)*(1.-push*(${NEARER}+${NEAREST}*z))+aside*(z-FOCUS);}
vec2 pic(vec2 q){return whole.xy+q*whole.zw;}
void main(){aside=view*smoothstep(vec2(0.),vec2(${HEM}),min(p,1.-p));vec4 about=texture2D(dep,pic(at(FOCUS)));float top=min(1.,about.b),low=about.a,z=top,prev=top,hit=0.;bool under=false;vec2 q=at(z);
 for(float i=0.;i<=97.;i++){z=max(under?0.:low,top-i/steps);q=at(z);vec4 d=texture2D(dep,pic(q));float s=under?d.g:d.r;
  if(s>=z){if(!under&&i>0.&&s-z>.13){under=true;if(d.g<z){prev=z;continue;}}
   float a=z,b=prev;for(int k=0;k<5;k++){float m=(a+b)*.5;vec4 f=texture2D(dep,pic(at(m)));if((under?f.g:f.r)>=m)a=m;else b=m;}z=a;q=at(z);hit=z;break;}
  prev=z;if(z<=0.)break;}
 vec3 c=under?texture2D(back,lit>.5?flat_.xy+q*flat_.zw:pic(q)).rgb:texture2D(drawn,flat_.xy+clamp(q,.001,.999)*flat_.zw).rgb;gl_FragColor=vec4(c,hit);}`;
const SHOW = `precision mediump float;varying vec2 p;uniform sampler2D seen;void main(){gl_FragColor=vec4(texture2D(seen,vec2(p.x,1.-p.y)).rgb,1.);}`;
/* A flake at its own distance, hidden by whatever is nearer. */
const FLAKE = `attribute vec4 f;attribute vec3 o;uniform vec2 view;uniform vec4 part;uniform float push;varying float z,al,soft,hidden;
void main(){z=o.x;al=f.w;soft=o.y;hidden=o.z;float grow=1./(1.-push*(${NEARER}+${NEAREST}*z));vec2 u=(f.xy-part.xy)/part.zw,q=(u-.5)*grow+.5;
 for(int k=0;k<3;k++)q=(u-.5-view*smoothstep(vec2(0.),vec2(${HEM}),min(q,1.-q))*(z-${FOCUS}))*grow+.5;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);gl_PointSize=f.z*grow;}`;
const FLAKE_LOOK = `precision highp float;uniform sampler2D seen;uniform vec4 part;varying float z,al,soft,hidden;
void main(){${FLAKE_SHAPE}
 if(hidden>.5){vec2 u=gl_FragCoord.xy/part.zw;a*=smoothstep(-.05,.05,z-texture2D(seen,vec2(u.x,1.-u.y)).a);}gl_FragColor=vec4(vec3(.988,.98,.957)*a*al,a*al);}`;

/* What is never seen from the front has to be lit like the rest where a motion is
 * made of light: `behind` is that sheet, laid out like the canvas.
 *
 * `draw` says whether there was still a surface to draw on: a phone takes it
 * away from a page that has been out of sight, and another has to be opened. */
export type Peek = { draw: (g: CanvasRenderingContext2D, area: Box, port: Box, eye: Gaze, depthOfView: number, fine: number, flakes: Float32Array | null, behind?: HTMLCanvasElement | null) => boolean; close: () => void };

export function openPeek(layers: PeekLayers): Peek | null {
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const look = buildProgram(gl, QUAD, LOOK), show = buildProgram(gl, QUAD, SHOW), flake = buildProgram(gl, FLAKE, FLAKE_LOOK), cover = makeQuad(gl), drawn = makeTexture(gl, gl.LINEAR), back = makeTexture(gl, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, layers.width, layers.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, layers.back);
  const dep = makeTexture(gl, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, layers.width, layers.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, layers.depth);
  const seen = makeTexture(gl, gl.LINEAR), frame = gl.createFramebuffer(), dots = gl.createBuffer(); let seenWidth = 0, seenHeight = 0, lit: WebGLTexture | null = null;
  const hold = (unit: number, held: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, held); };
  return {
    /* `depthOfView` goes from 0, the flat picture exactly as it was, by way of
     * 1, the ordinary depth, to nearly 2. */
    draw(g, area, port, eye, depthOfView, fine, flakes, behind) {
      if (gl.isContextLost()) return false;
      if (depthOfView < 0.003 && !flakes) return true;
      /* Whole pixels only, or the picture is softened by lying between them. No
       * more than the frame shows, but never less where the picture goes on. */
      const side = g.canvas.width, x0 = Math.max(0, Math.ceil(area.x - 0.01), Math.floor(port.x + 0.01)), y0 = Math.max(0, Math.ceil(area.y - 0.01), Math.floor(port.y + 0.01)), w = Math.min(side, Math.floor(area.x + area.width + 0.01), Math.ceil(port.x + port.width - 0.01)) - x0, h = Math.min(side, Math.floor(area.y + area.height + 0.01), Math.ceil(port.y + port.height - 0.01)) - y0, sw = Math.min(2160, Math.round(w * fine)), sh = Math.min(2160, Math.round(h * fine));
      if (w < 2 || h < 2) return true;
      const span = Math.sqrt(w * h), view = [eye.x * REACH * Math.min(1, span / w) * depthOfView, eye.y * REACH * Math.min(1, span / h) * depthOfView], push = eye.push * depthOfView, aside = Math.hypot(view[0] * layers.width * w / area.width, view[1] * layers.height * h / area.height) + push * NEAREST * 0.5 * Math.max(layers.width, layers.height);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.disable(gl.BLEND); hold(0, drawn); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, g.canvas); if (behind) { hold(1, lit ??= makeTexture(gl, gl.LINEAR)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, behind); } else hold(1, back); hold(2, dep); hold(3, seen);
      if (seenWidth !== sw || seenHeight !== sh) { seenWidth = sw; seenHeight = sh; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, seen, 0); }
      gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.viewport(0, 0, sw, sh); look.use();
      gl.uniform1i(look.at("drawn"), 0); gl.uniform1i(look.at("back"), 1); gl.uniform1f(look.at("lit"), behind ? 1 : 0); gl.uniform1i(look.at("dep"), 2); gl.uniform2f(look.at("view"), view[0], view[1]); gl.uniform1f(look.at("push"), push); gl.uniform1f(look.at("steps"), Math.max(26, Math.min(96, Math.ceil(aside * 1.9))));
      gl.uniform4f(look.at("flat_"), x0 / side, y0 / side, w / side, h / side); gl.uniform4f(look.at("whole"), (x0 - area.x) / area.width, (y0 - area.y) / area.height, w / area.width, h / area.height); cover(look);
      /* What was seen is kept top row first; the screen wants it last. */
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); hold(3, seen); show.use(); gl.uniform1i(show.at("seen"), 3); cover(show);
      if (flakes?.length) {
        flake.use(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1i(flake.at("seen"), 3); gl.uniform2f(flake.at("view"), view[0], view[1]); gl.uniform4f(flake.at("part"), x0, y0, w, h); gl.uniform1f(flake.at("push"), push);
        gl.bindBuffer(gl.ARRAY_BUFFER, dots); gl.bufferData(gl.ARRAY_BUFFER, flakes, gl.DYNAMIC_DRAW);
        for (const [name, count, offset] of [["f", 4, 0], ["o", 3, 16]] as const) { const slot = flake.slot(name); gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, count, gl.FLOAT, false, 28, offset); }
        gl.drawArrays(gl.POINTS, 0, flakes.length / 7);
      }
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(canvas, x0, y0); g.restore();
      return true;
    },
    close() { gl.getExtension("WEBGL_lose_context")?.loseContext(); canvas.width = canvas.height = 1; },
  };
}
