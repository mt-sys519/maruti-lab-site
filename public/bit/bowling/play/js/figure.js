// 投球者。動きは、体の重さ、床からの力、関節の力から解いた自作のもの(人の映像や計測データは使っていない)。
// 骨は毎秒60コマの姿を曲線でつなぎ、服の揺れは少数の型の足し合わせを毎コマ計算して重ねる。
// 時刻 u は秒で、0 が球を放す瞬間。進む向きが −z。
const raw = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
export function unpack(d) {
  const n = d.n, p = raw(d.p, Uint16Array), V = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) V[i] = d.lo[i % 3] + (d.hi[i % 3] - d.lo[i % 3]) * p[i] / 65535;
  const mq = raw(d.mean, Uint16Array), mean = new Float32Array(mq.length); for (let i = 0; i < mq.length; i++) mean[i] = d.mr[0] + (d.mr[1] - d.mr[0]) * mq[i] / 65535;
  const ry = new Float32Array(n); for (let i = 0; i < n; i++) ry[i] = V[i * 3 + 1] / d.hi[1];
  return { n, f: d.f, k: d.k, nb: d.nb, t0: d.t0, hz: d.hz, t1: d.t0 + (d.f - 1) / d.hz, V, ry, nl: raw(d.nl, Int8Array), bi: raw(d.bi, Uint8Array), bw: raw(d.bw, Uint8Array), m: raw(d.m, Uint8Array), tx: raw(d.tx, Int16Array), ws: raw(d.ws, Int8Array), ix: raw(d.ix, Uint16Array), hd: raw(d.hd, Float32Array), q: raw(d.q, Int16Array), pp: raw(d.pp, Float32Array), d0: d.dy[0], dn: d.dy[1], mean, B: raw(d.B, Int8Array), C: raw(d.C, Float32Array), J: raw(d.J, Float32Array), ball: raw(d.ball, Float32Array), hand: raw(d.hand, Int16Array),
    sk: d.sk ? { at: d.sk.at, n: d.sk.n, k: d.sk.k, m: d.sk.m, src: raw(d.sk.src, Uint16Array), B: raw(d.sk.B, Int16Array), C: raw(d.sk.C, Float32Array), ix: raw(d.sk.ix, Uint16Array) } : null };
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

// スカート: 腰の骨から見た揺れを足し、ひだの一枚ずつの向きを毎コマ出す(折り目は点を分けてあるので角が立つ)
export function skirt(D, W, dl, nl) {
  const K = D.sk, m = K.m * 3, B = K.B, q = K.buf ??= new Float32Array(m), P = K.pos ??= new Float32Array(K.n * 3), N = K.nrm ??= new Float32Array(K.n * 3), V = D.V, o = K.at * 3, X = K.ix; q.fill(0); N.fill(0);
  for (let c = 0; c < K.k; c += 4) { const a = mix(K.C, W, K.k, c), b = mix(K.C, W, K.k, c + 1), e = mix(K.C, W, K.k, c + 2), f = mix(K.C, W, K.k, c + 3), o0 = c * m, o1 = o0 + m, o2 = o1 + m, o3 = o2 + m; for (let i = 0; i < m; i++) q[i] += a * B[o0 + i] + b * B[o1 + i] + e * B[o2 + i] + f * B[o3 + i]; }
  for (let i = 0; i < K.n; i++) { const j = K.src[i] * 3, h = i * 3; for (let c = 0; c < 3; c++) P[h + c] = V[o + h + c] + (dl[o + h + c] = q[j + c]); }
  for (let i = 0; i < X.length; i += 3) { const a = X[i] * 3, b = X[i + 1] * 3, c = X[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const h of [a, b, c]) { N[h] += x; N[h + 1] += y; N[h + 2] += z; } }
  for (let h = 0; h < N.length; h += 3) { const l = 127 / (Math.hypot(N[h], N[h + 1], N[h + 2]) || 1); nl[o + h] = N[h] * l; nl[o + h + 1] = N[h + 1] * l; nl[o + h + 2] = N[h + 2] * l; }
}

// ── 描き方 ──
// 人物だけを、画面と同じ細かさの3枚の材料(色と部品 / 向きと奥行き / 灯りの当たり方)に描き、
// 次に材料を見ながら、版画の線と三段の明暗(通常)か、月夜の影(ナイト)に仕上げて場内へ重ねる。
export const LK = `uniform vec3 kP,kD,rP,rD;uniform vec4 kC,rC;uniform mat4 kM;uniform highp sampler2D kT;
float cone(vec3 P,vec3 D,vec3 w,vec4 c){vec3 q=w-P;float a=dot(normalize(q),D);return smoothstep(c.x,c.y,a);}
float kShadow(vec3 w,vec3 n,float soft){vec4 q=kM*vec4(w+n*.012,1.);vec3 s=q.xyz/q.w;if(q.w<=0.||s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;float a=0.;vec2 px=soft/vec2(textureSize(kT,0));float z=s.z-.0009;
 for(int i=0;i<9;i++){vec2 o=vec2(float(i%3)-1.,float(i/3)-1.);a+=step(z,texture(kT,s.xy+o*px).r);}return a/9.;}`;
