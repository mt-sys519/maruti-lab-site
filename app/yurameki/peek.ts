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
import { type Gaze, type Lens, HEM, REACH, depthAt, sideways } from "./look";
import type { Vec } from "./mesh";
import type { Box } from "./picture";
import { FLAKE_SHAPE } from "./stage";

export type PeekLayers = { width: number; height: number; back: Uint8Array; depth: Uint8Array; relief: Uint8Array };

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

/* What a line of sight through one place on the screen comes past: nothing moves
 * at `centre` as long as it is `focus` near. Worked out once for the drawing and
 * once more for a finger, which has to find what it points at. */
type Sight = { view: [number, number]; centre: [number, number]; turn: [number, number]; edge: [number, number, number, number]; roam: [number, number, number, number]; keep: number; near: number; steep: number; focus: number };
const share = (value: number) => Math.max(0, Math.min(1, value)), soft = (value: number) => { const k = share(value); return k * k * (3 - 2 * k); };
function sightOf(area: Box, port: Box, side: number, eye: Gaze, lens: Lens, depth: number): Sight {
  const { x: x0, y: y0, width: w, height: h } = port, [sX, sY] = sideways(w, h), there = soft(depth / 0.25), view: [number, number] = [eye.x * REACH * sX * depth, eye.y * REACH * sY * depth], rel = Math.max(lens.focus, 1 - lens.focus);
  const cx = share((area.x + lens.x * area.width - x0) / w), cy = share((area.y + lens.y * area.height - y0) / h), keep = 1 - lens.close * there, turn: [number, number] = [eye.x * lens.turn * there, eye.y * lens.turn * there];
  /* Coming closer at an even pace, a thing twice as near looks twice as large. */
  const grown = lens.grown * there, all = Math.min(0.8, grown + lens.steep * depth), near = 1 - (1 - grown) ** eye.push, steep = 1 - (1 - all) ** eye.push - near;
  /* What there is of the picture beyond each edge of the frame, and how much of
   * the movement that lets through right at the edge. */
  const room = [(x0 - Math.max(0, area.x)) / w, (y0 - Math.max(0, area.y)) / h, (Math.min(side, area.x + area.width) - x0 - w) / w, (Math.min(side, area.y + area.height) - y0 - h) / h].map(value => Math.max(0, value));
  const edge = ([[cx, turn[0], lens.reachX, view[0]], [cy, turn[1], lens.reachY, view[1]], [1 - cx, -turn[0], lens.reachX, view[0]], [1 - cy, -turn[1], lens.reachY, view[1]]] as const).map(([far, turned, most, now], i) => share((far + room[i] - far * keep * (1 + turned * far)) / Math.max(1e-4, most * there, Math.abs(now) * rel))) as Sight["edge"];
  return { view, centre: [cx, cy], turn, edge, roam: [-room[0] + 0.001, -room[1] + 0.001, 1 + room[2] - 0.001, 1 + room[3] - 0.001], keep, near, steep, focus: lens.focus };
}
/* Which place of the picture is seen under a finger, in shares of it. */
export function seenAt(layers: PeekLayers | null, area: Box, port: Box, side: number, eye: Gaze, lens: Lens, depth: number, at: Vec): Vec {
  const plain = { x: (at.x - area.x) / area.width, y: (at.y - area.y) / area.height }; if (!layers || depth < 0.003) return plain;
  const s = sightOf(area, port, side, eye, lens, depth), p = [(at.x - port.x) / port.width, (at.y - port.y) / port.height], from = [port.x - area.x, port.y - area.y], size = [port.width, port.height], whole = [area.width, area.height];
  const r = [p[0] - s.centre[0], p[1] - s.centre[1]], swing = s.keep * (1 - s.turn[0] * r[0] - s.turn[1] * r[1]), aside = [0, 1].map(i => { const lo = soft(p[i] / HEM), hi = soft((1 - p[i]) / HEM); return s.view[i] * (s.edge[i] + (1 - s.edge[i]) * lo) * (s.edge[i + 2] + (1 - s.edge[i + 2]) * hi); });
  let found = [plain.x, plain.y];
  for (let z = 1; z >= 0; z -= 0.02) { found = [0, 1].map(i => (from[i] + (s.centre[i] + r[i] * swing * (1 - s.near - s.steep * z) + aside[i] * (z - s.focus)) * size[i]) / whole[i]); if (depthAt(layers, found[0], found[1]) >= z) break; }
  return { x: share(found[0]), y: share(found[1]) };
}

