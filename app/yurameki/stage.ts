/* Where the moving part of a picture is painted: the net that breathes, the
 * snow, and the light from a hand mirror. One surface does all three, and what
 * comes out is laid on the studio's canvas like any other picture.
 *
 * Everything is measured in shares of the square canvas, from its top left. */

import { type Net, SIDE } from "./mesh";
import { QUAD, buildProgram, makeQuad, makeTexture } from "./gl";
import type { DepthMap } from "./snow";
import type { PeekLayers } from "./peek";

type Box = { x: number; y: number; width: number; height: number };
/* x, y and radius on the 720 canvas; `depth` is how near the thing is that the
 * light rests on, `turn` and `flat` the tilt of the glass. */
export type Spot = { x: number; y: number; radius: number; depth: number; strength: number; soft: number; turn: number; flat: number; heat: number; ripple: number; clock: number };
export type Stage = {
  warp: (g: CanvasRenderingContext2D, source: HTMLCanvasElement, net: Net) => void;
  snow: (g: CanvasRenderingContext2D, area: Box, map: DepthMap | null, flakes: Float32Array) => void;
  shine: (g: CanvasRenderingContext2D, source: HTMLCanvasElement, area: Box, layers: PeekLayers | null, spots: Spot[], from: { x: number; y: number }, around: number, moving: boolean, hidden?: boolean) => void;
  lost: () => boolean;
  close: () => void;
};

const NET = `attribute vec2 at,rest;varying vec2 p;void main(){p=rest/${SIDE}.;gl_Position=vec4(at.x/${SIDE / 2}.-1.,1.-at.y/${SIDE / 2}.,0.,1.);}`;
const NET_LOOK = `precision highp float;varying vec2 p;uniform sampler2D pic;void main(){gl_FragColor=texture2D(pic,p);}`;

export const FLAKE_SHAPE = `vec2 c=gl_PointCoord-.5;float r=length(c)*2.,core=soft>.5?.25:.45,a=r<core?mix(1.,.85,r/core):.85*max(0.,1.-(r-core)/(1.-core));`;
const FLAKE = `attribute vec4 f;attribute vec3 o;uniform float side;varying float z,al,soft,hidden;void main(){z=o.x;al=f.w;soft=o.y;hidden=o.z;gl_Position=vec4(f.x/side*2.-1.,1.-f.y/side*2.,0.,1.);gl_PointSize=f.z;}`;
const FLAKE_LOOK = `precision highp float;uniform sampler2D dep;uniform vec4 area;uniform float side;varying float z,al,soft,hidden;
void main(){${FLAKE_SHAPE}vec2 q=(vec2(gl_FragCoord.x,side-gl_FragCoord.y)/side-area.xy)/area.zw;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)discard;
 if(hidden>.5)a*=smoothstep(-.05,.05,z-texture2D(dep,q).r);gl_FragColor=vec4(vec3(.988,.98,.957)*a*al,a*al);}`;

/* The light of a hand mirror.
 *
 * The glass is held a little to one side of the eye, so the light and the eye
 * do not see quite the same picture: what is nearer lies shifted for the one
 * against the other. That is all the depth there is in it, and it gives
 * everything - the patch breaks where a sleeve stands before a wall, and what
 * stands nearer throws its shadow. The colours are the picture's own, only
 * brighter; nothing is painted over them. */