// 試合着の色: シャツ、切り替え、線、スカート(男性はズボン)、すそ(男性は脇)の太い線、細い線、えり
const PA = { A: [.0091, .0258, .0889], C: [.8796, .7758, .5711], S: [.6038, .0382, .0144], K: [.0090, .0080, .0105], G: [.0100, .0720, .0420], B: [.0508, .1620, .3185], Y: [.7300, .3700, .0450], N: [.0250, .0600, .1400], T: [.3600, .2450, .1250], H: [.3000, .2700, .2450] };
export const WEAR = ['ACSCASA', 'CASACSC', 'SCACASS', 'KCSKSCK', 'GCYCGYG'].map(s => [...s].map(c => PA[c]));
// ボウリングシャツの色: シャツ、切り替え、マーク、ズボン、えり。0番は最初からある服
export const CASUAL = { f: ['CASBA', 'CSANS', 'CGYTG', 'CYABY', 'KCSHK'], m: ['SCCAC', 'ACCHC', 'GCCTC', 'YCCNC', 'KCCBC'] };
const CNEON = { f: [null, [1, .10, .08], [.10, .95, .30], [1, .62, .06], [.62, .72, .90]], m: [null, [.08, .40, 1], [.10, .95, .30], [1, .62, .06], [.62, .72, .90]] };
// ナイトでは、背中の M と線が、選んだ色で光る
const NEON = [[.06, .42, 1], [.70, .86, 1], [1, .07, .09], [.52, .16, 1], [.10, .95, .30]];
export function makeFigure(T3, data, LU) {
  const D = unpack(data), F = data.fig === 'f' ? 1 : 0, NB = D.nb, g = new T3.BufferGeometry(), W = {}, M = new Float32Array(NB * 12), dl = new Float32Array(D.n * 3), view = dl.subarray(D.d0 * 3, (D.d0 + D.dn) * 3);
  const at = (n, a, k, norm) => { const b = new T3.BufferAttribute(a, k, !!norm); g.setAttribute(n, b); return b; }; at('position', D.V, 3); const nA = at('nl', D.nl, 3, true); at('bi', D.bi, 4); at('bw', D.bw, 4, true); at('mt', D.m, 1); at('ws', D.ws, 1); at('ry', D.ry, 1); at('tx', D.tx, 3, true); const dA = at('dl', dl, 3); dA.setUsage(T3.DynamicDrawUsage); g.setIndex(new T3.BufferAttribute(D.ix, 1));
  const SK = D.sk, pro = data.look === 'pro'; if (dA.addUpdateRange) dA.addUpdateRange(D.d0 * 3, (D.dn + (SK ? SK.n : 0)) * 3); if (SK) { nA.setUsage(T3.DynamicDrawUsage); nA.addUpdateRange?.(SK.at * 3, SK.n * 3); }
  const wear = () => { cloth(D, W, view); if (SK) { skirt(D, W, dl, D.nl); nA.needsUpdate = true; } };
  const U = { bone: { value: M }, mir: { value: 1 }, off: { value: new T3.Vector3() }, breath: { value: 0 }, map: { value: null }, night: { value: 0 }, bL: { value: new T3.Vector4(0, -9, 0, 0) }, ...LU }; if (pro) U.cw = { value: WEAR[data.col || 0].flat() }; else { U.cv = { value: [...CASUAL[data.fig][0]].map(c => PA[c]).flat() }; U.cn = { value: 0 }; }
  const VS = `uniform vec4 bone[${NB * 3}];uniform float breath,mir;uniform vec3 off;attribute vec3 nl,dl,tx;attribute vec4 bi,bw;attribute float mt,ry,ws;
vec3 skin(out vec3 n){ivec4 b=ivec4(bi+.5)*3;vec4 r0=bone[b.x]*bw.x+bone[b.y]*bw.y+bone[b.z]*bw.z+bone[b.w]*bw.w,r1=bone[b.x+1]*bw.x+bone[b.y+1]*bw.y+bone[b.z+1]*bw.z+bone[b.w+1]*bw.w,r2=bone[b.x+2]*bw.x+bone[b.y+2]*bw.y+bone[b.z+2]*bw.z+bone[b.w+2]*bw.w;
vec4 q=vec4(position,1.);vec3 p=vec3(dot(r0,q),dot(r1,q),dot(r2,q))+vec3(dot(bone[b.x].xyz,dl),dot(bone[b.x+1].xyz,dl),dot(bone[b.x+2].xyz,dl));n=vec3(dot(r0.xyz,nl),dot(r1.xyz,nl),dot(r2.xyz,nl));p.y+=breath*smoothstep(.85,1.35,p.y);p.x*=mir;n.x*=mir;return p+off;}
// シャツはズボンより外、肌は服より内。奥行きだけを少しずらして、下のものが突き抜けて見えないようにする
float bias(){${!F ? 'if(mt>1.5&&mt<2.5)return -.050*smoothstep(.225,.285,abs(tx.x)*.65);' : ''}if(mt>7.5)return mt<8.5?.045*smoothstep(.530,.552,ry):.070*smoothstep(.470,.500,ry);return mt>2.5&&mt<3.5&&ws>-126.5?.045*smoothstep(.42,.52,ry):mt<.5||ws<-126.5?.04*(1.-smoothstep(-122.,-96.,ws)):mt>3.5&&mt<4.5?.034*smoothstep(.028,.05,ry):0.;}
// ひだの重なりの順番。布の計算ではひだどうしがぶつからないので、下の布が表へ突き抜ける。折り山ほど手前、谷ほど奥にして描く(内側から見た時は逆)。形は動かさない
float pleat(vec3 p,vec3 n){if(mt<7.5||mt>8.5)return 0.;float u=step(.5,tx.z),s=dot(normalize(n),normalize(cameraPosition-p))*(1.-2.*u);return -.012*(u>.5?1.-tx.x:smoothstep(0.,.55,tx.x))*clamp(s*5.,-1.,1.);}`;
  const vsG = VS + `out vec3 vN,vW,vX;out float vS,vD,vY,vP;flat out float vM;void main(){vec3 n,p=skin(n);vY=position.y;if(mt>1.5&&mt<2.5){vec3 q=vec3(abs(position.x),position.yz)-${F ? 'vec3(.172,1.222,0.)' : 'vec3(.213,1.338,0.)'};vP=length(q*vec3(1.,q.y>0.?.55:1.,.8));}else vP=1.;/* 脇の奥からの長さ */vN=n;vW=p;vX=tx;vS=ws;vM=mt;vec4 v=viewMatrix*vec4(p,1.);vD=-v.z;gl_Position=projectionMatrix*v;vec4 w2=projectionMatrix*vec4(v.xy,v.z-bias()-pleat(p,n),1.);gl_Position.z=w2.z/w2.w*gl_Position.w;}`;
  // 部品の色。0肌 1髪 2シャツ 3ズボン 4靴 5手首の支え 6えり 7三つ編み
  const PAL = `const vec3 cInk=vec3(.0068,.0048,.0062),cAi=vec3(.0091,.0258,.0889),cAi2=vec3(.0508,.1620,.3185),cShu=vec3(.6038,.0382,.0144),cCre=vec3(.8796,.7758,.5711),cHada=vec3(.8587,.5149,.3021),cKami=vec3(.0595,.0212,.0144);`;
  const ALB = PAL + (pro ? `uniform float mir;uniform vec3 cw[7];float lit=0.;vec3 albedo(int m,vec3 X,sampler2D map,out vec3 k){k=vec3(0.);
 if(m==2){vec2 u=vec2((X.x*.65*mir+.62)/1.24*.5,(X.y*.45+1.2-.80)/.80);k=textureGrad(map,u+vec2(X.z<0.?0.:.5,0.),dFdx(u),dFdy(u)).rgb;if(gl_FrontFacing!=(mir>0.))k.rg*=k.b;vec3 a=mix(cw[0],cw[1],k.r);a=mix(a,cw[2],k.g);lit=max(k.g,k.r*step(0.,X.z)*step(abs(X.x),.18)*step(X.y*.45+1.2,${F ? '1.215' : '1.36'}));k.r*=1.-lit;k.g=k.b=0.;return a;}
 if(m==3){float t=1.-step(.060,X.x),l=step(.085,X.x)*step(X.x,.120);lit=max(t,l);return mix(mix(cw[3],cw[4],t),cw[5],l);}
 if(m==8){float e=fwidth(X.x);k.b=X.z<.5?(1.-smoothstep(1.,2.2,(1.-X.x)/max(e,1e-4)))*(1.-smoothstep(.22,.45,e)):0.;float t=step(.845,X.y)*step(X.y,.895),l=step(.915,X.y)*step(X.y,.935);lit=max(t,l);vec3 a=mix(mix(cw[3],cw[4],t),cw[5],l);if(X.z>.5)return a*vec3(.50,.47,.52);float ew=max(e,.02);return a*mix(vec3(1.),vec3(.70,.68,.74),(1.-smoothstep(.20-ew,.20+ew,X.x))*smoothstep(.10,.30,X.y));}
 if(m==0)return cHada;if(m==1||m==7)return cKami;if(m==4)return cCre;if(m==6)return cw[6];return cInk;}` : `uniform float mir,cn;uniform vec3 cv[5];float lit=0.;vec3 albedo(int m,vec3 X,sampler2D map,out vec3 k){k=vec3(0.);if(m==2){vec2 u=vec2((X.x*.65+.62)/1.24*.5+(X.z<0.?0.:.5),(X.y*.45+1.2-.80)/.80);k=texture(map,u).rgb;k.gb*=smoothstep(.05,.22,abs(X.z));if(gl_FrontFacing!=(mir>0.))k*=smoothstep(${F ? '.205,.215' : '.300,.310'},abs(X.x)*.65);/* 裏は無地。袖口の裏だけは、折り返した布の色 */}
 if(m==0)return cHada;if(m==1||m==7)return cKami;if(m==3)return cv[3];if(m==4)return cCre;if(m==5)return cInk;if(m==6)return cv[4];lit=k.g*cn;return mix(mix(cv[0],cv[1],k.r),cv[2],k.g);}`);
  const gm = new T3.ShaderMaterial({ glslVersion: T3.GLSL3, uniforms: U, vertexShader: vsG, side: T3.DoubleSide, blending: T3.NoBlending, fragmentShader: `precision highp float;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;in vec3 vN,vW,vX;in float vS,vD,vY,vP;flat in float vM;uniform sampler2D map;uniform float night;uniform vec4 bL;${LK}${ALB}
void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;int m=int(vM+.5);if(m==0&&vS>0.)m=5;vec3 k,a=albedo(m,vX,map,k);float hd=m==0&&vX.x>.5?1.:0.;if(m==4)k.b=smoothstep(.018,.021,vY)*(1.-smoothstep(.030,.033,vY));
vec3 L=normalize(kP-vW),R=normalize(rP-vW);float nk=max(dot(N,L),0.),ss=1.6;vec3 sp=vW;if(m==8){sp+=L*.03+N*.035*(1.-nk);ss=2.4;}else if(m==0&&vS<=0.&&vX.x<=.5&&vY<.9){sp+=N*.028*(1.-nk);ss=2.2;}float sh=nk>0.?kShadow(sp,N,ss):0.;/* スカートと素足は、光が斜めに当たる所で自分の影が荒れるので、少し外で影を見る */float ins=m==2&&gl_FrontFacing!=(mir>0.)${F ? '' : '&&abs(vX.x)*.65>.29'}?0.:smoothstep(.022,.040,vP);/* 服の内側と脇の奥は影の中 */float key=ins*nk*sh*cone(kP,kD,vW,kC),fil=.5+.5*N.y,rim=ins*max(dot(N,R),0.)*cone(rP,rD,vW,rC);
vec3 vn=(viewMatrix*vec4(N,0.)).xyz;float d=clamp((vD-.5)/24.,0.,1.)*255.;float cr=m==3?exp(-pow((vX.x-.5)/.030,2.)):0.;
vec3 bv=bL.xyz-vW;float bd=length(bv),bg=bL.w*(.25+.75*max(dot(N,bv)/max(bd,.02),0.))*min(1.6,.030/(bd*bd+.006));o0=night>.5?vec4(k.r,clamp(sqrt(bg*.5),0.,1.),lit,(vP<.088?11.:float(m+1))/15.):vec4(sqrt(a),(vP<.088?11.:float(m+1))/15.);o1=vec4(vn.xy*.5+.5,floor(d)/255.,fract(d));o2=vec4(clamp(key*.7,0.,1.),fil,clamp(rim*.7,0.,1.),(floor(max(k.b,cr)*7.+.5)+8.*floor(k.g*3.+.5)+32.*step(.5,hd)+64.*3.)/255.);}` });
  const mesh = new T3.Mesh(g, gm); mesh.frustumCulled = false; const gS = new T3.Scene(); gS.add(mesh);
  // 灯りから見た奥行き(影)
  const sm = new T3.ShaderMaterial({ uniforms: U, vertexShader: VS + `void main(){vec3 n,p=skin(n);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', side: T3.DoubleSide, colorWrite: false }), shMesh = new T3.Mesh(g, sm); shMesh.frustumCulled = false; const sS = new T3.Scene(); sS.add(shMesh);
  // 床の映り込み用: 線なしの簡単な塗り
  const fm = new T3.ShaderMaterial({ glslVersion: T3.GLSL3, uniforms: U, vertexShader: vsG, side: T3.DoubleSide, fragmentShader: `precision highp float;out vec4 o;in vec3 vN,vW,vX;in float vS,vD,vY;flat in float vM;uniform sampler2D map;uniform float night;${ALB}void main(){int m=int(vM+.5);if(m==0&&vS>0.)m=5;vec3 k,a=albedo(m,vX,map,k);a*=night>.5?vec3(.035,.055,.14):vec3(.42,.38,.33);o=vec4(a,1.);}` }), refl = new T3.Mesh(g, fm); refl.frustumCulled = false; refl.visible = false;
  // ── 仕上げ: 画面のうち人物のいる四角だけ ──
  const qg = new T3.BufferGeometry(); qg.setAttribute('position', new T3.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); qg.setIndex([0, 1, 2, 0, 2, 3]);
  const CU = { g0: { value: null }, g1: { value: null }, g2: { value: null }, box: { value: new T3.Vector4(-1, -1, 1, 1) }, px: { value: 1 }, pj: { value: new T3.Vector4() }, night: U.night, expo: { value: 1 }, amb: { value: new T3.Vector4(.5, .5, .5, 1) }, tint: { value: new T3.Vector3(1, 1, 1) }, al: { value: 1 }, gh: { value: 0 }, asp: { value: 1 }, hb: { value: new T3.Vector4(0, -9, .01, 0) }, hp: { value: new T3.Vector4(0, -9, .01, .01) }, glow: { value: new T3.Vector3() }, neon: { value: new T3.Vector3(.35, .95, 1) }, ac: { value: new T3.Vector3() } };
  const FIN = `precision highp float;precision highp int;layout(location=0) out vec4 o;layout(location=1) out vec4 oz;uniform sampler2D g0,g1,g2;uniform float px,night,expo,al,gh,asp;uniform vec4 hb,hp;uniform vec4 pj,amb;uniform vec3 tint,glow,neon,ac;in vec2 vU;uniform vec4 box;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float dep(vec4 t){return (t.b*255.+t.a)/255.*24.+.5;}vec3 nrm(vec4 t){vec2 q=t.rg*2.-1.;return vec3(q,sqrt(max(0.,1.-dot(q,q))));}int idf(vec4 t){return int(t.a*15.+.5);}
bool same(int a,int b){return a==b||(a==1&&b==6)||(a==6&&b==1)||(a==2&&b==8)||(a==8&&b==2);}
const vec2 R[12]=vec2[12](vec2(1,0),vec2(.866,.5),vec2(.5,.866),vec2(0,1),vec2(-.5,.866),vec2(-.866,.5),vec2(-1,0),vec2(-.866,-.5),vec2(-.5,-.866),vec2(0,-1),vec2(.5,-.866),vec2(.866,-.5));
vec3 aces(vec3 x){x*=.6;return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 ts=1./vec2(textureSize(g0,0)),u=vU;vec4 a0=texture(g0,u),a1=texture(g1,u),a2=texture(g2,u);int id=idf(a0);bool pit=id==11;if(pit)id=3;/* 11=脇の奥のシャツ。折り重なった布を線で囲まない */bool ins=id>0;float d=dep(a1);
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
  if(ins){vec4 t0=texture(g0,u+r2*ts);int i2=idf(t0);bool p2=i2==11;if(p2)i2=3;if(i2>0){float d2=dep(texture(g1,u+r2*ts));float e=abs(d2-d-clamp(dot(gr,r2),-.05,.05));if(!same(i2,id))inn+=1.;else if(id==9)inn+=smoothstep(.034+.006*d,.085+.006*d,min(e,abs(d2-d)));else if(id==3&&(pit||p2))inn+=smoothstep(.10,.15,min(e,abs(d2-d)));else if(id==3)inn+=smoothstep(.05+.006*d,.12+.006*d,min(e,abs(d2-d)));else if(e>.034+.006*d)inn+=1.;}
   if(!hd&&id!=2&&id!=8){vec4 t1=texture(g1,u+r3*ts);if(idf(texture(g0,u+r3*ts))==id&&dot(nrm(t1),n)<.60)cre+=1.;}}}
 sil*=float(st);inn*=float(st);cre*=float(st);float lS=smoothstep(.6,3.2,sil),lI=smoothstep(.6,3.6,inn)*(hd&&id==1?.0:1.),lC=smoothstep(1.,4.,cre);if(id==2||id==8)lI*=id==8?.8:.35;
 float fl=floor(a2.a*255.+.5);float pip=mod(fl,8.)/7.,em=mod(floor(fl/8.),4.)/3.;vec3 c=a0.rgb*a0.rgb;float A;vec3 q;
 if(night<.5){ // 版画: 三段の明暗と、太さの動く線。色と強さは場内の灯りに従う
  float w=(vb-.5)*.07,s1=smoothstep(.32,.385,L+w),s2=smoothstep(.93,1.01,L+w);vec3 t=mix(vec3(.36,.37,.47),vec3(1.),s1)*(1.+.20*s2)*(.82+.18*min(L,1.4));float nv=1.-n.z,rl=smoothstep(.40,.50,nv*rm*1.5);
  q=c*t*tint*(1.+.55*rl);if(id==2||id==8){float h=smoothstep(.80,.87,n.y*.8+n.z*.35);q*=1.+1.1*h*smoothstep(.4,.7,L);}vec3 ink=vec3(.0068,.0048,.0062)*tint*(.55+.45*min(L,1.));float pr=id==4?0.:pip;q=mix(q,ink,pr*.8);q*=1.+(ns(fp*.55)*.6+ns(fp*.16+5.)*.4-.5)*.13;
  float ln=max(max(lS,lI),lC*.9);q=ins?mix(q,ink,ln):ink*.8;A=ins?1.:lS;}
 else{ // 月夜の影: 青の濃淡と、月の側だけ光る縁
  vec3 b=id==1?vec3(.034,.078,.230):id==2||id==8?vec3(.004,.008,.030):id==3?vec3(.0115,.030,.112):id==4?vec3(.0050,.0120,.048):id==5?vec3(.0030,.0060,.022):id==6||id==10?vec3(.006,.015,.058):id==9?vec3(.0125,.032,.118):vec3(.022,.055,.185);
  if(id==3)b=mix(b,vec3(.0050,.0125,.054),a0.r);
  float t=.34+.40*smoothstep(.16,.32,L)+.52*smoothstep(.50,.74,L)+.42*smoothstep(.95,1.2,L);if(hd)t=.98;q=b*t;if(id==4)q+=pip*vec3(.004,.012,.045)*t;else q=mix(q,neon*(id==5?.85:.55),pip*.85);q=mix(q,neon*.36+vec3(.02),em);q=mix(q,ac*(.72+.28*min(L,1.)),a0.b);
  float nv=1.-n.z,rimf=pow(nv,3.2)*(.30+.95*min(1.,rm+.5*Lk))*(id==2||id==8?.35:1.)*(hd?.3:1.);q+=min(rimf,1.)*vec3(.24,.50,1.)*.60;q+=max(lI,lC*.6)*vec3(.10,.26,.72)*.26*(id==2||id==8?.0:1.);
  q+=glow*(2.*a0.g*a0.g)*(id==1?vec3(.55):id==3||id==9?vec3(.30):vec3(.20));q=ins?q:vec3(.10,.24,.60)*.5;A=ins?1.:lS*.55;}
 if(gh>.001){ // 投げている間: 塗りを抜いて線を残す。球のまわりと、ピンの前は空ける
  float fillA=night<.5?.10:.26,lineA=night<.5?.62:.40,l2=night<.5?max(max(lS,lI),lC*.7):max(lS,clamp(dot(q,vec3(1.2)),0.,1.)*.6);float g=mix(fillA,lineA,l2);vec2 sp=mix(box.xy,box.zw,vU);
  vec2 bd=(sp-hb.xy)*vec2(asp,1.)/hb.z,pd=(sp-hp.xy)*vec2(asp,1.)/hp.zw;g*=smoothstep(1.,1.5,length(bd));g*=mix(1.,smoothstep(.7,1.25,length(pd)),.92);A*=mix(1.,g,gh);}
 A*=al;if(A<.004)discard;o=vec4(pow(aces(q*expo),vec3(1./2.2))*A,A);float zz=clamp(((ins?d:dn)-(ins?0.:.02)-.5)/24.,0.,1.)*255.;oz=vec4(floor(zz)/255.,fract(zz),0.,1.);}`;
  // 塗り終えた人物の輪郭をなめらかにして、場内に重ねる。明るさと抜け具合の段差をさがし、段の向きに沿って少しずらして読む(FXAA と同じ考え方)。奥行きは、まわりのいちばん手前
  const EDGE = `precision highp float;out vec4 o;uniform sampler2D c0,z0;uniform vec4 pj;in vec2 vU;float lm(vec4 c){return dot(c.rgb,vec3(.35,.45,.20))+c.a*.45;}
void main(){vec2 t=1./vec2(textureSize(c0,0));ivec2 p=ivec2(gl_FragCoord.xy);vec4 M=texture(c0,vU);float m=lm(M),n=lm(texture(c0,vU+vec2(0.,t.y))),s=lm(texture(c0,vU-vec2(0.,t.y))),e=lm(texture(c0,vU+vec2(t.x,0.))),w=lm(texture(c0,vU-vec2(t.x,0.))),hi=max(m,max(max(n,s),max(e,w))),lo=min(m,min(min(n,s),min(e,w))),rg=hi-lo;vec4 c=M;
 if(rg>max(.022,hi*.09)){float ne=lm(texture(c0,vU+t)),sw=lm(texture(c0,vU-t)),nw=lm(texture(c0,vU+vec2(-t.x,t.y))),se=lm(texture(c0,vU+vec2(t.x,-t.y)));float eh=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e),ev=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s);bool hz=eh>=ev;
  float a=hz?s:w,b=hz?n:e,ga=abs(a-m),gb=abs(b-m),st=hz?t.y:t.x,g=max(ga,gb)*.25,av;if(ga>=gb){st=-st;av=.5*(a+m);}else av=.5*(b+m);vec2 q=vU,d=hz?vec2(t.x,0.):vec2(0.,t.y);if(hz)q.y+=st*.5;else q.x+=st*.5;
  vec2 qa=q-d,qb=q+d;float la=lm(texture(c0,qa))-av,lb=lm(texture(c0,qb))-av;bool da=abs(la)>=g,db=abs(lb)>=g;float k=1.;for(int i=0;i<7&&!(da&&db);i++){k=i<3?1.:i<5?2.:4.;if(!da){qa-=d*k;la=lm(texture(c0,qa))-av;da=abs(la)>=g;}if(!db){qb+=d*k;lb=lm(texture(c0,qb))-av;db=abs(lb)>=g;}}
  float xa=hz?vU.x-qa.x:vU.y-qa.y,xb=hz?qb.x-vU.x:qb.y-vU.y,x=min(xa,xb);bool ok=((xa<xb?la:lb)<0.)!=(m<av);float f=ok?.5-x/(xa+xb):0.,sb=clamp(abs((2.*(n+s+e+w)+ne+nw+se+sw)/12.-m)/rg,0.,1.);sb=sb*sb*(3.-2.*sb);f=max(f,sb*sb*.6);c=texture(c0,hz?vec2(vU.x,vU.y+f*st):vec2(vU.x+f*st,vU.y));}
 if(c.a<.004)discard;float z=9.;for(int i=0;i<5;i++){ivec2 r=p+(i==0?ivec2(0):i==1?ivec2(1,0):i==2?ivec2(-1,0):i==3?ivec2(0,1):ivec2(0,-1));vec4 h=texelFetch(z0,clamp(r,ivec2(0),textureSize(z0,0)-1),0);if(h.a>.5){z=min(z,(h.r*255.+h.g)/255.);if(i==0)break;}}if(z>8.)discard;float zz=z*24.+.5;o=c;gl_FragDepth=clamp((pj.y+pj.z/zz)*.5+.5,0.,1.);}`;
  const boxV =  `uniform vec4 box;out vec2 vU;void main(){vec2 p=mix(box.xy,box.zw,position.xy);vU=p*.5+.5;gl_Position=vec4(p,0.,1.);}`, cm = new T3.ShaderMaterial({ glslVersion: T3.GLSL3, uniforms: CU, blending: T3.NoBlending, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: boxV, fragmentShader: FIN }), EU = { c0: { value: null }, z0: { value: null }, pj: CU.pj, box: CU.box }, em = new T3.ShaderMaterial({ glslVersion: T3.GLSL3, uniforms: EU, transparent: true, premultipliedAlpha: true, toneMapped: false, vertexShader: boxV, fragmentShader: EDGE });
  const inkM = new T3.Mesh(qg, cm), cS = new T3.Scene(); inkM.frustumCulled = false; cS.add(inkM); const quad = new T3.Mesh(qg, em); quad.frustumCulled = false; quad.renderOrder = 8; const group = new T3.Group(); group.add(quad, refl);
  let rt = null, ct = null; const v = new T3.Vector3();
  function target(w, h) { if (rt && rt.width === w && rt.height === h) return; rt?.dispose(); ct?.dispose(); ct = new T3.WebGLRenderTarget(w, h, { count: 2, type: T3.UnsignedByteType, minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, generateMipmaps: false, depthBuffer: false, samples: 0 }); for (const t of ct.textures) t.colorSpace = T3.NoColorSpace; ct.textures[1].minFilter = ct.textures[1].magFilter = T3.NearestFilter; EU.c0.value = ct.textures[0]; EU.z0.value = ct.textures[1]; rt = new T3.WebGLRenderTarget(w, h, { count: 3, type: T3.UnsignedByteType, minFilter: T3.NearestFilter, magFilter: T3.NearestFilter, generateMipmaps: false, samples: 0 }); for (const t of rt.textures) t.colorSpace = T3.NoColorSpace; CU.g0.value = rt.textures[0]; CU.g1.value = rt.textures[1]; CU.g2.value = rt.textures[2]; }
  const J = Array.from({ length: 21 }, () => new T3.Vector3()), ball = new T3.Vector3(), hand = new T3.Quaternion(); let last = NaN, mr = 1; const turn = () => { if (mr < 0) hand.set(hand.x, -hand.y, -hand.z, hand.w); };
  // 材料を描く。人物の入る四角の中だけ
  function prepass(R, cam, w, h, pr) {
    target(w, h); let x0 = 1, y0 = 1, x1 = -1, y1 = -1, ok = false; cam.updateMatrixWorld(); for (const p of J) { v.copy(p).project(cam); if (v.z > 1) continue; ok = true; const E = cam.projectionMatrix.elements, m = .22 / Math.max(.4, p.distanceTo(cam.position)) * E[5], mx = m * E[0] / E[5]; x0 = Math.min(x0, v.x - mx); x1 = Math.max(x1, v.x + mx); y0 = Math.min(y0, v.y - m); y1 = Math.max(y1, v.y + m); }
    x0 = Math.max(-1, x0); y0 = Math.max(-1, y0); x1 = Math.min(1, x1); y1 = Math.min(1, y1); quad.visible = ok && x1 > x0 && y1 > y0; if (!quad.visible) return; CU.box.value.set(x0, y0, x1, y1); CU.px.value = pr; const e = cam.projectionMatrix.elements; CU.pj.value.set(2 / e[5] / h, -e[10], e[14], 0);
    const s = [Math.floor((x0 + 1) / 2 * w), Math.floor((y0 + 1) / 2 * h), Math.ceil((x1 - x0) / 2 * w) + 1, Math.ceil((y1 - y0) / 2 * h) + 1]; const a = R.getClearAlpha(); R.setClearAlpha(0); rt.scissorTest = false; R.setRenderTarget(rt); R.clear(); rt.scissorTest = true; rt.scissor.set(...s); R.setRenderTarget(rt); R.render(gS, cam); ct.scissorTest = false; R.setRenderTarget(ct); R.clear(); ct.scissorTest = true; ct.scissor.set(...s); R.setRenderTarget(ct); R.render(cS, cam); R.setRenderTarget(null); R.setClearAlpha(a); }
  function pose(u, x = 0, z = 0, breath = 0, u2 = 0, k = 0) { // k>0: 時刻 u の姿から、時刻 u2 の姿へ k だけ寄せる
    U.off.value.set(x, 0, z); U.breath.value = breath; if (u !== last || k > 0 || W.k > 0) { last = u; was.u = NaN; weights(D, u, W); W.k = k; if (k > 0) W.b = weights(D, u2, W.b || {}); bones(D, W, M); wear(); dA.needsUpdate = true; }
    for (let i = 0; i < 21; i++) J[i].set(mix(D.J, W, 63, i * 3) * mr + x, mix(D.J, W, 63, i * 3 + 1), mix(D.J, W, 63, i * 3 + 2) + z); ball.set(mix(D.ball, W, 3, 0) * mr + x, mix(D.ball, W, 3, 1), mix(D.ball, W, 3, 2) + z); hand.set(...qmix(D.hand, W, 4, 0, qa)).normalize(); turn(); return J; }
  // ── 腕だけを別の時刻で動かす(球を引いた量、指の振りに、腕がついて来る) ──
  // 肩の付け根は今の体の胸に付け、腕は、腕の時刻の向きのまま肩から下げる(振りの面が前後からずれない)。体と腕が同じ時刻なら、元の動きと同じになる
  const isArm = b => (b >= 34 && b <= 40) || b >= 47, W2 = {}, M2 = new Float32Array(NB * 12), CC = new Float32Array(12), sl = [], sw = [], sh0 = new T3.Vector3(), sh1 = new T3.Vector3();
  for (let i = D.d0; i < D.d0 + D.dn; i++) { let w = 0; for (let c = 0; c < 4; c++) if (isArm(D.bi[i * 4 + c])) w += D.bw[i * 4 + c]; if (w > 2) { sl.push(i - D.d0); sw.push(Math.min(1, w / 255)); } }
  function rigid(C, v) { const { x, y, z } = v; return v.set(C[0] * x + C[1] * y + C[2] * z + C[3], C[4] * x + C[5] * y + C[6] * z + C[7], C[8] * x + C[9] * y + C[10] * z + C[11]); }
  // 立っているだけの間は、体と腕の時刻が前のコマと同じなので、形は計算し直さない(息と立ち位置は別に足す)。pose が形を変えたら、はじめから
  const was = { u: NaN, a: 0, b: 0, k: 0 }, JB = new Float64Array(66);
  function act(u, A, x = 0, z = 0, breath = 0) { // u: 体の時刻。A: {u, u2, k} 腕の時刻 u の姿から u2 の姿へ k だけ寄せる
    U.off.value.set(x, 0, z); U.breath.value = breath; if (u === was.u && A.u === was.a && (A.k || 0) === was.k && (was.k <= 0 || A.u2 === was.b)) return stand(x, z); was.u = u; was.a = A.u; was.b = A.u2; was.k = A.k || 0; last = NaN; weights(D, u, W); W.k = 0; bones(D, W, M); wear(); for (let i = 0; i < 21; i++) J[i].set(mix(D.J, W, 63, i * 3), mix(D.J, W, 63, i * 3 + 1), mix(D.J, W, 63, i * 3 + 2));
    weights(D, A.u, W2); W2.k = A.k || 0; if (W2.k > 0) W2.b = weights(D, A.u2, W2.b || {}); bones(D, W2, M2); const a = 36, m = M2; // C = 今の胸 × 腕の時刻の胸の逆
    for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) CC[i * 4 + j] = M[a + i * 4] * m[a + j * 4] + M[a + i * 4 + 1] * m[a + j * 4 + 1] + M[a + i * 4 + 2] * m[a + j * 4 + 2]; } for (let i = 0; i < 3; i++) CC[i * 4 + 3] = M[a + i * 4 + 3] - CC[i * 4] * m[a + 3] - CC[i * 4 + 1] * m[a + 7] - CC[i * 4 + 2] * m[a + 11];
    const jm = (i, o) => o.set(mix(D.J, W2, 63, i * 3), mix(D.J, W2, 63, i * 3 + 1), mix(D.J, W2, 63, i * 3 + 2)); jm(10, sh0); rigid(CC, sh1.copy(sh0)).sub(sh0);
    for (let b = 34; b < NB; b++) if (isArm(b)) { const o = b * 12; if (b < 36) for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) M[o + i * 4 + j] = CC[i * 4] * m[o + j] + CC[i * 4 + 1] * m[o + 4 + j] + CC[i * 4 + 2] * m[o + 8 + j] + (j === 3 ? CC[i * 4 + 3] : 0); else { for (let j = 0; j < 12; j++) M[o + j] = m[o + j]; M[o + 3] += sh1.x; M[o + 7] += sh1.y; M[o + 11] += sh1.z; } }
    const cs = []; for (let c = 0; c < D.k; c++) cs.push(mix(D.C, W2, D.k, c)); const w3 = D.dn * 3; for (let n = 0; n < sl.length; n++) { const i = sl[n] * 3, k = sw[n]; for (let c = 0; c < 3; c++) { let v = D.mean[i + c]; for (let q = 0; q < D.k; q++) v += cs[q] * D.B[q * w3 + i + c]; view[i + c] += (v - view[i + c]) * k; } } dA.needsUpdate = true;
    rigid(CC, jm(9, J[9])); for (const i of [10, 11, 12]) jm(i, J[i]).add(sh1); ball.set(mix(D.ball, W2, 3, 0), mix(D.ball, W2, 3, 1), mix(D.ball, W2, 3, 2)).add(sh1); hand.set(...qmix(D.hand, W2, 4, 0, qa)).normalize(); HB.copy(hand); [...J, ball].forEach((p, i) => p.toArray(JB, i * 3)); return stand(x, z); }
  const HB = hand.clone(); function stand(x, z) { for (let i = 0; i < 22; i++) (i < 21 ? J[i] : ball).set(JB[i * 3] * mr + x, JB[i * 3 + 1], JB[i * 3 + 2] + z); hand.copy(HB); turn(); return J; }
  // 腕の角度(度。真下が0、後ろが+)と時刻の対応。引く時は後ろへ上がる間、振る時は前へ下りる間を使う
  const angAt = u => { weights(D, u, W2); W2.k = 0; const g = (A, w, o) => mix4(A, W2, w, o); return Math.atan2(g(D.ball, 3, 2) - g(D.J, 63, 32), g(D.J, 63, 31) - g(D.ball, 3, 1)) * 180 / Math.PI; };
  let hang = -1.5, topU = -.5, angTop, leanTop; { let best = -99; for (let u = -1.4; u < -.2; u += 1 / 120) { const a = angAt(u); if (a > best) { best = a; topU = u; } } for (let u = topU; u > -1.6; u -= 1 / 120) if (angAt(u) <= 0) { hang = u; break; } }
  const tbl = (a, b) => { const T = []; for (let i = 0; i <= 160; i++) { const u = a + (b - a) * i / 160; T.push([angAt(u), u]); } return T; }, BK = tbl(hang, topU), FW = tbl(0, topU), look = (T, a) => { if (a <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (T[i][0] >= a) { const p = T[i - 1], q = T[i], d = q[0] - p[0]; return p[1] + (q[1] - p[1]) * (d > 1e-6 ? (a - p[0]) / d : 0); } return T[T.length - 1][1]; };
  const leanAt = u => { weights(D, u, W); W.k = 0; bones(D, W, M); last = NaN; return Math.atan2(-M[45], M[41]) * 180 / Math.PI; }, LN = Array.from({ length: 61 }, (_, i) => leanAt(-2.4 + i * .04)), lean = u => { const g = Math.max(0, Math.min(59.99, (u + 2.4) / .04)), i = g | 0; return LN[i] + (LN[i + 1] - LN[i]) * (g - i); }; // 上体の前傾。起きているほど、腕は後ろへ上がらない
  angTop = angAt(topU); leanTop = leanAt(topU);
  const arm = { top: angTop, topU, max: u => Math.max(35, angTop - (leanTop - lean(u))), lean, hang, rel: angAt(0), back: a => look(BK, a), fwd: a => look(FW, a), angAt };
  const at0 = u => { weights(D, u, W); return [mix(D.ball, W, 3, 0), mix(D.ball, W, 3, 1), mix(D.ball, W, 3, 2)]; }, rel = at0(0), relX = rel[0]; last = NaN;
  return { group, mesh, quad, refl, pose, act, arm, J, ball, hand, U, CU, D, rel, sS, prepass, get mir() { return mr; }, side(m) { U.mir.value = mr = m; rel[0] = relX * m; }, dress(i) { if (!pro) { const f = F ? 'f' : 'm', q = [...(CASUAL[f][i] || CASUAL[f][0])]; U.cv.value = q.map(c => PA[c]).flat(); U.cn.value = CNEON[f][i] ? 1 : 0; if (CNEON[f][i]) CU.ac.value.set(...CNEON[f][i]); return; } U.cw.value = (WEAR[i] || WEAR[0]).flat(); CU.ac.value.set(...(NEON[i] || NEON[0])); }, fig: F ? 'f' : 'm', t0: D.t0, t1: D.t1, mirror(v) { quad.visible = !v; refl.visible = v && CU.gh.value < .5; }, dispose() { g.dispose(); gm.dispose(); sm.dispose(); fm.dispose(); cm.dispose(); em.dispose(); qg.dispose(); rt?.dispose(); ct?.dispose(); } };
}
;(globalThis.__bf ??= {})['figure.js'] = 'e2287e8220';