/* p and q run over the part of the picture in view, from its top left. `flat_`
 * is where that part lies on the drawn canvas, `whole` where it lies in the
 * picture, which the distances belong to. The line of sight is only followed
 * between the nearest and the farthest thing about, and in no finer steps than
 * the eye has moved aside for: looking straight on there is little to follow.
 * Where it goes farther aside than was looked round for, all of it is. */
const STEPS = 192;
const LOOK = `precision highp float;varying vec2 p;uniform sampler2D drawn,back,dep;uniform vec2 view,centre,turn;uniform float focus,keep,nearer,steep,broad,steps,lit;uniform vec4 flat_,whole,edge,roam;
vec2 aside,r;float swing;
vec2 at(float z){return centre+r*swing*(1.-nearer-steep*z)+aside*(z-focus);}
vec2 pic(vec2 q){return whole.xy+q*whole.zw;}
void main(){r=p-centre;swing=keep*(1.-dot(turn,r));aside=view*mix(edge.xy,vec2(1.),smoothstep(vec2(0.),vec2(${HEM}),p))*mix(edge.zw,vec2(1.),smoothstep(vec2(0.),vec2(${HEM}),1.-p));
 vec4 about=texture2D(dep,pic(at(focus)));float top=broad>.5?1.:min(1.,about.b),low=broad>.5?0.:about.a,z=top,prev=top,hit=0.;bool under=false;vec2 q=at(z);
 for(float i=0.;i<=${STEPS + 1}.;i++){z=max(under?0.:low,top-i/steps);q=at(z);vec4 d=texture2D(dep,pic(q));float s=under?d.g:d.r;
  if(s>=z){if(!under&&i>0.&&s-z>.13){under=true;if(d.g<z){prev=z;continue;}}
   float a=z,b=prev;for(int k=0;k<5;k++){float m=(a+b)*.5;vec4 f=texture2D(dep,pic(at(m)));if((under?f.g:f.r)>=m)a=m;else b=m;}z=a;q=at(z);hit=z;break;}
  prev=z;if(z<=0.)break;}
 vec3 c=under?texture2D(back,lit>.5?flat_.xy+q*flat_.zw:pic(q)).rgb:texture2D(drawn,flat_.xy+clamp(q,roam.xy,roam.zw)*flat_.zw).rgb;gl_FragColor=vec4(c,hit);}`;
/* Out of focus. A small copy is enough for that: every point of it is spread
 * over a disc that is wider the farther the thing is from what is looked at.
 * What stands in focus is never spread over what lies behind it, or it would
 * have a glow about it; what stands before it is spread over it. */
const SOFTEST = 0.05, SMALL = 11, TAPS = 72;
const COC = `float loose(float z){return clamp((abs(z-sharp)-.13)/.42,0.,1.);}`;
const SHRINK = `precision highp float;varying vec2 p;uniform sampler2D seen;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++)for(int k=0;k<4;k++){vec3 s=texture2D(seen,p+(vec2(float(i),float(k))/4.-.375)*px).rgb;c+=s*s;}gl_FragColor=vec4(sqrt(c/16.),texture2D(seen,p).a);}`;
const SPREAD = `precision highp float;varying vec2 p;uniform sampler2D small;uniform vec2 disc;uniform float sharp;${COC}
void main(){vec4 c=texture2D(small,p);float own=loose(c.a),wide=max(own,.45),n=1.,over=0.;vec3 sum=c.rgb*c.rgb;
 for(int i=0;i<${TAPS};i++){float t=(float(i)+.5)/${TAPS}.,far=sqrt(t)*wide,a=float(i)*2.399963;vec4 s=texture2D(small,p+vec2(cos(a),sin(a))*far*disc);float l=loose(s.a);if(s.a<c.a)l=min(l,own*1.6);
  float m=smoothstep(far-.09,far+.03,l);sum+=mix(sum/n,s.rgb*s.rgb,m);n+=1.;if(s.a>c.a+.13)over+=m;}
 gl_FragColor=vec4(sqrt(sum/n),clamp(over/${TAPS}.*2.4,0.,1.));}`;