const SPOTS = 6;
const SHINE = `precision highp float;varying vec2 p;uniform sampler2D pic,rel,own;uniform vec4 area;uniform vec2 mir,px;uniform float amb,count,thin;uniform vec4 spot[${SPOTS}],glass[${SPOTS}];uniform vec3 more[${SPOTS}];
float near(vec2 s){return texture2D(rel,clamp((s-area.xy)/area.zw,0.,1.)).a;}
void main(){vec2 s=vec2(p.x,1.-p.y),u=(s-area.xy)/area.zw;vec3 c=texture2D(pic,s).rgb;
 if(u.x<0.||u.y<0.||u.x>1.||u.y>1.){gl_FragColor=vec4(c,1.);return;}
 vec4 here=texture2D(own,u);float z=here.a;
 vec2 dx=vec2(px.x,0.),dy=vec2(0.,px.y);vec4 n=vec4(texture2D(own,u-dx).a,texture2D(own,u+dx).a,texture2D(own,u-dy).a,texture2D(own,u+dy).a);float lo=min(z,min(min(n.x,n.y),min(n.z,n.w))),hi=max(z,max(max(n.x,n.y),max(n.z,n.w)));
 if(hi-lo>.06)z=z-lo<hi-z?lo:hi;
 vec2 way=length(mir)>0.?normalize(mir):vec2(0.);
 vec3 toward=normalize(vec3(-way*.75,1.)),face=normalize(vec3((here.rg-.5)*2.4,1.));float lean=clamp(dot(face,toward)/toward.z,.25,1.6);
 vec3 light=vec3(0.);
 for(int i=0;i<${SPOTS};i++){if(float(i)>=count)break;vec4 a=spot[i],b=glass[i];vec3 m=more[i];
  vec2 d=s+mir*(z-a.w)-a.xy;float cs=cos(b.z),sn=sin(b.z);d=vec2(cs*d.x+sn*d.y,(cs*d.y-sn*d.x)/b.w)/a.z;float e=length(d);
  if(e>3.2)continue;
  float t=m.z,wave=sin(d.x*5.1+sin(d.y*4.3+t)*1.3+t*2.)*sin(d.y*4.7+sin(d.x*3.9-t)*1.4-t);
  float patch=1.-smoothstep(1.-b.y,1.+b.y*.6,e+wave*.035*m.y),shade=1.;
  if(patch>.002){float hid=0.;for(int k=1;k<=26;k++){float up=z+.035+float(k)/26.*(1.-z);if(up>1.02)break;vec2 q=s-mir*(up-z);float over=near(q)-up;hid=max(hid,smoothstep(0.,.07,over)*(1.-thin*smoothstep(.12,.2,over)));}shade=1.-hid;}
  float rim=smoothstep(.55,.95,e)*.16,glow=exp(-e*e*.9)*.07;
  vec3 tint=mix(vec3(1.,.975,.91),vec3(1.,.7,.38),m.x);
  light+=tint*b.x*(patch*shade*lean*(.92+wave*.11*m.y+rim)+glow);}
 vec3 l=c*c,o=l*(amb+light*8./(1.+4.5*dot(l,vec3(.3,.6,.1))))+light*.012;o=mix(o,.55+.45*(1.-exp(-(o-.55)/.45)),step(.55,o)*step(.0001,light.r));gl_FragColor=vec4(sqrt(o),1.);}`;

