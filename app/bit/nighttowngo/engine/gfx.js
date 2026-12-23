// The picture, 256 x 192, lit on the graphics chip.
//
// Nothing that moves is stored in colours. A sprite says, pixel by pixel, what it is made of
// and which way it faces; the shader adds up the lights near it and picks one of that
// material's five shades, two neighbouring shades woven in a fixed 4x4 pattern where the
// light falls between them. So a white coat goes amber by a lamp and red under a firework,
// and it still looks placed by hand.
import { MAT_N, GLOW, CALM, OWN } from './mats.js';

export const W = 256, H = 192;
const MAXL = 10;

const QUAD = `#version 300 es
in vec2 a; out vec2 v; uniform vec4 uDst; uniform vec2 uRes;
void main(){ v = a; vec2 p = (uDst.xy + a * uDst.zw) / uRes * 2. - 1.; gl_Position = vec4(p.x, -p.y, 0., 1.); }`;
const COMMON = `#version 300 es
precision highp float; precision highp int; out vec4 o;
float bayer(vec2 p){ ivec2 i = ivec2(p) & 3; int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i.y * 4 + i.x]) + .5) / 16.; }
float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
`;
const LIGHTS = `
uniform int uN; uniform vec4 uLp[${MAXL}]; uniform vec4 uLc[${MAXL}]; uniform vec3 uAmb; uniform vec4 uMoon; uniform vec3 uMoonC;
// how much light reaches a pixel facing n, and its colour
void lamps(vec2 p, vec3 n, float wrap, inout float I, inout vec3 C){
  for (int i = 0; i < uN; i++) {
    vec3 d = vec3(uLp[i].x - p.x, p.y - uLp[i].y, uLp[i].z); float l = length(d); float a = clamp(1. - l / uLp[i].w, 0., 1.); a = a * sqrt(a) * uLc[i].a;
    float k = max((dot(n, d / l) + wrap) / (1. + wrap), 0.) * a; I += k; C += uLc[i].rgb * k;
  }
}
void shine(vec2 p, vec3 n, float wrap, out float I, out vec3 C){
  I = max(uAmb.r, max(uAmb.g, uAmb.b)); C = uAmb;
  float m = max(dot(n, normalize(uMoon.xyz)), 0.) * uMoon.w; I += m; C += uMoonC * m; lamps(p, n, wrap, I, C);
}`;

// the sky: bands of colour, stars that thin out near the town's glow, a moon
const SKY = COMMON + `
in vec2 v; uniform vec2 uRes; uniform vec3 uCol[7]; uniform float uT; uniform vec4 uMoonAt; uniform float uStars; uniform float uHorizon; uniform vec2 uScroll; uniform vec3 uGlow;
void main(){
  vec2 p = floor(v * uRes); float h = clamp((p.y + uScroll.y) / uHorizon, 0., .999); float f = h * 6.; int i = int(f); float b = bayer(p);
  vec3 c = clamp((fract(f) - .5) * 2.2 + .5, 0., 1.) > b ? uCol[i + 1] : uCol[i];
  vec2 q = p + uScroll; float far = 1. - h;
  for (int k = 0; k < 2; k++) {
    float g = k == 0 ? 11. : 23.; vec2 cell = floor(q / g), at = cell * g + floor(vec2(hash(cell + float(k) * 7.), hash(cell.yx + 3.7 + float(k))) * (g - 2.)) + 1.; float r = hash(cell + 19.1 * float(k + 1));
    if (r < uStars * (.35 + .65 * far)) { vec2 d = abs(q - at); float tw = .62 + .38 * sin(uT * (1.4 + r * 3.) + r * 40.); vec3 s = mix(vec3(.62, .72, 1.), vec3(1., .9, .72), hash(cell * 1.7));
      if (d.x + d.y < .5) c = mix(c, s, (k == 0 ? .55 : 1.) * tw * (.35 + .65 * far)); else if (k == 1 && r < .2 * uStars && d.x + d.y < 1.5) c = mix(c, s, .34 * tw * far); }
  }
  vec2 m = p - uMoonAt.xy; float l = length(m + .5);
  if (uMoonAt.z > 0.) {
    float halo = clamp(1. - l / (uMoonAt.z * 5.), 0., 1.); c += vec3(.30, .34, .52) * floor(halo * halo * 5. + b) / 5. * .55;
    if (l < uMoonAt.z) { float shade = dot(normalize(vec3(m / uMoonAt.z, .7)), normalize(vec3(-.6, -.5, .7))); vec2 k = m / uMoonAt.z; float cr = 0.; cr += step(length((k - vec2(-.28, -.30)) * vec2(1., 1.25)), .30) + step(length(k - vec2(.16, -.34)), .19) + step(length((k - vec2(-.42, .16)) * vec2(1.2, 1.)), .24) + step(length(k - vec2(.36, .02)), .15) + step(length(k - vec2(.10, .52)), .12); float s = shade - min(cr, 1.) * .22 + (b - .5) * .06; c = s > .74 ? vec3(1., .985, .9) : s > .5 ? vec3(.95, .91, .82) : s > .22 ? vec3(.80, .77, .80) : vec3(.60, .60, .74); }
  }
  float gl = clamp((h - .55) / .45, 0., 1.); c += uGlow * floor(gl * gl * 6. + b) / 6.;
  o = vec4(c, 1.);
}`;

