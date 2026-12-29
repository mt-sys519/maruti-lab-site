// ナイトのジュークボックス。最初の画面で、いまの曲のレコードが回る。形は自作の立体(作り直し/ジュークボックス/juke.py)。
// 光を1つずつ別に焼いた絵(金物や木への映り込みも入っている)を、曲の色と拍に合わせて混ぜる。回る盤、曲名、管の泡だけは、その場で描く。
// 絵は1枚の板なので、描くのは1回で済む。カメラは、焼いた時と同じ場所から見る(向きと画角は変えてよい)
import { tubes } from './neon.js';
const CAM = [-1.7490, 1.22, 3.9283], AIM = [0, .77, .05], TAN = Math.tan(13.25 * Math.PI / 180), ASP = 1 / 1.2, SCALE = [[2.1357, 2.327, 2.041], [2.8608, 1.418, 1], [6.608, 5.9972, 5.1753], [3.3624, 3.2681, 4.317], [0.5, 0.5, 0.5]];
// 盤の真ん中の紙の色(2色)。並びは music.js の SONGS と同じ
const LABEL = [[[.80, .03, .30], [.04, .16, .72]], [[.85, .30, .05], [.38, .02, .10]], [[.05, .60, .18], [.012, .05, .025]], [[.40, .04, .85], [.02, .62, .70]], [[.04, .40, .88], [.98, .34, .52]], [[.80, .88, .96], [.06, .10, .17]]];
export function makeJuke(T3, { NEON, TM, NX, NY, HU, S }, names, base) {
  const V = a => new T3.Vector3(...a), c0 = V(CAM), f = V(AIM).sub(c0), D = f.length(); f.normalize(); const r = f.clone().cross(V([0, 1, 0])).normalize(), u = r.clone().cross(f), hh = D * TAN, hw = hh * ASP, g = new T3.Group(), tex = {};
  const U = { nx: NX, ny: NY, hu: HU, C0: { value: c0 }, R: { value: r }, Q: { value: u }, F: { value: f }, t0: { value: null }, t1: { value: null }, t2: { value: null }, t3: { value: null }, t4: { value: null }, txt: { value: null }, ta: { value: 6 }, ti: { value: 1 }, tm: { value: 0 }, bt: { value: 0 }, rot: { value: 0 }, dn: { value: 0 }, lit: { value: 1 }, la: { value: V([0, 0, 0]) }, lb: { value: V([0, 0, 0]) } };
  const p = [], uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (const [a, b] of uv) p.push(...V(AIM).addScaledVector(r, (a * 2 - 1) * hw).addScaledVector(u, (b * 2 - 1) * hh).toArray());
  const G = new T3.BufferGeometry(); G.setAttribute('position', new T3.BufferAttribute(new Float32Array(p), 3)); G.setAttribute('uv', new T3.BufferAttribute(new Float32Array(uv.flat()), 2)); G.setIndex(new T3.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1));
  const K = i => `vec3(${SCALE[i].map(v => v.toFixed(4)).join(',')})`;
  const m = new T3.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, side: T3.DoubleSide, uniforms: U, vertexShader: 'varying vec3 p;varying vec2 v;void main(){p=position;v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `${NEON}
