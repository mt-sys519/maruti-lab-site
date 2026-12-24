// 投球者。動きは、体の重さ、床からの力、関節の力から解いた自作のもの(人の映像や計測データは使っていない)。
// 骨は毎秒60コマの姿を曲線でつなぎ、服の揺れは少数の型の足し合わせを毎コマ計算して重ねる。
// 時刻 u は秒で、0 が球を放す瞬間。進む向きが −z。
const raw = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
export function unpack(d) {
  const n = d.n, p = raw(d.p, Uint16Array), V = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) V[i] = d.lo[i % 3] + (d.hi[i % 3] - d.lo[i % 3]) * p[i] / 65535;
  const mq = raw(d.mean, Uint16Array), mean = new Float32Array(mq.length); for (let i = 0; i < mq.length; i++) mean[i] = d.mr[0] + (d.mr[1] - d.mr[0]) * mq[i] / 65535;
  const ry = new Float32Array(n); for (let i = 0; i < n; i++) ry[i] = V[i * 3 + 1] / d.hi[1];
  return { n, f: d.f, k: d.k, nb: d.nb, t0: d.t0, hz: d.hz, t1: d.t0 + (d.f - 1) / d.hz, V, ry, nl: raw(d.nl, Int8Array), bi: raw(d.bi, Uint8Array), bw: raw(d.bw, Uint8Array), m: raw(d.m, Uint8Array), tx: raw(d.tx, Int16Array), ws: raw(d.ws, Int8Array), ix: raw(d.ix, Uint16Array), hd: raw(d.hd, Float32Array), q: raw(d.q, Int16Array), pp: raw(d.pp, Float32Array), d0: d.dy[0], dn: d.dy[1], mean, B: raw(d.B, Int8Array), C: raw(d.C, Float32Array), J: raw(d.J, Float32Array), ball: raw(d.ball, Float32Array), hand: raw(d.hand, Int16Array) };
}
// 4コマを通る曲線の重み。区切りで速さが途切れない
export function weights(D, u, o) { const x = Math.max(0, Math.min(D.f - 1, (u - D.t0) * D.hz)), i = Math.min(D.f - 2, x | 0), t = x - i, t2 = t * t, t3 = t2 * t; o.i = [Math.max(0, i - 1), i, i + 1, Math.min(D.f - 1, i + 2)]; o.w = [-.5 * t3 + t2 - .5 * t, 1.5 * t3 - 2.5 * t2 + 1, -1.5 * t3 + 2 * t2 + .5 * t, .5 * t3 - .5 * t2]; return o; }
// 二つの時刻の姿を混ぜる(W.b に二つ目、W.k に割合)
const mix4 = (A, W, w, o) => { const i = W.i, a = W.w; return A[i[0] * w + o] * a[0] + A[i[1] * w + o] * a[1] + A[i[2] * w + o] * a[2] + A[i[3] * w + o] * a[3]; };
// 骨の行列(3行×4列)。素の姿の点を、その時刻の姿へ移す
const mix = (A, W, w, o) => W.k > 0 ? mix4(A, W, w, o) * (1 - W.k) + mix4(A, W.b, w, o) * W.k : mix4(A, W, w, o);
const qmix = (A, W, w, o, out) => { for (let c = 0; c < 4; c++) out[c] = mix4(A, W, w, o + c); if (W.k > 0) { let d = 0, l = Math.hypot(out[0], out[1], out[2], out[3]), m = 0; for (let c = 0; c < 4; c++) { qb[c] = mix4(A, W.b, w, o + c); m += qb[c] ** 2; } m = Math.sqrt(m); for (let c = 0; c < 4; c++) d += out[c] * qb[c]; const s = d < 0 ? -1 : 1; for (let c = 0; c < 4; c++) out[c] = out[c] / l * (1 - W.k) + s * qb[c] / m * W.k; } return out; }, qa = [0, 0, 0, 0], qb = [0, 0, 0, 0];
export function bones(D, W, M) { for (let b = 0; b < D.nb; b++) { const o = b * 4; let [x, y, z, w] = qmix(D.q, W, D.nb * 4, o, qa); const l = 1 / Math.hypot(x, y, z, w); x *= l; y *= l; z *= l; w *= l; const j = b * 12, h = b * 3;
  M[j] = 1 - 2 * (y * y + z * z); M[j + 1] = 2 * (x * y - w * z); M[j + 2] = 2 * (x * z + w * y); M[j + 4] = 2 * (x * y + w * z); M[j + 5] = 1 - 2 * (x * x + z * z); M[j + 6] = 2 * (y * z - w * x); M[j + 8] = 2 * (x * z - w * y); M[j + 9] = 2 * (y * z + w * x); M[j + 10] = 1 - 2 * (x * x + y * y);
  for (let c = 0; c < 3; c++) M[j + c * 4 + 3] = mix(D.pp, W, D.nb * 3, h + c) - (M[j + c * 4] * D.hd[h] + M[j + c * 4 + 1] * D.hd[h + 1] + M[j + c * 4 + 2] * D.hd[h + 2]); } return M; }