// a picture of the town: its dark and its lit, and where the current has got to
const TOWN = COMMON + LIGHTS + `
in vec2 v; uniform vec4 uDst; uniform vec4 uSrc; uniform sampler2D uDark, uLit, uMap; uniform float uLevel, uT, uLift, uMinY; uniform vec2 uHalf;
void main(){
  vec2 p = floor(v * uDst.zw); ivec2 sz = textureSize(uMap, 0); ivec2 s = ivec2(p + uSrc.xy); s.x = ((s.x % sz.x) + sz.x) % sz.x; if (s.y < 0 || s.y >= sz.y) discard;
  vec4 m = texelFetch(uMap, s, 0); if (m.r == 0.) discard;
  vec2 at = p + uDst.xy; if (at.y < uMinY) discard;
  float ord = (m.r * 255. - 1.) / 254., lev = at.x < uHalf.x ? uLevel : uHalf.y; float b = bayer(at); float t = lev - ord + (b - .5) * .03;
  vec3 dk = texelFetch(uDark, s, 0).rgb, lt = texelFetch(uLit, s, 0).rgb, c = dk;
  if (t > 0.) { c = lt; if (t < .055) { float fl = hash(vec2(floor(ord * 90.), floor(uT * 24.))); if (fl < .3) c = dk * 1.2; else if (t < .03) c = lt * 1.18 + vec3(.05, .03, 0.); } }
  vec3 n = vec3(m.g * 255. - 128., m.b * 255. - 128., 0.) / 127.; n.z = sqrt(max(0., 1. - dot(n, n)));
  float I = 0.; vec3 C = vec3(0.); lamps(at, n, .5, I, C); I = floor(I * 7. + b) / 7.; c += (dk * 1.7 + .035) * C / max(1e-3, max(C.r, max(C.g, C.b))) * I * uLift;
  o = vec4(c, 1.);
}`;