const SHOW = `precision highp float;varying vec2 p;uniform sampler2D seen,spread;uniform float sharp,blur;${COC}
void main(){vec2 u=vec2(p.x,1.-p.y);vec4 c=texture2D(seen,u);if(blur>0.){vec4 b=texture2D(spread,u);c.rgb=mix(c.rgb,b.rgb,max(smoothstep(.25,2.2,loose(c.a)*blur),b.a));}gl_FragColor=vec4(c.rgb,1.);}`;
/* A flake at its own distance, hidden by whatever is nearer. */
const FLAKE = `attribute vec4 f;attribute vec3 o;uniform vec2 view,centre,turn;uniform vec4 part,edge;uniform float focus,keep,nearer,steep;varying float z,al,soft,hidden;
void main(){z=o.x;al=f.w;soft=o.y;hidden=o.z;float grow=1./(keep*(1.-nearer-steep*z));vec2 u=(f.xy-part.xy)/part.zw,q=(u-centre)*grow+centre;
 for(int k=0;k<4;k++)q=(u-centre-view*mix(edge.xy,vec2(1.),smoothstep(vec2(0.),vec2(${HEM}),q))*mix(edge.zw,vec2(1.),smoothstep(vec2(0.),vec2(${HEM}),1.-q))*(z-focus))*grow/(1.-dot(turn,q-centre))+centre;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);gl_PointSize=f.z*grow;}`;
const FLAKE_LOOK = `precision highp float;uniform sampler2D seen;uniform vec4 part;varying float z,al,soft,hidden;
void main(){${FLAKE_SHAPE}
 if(hidden>.5){vec2 u=gl_FragCoord.xy/part.zw;a*=smoothstep(-.05,.05,z-texture2D(seen,vec2(u.x,1.-u.y)).a);}gl_FragColor=vec4(vec3(.988,.98,.957)*a*al,a*al);}`;

/* What is never seen from the front has to be lit like the rest where a motion is
 * made of light: `behind` is that sheet, laid out like the canvas.
 *
 * `draw` says whether there was still a surface to draw on: a phone takes it
 * away from a page that has been out of sight, and another has to be opened. */
export type Peek = { draw: (g: CanvasRenderingContext2D, area: Box, port: Box, eye: Gaze, lens: Lens, depthOfView: number, fine: number, flakes: Float32Array | null, behind?: HTMLCanvasElement | null) => boolean; close: () => void };

