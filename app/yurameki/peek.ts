/* Looking into a flat picture.
 *
 * Whatever motion the picture has is drawn first, flat as ever, and the result
 * is then seen from a little to one side: near things shift one way, far things
 * the other. For every point a line of sight is followed from near to far until
 * it meets the picture. Where it slips in behind an edge, what it meets was
 * never in the picture, and comes from the sheet that /yurameki/depth/layers.js
 * painted for the purpose. */

import type { DepthMap } from "./snow";

export type PeekLayers = { width: number; height: number; back: Uint8Array; depth: Uint8Array };
export type PeekView = { x: number; y: number };
type Box = { x: number; y: number; width: number; height: number };

/* How far the eye may go, as a share of the picture; and how much the picture is
 * enlarged so that its own edge never comes into sight. */
const REACH = 0.045, ZOOM = 1.06, FOCUS = 0.45;
export const SWAY_SECONDS = 8;
/* The eye's own slow drift. It starts and ends looking straight on. */
export function swayAt(turn: number): PeekView { const a = turn * Math.PI * 2; return { x: Math.sin(a) * 0.8, y: (1 - Math.cos(a)) * 0.18 }; }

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

const QUAD = `attribute vec2 a;varying vec2 p;void main(){p=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
/* p and q run over the part of the picture in view, from its top left. `flat` is
 * where that part lies on the drawn canvas, `whole` where it lies in the
 * picture, which the distances belong to. */
const LOOK = `precision highp float;varying vec2 p;uniform sampler2D drawn,back,dep;uniform vec2 view;uniform float zoom;uniform vec4 flat_,whole;
const float FOCUS=${FOCUS};const float N=72.;
vec2 at(float z){return .5+(p-.5)/zoom+view*(z-FOCUS);}
vec2 pic(vec2 q){return whole.xy+q*whole.zw;}
void main(){float z=min(1.,texture2D(dep,pic(at(FOCUS))).b),prev=z,hit=0.,top=z;bool under=false;vec2 q=at(z);
 for(float i=0.;i<=N;i++){z=max(0.,top-i/N);q=at(z);vec4 d=texture2D(dep,pic(q));float s=under?d.g:d.r;
  if(s>=z){if(!under&&i>0.&&s-z>.13){under=true;if(d.g<z){prev=z;continue;}}
   float a=z,b=prev;for(int k=0;k<5;k++){float m=(a+b)*.5;vec4 f=texture2D(dep,pic(at(m)));if((under?f.g:f.r)>=m)a=m;else b=m;}z=a;q=at(z);hit=z;break;}
  prev=z;if(z<=0.)break;}
 vec3 c=under?texture2D(back,pic(q)).rgb:texture2D(drawn,flat_.xy+clamp(q,.001,.999)*flat_.zw).rgb;gl_FragColor=vec4(c,hit);}`;
const SHOW = `precision mediump float;varying vec2 p;uniform sampler2D seen;void main(){gl_FragColor=vec4(texture2D(seen,vec2(p.x,1.-p.y)).rgb,1.);}`;
/* A flake at its own distance, hidden by whatever is nearer. */
const FLAKE = `attribute vec4 f;attribute vec3 o;uniform vec2 view,size;uniform float zoom;varying float z,al,soft,hidden;
void main(){z=o.x;al=f.w;soft=o.y;hidden=o.z;vec2 q=(f.xy-.5-view*(z-${FOCUS}))*zoom+.5;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);gl_PointSize=f.z*zoom;}`;
const FLAKE_LOOK = `precision highp float;uniform sampler2D seen;uniform vec2 size;varying float z,al,soft,hidden;
void main(){vec2 c=gl_PointCoord-.5;float r=length(c)*2.,core=soft>.5?.25:.45,a=r<core?mix(1.,.85,r/core):.85*max(0.,1.-(r-core)/(1.-core));
 if(hidden>.5){vec2 u=gl_FragCoord.xy/size;a*=smoothstep(-.05,.05,z-texture2D(seen,vec2(u.x,1.-u.y)).a);}gl_FragColor=vec4(vec3(.988,.98,.957)*a*al,a*al);}`;

type Program = { program: WebGLProgram; at: (name: string) => WebGLUniformLocation | null };
export type Peek = { draw: (g: CanvasRenderingContext2D, area: Box, view: PeekView, depthOfView: number, fine: number, flakes: Float32Array | null) => void; close: () => void };

export function openPeek(layers: PeekLayers): Peek | null {
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const build = (vertex: string, fragment: string): Program => { const program = gl.createProgram()!; for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) { const shader = gl.createShader(kind)!; gl.shaderSource(shader, source); gl.compileShader(shader); if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader"); gl.attachShader(program, shader); } gl.linkProgram(program); const known = new Map<string, WebGLUniformLocation | null>(); return { program, at: name => { if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name)); return known.get(name)!; } }; };
  const texture = (filter: number) => { const made = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, made); for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, filter); for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE); return made; };
  const look = build(QUAD, LOOK), show = build(QUAD, SHOW), flake = build(FLAKE, FLAKE_LOOK), drawn = texture(gl.LINEAR), back = texture(gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, layers.width, layers.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, layers.back);
  const dep = texture(gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, layers.width, layers.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, layers.depth);
  const seen = texture(gl.LINEAR), frame = gl.createFramebuffer(), quad = gl.createBuffer(), dots = gl.createBuffer(); let seenWidth = 0, seenHeight = 0;
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const hold = (unit: number, held: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, held); };
  const cover = (program: Program) => { gl.bindBuffer(gl.ARRAY_BUFFER, quad); const a = gl.getAttribLocation(program.program, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  return {
    /* `depthOfView` goes from 0, the flat picture exactly as it was, to 1. */
    draw(g, area, eye, depthOfView, fine, flakes) {
      if (gl.isContextLost()) return;
      const side = g.canvas.width, x0 = Math.max(0, area.x), y0 = Math.max(0, area.y), x1 = Math.min(side, area.x + area.width), y1 = Math.min(side, area.y + area.height), w = x1 - x0, h = y1 - y0, wide = Math.round(w), high = Math.round(h), sw = Math.min(2160, Math.round(wide * fine)), sh = Math.min(2160, Math.round(high * fine));
      const span = Math.sqrt(w * h), view = [eye.x * REACH * Math.min(1, span / w) * depthOfView, eye.y * REACH * Math.min(1, span / h) * depthOfView], zoom = 1 + (ZOOM - 1) * depthOfView;
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
      gl.disable(gl.BLEND); hold(0, drawn); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, g.canvas); hold(1, back); hold(2, dep); hold(3, seen);
      if (seenWidth !== sw || seenHeight !== sh) { seenWidth = sw; seenHeight = sh; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, seen, 0); }
      gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.viewport(0, 0, sw, sh); gl.useProgram(look.program);
      gl.uniform1i(look.at("drawn"), 0); gl.uniform1i(look.at("back"), 1); gl.uniform1i(look.at("dep"), 2); gl.uniform2f(look.at("view"), view[0], view[1]); gl.uniform1f(look.at("zoom"), zoom);
      gl.uniform4f(look.at("flat_"), x0 / side, y0 / side, w / side, h / side); gl.uniform4f(look.at("whole"), (x0 - area.x) / area.width, (y0 - area.y) / area.height, w / area.width, h / area.height); cover(look);
      /* What was seen is kept top row first; the screen wants it last. */
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, wide, high); hold(3, seen); gl.useProgram(show.program); gl.uniform1i(show.at("seen"), 3); cover(show);
      if (flakes?.length) {
        const list = flakes.slice(); for (let i = 0; i < list.length; i += 7) { list[i] = (list[i] - x0) / w; list[i + 1] = (list[i + 1] - y0) / h; }
        gl.useProgram(flake.program); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1i(flake.at("seen"), 3); gl.uniform2f(flake.at("view"), view[0], view[1]); gl.uniform2f(flake.at("size"), wide, high); gl.uniform1f(flake.at("zoom"), zoom);
        gl.bindBuffer(gl.ARRAY_BUFFER, dots); gl.bufferData(gl.ARRAY_BUFFER, list, gl.DYNAMIC_DRAW);
        for (const [name, count, offset] of [["f", 4, 0], ["o", 3, 16]] as const) { const a = gl.getAttribLocation(flake.program, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, count, gl.FLOAT, false, 28, offset); }
        gl.drawArrays(gl.POINTS, 0, list.length / 7);
      }
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(canvas, x0, y0, w, h); g.restore();
    },
    close() { gl.getExtension("WEBGL_lose_context")?.loseContext(); canvas.width = canvas.height = 1; },
  };
}