const SPR_V = `#version 300 es
in vec4 p; in vec4 q; in vec4 r; out vec2 vS; out vec2 vP; flat out vec4 vR; flat out float vF; uniform vec2 uRes;
const vec2 K[6] = vec2[6](vec2(0,0), vec2(1,0), vec2(0,1), vec2(0,1), vec2(1,0), vec2(1,1));
void main(){ vec2 k = K[gl_VertexID % 6]; vec2 at = p.xy + k * p.zw; vP = at; vF = q.z; vS = q.xy + vec2(q.z > .5 ? p.z - k.x * p.z : k.x * p.z, k.y * p.w); vR = r; gl_Position = vec4(at.x / uRes.x * 2. - 1., 1. - at.y / uRes.y * 2., 0., 1.); }`;
const SPR = COMMON + LIGHTS + `
in vec2 vS; in vec2 vP; flat in vec4 vR; flat in float vF; uniform sampler2D uTex, uRamp; uniform float uGlowM[${MAT_N}];
void main(){
  vec4 g = texelFetch(uTex, ivec2(vS), 0); int id = int(g.r * 255. + .5); if (id == 0) discard;
  vec2 at = floor(vP); float b = bayer(at); int bb = int(g.b * 255. + .5); vec3 n = vec3((g.g * 255. - 128.) / 127., (float(bb >> 2) - 32.) / 31., 0.); if (vF > .5) n.x = -n.x; n.z = sqrt(max(0., 1. - dot(n, n)));
  float I; vec3 C; shine(at, n, .18, I, C); I += vR.a;
  if (uGlowM[id] > .5) { o = vec4(texelFetch(uRamp, ivec2(clamp(2 + int(vR.a * 4.), 0, 4), id), 0).rgb * mix(1., .35, clamp(-vR.a, 0., 1.)) + vR.rgb, 1.); return; }
  int cr = bb & 3; bool own = uGlowM[id] > .1 && uGlowM[id] < .3; float t = (own ? I * .78 + .26 : I) * 4. + (cr == 3 ? .85 : -float(cr) * .9) + (b - .5) * .2; if (uGlowM[id] > .3) t = max(I * 2. + 1.75, 2.1) - (cr == 3 ? 0. : float(cr) + .75); vec3 c = texelFetch(uRamp, ivec2(int(clamp(floor(t + .5), 0., 4.)), id), 0).rgb;
  vec3 hue = C / max(1e-3, max(C.r, max(C.g, C.b))); c *= mix(vec3(1.), hue, clamp(I * 1.1, 0., .88) * (uGlowM[id] > .3 ? .45 : own ? .6 : 1.)); o = vec4(c + vR.rgb, 1.);
}`;

// plain shapes: 0 a rectangle, 1 a disc, 2 a soft glow laid down in steps, 3 a ring
const FLT = COMMON + `
in vec2 vS; in vec2 vP; flat in vec4 vR; flat in float vF; uniform float uAdd;
void main(){ vec2 d = vS; float a = vR.a, l = length(d); int k = int(vF + .5);
  if (k == 1 && l > 1.) discard; if (k == 3 && (l > 1. || l < .8)) discard;
  if (k == 2) { float g = clamp(1. - l, 0., 1.); g = g * g * a * 6.; a = floor(g + bayer(floor(vP))) / 6.; if (a <= 0.) discard; }
  if (a < 1. && k != 2 && uAdd < .5) { if (bayer(floor(vP)) > a) discard; a = 1.; }
  o = uAdd > .5 ? vec4(vR.rgb * a, 0.) : vec4(vR.rgb * a, a); }`;
const FLT_V = `#version 300 es
in vec4 p; in vec4 q; in vec4 r; out vec2 vS; out vec2 vP; flat out vec4 vR; flat out float vF; uniform vec2 uRes;
const vec2 K[6] = vec2[6](vec2(0,0), vec2(1,0), vec2(0,1), vec2(0,1), vec2(1,0), vec2(1,1));
void main(){ vec2 k = K[gl_VertexID % 6]; vec2 at = p.xy + k * p.zw; vP = at; vF = q.z; vS = k * 2. - 1.; vR = r; gl_Position = vec4(at.x / uRes.x * 2. - 1., 1. - at.y / uRes.y * 2., 0., 1.); }`;