export function openPeek(layers: PeekLayers): Peek | null {
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const look = buildProgram(gl, QUAD, LOOK), shrink = buildProgram(gl, QUAD, SHRINK), spread = buildProgram(gl, QUAD, SPREAD), show = buildProgram(gl, QUAD, SHOW), flake = buildProgram(gl, FLAKE, FLAKE_LOOK), cover = makeQuad(gl), drawn = makeTexture(gl, gl.LINEAR), back = makeTexture(gl, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, layers.width, layers.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, layers.back);
  const dep = makeTexture(gl, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, layers.width, layers.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, layers.depth);
  const dots = gl.createBuffer(); let lit: WebGLTexture | null = null;
  /* A sheet to draw on that is then drawn from. */
  const sheet = () => { const page = makeTexture(gl, gl.LINEAR), frame = gl.createFramebuffer(); let wide = 0, high = 0; return { page, on: (width: number, height: number) => { gl.activeTexture(gl.TEXTURE7); if (wide !== width || high !== height) { wide = width; high = height; gl.bindTexture(gl.TEXTURE_2D, page); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, page, 0); } gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.viewport(0, 0, width, height); } }; };
  const seen = sheet(), little = sheet(), loose = sheet();
  const hold = (unit: number, held: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, held); };
  return {
    /* `depthOfView` goes from 0, the flat picture exactly as it was, by way of
     * 1, the ordinary depth, to 3. */
    draw(g, area, port, eye, lens, depthOfView, fine, flakes, behind) {
      if (gl.isContextLost()) return false;
      if (depthOfView < 0.003 && !flakes) return true;
      /* Whole pixels only, or the picture is softened by lying between them. No
       * more than the frame shows, but never less where the picture goes on. */
      const side = g.canvas.width, x0 = Math.max(0, Math.ceil(area.x - 0.01), Math.floor(port.x + 0.01)), y0 = Math.max(0, Math.ceil(area.y - 0.01), Math.floor(port.y + 0.01)), w = Math.min(side, Math.floor(area.x + area.width + 0.01), Math.ceil(port.x + port.width - 0.01)) - x0, h = Math.min(side, Math.floor(area.y + area.height + 0.01), Math.ceil(port.y + port.height - 0.01)) - y0, sw = Math.min(2160, Math.round(w * fine)), sh = Math.min(2160, Math.round(h * fine));
      if (w < 2 || h < 2) return true;
      const sight = sightOf(area, { x: x0, y: y0, width: w, height: h }, side, eye, lens, depthOfView), rel = Math.max(lens.focus, 1 - lens.focus), long = Math.max(layers.width, layers.height), aside = Math.hypot(sight.view[0] * layers.width * w / area.width, sight.view[1] * layers.height * h / area.height) + sight.steep * 0.5 * long, broad = aside * rel > 0.047 * long;
      const pace = (of: ReturnType<typeof buildProgram>) => { gl.uniform2f(of.at("view"), ...sight.view); gl.uniform2f(of.at("centre"), ...sight.centre); gl.uniform2f(of.at("turn"), ...sight.turn); gl.uniform4f(of.at("edge"), ...sight.edge); gl.uniform1f(of.at("focus"), sight.focus); gl.uniform1f(of.at("keep"), sight.keep); gl.uniform1f(of.at("nearer"), sight.near); gl.uniform1f(of.at("steep"), sight.steep); };
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.disable(gl.BLEND); hold(0, drawn); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, g.canvas); if (behind) { hold(1, lit ??= makeTexture(gl, gl.LINEAR)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, behind); } else hold(1, back); hold(2, dep);
      seen.on(sw, sh); look.use();
      gl.uniform1i(look.at("drawn"), 0); gl.uniform1i(look.at("back"), 1); gl.uniform1f(look.at("lit"), behind ? 1 : 0); gl.uniform1i(look.at("dep"), 2); pace(look); gl.uniform4f(look.at("roam"), ...sight.roam); gl.uniform1f(look.at("broad"), broad ? 1 : 0); gl.uniform1f(look.at("steps"), Math.max(26, Math.min(STEPS, Math.ceil(aside * 1.9))));
      gl.uniform4f(look.at("flat_"), x0 / side, y0 / side, w / side, h / side); gl.uniform4f(look.at("whole"), (x0 - area.x) / area.width, (y0 - area.y) / area.height, w / area.width, h / area.height); cover(look);
      hold(3, seen.page);
      /* How wide the disc is at most, on the canvas, and then on the small copy. */
      const blur = lens.blur ** 1.4 * SOFTEST * Math.sqrt(w * h) * soft(depthOfView / 0.25), k = Math.min(0.5, SMALL / Math.max(1, blur)), lw = Math.max(2, Math.round(w * k)), lh = Math.max(2, Math.round(h * k));
      if (blur > 0.4) {
        little.on(lw, lh); shrink.use(); gl.uniform1i(shrink.at("seen"), 3); gl.uniform2f(shrink.at("px"), 1 / lw, 1 / lh); cover(shrink);
        loose.on(lw, lh); hold(4, little.page); spread.use(); gl.uniform1i(spread.at("small"), 4); gl.uniform1f(spread.at("sharp"), lens.sharp); gl.uniform2f(spread.at("disc"), blur / w, blur / h); cover(spread);
      }
      /* What was seen is kept top row first; the screen wants it last. */
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); show.use(); gl.uniform1i(show.at("seen"), 3); gl.uniform1i(show.at("spread"), 5); gl.uniform1f(show.at("sharp"), lens.sharp); gl.uniform1f(show.at("blur"), blur > 0.4 ? blur * Math.max(0.6, k * 2) : 0); hold(5, blur > 0.4 ? loose.page : seen.page); cover(show);
      if (flakes?.length) {
        flake.use(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1i(flake.at("seen"), 3); pace(flake); gl.uniform4f(flake.at("part"), x0, y0, w, h);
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