uniform vec3 C0,R,Q,F,la,lb;uniform sampler2D t0,t1,t2,t3,t4,txt;uniform float ta,ti,tm,bt,rot,dn,lit;varying vec3 p;varying vec2 v;
vec3 sq(sampler2D t,vec2 q,vec3 k){vec3 c=texture2D(t,q).rgb;return c*c*k;}
vec2 onz(vec3 d,float z){return(C0+d*((z-C0.z)/d.z)).xy;}   // 目からの線が、前から z の所にある縦の板に当たる場所
float aa(float d){float w=fwidth(d)*.8+1e-6;return smoothstep(w,-w,d);}vec3 pu(float t){vec3 c=pal(t);return max(vec3(0.),mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.45));}   // 色の変わり目が濁らないように、鮮やかさを足す
float h1(float x){return fract(sin(x*91.7+3.1)*43758.5);}
void main(){vec3 d=p-C0,A=sq(t0,v,${K(0)}),X=texture2D(t1,v).rgb;float al=min(1.,X.b*2.),see=clamp(X.b*2.-1.,0.,1.);vec2 bd=X.rg*X.rg*${K(1)}.xy;
 vec3 a1=pu(ny.x),a2=pu(ny.x+.12),a3=pu(ny.x+.24),cb=pu(ny.x+.55),cd=pu(ny.x+.80);float fr=fract(bt),hit=exp(-fr*2.6),k=.80+.45*nx.x,up=.22+.78*lit;
 // 外の管: 拍ごとに、光が下から上へ登る
 vec3 w=vec3(k)+.55*vec3(exp(-fr*fr*30.),exp(-(fr-.22)*(fr-.22)*30.),exp(-(fr-.46)*(fr-.46)*30.));vec3 cA=a1*w.x*up,cB=a2*w.y*up,cC=a3*w.z*up,cb1=cb*(.85+.30*nx.x)*up,cd1=cd*(.45+1.1*hit)*up,cw=vec3(1.)*(.30+.70*lit),ce=mix(vec3(.16),vec3(.34),lit);
 vec3 c=A.x*cA+A.y*cB+A.z*cC+bd.x*cb1+bd.y*cd1+sq(t2,v,${K(2)})*cw+sq(t3,v,${K(3)})*ce;
 // 内の管の泡
 {vec2 q=onz(d,.239);float up=q.y-1.08,a=up>0.?length(vec2(q.x,up)):abs(q.x),e=a-.352,s=up>0.?1.08+.352*(1.5708-abs(atan(q.x,up))):q.y,sd=q.x<0.?0.:37.;if(abs(e)<.0155&&q.y>.66){float o=0.;for(int i=0;i<3;i++){float fi=float(i),y=s*(16.+fi*7.)-tm*(1.1+.5*fi)+sd,n=floor(y),x=(h1(n+fi*51.)-.5)*.018,rr=.0016+.0022*h1(n*1.7+fi);vec2 z=vec2(e-x,(fract(y)-.5)/(16.+fi*7.));float l=length(z);o+=aa(l-rr)*(.35+.65*smoothstep(rr,0.,length(z-vec2(-.3,.3)*rr)))*step(.3,h1(n*3.1+fi*7.));}c+=o*(cb*1.1+.35*lit)*al;}}
 // 盤: 入れ替わる時は下の列へ沈み、次の盤が上がってくる
 if(see>0.){vec2 h=onz(d,.1282)-vec2(0.,1.112),q=h+vec2(0.,dn);float l=length(q),in0=aa(l-.172)*see;if(in0>0.){vec3 P=vec3(q.x,q.y+1.112,.1282)-C0;float z=dot(P,F);vec2 b=vec2(dot(P,R)/(z*${(TAN * ASP).toFixed(6)}),dot(P,Q)/(z*${TAN.toFixed(6)}))*.5+.5;vec3 T=sq(t4,b,${K(4)});vec3 o=T.x*(cA+cB+cC)*.45+T.y*cb1+T.z*cw;
   float t=atan(q.y,q.x)-rot,wob=.5+.5*sin(t*2.+l*70.);o*=.86+.28*wob;   // 溝のわずかなうねりで、回っているのが分かる
   vec2 n=vec2(cos(t),sin(t))*l;vec3 L=mix(la,lb,aa(-(n.y+.007*sin(n.x*70.))));vec3 iv=vec3(.80,.74,.62);L=mix(L,iv,aa(abs(n.y-.034)-.0026)*aa(abs(n.x)-.030));L=mix(L,iv*.85,max(aa(abs(n.y-.0415)-.0013)*aa(abs(n.x)-.018),aa(abs(l-.0515)-.0009)));L=mix(L,iv,aa(abs(n.y+.036)-.0017)*aa(abs(n.x)-.024));L=mix(L,iv*.75,aa(l-.0245));
   o=mix(o,L*(cw*.62+(cA+cC)*.05),aa(l-.0565));c=mix(c,o,in0);}}
 // 曲名
 {vec2 q=onz(d,.234)-vec2(0.,.783);float th=min(.044,.50/ta);vec2 s=vec2(q.x/(ta*th),q.y/th)+.5;if(abs(q.x)<.284&&abs(q.y)<.023&&s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.){vec4 o=texture2D(txt,s);c+=(mix(a2,vec3(1.),.62)*o.r*2.2+a2*o.g*1.1)*ti*al*(.75+.35*nx.x);}}
 gl_FragColor=vec4(c,al);${TM}}` });
  const o = new T3.Mesh(G, m); o.frustumCulled = false; o.renderOrder = 9; g.add(o); g.visible = false; S.add(g);
  const T = new T3.TextureLoader(); let left = 5; for (let i = 0; i < 5; i++) U['t' + i].value = T.load(new URL(`tex/juke${i}.jpg`, base).href, () => { left--; });
  const name = s => tex[s] ??= (() => { const c = tubes(s), t = new T3.CanvasTexture(c); t.anisotropy = 4; return [t, c.width / c.height]; })(); let show = 0, was = -1;
  return { group: g, get ready() { return !left; }, at(x, z, yaw) { g.position.set(x, 0, z); g.rotation.y = yaw; g.updateMatrixWorld(true); },
    // 見る場所と、見る先
    view() { return [g.localToWorld(V(CAM)).toArray(), g.localToWorld(V(AIM)).toArray()]; },
    // o: { dt, look いまの曲, next 入れ替わる先, sw 入れ替えの進み 0〜1, beat 拍の番号(小数), lit }
    draw(o) { const i = o.sw > .5 ? o.next : o.look, [a, b] = LABEL[i % LABEL.length], e = x => x * x * (3 - 2 * x); const [t, w] = name(names[i]); U.ti.value = 1; U.txt.value = t; U.ta.value = w; U.la.value.set(...a); U.lb.value.set(...b);
      U.dn.value = .46 * e(1 - Math.abs(o.sw * 2 - 1)); U.tm.value = (U.tm.value + o.dt) % 2000; U.bt.value = ((o.beat % 4096) + 4096) % 4096; U.rot.value = (U.rot.value - o.dt * 3.49 * (o.sw > 0 && o.sw < 1 ? .25 : 1)) % 6.28318530718; U.lit.value = o.lit; } };
}
;(globalThis.__bf ??= {})['juke.js'] = 'c7aa07ffec';