// a bank of cloud drifting on the wind with holes in it, lit from the moon and from any
// firework inside it; behind the holes the sky shows
const CLOUD = COMMON + LIGHTS + `
in vec2 v; uniform vec2 uRes; uniform float uT, uDrift; uniform vec2 uBand; uniform vec4 uHole[4]; uniform vec3 uShade[5];
// the height of the cloud's face at p: the nearest of its puffs, big ones and small ones
// round their edges, each a ball. A puff is there if its middle is in the bank and in no hole.
float room(vec2 c, float r){
  float mid = (uBand.x + uBand.y) * .5, hw = (uBand.y - uBand.x) * .5; float e = abs(c.y - mid) / hw + (vnoise(vec2((c.x - uDrift) * .021, 4.)) - .5) * .7; float a = 1. - smoothstep(.72, .98, e);
  for (int i = 0; i < 4; i++) if (uHole[i].z > 0.) { vec2 k = c - uHole[i].xy; a *= smoothstep(uHole[i].z * .98 + r * .55, uHole[i].z * 1.1 + r * .85, length(k * vec2(.92, 1.))); }
  return a; }
float face(vec2 p){
  // the puffs melt into one another where they meet, so the bank is one body with lumps in it
  float sum = 0., top = -1.; vec2 q = vec2(p.x - uDrift, p.y);
  for (int o = 0; o < 3; o++) { float g = o == 0 ? 27. : o == 1 ? 16. : 9.; vec2 cell = floor(q / g);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = cell + vec2(x, y); float h1 = hash(c + float(o) * 31.7), h2 = hash(c.yx + 5.3 + float(o) * 11.), h3 = hash(c * 1.3 + 2.9); vec2 at = (c + .5 + (vec2(h1, h2) - .5) * .7) * g; float r = g * (.62 + .36 * h3) * room(at + vec2(uDrift, 0.), g * .8); vec2 e = q - at; e.y *= e.y > 0. ? 1.25 : .95; float d = r * r - dot(e, e); if (r > 1. && d > 0.) { float h = sqrt(d) + (o == 0 ? 2. : o == 1 ? 3. : 2.); top = max(top, h); sum += exp(h * .42); } } }
  return top < 0. ? -1. : log(sum) / .42; }
void main(){
  vec2 p = floor(v * uRes); float h = face(p); if (h < 0.) discard;
  float hx = face(p + vec2(1, 0)), hy = face(p + vec2(0, 1)); vec3 n = normalize(vec3(hx < 0. ? 1.1 : clamp(h - hx, -1.6, 1.6), hy < 0. ? -1.2 : -clamp(h - hy, -1.6, 1.6), 1.15));
  float b = bayer(p), I; vec3 C; shine(p, n, .3, I, C); float rim = 0.;
  float t = (I + rim) * 4.2 - clamp((p.y - (uBand.x + uBand.y) * .5) / (uBand.y - uBand.x), -.5, .5) * 1.1 + (b - .5) * .5; vec3 c = uShade[int(clamp(floor(t + .5), 0., 4.))]; vec3 hue = C / max(1e-3, max(C.r, max(C.g, C.b))); c *= mix(vec3(1.), hue, clamp(I, 0., .9)); o = vec4(c, 1.);
}`;

// the river: the picture above the water line upside down, broken by ripples
const WATER = COMMON + `
in vec2 v; uniform vec4 uDst; uniform sampler2D uScene; uniform float uLine, uT; uniform vec2 uRes; uniform vec3 uTint;
void main(){
  // long, level ripples: each row slides sideways on its own slow wave, and what shines is
  // drawn out downward, so lamps lie on the water as wavering columns
  vec2 p = floor(v * uDst.zw) + uDst.xy; float dy = p.y - uLine, row = floor(dy / 2.); float w = sin(row * 1.7 - uT * 1.9) * .6 + sin(row * .63 + uT * 1.1 + floor(p.x / 24.) * .8) * .7; float off = floor(w * (.6 + dy * .1) + .5);
  vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { float sy = uLine - 2. - dy * 1.15 - float(i) * 2.; c = max(c, texelFetch(uScene, ivec2(clamp(p.x + off, 0., uRes.x - 1.), clamp(uRes.y - 1. - sy, 0., uRes.y - 1.)), 0).rgb * (1. - float(i) * .14)); }
  float m = max(c.r, max(c.g, c.b)); c *= mix(.42, .8, smoothstep(.35, .95, m)) * mix(1., .62, clamp(dy / 30., 0., 1.)); c += uTint;
  float gl = hash(vec2(floor((p.x + uT * 3.) / 7.), row + floor(uT * 1.5))); if (gl > .955 && mod(dy, 2.) < 1.) c += vec3(.10, .12, .2); o = vec4(c, 1.);
}`;

const COPY = COMMON + `in vec2 v; uniform sampler2D uTex; uniform vec2 uStep; uniform float uMode;
void main(){ vec2 u = vec2(v.x, 1. - v.y);
  if (uMode < .5) { vec3 c = texture(uTex, u).rgb; float m = max(c.r, max(c.g, c.b)); o = vec4(c * smoothstep(.62, 1., m), 1.); return; }
  vec3 s = texture(uTex, u).rgb * .227; float k[4] = float[4](.1946, .1216, .054, .0162); for (int i = 1; i < 5; i++) s += (texture(uTex, u + uStep * float(i)).rgb + texture(uTex, u - uStep * float(i)).rgb) * k[i - 1]; o = vec4(s, 1.); }`;