export function openStage(): Stage | null {
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const cover = makeQuad(gl), programs: Record<string, ReturnType<typeof buildProgram>> = {};
  const program = (name: string, vertex: string, fragment: string) => { const known = programs[name] ??= buildProgram(gl, vertex, fragment); known.use(); return known; };
  const hold = (unit: number, texture: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture); };
  const sized = (side: number) => { if (canvas.width !== side) canvas.width = canvas.height = side; gl.viewport(0, 0, side, side); };
  const lay = (g: CanvasRenderingContext2D) => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(canvas, 0, 0); g.restore(); };
  const stills: ({ of: HTMLCanvasElement; texture: WebGLTexture } | undefined)[] = [], behinds = new WeakMap<object, Uint8Array>(); let distances: { of: object | null; texture: WebGLTexture } | null = null, relief: { of: object | null; texture: WebGLTexture } | null = null, behind: { of: object; texture: WebGLTexture } | null = null, dots: WebGLBuffer | null = null, pinned: { net: Net; rest: WebGLBuffer; at: WebGLBuffer; order: WebGLBuffer } | null = null;
  /* The picture itself never changes while it moves, so it is handed over once.
   * One that something else has already moved is a new picture every time. */
  const pictureOf = (source: HTMLCanvasElement, place = 0, moving = false) => { const still = stills[place]; if (moving || still?.of !== source) { const texture = still?.texture ?? makeTexture(gl, gl.LINEAR); hold(0, texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); stills[place] = { of: source, texture }; } else hold(0, still.texture); };
  return {
    warp(g, source, net) {
      sized(g.canvas.width); const look = program("net", NET, NET_LOOK); pictureOf(source); gl.disable(gl.BLEND);
      if (pinned?.net !== net) { if (pinned) for (const old of [pinned.rest, pinned.at, pinned.order]) gl.deleteBuffer(old); const [rest, at, order] = [gl.createBuffer()!, gl.createBuffer()!, gl.createBuffer()!]; gl.bindBuffer(gl.ARRAY_BUFFER, rest); gl.bufferData(gl.ARRAY_BUFFER, net.rest, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, net.order, gl.STATIC_DRAW); pinned = { net, rest, at, order }; }
      for (const [name, buffer] of [["rest", pinned.rest], ["at", pinned.at]] as const) { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); if (name === "at") gl.bufferData(gl.ARRAY_BUFFER, net.at, gl.DYNAMIC_DRAW); const slot = look.slot(name); gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pinned.order); gl.uniform1i(look.at("pic"), 0); gl.drawElements(gl.TRIANGLES, net.order.length, gl.UNSIGNED_SHORT, 0); lay(g);
    },
    snow(g, area, map, flakes) {
      const side = g.canvas.width; sized(side); const look = program("flake", FLAKE, FLAKE_LOOK);
      if (!distances || distances.of !== map) { const texture = distances?.texture ?? makeTexture(gl, gl.LINEAR); hold(1, texture); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, map?.width ?? 1, map?.height ?? 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, map?.data ?? new Uint8Array(1)); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); distances = { of: map, texture }; } else hold(1, distances.texture);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1i(look.at("dep"), 1); gl.uniform1f(look.at("side"), side); gl.uniform4f(look.at("area"), area.x / side, area.y / side, area.width / side, area.height / side);
      gl.bindBuffer(gl.ARRAY_BUFFER, dots ??= gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, flakes, gl.DYNAMIC_DRAW);
      for (const [name, count, offset] of [["f", 4, 0], ["o", 3, 16]] as const) { const slot = look.slot(name); gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, count, gl.FLOAT, false, 28, offset); }
      gl.drawArrays(gl.POINTS, 0, flakes.length / 7); lay(g);
    },
    shine(g, source, area, layers, spots, from, around, moving, hidden) {
      const side = g.canvas.width; sized(side); const look = program("shine", QUAD, SHINE), list = spots.slice(0, SPOTS); pictureOf(source, hidden ? 1 : moving ? 2 : 0, moving); gl.disable(gl.BLEND);
      if (!relief || relief.of !== layers) { const texture = relief?.texture ?? makeTexture(gl, gl.LINEAR); hold(1, texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, layers?.width ?? 1, layers?.height ?? 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, layers?.relief ?? new Uint8Array([128, 128, 128, 128])); relief = { of: layers, texture }; } else hold(1, relief.texture);
      if (hidden && layers) {
        if (behind?.of !== layers) { let far = behinds.get(layers); if (!far) { far = new Uint8Array(layers.depth.length).fill(128); for (let i = 0; i < far.length; i += 4) far[i + 3] = layers.depth[i + 1]; behinds.set(layers, far); } const texture = behind?.texture ?? makeTexture(gl, gl.LINEAR); hold(2, texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, layers.width, layers.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, far); behind = { of: layers, texture }; } else hold(2, behind.texture);
      } else hold(2, relief.texture);
      const a = new Float32Array(SPOTS * 4), b = new Float32Array(SPOTS * 4), c = new Float32Array(SPOTS * 3);
      list.forEach((spot, i) => { a.set([spot.x / SIDE, spot.y / SIDE, spot.radius / SIDE, spot.depth], i * 4); b.set([spot.strength, spot.soft, spot.turn, spot.flat], i * 4); c.set([spot.heat, spot.ripple, spot.clock], i * 3); });
      gl.uniform1i(look.at("pic"), 0); gl.uniform1i(look.at("rel"), 1); gl.uniform1i(look.at("own"), 2); gl.uniform2f(look.at("px"), 1 / (layers?.width ?? 1), 1 / (layers?.height ?? 1)); gl.uniform1f(look.at("thin"), hidden ? 1 : 0); gl.uniform4f(look.at("area"), area.x / side, area.y / side, area.width / side, area.height / side);
      gl.uniform2f(look.at("mir"), from.x, from.y); gl.uniform1f(look.at("amb"), around); gl.uniform1f(look.at("count"), list.length); gl.uniform4fv(look.at("spot"), a); gl.uniform4fv(look.at("glass"), b); gl.uniform3fv(look.at("more"), c); cover(look); lay(g);
    },
    lost: () => gl.isContextLost(),
    close() { gl.getExtension("WEBGL_lose_context")?.loseContext(); canvas.width = canvas.height = 1; },
  };
}