export function cloth(D, W, out) { // 4つの型ずつまとめて足す(同じ配列を何度も読み書きしない)
  const m = D.dn * 3, B = D.B, M0 = D.mean; for (let c = 0; c < D.k; c += 4) { const a = mix(D.C, W, D.k, c), b = c + 1 < D.k ? mix(D.C, W, D.k, c + 1) : 0, e = c + 2 < D.k ? mix(D.C, W, D.k, c + 2) : 0, f = c + 3 < D.k ? mix(D.C, W, D.k, c + 3) : 0, o = c * m, o1 = o + m, o2 = o1 + m, o3 = o2 + m;
    if (c === 0) for (let i = 0; i < m; i++) out[i] = M0[i] + a * B[o + i] + b * B[o1 + i] + e * B[o2 + i] + f * B[o3 + i]; else for (let i = 0; i < m; i++) out[i] += a * B[o + i] + b * B[o1 + i] + e * B[o2 + i] + f * B[o3 + i]; } return out; }

// ── 描き方 ──
// 人物だけを、画面と同じ細かさの3枚の材料(色と部品 / 向きと奥行き / 灯りの当たり方)に描き、
// 次に材料を見ながら、版画の線と三段の明暗(通常)か、月夜の影(ナイト)に仕上げて場内へ重ねる。
export const LK = `uniform vec3 kP,kD,rP,rD;uniform vec4 kC,rC;uniform mat4 kM;uniform highp sampler2D kT;
float cone(vec3 P,vec3 D,vec3 w,vec4 c){vec3 q=w-P;float a=dot(normalize(q),D);return smoothstep(c.x,c.y,a);}
float kShadow(vec3 w,vec3 n,float soft){vec4 q=kM*vec4(w+n*.012,1.);vec3 s=q.xyz/q.w;if(q.w<=0.||s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;float a=0.;vec2 px=soft/vec2(textureSize(kT,0));float z=s.z-.0009;
 for(int i=0;i<9;i++){vec2 o=vec2(float(i%3)-1.,float(i/3)-1.);a+=step(z,texture(kT,s.xy+o*px).r);}return a/9.;}`;