const MIX = COMMON + `in vec2 v; uniform sampler2D uTex, uBloom, uHud; uniform float uAmt, uFade; uniform vec2 uRes, uShake; uniform vec3 uFlash;
void main(){ vec2 p = floor(v * uRes); ivec2 q = ivec2(clamp(p + uShake, vec2(0.), uRes - 1.)); float b = bayer(p); vec3 c = texelFetch(uTex, ivec2(q.x, int(uRes.y) - 1 - q.y), 0).rgb;
  vec3 g = texture(uBloom, vec2(v.x, 1. - v.y)).rgb * uAmt; c += floor(g * 18. + b) / 18.; c = mix(c, uFlash, 0.) + uFlash; c *= 1. - uFade;
  vec4 h = texelFetch(uHud, ivec2(p), 0); c = mix(c, h.rgb, step(.5, h.a)); o = vec4(c, 1.); }`;
// up to the real screen: whole pixels, with only the seam between two of them blended
const UP = COMMON + `in vec2 v; uniform sampler2D uTex; uniform vec2 uRes, uOut;
void main(){ vec2 s = uOut / uRes, p = vec2(v.x, 1. - v.y) * uRes, i = floor(p - .5) + .5, f = p - i; f = clamp((f - .5) * s + .5, 0., 1.); o = vec4(texture(uTex, (i + f) / uRes).rgb, 1.); }`;

export function createGfx(canvas, img) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return null;
  function prog(vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h) + s.split('\n').slice(0, 3)); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, vs === QUAD ? 'a' : 'p'); if (vs !== QUAD) { gl.bindAttribLocation(p, 1, 'q'); gl.bindAttribLocation(p, 2, 'r'); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace(/\[0\]$/, ''); u[k] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  const P = { sky: prog(QUAD, SKY), town: prog(QUAD, TOWN), spr: prog(SPR_V, SPR), flat: prog(FLT_V, FLT), cloud: prog(QUAD, CLOUD), water: prog(QUAD, WATER), copy: prog(QUAD, COPY), mix: prog(QUAD, MIX), up: prog(QUAD, UP) };
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  function tex(src, linear, w, h) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const f = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  }
  const T = {}; for (const k in img) T[k] = tex(img[k]);
  function target(w, h, linear) { const t = tex(null, linear, w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; }
  const scene = target(W, H), back = target(W, H), out = target(W, H, true), b0 = target(W / 2, H / 2, true), b1 = target(W / 2, H / 2, true);
  const hudT = tex(null, false, W, H);
  const qa = gl.createVertexArray(); gl.bindVertexArray(qa); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const CAP = 4096, F = new Float32Array(CAP * 12), sa = gl.createVertexArray(), sb = gl.createBuffer(); let n = 0, mode = null, atlas = null;
  gl.bindVertexArray(sa); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, F.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
  const lights = { n: 0, p: new Float32Array(MAXL * 4), c: new Float32Array(MAXL * 4) };
  let amb = [0.2, 0.22, 0.3], moon = [-0.5, 0.7, 0.5, 0.3], moonC = [0.72, 0.82, 1];
  const glowM = new Float32Array(MAT_N); for (const g of GLOW) glowM[g] = 1; for (const g of CALM) glowM[g] = 0.4; for (const g of OWN) glowM[g] = 0.2;
  function bind(tg) { gl.bindFramebuffer(gl.FRAMEBUFFER, tg ? tg.f : null); gl.viewport(0, 0, tg ? tg.w : canvas.width, tg ? tg.h : canvas.height); }
  function lit(u) { gl.uniform1i(u.uN, lights.n); gl.uniform4fv(u.uLp, lights.p); gl.uniform4fv(u.uLc, lights.c); gl.uniform3fv(u.uAmb, amb); gl.uniform4fv(u.uMoon, moon); gl.uniform3fv(u.uMoonC, moonC); }
  const slot = (p, unit, name, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[name], unit); };
  function flush() {
    if (!n) return; const p = mode === 'spr' ? P.spr : P.flat; gl.useProgram(p.p); gl.bindVertexArray(sa); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F, 0, n * 12); gl.uniform2f(p.u.uRes, W, H);
    if (mode === 'spr') { slot(p, 0, 'uTex', T[atlas]); slot(p, 1, 'uRamp', T.ramps); lit(p.u); gl.uniform1fv(p.u.uGlowM, glowM); gl.disable(gl.BLEND); }
    else { gl.uniform1f(p.u.uAdd, mode === 'add' ? 1 : 0); if (mode === 'add') { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); } else { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } }
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); gl.disable(gl.BLEND); n = 0;
  }
  function put(m, a, v) { if (mode !== m || (m === 'spr' && atlas !== a) || n >= CAP) { flush(); mode = m; atlas = a; } F.set(v, n * 12); n++; }
  function quad(p, x, y, w, h) { gl.uniform4f(p.u.uDst, x, y, w, h); if (p.u.uRes) gl.uniform2f(p.u.uRes, W, H); gl.bindVertexArray(qa); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  const S = img.meta || {};

  const g = {
    gl, lost: () => gl.isContextLost(),
    begin() { n = 0; lights.n = 0; bind(scene); },
    // a: [r,g,b] everywhere; m: [x, y up, z to the eye, strength] and its colour
    ambient(a, m, mc) { flush(); amb = a; if (m) moon = m; if (mc) moonC = mc; },
    // a lamp at x, y on the picture, z in front of it, reaching r pixels
    light(x, y, z, r, k, c) { if (lights.n >= MAXL || k <= 0.01) return; const i = lights.n++ * 4; lights.p.set([x, y, z, r], i); lights.c.set([c[0], c[1], c[2], k], i); },
    sky(o) {
      flush(); const p = P.sky; gl.useProgram(p.p); gl.uniform3fv(p.u.uCol, o.cols); gl.uniform1f(p.u.uT, o.t); gl.uniform4f(p.u.uMoonAt, ...(o.moon || [0, 0, 0]), 0); gl.uniform1f(p.u.uStars, o.stars ?? 0.5); gl.uniform1f(p.u.uHorizon, o.horizon || H); gl.uniform2f(p.u.uScroll, ...(o.scroll || [0, 0])); gl.uniform3f(p.u.uGlow, ...(o.glow || [0, 0, 0])); quad(p, 0, 0, W, H);
    },
    town(name, x, y, w, h, sx, sy, level, t, o = {}) {
      flush(); const p = P.town; gl.useProgram(p.p); slot(p, 0, 'uDark', T[name + '_dark']); slot(p, 1, 'uLit', T[name + '_lit']); slot(p, 2, 'uMap', T[name + '_map']); lit(p.u);
      gl.uniform4f(p.u.uSrc, Math.round(sx), Math.round(sy), 0, 0); gl.uniform1f(p.u.uLevel, level); gl.uniform1f(p.u.uT, t); gl.uniform1f(p.u.uLift, o.lift ?? 1); gl.uniform1f(p.u.uMinY, o.minY ?? -999); gl.uniform2f(p.u.uHalf, o.split ?? 9999, o.level2 ?? 0); quad(p, x, y, w, h);
    },
    cloud(o) {
      flush(); const p = P.cloud; gl.useProgram(p.p); lit(p.u); gl.uniform1f(p.u.uT, o.t); gl.uniform1f(p.u.uDrift, o.drift); gl.uniform2f(p.u.uBand, ...o.band); const hs = new Float32Array(16); (o.holes || []).slice(0, 4).forEach((k, i) => hs.set([k.x, k.y, k.r, 0], i * 4)); gl.uniform4fv(p.u.uHole, hs); gl.uniform3fv(p.u.uShade, o.shade); quad(p, 0, 0, W, H);
    },
    water(line, h, t, tint) {
      flush(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, scene.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, back.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); bind(scene);
      const p = P.water; gl.useProgram(p.p); slot(p, 0, 'uScene', back.t); gl.uniform1f(p.u.uLine, line); gl.uniform1f(p.u.uT, t); gl.uniform3f(p.u.uTint, ...tint); quad(p, 0, line, W, h);
    },
    // a sprite from an atlas by name, its pivot at x, y; add tints it, lift brightens it
    sprite(at, name, x, y, o = {}) {
      const f = S[at].frames[name]; if (!f) throw new Error('no sprite ' + name); const c = o.add || [0, 0, 0], fl = o.flip ? 1 : 0;
      put('spr', at, [Math.round(x) - (fl ? f[2] - f[4] : f[4]), Math.round(y) - f[5], f[2], f[3], f[0], f[1], fl, 0, c[0], c[1], c[2], o.lift || 0]);
    },
    // part of a sprite, for tiles: u, w along it
    piece(at, name, x, y, u, w, o = {}) { const f = S[at].frames[name]; put('spr', at, [Math.round(x), Math.round(y) - f[5], w, f[3], f[0] + u, f[1], 0, 0, 0, 0, 0, o.lift || 0]); },
    rect(x, y, w, h, c, a = 1) { put('flat', null, [Math.round(x), Math.round(y), Math.round(w), Math.round(h), 0, 0, 0, 0, c[0], c[1], c[2], a]); },
    disc(x, y, r, c, a = 1) { put('flat', null, [x - r, y - r, r * 2, r * 2, 0, 0, 1, 0, c[0], c[1], c[2], a]); },
    addRect(x, y, w, h, c, a = 1) { put('add', null, [Math.round(x), Math.round(y), w, h, 0, 0, 0, 0, c[0], c[1], c[2], a]); },
    glow(x, y, r, c, a = 1) { put('add', null, [x - r, y - r, r * 2, r * 2, 0, 0, 2, 0, c[0], c[1], c[2], a]); },
    ring(x, y, r, c, a = 1) { put('add', null, [x - r, y - r, r * 2, r * 2, 0, 0, 3, 0, c[0], c[1], c[2], a]); },
    end(hud, o = {}) {
      flush(); gl.bindVertexArray(qa);
      const full = (p, tg) => { bind(tg); gl.useProgram(p.p); }, draw = (p) => { gl.uniform2f(p.u.uRes, 1, 1); gl.uniform4f(p.u.uDst, 0, 0, 1, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      full(P.copy, b0); slot(P.copy, 0, 'uTex', scene.t); gl.uniform1f(P.copy.u.uMode, 0); gl.uniform2f(P.copy.u.uStep, 0, 0); draw(P.copy);
      for (let i = 0; i < 2; i++) { full(P.copy, b1); slot(P.copy, 0, 'uTex', b0.t); gl.uniform1f(P.copy.u.uMode, 1); gl.uniform2f(P.copy.u.uStep, (1 + i) / b0.w, 0); draw(P.copy); full(P.copy, b0); slot(P.copy, 0, 'uTex', b1.t); gl.uniform2f(P.copy.u.uStep, 0, (1 + i) / b0.h); draw(P.copy); }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, hudT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, hud);
      const m = P.mix; full(m, out); slot(m, 0, 'uTex', scene.t); slot(m, 1, 'uBloom', b0.t); slot(m, 2, 'uHud', hudT); gl.uniform1f(m.u.uAmt, o.bloom ?? 0.55); gl.uniform1f(m.u.uFade, o.fade || 0); gl.uniform2f(m.u.uShake, ...(o.shake || [0, 0])); gl.uniform3f(m.u.uFlash, ...(o.flash || [0, 0, 0])); gl.uniform2f(m.u.uRes, W, H);
      gl.uniform4f(m.u.uDst, 0, 0, W, H); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      full(P.up, null); slot(P.up, 0, 'uTex', out.t); gl.uniform2f(P.up.u.uOut, canvas.width, canvas.height); gl.uniform2f(P.up.u.uRes, W, H); gl.uniform4f(P.up.u.uDst, 0, 0, W, H); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() { const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); },
  };
  return g;
}

// every picture the game needs, and the two sheets' tables
export async function loadArt(base) {
  const pics = ['ramps', 'cast', 'sets', 'ufo', ...['hill', 'river', 'view', 'far', 'mid'].flatMap((n) => [n + '_dark', n + '_lit', n + '_map'])], img = {};
  const one = (n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no picture ' + n)); i.src = `${base}${n}.png`; });
  await Promise.all([...pics.map(async (n) => { img[n] = await one(n); }), (async () => { const [c, s, u] = await Promise.all(['cast', 'sets', 'ufo'].map((n) => fetch(`${base}${n}.json`).then((r) => r.json()))); img.meta = { cast: c, sets: s, ufo: u }; })()]);
  const meta = img.meta; delete img.meta; Object.defineProperty(img, 'meta', { value: meta, enumerable: false });
  return img;
}