export function makeFigure(T3, data, LU) {
  const D = unpack(data), F = data.fig === 'f' ? 1 : 0, NB = D.nb, g = new T3.BufferGeometry(), W = {}, M = new Float32Array(NB * 12), dl = new Float32Array(D.n * 3), view = dl.subarray(D.d0 * 3, (D.d0 + D.dn) * 3);
  const at = (n, a, k, norm) => { const b = new T3.BufferAttribute(a, k, !!norm); g.setAttribute(n, b); return b; }; at('position', D.V, 3); at('nl', D.nl, 3, true); at('bi', D.bi, 4); at('bw', D.bw, 4, true); at('mt', D.m, 1); at('ws', D.ws, 1); at('ry', D.ry, 1); at('tx', D.tx, 3, true); const dA = at('dl', dl, 3); dA.setUsage(T3.DynamicDrawUsage); g.setIndex(new T3.BufferAttribute(D.ix, 1));
  if (dA.addUpdateRange) dA.addUpdateRange(D.d0 * 3, D.dn * 3);
  const U = { bone: { value: M }, mir: { value: 1 }, off: { value: new T3.Vector3() }, breath: { value: 0 }, map: { value: null }, night: { value: 0 }, bL: { value: new T3.Vector4(0, -9, 0, 0) }, ...LU };
  const VS = `uniform vec4 bone[${NB * 3}];uniform float breath,mir;uniform vec3 off;attribute vec3 nl,dl,tx;attribute vec4 bi,bw;attribute float mt,ry,ws;
vec3 skin(out vec3 n){ivec4 b=ivec4(bi+.5)*3;vec4 r0=bone[b.x]*bw.x+bone[b.y]*bw.y+bone[b.z]*bw.z+bone[b.w]*bw.w,r1=bone[b.x+1]*bw.x+bone[b.y+1]*bw.y+bone[b.z+1]*bw.z+bone[b.w+1]*bw.w,r2=bone[b.x+2]*bw.x+bone[b.y+2]*bw.y+bone[b.z+2]*bw.z+bone[b.w+2]*bw.w;
vec4 q=vec4(position,1.);vec3 p=vec3(dot(r0,q),dot(r1,q),dot(r2,q))+vec3(dot(bone[b.x].xyz,dl),dot(bone[b.x+1].xyz,dl),dot(bone[b.x+2].xyz,dl));n=vec3(dot(r0.xyz,nl),dot(r1.xyz,nl),dot(r2.xyz,nl));p.y+=breath*smoothstep(.85,1.35,p.y);p.x*=mir;n.x*=mir;return p+off;}
// シャツはズボンより外、肌は服より内。奥行きだけを少しずらして、下のものが突き抜けて見えないようにする
float bias(){return mt>2.5&&mt<3.5&&ws>-126.5?.045*smoothstep(.42,.52,ry):mt<.5||ws<-126.5?.04*(1.-smoothstep(-122.,-96.,ws)):mt>3.5&&mt<4.5?.034*smoothstep(.028,.05,ry):0.;}`;
  const vsG = VS + `out vec3 vN,vW,vX;out float vS,vD,vY;flat out float vM;void main(){vec3 n,p=skin(n);vY=position.y;vN=n;vW=p;vX=tx;vS=ws;vM=mt;vec4 v=viewMatrix*vec4(p,1.);vD=-v.z;gl_Position=projectionMatrix*v;vec4 w2=projectionMatrix*vec4(v.xy,v.z-bias(),1.);gl_Position.z=w2.z/w2.w*gl_Position.w;}`;
  // 部品の色。0肌 1髪 2シャツ 3ズボン 4靴 5手首の支え 6えり 7三つ編み
  const PAL = `const vec3 cInk=vec3(.0068,.0048,.0062),cAi=vec3(.0091,.0258,.0889),cAi2=vec3(.0508,.1620,.3185),cShu=vec3(.6038,.0382,.0144),cCre=vec3(.8796,.7758,.5711),cHada=vec3(.8587,.5149,.3021),cKami=vec3(.0595,.0212,.0144);`;
  const ALB = PAL + `uniform float mir;vec3 albedo(int m,vec3 X,sampler2D map,out vec3 k){k=vec3(0.);const bool f=${F ? 'true' : 'false'};if(m==2){vec2 u=vec2((X.x*.65+.62)/1.24*.5+(X.z<0.?0.:.5),(X.y*.45+1.2-.80)/.80);k=texture(map,u).rgb;k.gb*=smoothstep(.05,.22,abs(X.z));if(gl_FrontFacing!=(mir>0.))k*=.0;}
 if(m==0)return cHada;if(m==1||m==7)return cKami;if(m==3)return f?cAi2:cAi;if(m==4)return cCre;if(m==5)return cInk;if(m==6)return f?cAi:cCre;vec3 a=f?cCre:cShu;a=mix(a,f?cAi:cCre,k.r);return mix(a,f?cShu:cCre,k.g);}`;
  const gm = new T3.ShaderMaterial({ glslVersion: T3.GLSL3, uniforms: U, vertexShader: vsG, side: T3.DoubleSide, blending: T3.NoBlending, fragmentShader: `precision highp float;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;in vec3 vN,vW,vX;in float vS,vD,vY;flat in float vM;uniform sampler2D map;uniform float night;uniform vec4 bL;${LK}${ALB}
void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;int m=int(vM+.5);if(m==0&&vS>0.)m=5;vec3 k,a=albedo(m,vX,map,k);float hd=m==0&&vX.x>.5?1.:0.;if(m==4)k.b=smoothstep(.018,.021,vY)*(1.-smoothstep(.030,.033,vY));
vec3 L=normalize(kP-vW),R=normalize(rP-vW);float nk=max(dot(N,L),0.),sh=nk>0.?kShadow(vW,N,1.6):0.;float key=nk*sh*cone(kP,kD,vW,kC),fil=.5+.5*N.y,rim=max(dot(N,R),0.)*cone(rP,rD,vW,rC);
vec3 vn=(viewMatrix*vec4(N,0.)).xyz;float d=clamp((vD-.5)/24.,0.,1.)*255.;float cr=m==3?exp(-pow((vX.x-.5)/.030,2.)):0.;
vec3 bv=bL.xyz-vW;float bd=length(bv),bg=bL.w*(.25+.75*max(dot(N,bv)/max(bd,.02),0.))*min(1.6,.030/(bd*bd+.006));o0=night>.5?vec4(k.r,clamp(sqrt(bg*.5),0.,1.),0.,float(m+1)/15.):vec4(sqrt(a),float(m+1)/15.);o1=vec4(vn.xy*.5+.5,floor(d)/255.,fract(d));o2=vec4(clamp(key*.7,0.,1.),fil,clamp(rim*.7,0.,1.),(floor(max(k.b,cr)*7.+.5)+8.*floor(k.g*3.+.5)+32.*step(.5,hd)+64.*3.)/255.);}` });
  const mesh = new T3.Mesh(g, gm); mesh.frustumCulled = false; const gS = new T3.Scene(); gS.add(mesh);
  // 灯りから見た奥行き(影)
  const sm = new T3.ShaderMaterial({ uniforms: U, vertexShader: VS + `void main(){vec3 n,p=skin(n);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', side: T3.DoubleSide, colorWrite: false }), shMesh = new T3.Mesh(g, sm); shMesh.frustumCulled = false; const sS = new T3.Scene(); sS.add(shMesh);
  // 床の映り込み用: 線なしの簡単な塗り
  const fm = new T3.ShaderMaterial({ glslVersion: T3.GLSL3, uniforms: U, vertexShader: vsG, side: T3.DoubleSide, fragmentShader: `precision highp float;out vec4 o;in vec3 vN,vW,vX;in float vS,vD,vY;flat in float vM;uniform sampler2D map;uniform float night;${ALB}void main(){int m=int(vM+.5);if(m==0&&vS>0.)m=5;vec3 k,a=albedo(m,vX,map,k);a*=night>.5?vec3(.035,.055,.14):vec3(.42,.38,.33);o=vec4(a,1.);}` }), refl = new T3.Mesh(g, fm); refl.frustumCulled = false; refl.visible = false;
  // ── 仕上げ: 画面のうち人物のいる四角だけ ──
  const qg = new T3.BufferGeometry(); qg.setAttribute('position', new T3.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); qg.setIndex([0, 1, 2, 0, 2, 3]);
  const CU = { g0: { value: null }, g1: { value: null }, g2: { value: null }, box: { value: new T3.Vector4(-1, -1, 1, 1) }, px: { value: 1 }, pj: { value: new T3.Vector4() }, night: U.night, expo: { value: 1 }, amb: { value: new T3.Vector4(.5, .5, .5, 1) }, tint: { value: new T3.Vector3(1, 1, 1) }, al: { value: 1 }, gh: { value: 0 }, asp: { value: 1 }, hb: { value: new T3.Vector4(0, -9, .01, 0) }, hp: { value: new T3.Vector4(0, -9, .01, .01) }, glow: { value: new T3.Vector3() }, neon: { value: new T3.Vector3(.35, .95, 1) } };
  const FIN = `precision highp float;precision highp int;out vec4 o;uniform sampler2D g0,g1,g2;uniform float px,night,expo,al,gh,asp;uniform vec4 hb,hp;uniform vec4 pj,amb;uniform vec3 tint,glow,neon;in vec2 vU;uniform vec4 box;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float dep(vec4 t){return (t.b*255.+t.a)/255.*24.+.5;}vec3 nrm(vec4 t){vec2 q=t.rg*2.-1.;return vec3(q,sqrt(max(0.,1.-dot(q,q))));}int idf(vec4 t){return int(t.a*15.+.5);}
bool same(int a,int b){return a==b||(a==1&&b==6)||(a==6&&b==1)||(a==2&&b==8)||(a==8&&b==2);}
const vec2 R[12]=vec2[12](vec2(1,0),vec2(.866,.5),vec2(.5,.866),vec2(0,1),vec2(-.5,.866),vec2(-.866,.5),vec2(-1,0),vec2(-.866,-.5),vec2(-.5,-.866),vec2(0,-1),vec2(.5,-.866),vec2(.866,-.5));
vec3 aces(vec3 x){x*=.6;return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 ts=1./vec2(textureSize(g0,0)),u=vU;vec4 a0=texture(g0,u),a1=texture(g1,u),a2=texture(g2,u);int id=idf(a0);bool ins=id>0;float d=dep(a1);
 // 近くの人物の奥行きと部品(輪郭の外側の線のため)
 float dn=ins?d:99.;vec2 s0=vec2(0.);float hand=0.;
 vec2 fp=u/ts/px;float vw=ns(fp/58.+3.),vb=ns(fp/22.+9.);
 if(!ins){for(int i=0;i<12;i+=gh>.5?2:1){vec2 q=u+R[i]*ts*px*2.2;vec4 t=texture(g0,q);if(t.a>.02)dn=min(dn,dep(texture(g1,q)));}if(dn>90.)discard;}
 float dz=pow(clamp(5.2/max(dn,1.6),.42,2.1),.8);
 // 指など細い所は線も細く: 広い輪で人物の外が多いほど細くする
 int st=gh>.5?2:1;float out2=gh>.5?1.5:0.;if(gh<.5)for(int i=0;i<12;i+=2){vec4 t=texture(g0,u+R[i]*ts*px*7.*dz);out2+=t.a<.02?1.:0.;}float thin=ins||true?mix(1.,.42,smoothstep(3.2,5.4,out2)*(id==1||!ins?1.:.0)):1.;
 vec4 m2=a2;float Lk=m2.r/.7,fil=m2.g,rm=m2.b/.7;float L=ins?amb.x*fil+amb.y*Lk+amb.z+amb.w*rm:0.;float shd=1.-smoothstep(.3,.9,L);
 float w1=px*thin*dz*(night>.5?.55+.55*vw:.85+.80*vw+.55*shd),w2=px*thin*dz*(night>.5?.45+.8*vw:.60+.62*vw+.30*shd),w3=px*thin*dz*(.36+.5*vw);w1=max(w1,.75);w2=max(w2,.7);w3=max(w3,.6);
 float sil=0.,inn=0.,cre=0.;vec3 n=ins?nrm(a1):vec3(0,0,1);bool hd=ins&&mod(floor(a2.a*255./32.),2.)>.5;float pz=pj.x*d;vec2 gr=n.xy/max(n.z,.12)*pz;
 for(int i=0;i<12;i+=st){vec2 r1=R[i]*w1,r2=R[i]*w2,r3=R[i]*w3;int i1=idf(texture(g0,u+r1*ts));if((i1>0)!=ins)sil+=1.;
  if(ins){vec4 t0=texture(g0,u+r2*ts);int i2=idf(t0);if(i2>0){float d2=dep(texture(g1,u+r2*ts));float e=abs(d2-d-clamp(dot(gr,r2),-.05,.05));if(!same(i2,id)||e>.034+.006*d)inn+=1.;}
   if(!hd&&id!=2&&id!=8){vec4 t1=texture(g1,u+r3*ts);if(idf(texture(g0,u+r3*ts))==id&&dot(nrm(t1),n)<.60)cre+=1.;}}}
 sil*=float(st);inn*=float(st);cre*=float(st);float lS=smoothstep(.6,3.2,sil),lI=smoothstep(.6,3.6,inn)*(hd&&id==1?.0:1.),lC=smoothstep(1.,4.,cre);if(id==2||id==8)lI*=id==8?.8:.35;
 float fl=floor(a2.a*255.+.5);float pip=mod(fl,8.)/7.,em=mod(floor(fl/8.),4.)/3.;vec3 c=a0.rgb*a0.rgb;float A;vec3 q;
 if(night<.5){ // 版画: 三段の明暗と、太さの動く線。色と強さは場内の灯りに従う
  float w=(vb-.5)*.07,s1=smoothstep(.32,.385,L+w),s2=smoothstep(.93,1.01,L+w);vec3 t=mix(vec3(.36,.37,.47),vec3(1.),s1)*(1.+.20*s2)*(.82+.18*min(L,1.4));float nv=1.-n.z,rl=smoothstep(.40,.50,nv*rm*1.5);
  q=c*t*tint*(1.+.55*rl);if(id==2||id==8){float h=smoothstep(.80,.87,n.y*.8+n.z*.35);q*=1.+1.1*h*smoothstep(.4,.7,L);}vec3 ink=vec3(.0068,.0048,.0062)*tint*(.55+.45*min(L,1.));float pr=id==4?0.:pip;q=mix(q,ink,pr*.8);q*=1.+(ns(fp*.55)*.6+ns(fp*.16+5.)*.4-.5)*.13;
  float ln=max(max(lS,lI),lC*.9);q=ins?mix(q,ink,ln):ink*.8;A=ins?1.:lS;}
 else{ // 月夜の影: 青の濃淡と、月の側だけ光る縁
  vec3 b=id==1?vec3(.034,.078,.230):id==2||id==8?vec3(.004,.008,.030):id==3?vec3(.0115,.030,.112):id==4?vec3(.0050,.0120,.048):id==5?vec3(.0030,.0060,.022):id==6?vec3(.006,.015,.058):vec3(.022,.055,.185);
  if(id==3)b=mix(b,vec3(.0050,.0125,.054),a0.r);
  float t=.34+.40*smoothstep(.16,.32,L)+.52*smoothstep(.50,.74,L)+.42*smoothstep(.95,1.2,L);if(hd)t=.98;q=b*t;if(id==4)q+=pip*vec3(.004,.012,.045)*t;else q=mix(q,neon*(id==5?.85:.55),pip*.85);q=mix(q,neon*.36+vec3(.02),em);
  float nv=1.-n.z,rimf=pow(nv,3.2)*(.30+.95*min(1.,rm+.5*Lk))*(id==2||id==8?.35:1.)*(hd?.3:1.);q+=min(rimf,1.)*vec3(.24,.50,1.)*.60;q+=max(lI,lC*.6)*vec3(.10,.26,.72)*.26*(id==2||id==8?.0:1.);
  q+=glow*(2.*a0.g*a0.g)*(id==1?vec3(.55):id==3?vec3(.30):vec3(.20));q=ins?q:vec3(.10,.24,.60)*.5;A=ins?1.:lS*.55;}
 if(gh>.001){ // 投げている間: 塗りを抜いて線を残す。球のまわりと、ピンの前は空ける
  float fillA=night<.5?.10:.26,lineA=night<.5?.62:.40,l2=night<.5?max(max(lS,lI),lC*.7):max(lS,clamp(dot(q,vec3(1.2)),0.,1.)*.6);float g=mix(fillA,lineA,l2);vec2 sp=mix(box.xy,box.zw,vU);
  vec2 bd=(sp-hb.xy)*vec2(asp,1.)/hb.z,pd=(sp-hp.xy)*vec2(asp,1.)/hp.zw;g*=smoothstep(1.,1.5,length(bd));g*=mix(1.,smoothstep(.7,1.25,length(pd)),.92);A*=mix(1.,g,gh);}
 if(A<.004)discard;o=vec4(pow(aces(q*expo),vec3(1./2.2)),A*al);float zz=(ins?d:dn)-(ins?0.:.02);gl_FragDepth=clamp((pj.y+pj.z/zz)*.5+.5,0.,1.);}`;
  const cm = new T3.ShaderMaterial({ glslVersion: T3.GLSL3, uniforms: CU, transparent: true, toneMapped: false, vertexShader: `uniform vec4 box;out vec2 vU;void main(){vec2 p=mix(box.xy,box.zw,position.xy);vU=p*.5+.5;gl_Position=vec4(p,0.,1.);}`, fragmentShader: FIN });
  const quad = new T3.Mesh(qg, cm); quad.frustumCulled = false; quad.renderOrder = 8; const group = new T3.Group(); group.add(quad, refl);
  let rt = null; const v = new T3.Vector3();
  function target(w, h) { if (rt && rt.width === w && rt.height === h) return; rt?.dispose(); rt = new T3.WebGLRenderTarget(w, h, { count: 3, type: T3.UnsignedByteType, minFilter: T3.NearestFilter, magFilter: T3.NearestFilter, generateMipmaps: false, samples: 0 }); for (const t of rt.textures) t.colorSpace = T3.NoColorSpace; CU.g0.value = rt.textures[0]; CU.g1.value = rt.textures[1]; CU.g2.value = rt.textures[2]; }
  const J = Array.from({ length: 21 }, () => new T3.Vector3()), ball = new T3.Vector3(), hand = new T3.Quaternion(); let last = NaN, mr = 1; const turn = () => { if (mr < 0) hand.set(hand.x, -hand.y, -hand.z, hand.w); };
  // 材料を描く。人物の入る四角の中だけ
  function prepass(R, cam, w, h, pr) {
    target(w, h); let x0 = 1, y0 = 1, x1 = -1, y1 = -1, ok = false; cam.updateMatrixWorld(); for (const p of J) { v.copy(p).project(cam); if (v.z > 1) continue; ok = true; const E = cam.projectionMatrix.elements, m = .22 / Math.max(.4, p.distanceTo(cam.position)) * E[5], mx = m * E[0] / E[5]; x0 = Math.min(x0, v.x - mx); x1 = Math.max(x1, v.x + mx); y0 = Math.min(y0, v.y - m); y1 = Math.max(y1, v.y + m); }
    x0 = Math.max(-1, x0); y0 = Math.max(-1, y0); x1 = Math.min(1, x1); y1 = Math.min(1, y1); quad.visible = ok && x1 > x0 && y1 > y0; if (!quad.visible) return; CU.box.value.set(x0, y0, x1, y1); CU.px.value = pr; const e = cam.projectionMatrix.elements; CU.pj.value.set(2 / e[5] / h, -e[10], e[14], 0);
    const s = [Math.floor((x0 + 1) / 2 * w), Math.floor((y0 + 1) / 2 * h), Math.ceil((x1 - x0) / 2 * w) + 1, Math.ceil((y1 - y0) / 2 * h) + 1]; const a = R.getClearAlpha(); R.setClearAlpha(0); rt.scissorTest = false; R.setRenderTarget(rt); R.clear(); rt.scissorTest = true; rt.scissor.set(...s); R.setRenderTarget(rt); R.render(gS, cam); R.setRenderTarget(null); R.setClearAlpha(a); }
  function pose(u, x = 0, z = 0, breath = 0, u2 = 0, k = 0) { // k>0: 時刻 u の姿から、時刻 u2 の姿へ k だけ寄せる
    U.off.value.set(x, 0, z); U.breath.value = breath; if (u !== last || k > 0 || W.k > 0) { last = u; weights(D, u, W); W.k = k; if (k > 0) W.b = weights(D, u2, W.b || {}); bones(D, W, M); cloth(D, W, view); dA.needsUpdate = true; }
    for (let i = 0; i < 21; i++) J[i].set(mix(D.J, W, 63, i * 3) * mr + x, mix(D.J, W, 63, i * 3 + 1), mix(D.J, W, 63, i * 3 + 2) + z); ball.set(mix(D.ball, W, 3, 0) * mr + x, mix(D.ball, W, 3, 1), mix(D.ball, W, 3, 2) + z); hand.set(...qmix(D.hand, W, 4, 0, qa)).normalize(); turn(); return J; }
  // ── 腕だけを別の時刻で動かす(球を引いた量、指の振りに、腕がついて来る) ──
  // 肩の付け根は今の体の胸に付け、腕は、腕の時刻の向きのまま肩から下げる(振りの面が前後からずれない)。体と腕が同じ時刻なら、元の動きと同じになる
  const isArm = b => (b >= 34 && b <= 40) || b >= 47, W2 = {}, M2 = new Float32Array(NB * 12), CC = new Float32Array(12), sl = [], sw = [], sh0 = new T3.Vector3(), sh1 = new T3.Vector3();
  for (let i = D.d0; i < D.d0 + D.dn; i++) { let w = 0; for (let c = 0; c < 4; c++) if (isArm(D.bi[i * 4 + c])) w += D.bw[i * 4 + c]; if (w > 2) { sl.push(i - D.d0); sw.push(Math.min(1, w / 255)); } }
  function rigid(C, v) { const { x, y, z } = v; return v.set(C[0] * x + C[1] * y + C[2] * z + C[3], C[4] * x + C[5] * y + C[6] * z + C[7], C[8] * x + C[9] * y + C[10] * z + C[11]); }
  function act(u, A, x = 0, z = 0, breath = 0) { // u: 体の時刻。A: {u, u2, k} 腕の時刻 u の姿から u2 の姿へ k だけ寄せる
    U.off.value.set(x, 0, z); U.breath.value = breath; last = NaN; weights(D, u, W); W.k = 0; bones(D, W, M); cloth(D, W, view); for (let i = 0; i < 21; i++) J[i].set(mix(D.J, W, 63, i * 3), mix(D.J, W, 63, i * 3 + 1), mix(D.J, W, 63, i * 3 + 2));
    weights(D, A.u, W2); W2.k = A.k || 0; if (W2.k > 0) W2.b = weights(D, A.u2, W2.b || {}); bones(D, W2, M2); const a = 36, m = M2; // C = 今の胸 × 腕の時刻の胸の逆
    for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) CC[i * 4 + j] = M[a + i * 4] * m[a + j * 4] + M[a + i * 4 + 1] * m[a + j * 4 + 1] + M[a + i * 4 + 2] * m[a + j * 4 + 2]; } for (let i = 0; i < 3; i++) CC[i * 4 + 3] = M[a + i * 4 + 3] - CC[i * 4] * m[a + 3] - CC[i * 4 + 1] * m[a + 7] - CC[i * 4 + 2] * m[a + 11];
    const jm = (i, o) => o.set(mix(D.J, W2, 63, i * 3), mix(D.J, W2, 63, i * 3 + 1), mix(D.J, W2, 63, i * 3 + 2)); jm(10, sh0); rigid(CC, sh1.copy(sh0)).sub(sh0);
    for (let b = 34; b < NB; b++) if (isArm(b)) { const o = b * 12; if (b < 36) for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) M[o + i * 4 + j] = CC[i * 4] * m[o + j] + CC[i * 4 + 1] * m[o + 4 + j] + CC[i * 4 + 2] * m[o + 8 + j] + (j === 3 ? CC[i * 4 + 3] : 0); else { for (let j = 0; j < 12; j++) M[o + j] = m[o + j]; M[o + 3] += sh1.x; M[o + 7] += sh1.y; M[o + 11] += sh1.z; } }
    const cs = []; for (let c = 0; c < D.k; c++) cs.push(mix(D.C, W2, D.k, c)); const w3 = D.dn * 3; for (let n = 0; n < sl.length; n++) { const i = sl[n] * 3, k = sw[n]; for (let c = 0; c < 3; c++) { let v = D.mean[i + c]; for (let q = 0; q < D.k; q++) v += cs[q] * D.B[q * w3 + i + c]; view[i + c] += (v - view[i + c]) * k; } } dA.needsUpdate = true;
    rigid(CC, jm(9, J[9])); for (const i of [10, 11, 12]) jm(i, J[i]).add(sh1); ball.set(mix(D.ball, W2, 3, 0), mix(D.ball, W2, 3, 1), mix(D.ball, W2, 3, 2)).add(sh1); hand.set(...qmix(D.hand, W2, 4, 0, qa)).normalize(); turn(); for (const p of J) { p.x = p.x * mr + x; p.z += z; } ball.x = ball.x * mr + x; ball.z += z; return J; }
  // 腕の角度(度。真下が0、後ろが+)と時刻の対応。引く時は後ろへ上がる間、振る時は前へ下りる間を使う
  const angAt = u => { weights(D, u, W2); W2.k = 0; const g = (A, w, o) => mix4(A, W2, w, o); return Math.atan2(g(D.ball, 3, 2) - g(D.J, 63, 32), g(D.J, 63, 31) - g(D.ball, 3, 1)) * 180 / Math.PI; };
  let hang = -1.5, topU = -.5, angTop, leanTop; { let best = -99; for (let u = -1.4; u < -.2; u += 1 / 120) { const a = angAt(u); if (a > best) { best = a; topU = u; } } for (let u = topU; u > -1.6; u -= 1 / 120) if (angAt(u) <= 0) { hang = u; break; } }
  const tbl = (a, b) => { const T = []; for (let i = 0; i <= 160; i++) { const u = a + (b - a) * i / 160; T.push([angAt(u), u]); } return T; }, BK = tbl(hang, topU), FW = tbl(0, topU), look = (T, a) => { if (a <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (T[i][0] >= a) { const p = T[i - 1], q = T[i], d = q[0] - p[0]; return p[1] + (q[1] - p[1]) * (d > 1e-6 ? (a - p[0]) / d : 0); } return T[T.length - 1][1]; };
  const leanAt = u => { weights(D, u, W); W.k = 0; bones(D, W, M); last = NaN; return Math.atan2(-M[45], M[41]) * 180 / Math.PI; }, LN = Array.from({ length: 61 }, (_, i) => leanAt(-2.4 + i * .04)), lean = u => { const g = Math.max(0, Math.min(59.99, (u + 2.4) / .04)), i = g | 0; return LN[i] + (LN[i + 1] - LN[i]) * (g - i); }; // 上体の前傾。起きているほど、腕は後ろへ上がらない
  angTop = angAt(topU); leanTop = leanAt(topU);
  const arm = { top: angTop, topU, max: u => Math.max(35, angTop - (leanTop - lean(u))), lean, hang, rel: angAt(0), back: a => look(BK, a), fwd: a => look(FW, a), angAt };
  const at0 = u => { weights(D, u, W); return [mix(D.ball, W, 3, 0), mix(D.ball, W, 3, 1), mix(D.ball, W, 3, 2)]; }, rel = at0(0), relX = rel[0]; last = NaN;
  return { group, mesh, quad, refl, pose, act, arm, J, ball, hand, U, CU, D, rel, sS, prepass, get mir() { return mr; }, side(m) { U.mir.value = mr = m; rel[0] = relX * m; }, fig: F ? 'f' : 'm', t0: D.t0, t1: D.t1, mirror(v) { quad.visible = !v; refl.visible = v && CU.gh.value < .5; }, dispose() { g.dispose(); gm.dispose(); sm.dispose(); fm.dispose(); cm.dispose(); qg.dispose(); rt?.dispose(); } };
}
