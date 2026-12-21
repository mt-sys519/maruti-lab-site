import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/addons/loaders/GLTFLoader.js';
import {Sound} from './audio.js';
import {Net} from './net.js';

// Table units: x across (-HW..HW), z along (-HL = CPU end, +HL = player end).
const HW=0.5,HL=1.0,GW=0.16,PR0=0.049,MR0=0.056;
// puck and mallet radius: ARCADE's (PR0, MR0, a little large) or PRO's (a tournament table's)
let PR=PR0,MR=MR0;
const DAMP=0.08,WALL_E=0.86,HIT_E=0.88,MAX_PUCK=11,ME_SPEED=18,STEP=1/480;
// PRO: one set of physics for every PRO level (they differ only in the CPU). A puck up to ~100 km/h (26 units/s,
// the table being ~2.2 m), and a soft touch that dies on the mallet: a hand drawn back with the puck stops it,
// the pros' trap, at both ends alike (eRamp: the impact speed that gets the full bounce; at 3, as the other levels,
// a hand easing back with the puck stopped it only now and then). Steps twice as fine, so a fast puck can't slip a mallet
// A swing is a hand's: what the mallet puts into the puck builds up at most accel (~110 m/s²) up to malletMax
// (~14 m/s), so a fast shot needs room to build up (moveMallet's swing). Elsewhere a flick of a few millimetres
// on a phone was a swing at full arm's speed. Here 60 km/h takes a wind-up of ~35 cm on the table (at 150 m/s²
// a 5 cm flick still sent 37 km/h)
// The tournament table's puck is 3.5" (8.9 cm): 0.0405 units, the table being ~2.2 m (ARCADE's is 10.8 cm). No mallet
// size turned up in a rule or a spec; 11 cm (0.05) keeps it about 1.25 times the puck
const PRO={maxPuck:26,eMin:0.02,eRamp:5,step:1/960,accel:100,malletMax:13,puckR:0.0405,malletR:0.05};
let maxPuck=MAX_PUCK,eMin=0.35,eRamp=3,step=STEP,accel=0;
// points to win: 7, or 15 with MULTI PUCK rounds
let win=7;
// counter: how near (table units) a fast incoming puck gets before the mallet steps forward and hits it back
// instead of only blocking; smash: the share of its strikes swung at smashSpeed (MAX_PUCK is 11)
const LEVELS=[
  // EASY: blocks, taps it back, never smashes
  {speed:2.0,strike:2.6,reaction:0.18,aimErr:0.16,bank:0},
  // NORMAL: now and then a smash, but it waits for the puck
  {speed:3.3,strike:3.8,reaction:0.11,aimErr:0.08,bank:0.2,smash:0.12,smashSpeed:6.5},
  // HARD: meant to be hard to beat - quick to read, counters fast shots, smashes often and near the limit
  // (read: it aims at the corner of the goal away from the player's mallet, not anywhere in the goal)
  {speed:5.0,strike:5.4,reaction:0.05,aimErr:0.03,bank:0.45,counter:0.45,smash:0.4,smashSpeed:10,read:1},
  // watching only (CPU against CPU): HARD's shots, a slower guard so the points come
  {speed:3.6,strike:4.6,reaction:0.10,aimErr:0.04,bank:0.4,counter:0.5,smash:0.3,smashSpeed:9},
  // PRO STAGE (aiPro, on PRO's physics, where a shot is only as hard as its wind-up). windup: how far it backs off
  // behind the puck to swing; follow: how far past the puck it swings through; trapMax: the fastest puck it takes
  // the pace off rather than only blocking; hold: how long it may line a shot up; shotMax: its shots' ceiling
  // ELITE: traps, lines up straight and cut shots, swings from ~30 cm (~55 km/h); basic and triangle defense
  {speed:8,smashSpeed:9,windup:0.3,follow:0.15,reaction:0.06,aimErr:0.03,bank:0,trapMax:6,hold:1.2,triangle:1,feint:0,shotMax:15},
  // CHAMPION: and one-wall banks, ~45 cm (~70 km/h)
  {speed:8,smashSpeed:11,windup:0.45,follow:0.15,reaction:0.055,aimErr:0.02,bank:1,trapMax:8,hold:1.4,triangle:1,feint:0,shotMax:20},
  // LEGEND: and a feint (lines up one shot, then swings another from the same spot), ~60 cm (~85 km/h)
  {speed:9,smashSpeed:13,windup:0.6,follow:0.15,reaction:0.04,aimErr:0.012,bank:1,trapMax:10,hold:1.6,triangle:1,feint:0.6,shotMax:26},
];
const LEVEL_NAMES=['EASY','NORMAL','HARD','WATCH','ELITE','CHAMPION','LEGEND'];
// stage: 'arcade' | 'pro' | 'two' | 'watch'. PRO's rules: 7 points a game, and 1 game or the official best of 7
// (bestOf: the games to win, 4); games: the games each side has won
let stage='arcade',bestOf=1,games=[0,0];
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
// ?v=b: the real-machine structure (center overhead score, wide one-piece rail, tapered cabinet) in our own plain red
const V_B=new URLSearchParams(location.search).get('v')==='b';
// two players on one device (the 2P button), seen flat from above
let twoP=false;

const sound=new Sound();

// ---------- scene ----------
const canvas=document.getElementById('view');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
// a phone that leaves the page in the background for a while can take the GPU's memory back. The WebGL context
// is restored (three.js uploads every texture again from its source) but what was rendered into the env maps is
// gone, and the 2D canvases the textures are drawn on come back blank: the field returned black, the chrome too.
// Everything drawn or rendered is made again then, a canvas also when only it was lost
const redraws=[];
function keepDrawn(c,fn){redraws.push(fn);c?.addEventListener('contextrestored',fn)}
canvas.addEventListener('webglcontextrestored',()=>{for(const fn of redraws)fn()});
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x0b0d12);
const camera=new THREE.PerspectiveCamera(38,1,0.05,50);

// (with the table and field baked, these lights fall only on the mallets and pucks: a softer sky keeps their
// colours from reading louder than the baked table's)
scene.add(new THREE.HemisphereLight(0xfdfbf4,0x2a2c38,V_B?1.1:1.5));
const sun=new THREE.DirectionalLight(0xffffff,1.7);sun.position.set(0.4,3,1.4);scene.add(sun);
// low fills so the cabinet sides and rails catch some light
const fillFront=new THREE.DirectionalLight(0xfff4e8,0.7);fillFront.position.set(0.3,0.5,3);scene.add(fillFront);
const fillSide=new THREE.DirectionalLight(0xe8f0ff,0.45);fillSide.position.set(-3,0.6,0.5);scene.add(fillSide);
// arcade ceiling: long fluorescent tubes the glossy rail, bolts and pucks can catch a highlight from.
// They must match blender/table.py's tubes (x, height, size): a reflection set elsewhere than the baked light
// read as misaligned
const TUBES={x:[-0.9,0,0.9],y:2.35,w:0.12,l:3.2};
// the red paint's gloss: seen straight down (2P) it mirrors the ceiling head-on and the red washed out to pink
// (even 0.2 lifted the red's green and blue into a dull brownish red)
const PAINT_GLOSS={flat:0},paintMats=[];
// the bake is kept a little under (so the red never clips in it, which turned the rail tops pink) and brought
// up here, where nothing clips: a rail top then shows about its own red
// (1.25 left the whole table dark; at 1.9 a rail top is a little over its own red, still well short of clipping)
const BAKE_GAIN=1.9;
let envTex=null;
// an env map rendered again (after a lost context) takes the old one's place on every material that mirrors it
function swapEnv(old,neu){
  scene.traverse(o=>{for(const m of [o.material].flat())if(m?.envMap===old)m.envMap=neu});
  if(scene.environment===old)scene.environment=neu;
  old.dispose();
}
function roomEnv(){
  const pm=new THREE.PMREMGenerator(renderer),env=new THREE.Scene();
  // a dim room under a lit ceiling (the same ceiling Blender lights the table with), so an up-facing chrome or
  // glossy face mirrors light, not black
  // (brighter than ~0.8 and the glossy playfield mirrors it as a white wash)
  env.background=new THREE.Color(0x1c1d22);
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(3,4),new THREE.MeshBasicMaterial({color:new THREE.Color(0.8,0.8,0.8),side:THREE.DoubleSide}));
  panel.position.set(0,2.4,0.4);panel.rotation.x=Math.PI/2;env.add(panel);
  // the same three tubes Blender lights the table with (TUBES), so the reflections sit over the baked light
  for(const x of TUBES.x){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(TUBES.w,TUBES.l),new THREE.MeshBasicMaterial({color:new THREE.Color(5,5,5)}));
    m.position.set(x,TUBES.y,0);m.rotation.x=Math.PI/2;env.add(m);
  }
  const t=pm.fromScene(env,0.02).texture;pm.dispose();return t;
}
if(V_B){
  envTex=roomEnv();
  scene.environment=envTex;scene.environmentIntensity=0.5;
  keepDrawn(null,()=>{const old=envTex;envTex=roomEnv();swapEnv(old,envTex)});
}

function canvasTex(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=renderer.capabilities.getMaxAnisotropy();
  // (setting the width clears the canvas and its drawing state, so a redraw starts as the first draw did)
  keepDrawn(c,()=>{c.width=w;draw(c.getContext('2d'),w,h);t.needsUpdate=true});
  return t;
}

// pro: PRO STAGE's field, its lines and logo a plain grey instead of red
function drawSurface(g,W,H,pro=false){
  const ink=pro?'#8e949c':'#c8231c';
  const px=W/(2*HW);
  g.fillStyle='#eceee6';g.fillRect(0,0,W,H);
  g.fillStyle='rgba(90,100,105,.38)';
  for(let y=12;y<H;y+=16)for(let x=12;x<W;x+=16){g.beginPath();g.arc(x,y,1.5,0,7);g.fill()}
  if(V_B){
    // only red and a soft grey on the field, and the one logo across the center line
    g.strokeStyle='rgba(120,124,130,.35)';g.lineWidth=3;
    for(const y of [H*0.25,H*0.75]){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
    g.strokeStyle=ink;g.lineWidth=5;
    // the logo is ~147 px wide; the line stops ~12 px (about a cap height) short of it on each side
    g.beginPath();g.moveTo(0,H/2);g.lineTo(W/2-86,H/2);g.moveTo(W/2+86,H/2);g.lineTo(W,H/2);g.stroke();
    g.lineWidth=3;
    g.beginPath();g.arc(W/2,0,GW*1.5*px,0,Math.PI);g.stroke();
    g.beginPath();g.arc(W/2,H,GW*1.5*px,Math.PI,2*Math.PI);g.stroke();
    g.fillStyle=ink;g.font='800 17px "Helvetica Neue",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.letterSpacing='3px';g.fillText('AIR HOCKEY',W/2+1.5,H/2);
    return;
  }
  g.strokeStyle='rgba(42,88,201,.5)';g.lineWidth=3;
  for(const y of [H*0.25,H*0.75]){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
  g.strokeStyle='#d8312b';g.lineWidth=6;
  g.beginPath();g.moveTo(0,H/2);g.lineTo(W,H/2);g.stroke();
  g.strokeStyle='#2a58c9';g.lineWidth=5;
  g.beginPath();g.arc(W/2,H/2,0.13*px,0,7);g.stroke();
  g.beginPath();g.arc(W/2,0,GW*1.5*px,0,Math.PI);g.stroke();
  g.beginPath();g.arc(W/2,H,GW*1.5*px,Math.PI,2*Math.PI);g.stroke();
}
const surfaceTex=canvasTex(512,1024,drawSurface);
// ?v=b goal: a low slot SLOT tall at the foot of the end rail
const SLOT=0.024;
const surface=new THREE.Mesh(new THREE.PlaneGeometry(2*HW,2*HL),
  new THREE.MeshStandardMaterial({map:surfaceTex,roughness:0.32,metalness:0}));
surface.rotation.x=-Math.PI/2;scene.add(surface);

// side rails are RT deep; the ends are END deep so the goal pocket has room for the drop
const RH=0.056,RT=V_B?0.085:0.06,END=0.1;
const railMat=new THREE.MeshStandardMaterial({color:0x23262e,roughness:0.5,metalness:0.25});
const frameMat=new THREE.MeshStandardMaterial({color:0x1d2027,roughness:0.32,metalness:0.55});
const rubberMat=new THREE.MeshStandardMaterial({color:0x0c0c0e,roughness:0.85});
const chromeMat=new THREE.MeshStandardMaterial({color:0xc9ced6,roughness:0.25,metalness:0.85});
const blackMat=new THREE.MeshBasicMaterial({color:0x050506});
const moldMat=new THREE.MeshStandardMaterial({color:0x121316,roughness:0.55});
function box(w,h,d,mat,x,y,z){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);scene.add(m);return m}
function cyl(r,h,mat,x,y,z,along){
  const m=new THREE.Mesh(new THREE.CapsuleGeometry(r,h,4,12),mat);m.position.set(x,y,z);
  if(along==='x')m.rotation.z=Math.PI/2;else if(along==='z')m.rotation.x=Math.PI/2;
  scene.add(m);return m;
}

// goal pocket: the rail opens full height into a black pocket, framed in chrome like the real machine
// the playfield runs on into the opening, then drops away into a black hole
const pocketTex=canvasTex(128,128,(g,W,H)=>{
  g.fillStyle='#000';g.fillRect(0,0,W,H);
  const lip=H*0.14;
  g.fillStyle='#e4e6de';g.fillRect(0,H-lip,W,lip);
  g.fillStyle='rgba(90,100,105,.38)';
  for(let y=H-lip+6;y<H;y+=10)for(let x=6;x<W;x+=10){g.beginPath();g.arc(x,y,1.2,0,7);g.fill()}
  const r=g.createLinearGradient(0,H-lip,0,H-lip+10);
  r.addColorStop(0,'rgba(0,0,0,.55)');r.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=r;g.fillRect(0,H-lip,W,10);
});

if(!V_B){
// rails: an extruded profile (upright inner face, rounded top, sloped outer face) in dark anodized metal,
// a black rubber bumper on the inside and a chrome strip along the top
function railGeo(depth,len){
  const s=new THREE.Shape();
  s.moveTo(0,0);s.lineTo(0,RH-0.014);s.quadraticCurveTo(0,RH,0.014,RH);
  s.lineTo(depth-0.024,RH);s.quadraticCurveTo(depth,RH,depth,RH-0.022);s.lineTo(depth,0);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:len,bevelEnabled:false,curveSegments:8});
  g.translate(0,0,-len/2);return g;
}
function railTrim(group,depth,len){
  const bump=new THREE.Mesh(new THREE.BoxGeometry(0.005,0.026,len),rubberMat);bump.position.set(-0.0025,0.016,0);
  const strip=new THREE.Mesh(new THREE.BoxGeometry((depth-0.04)*0.55,0.004,len),chromeMat);strip.position.set(0.014+(depth-0.04)/2,RH+0.001,0);
  group.add(bump,strip);
}
function rail(depth,len,x,z,alongX,flip){
  const grp=new THREE.Group();
  grp.add(new THREE.Mesh(railGeo(depth,len),frameMat));railTrim(grp,depth,len);
  grp.position.set(x,0,z);
  // local +x is outward from the playfield, local z runs along the rail
  if(alongX)grp.rotation.y=flip?Math.PI/2:-Math.PI/2;
  else if(flip)grp.rotation.y=Math.PI;
  scene.add(grp);return grp;
}
for(const s of [-1,1]){
  rail(RT,2*(HL+END),s*HW,0,false,s<0);
  for(const k of [-1,1])rail(END,HW-GW,k*(GW+HW)/2,s*HL,true,s<0);
  // chrome jambs either side of the opening
  for(const k of [-1,1])box(0.01,RH+0.004,END,chromeMat,k*(GW+0.005),(RH+0.004)/2,s*(HL+END/2));
  // pocket: the playfield's lip, then the black drop, a black back wall and a chrome bar along its top
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(2*GW,END),new THREE.MeshBasicMaterial({map:pocketTex}));
  floor.rotation.x=-Math.PI/2;if(s>0)floor.rotation.z=Math.PI;
  floor.position.set(0,0.0006,s*(HL+END/2));scene.add(floor);
  box(2*GW,RH,0.008,blackMat,0,RH/2,s*(HL+END-0.004));
  box(2*GW+0.02,0.01,0.01,chromeMat,0,RH+0.001,s*(HL+END-0.004));
}

// cabinet: red laminate apron with arcade stripes, chrome edge band, black T-molding and corner caps
const CW=2*HW+2*RT+0.04,CL=2*HL+2*END+0.04,AH=0.18;
function stripes(g,W,H){
  const r=g.createLinearGradient(0,0,0,H);
  r.addColorStop(0,'#b8261f');r.addColorStop(1,'#7d1715');
  g.fillStyle=r;g.fillRect(0,0,W,H);
  for(const [y0,y1,c] of [[0.6,0.68,'#f2c230'],[0.71,0.76,'#f07b23'],[0.79,0.815,'#f6e7c8']]){
    g.fillStyle=c;g.fillRect(0,H*y0,W,H*(y1-y0));
  }
  // a little wear along the top edge
  g.fillStyle='rgba(0,0,0,.18)';g.fillRect(0,0,W,H*0.04);
}
const sideTex=canvasTex(2048,180,(g,W,H)=>{
  stripes(g,W,H);
  g.save();g.translate(W*0.07,H*0.47);g.transform(1,0,-0.22,1,0,0);
  g.font='900 70px "Arial Black",Impact,Arial,sans-serif';g.textBaseline='alphabetic';
  g.fillStyle='rgba(0,0,0,.35)';g.fillText('AIR HOCKEY',5,5);
  g.fillStyle='#fff6e6';g.fillText('AIR HOCKEY',0,0);
  g.restore();
});
const endTex=canvasTex(1024,180,(g,W,H)=>{
  stripes(g,W,H);
  // coin door
  const dw=W*0.3,dx=(W-dw)/2,dy=H*0.12,dh=H*0.76;
  g.fillStyle='#9ea4ad';g.fillRect(dx-6,dy-6,dw+12,dh+12);
  g.fillStyle='#16171a';g.fillRect(dx,dy,dw,dh);
  for(const cx of [dx+dw*0.3,dx+dw*0.7]){
    g.fillStyle='#ff9a2a';g.shadowColor='#ff7a1a';g.shadowBlur=14;
    g.fillRect(cx-9,dy+dh*0.22,18,dh*0.34);g.shadowBlur=0;
    g.fillStyle='#000';g.fillRect(cx-2,dy+dh*0.25,4,dh*0.28);
  }
  g.fillStyle='#cfcfcf';g.font='700 15px Arial,sans-serif';g.textAlign='center';
  g.fillText('INSERT COIN',W/2,dy+dh*0.82);
});
const lam=t=>new THREE.MeshPhysicalMaterial({map:t,roughness:0.5,clearcoat:0.7,clearcoatRoughness:0.25});
const topMat=new THREE.MeshStandardMaterial({color:0x8f1d1c,roughness:0.5});
const apron=new THREE.Mesh(new THREE.BoxGeometry(CW,AH,CL),[lam(sideTex),lam(sideTex),topMat,moldMat,lam(endTex),lam(endTex)]);
apron.position.set(0,-AH/2-0.001,0);scene.add(apron);
// chrome band round the top edge, black molding along the bottom
for(const s of [-1,1]){
  box(0.006,0.02,CL,chromeMat,s*(CW/2+0.003),-0.011,0);
  box(CW,0.02,0.006,chromeMat,0,-0.011,s*(CL/2+0.003));
  cyl(0.009,CL,moldMat,s*CW/2,-AH+0.004,0,'z');
  cyl(0.009,CW,moldMat,0,-AH+0.004,s*CL/2,'x');
}
for(const sx of [-1,1])for(const sz of [-1,1]){
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(0.024,0.024,AH+0.012,20),moldMat);
  cap.position.set(sx*CW/2,-AH/2,sz*CL/2);scene.add(cap);
}
// legs
for(const sx of [-1,1])for(const sz of [-1,1])box(0.06,0.6,0.06,moldMat,sx*(CW/2-0.08),-AH-0.3,sz*(CL/2-0.12));
for(const sz of [-1,1])box(CW-0.16,0.04,0.04,moldMat,0,-AH-0.48,sz*(CL/2-0.12));
}

// scoreboard over the far end
const SEG={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'};
const scoreCanvas=document.createElement('canvas');scoreCanvas.width=512;scoreCanvas.height=160;
const scoreTex=new THREE.CanvasTexture(scoreCanvas);scoreTex.colorSpace=THREE.SRGBColorSpace;
function digit(g,n,x,y,w,h,on){
  const t=w*0.17,v=h/2-1.5*t;
  const R={a:[x+t,y,w-2*t,t],b:[x+w-t,y+t,t,v],c:[x+w-t,y+h/2+t/2,t,v],d:[x+t,y+h-t,w-2*t,t],
    e:[x,y+h/2+t/2,t,v],f:[x,y+t,t,v],g:[x+t,y+h/2-t/2,w-2*t,t]};
  for(const k in R){
    const lit=on&&n>=0&&SEG[n].includes(k);
    g.fillStyle=lit?'#ff3424':'#1d0807';g.shadowColor='#ff2a1a';g.shadowBlur=lit?16:0;
    g.fillRect(...R[k]);
  }
  g.shadowBlur=0;
}
// a 7-segment digit as LEDs under the playfield: soft red light, the unlit segments a faint ghost
function fieldDigit(g,n,x,y,w,h,on){
  const t=w*0.2,v=h/2-1.5*t,r=t/2;
  const R={a:[x+t,y,w-2*t,t],b:[x+w-t,y+t,t,v],c:[x+w-t,y+h/2+t/2,t,v],d:[x+t,y+h-t,w-2*t,t],
    e:[x,y+h/2+t/2,t,v],f:[x,y+t,t,v],g:[x+t,y+h/2-t/2,w-2*t,t]};
  for(const k in R){
    const lit=on&&SEG[n].includes(k),[sx,sy,sw,sh]=R[k];
    g.fillStyle=lit?'#ff2a1c':'rgba(255,42,28,.07)';g.shadowColor='rgba(255,40,24,.9)';g.shadowBlur=lit?28:0;
    g.beginPath();g.roundRect(sx+2,sy+2,sw-4,sh-4,r);g.fill();
  }
  g.shadowBlur=0;
}
function drawScore(a,b,hide=-1){
  const g=scoreCanvas.getContext('2d');
  g.fillStyle='#060607';g.fillRect(0,0,512,160);
  g.fillStyle='#6d6d72';g.font='600 20px Helvetica,Arial,sans-serif';g.textAlign='center';
  g.fillText('YOU',140,30);g.fillText('CPU',372,30);
  if(win>9){
    // two digits a side, the tens left dark under 10
    for(const [v,x0,i] of [[a,82,0],[b,314,1]]){
      digit(g,v>=10?Math.floor(v/10):-1,x0,44,52,100,hide!==i);digit(g,v%10,x0+64,44,52,100,hide!==i);
    }
  }else{digit(g,a,110,44,60,100,hide!==0);digit(g,b,342,44,60,100,hide!==1)}
  g.fillStyle='#2a2a2e';g.fillRect(251,86,10,10);g.fillRect(251,112,10,10);
  scoreTex.needsUpdate=true;
  fieldScore?.draw(a,b,hide);
}
// ?v=b: no board overhead; after each goal the score glows up through the playfield, each side in its own half
let fieldScore=null;
drawScore(0,0);
keepDrawn(scoreCanvas,()=>drawScore(score[0],score[1]));
if(!V_B){
  const board=new THREE.Group();board.position.set(0,0.25,-HL-END-0.06);board.rotation.x=-0.38;scene.add(board);
  board.add(new THREE.Mesh(new THREE.BoxGeometry(0.64,0.22,0.04),railMat));
  const face=new THREE.Mesh(new THREE.PlaneGeometry(0.6,0.1875),new THREE.MeshBasicMaterial({map:scoreTex}));
  face.position.z=0.021;board.add(face);
  for(const s of [-1,1]){
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.008,0.008,0.9,10),chromeMat);
    pole.position.set(s*0.3,-0.2,-HL-END-0.07);scene.add(pole);
  }
}

// ---------- casing B ----------
// the cabinet top is exactly the rail's outline, so nothing sticks out round the rail
const CAB={w:2*(HW+RT),l:2*(HL+END),r:0.11+0.006,h:0.3,taper:0.86};
let gate=null,endBoard=null;
// which table is shown, 'arcade' or 'pro' (setLook switches; it does nothing for the code-built casing)
let look='arcade',looks={},applyLook=()=>{},setLook=name=>{look=name};
if(V_B){
  const railRed=new THREE.MeshStandardMaterial({color:0xc8231c,roughness:0.34,metalness:0.05});
  const cabRed=new THREE.MeshStandardMaterial({color:0x9e1a15,roughness:0.55});
  const graphite=new THREE.MeshStandardMaterial({color:0x1b1c20,roughness:0.45,metalness:0.25});
  const BV=0.006,ND=END-0.022;

  // one continuous rail: wide flat top, big rounded outer corners, notched for the goals
  const OW=2*(HW+RT)-2*BV,OL=2*(HL+END)-2*BV,OR=0.11;
  const ring=new THREE.Shape();
  {
    const x=-OW/2,y=-OL/2,w=OW,h=OL,r=OR;
    ring.moveTo(x+r,y);ring.lineTo(x+w-r,y);ring.quadraticCurveTo(x+w,y,x+w,y+r);
    ring.lineTo(x+w,y+h-r);ring.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    ring.lineTo(x+r,y+h);ring.quadraticCurveTo(x,y+h,x,y+h-r);
    ring.lineTo(x,y+r);ring.quadraticCurveTo(x,y,x+r,y);
  }
  // the bevel shrinks the hole, so cut it a bevel wider
  const hw=HW+BV,hl=HL+BV,hole=new THREE.Path();
  hole.moveTo(-hw,-hl);hole.lineTo(hw,-hl);hole.lineTo(hw,hl);hole.lineTo(-hw,hl);hole.lineTo(-hw,-hl);
  ring.holes.push(hole);
  const ringGeo=new THREE.ExtrudeGeometry(ring,{depth:RH-2*BV,bevelEnabled:true,bevelThickness:BV,bevelSize:BV,bevelSegments:3,curveSegments:16});
  ringGeo.rotateX(-Math.PI/2);
  const rails=new THREE.Mesh(ringGeo,railRed);rails.position.y=BV;scene.add(rails);

  // small steel bolt heads along the rail top
  const boltGeo=new THREE.CylinderGeometry(0.0065,0.0065,0.003,14);
  const bolt=(x,z)=>{const b=new THREE.Mesh(boltGeo,chromeMat);b.position.set(x,RH+0.0015,z);scene.add(b)};
  for(const s of [-1,1]){
    for(let z=-HL+0.1;z<=HL-0.1+1e-6;z+=(2*HL-0.2)/8)bolt(s*(HW+RT/2),z);
    for(const x of [-0.4,-0.27,0.27,0.4])bolt(x,s*(HL+END*0.55));
  }

  // goal: a low slot at the foot of the end rail, black inside, and over it a steel strip bent round the rail's
  // edge (inner face and top), the goal's width, so it reads from either end
  const pitMat=new THREE.MeshBasicMaterial({color:0x000000});
  const trim=new THREE.Shape();
  {
    // (u, y): u outward from the playfield's edge
    const t=0.0035,ri=BV,ro=BV+t,cu=ri,cy=RH-ri;
    trim.moveTo(-t,SLOT);
    for(let i=0;i<=6;i++){const a=Math.PI-Math.PI/2*i/6;trim.lineTo(cu+ro*Math.cos(a),cy+ro*Math.sin(a))}
    trim.lineTo(0.034,RH+t);trim.lineTo(0.034,RH);
    for(let i=0;i<=6;i++){const a=Math.PI/2+Math.PI/2*i/6;trim.lineTo(cu+ri*Math.cos(a),cy+ri*Math.sin(a))}
    trim.lineTo(0,SLOT);
  }
  for(const s of [-1,1]){
    const m=new THREE.Mesh(new THREE.BoxGeometry(2*GW,SLOT,0.04),pitMat);m.position.set(0,SLOT/2,s*(HL+0.018));scene.add(m);
    const g=new THREE.ExtrudeGeometry(trim,{depth:2*GW,bevelEnabled:false});g.translate(0,0,-GW);g.rotateY(-s*Math.PI/2);
    const pl=new THREE.Mesh(g,chromeMat);pl.position.z=s*HL;scene.add(pl);
  }

  // cabinet: plain red, a rounded rectangle under the rail that narrows toward the floor
  {
    const n=160,o=new THREE.Shape(),x=-CAB.w/2,y=-CAB.l/2,w=CAB.w,h=CAB.l,r=CAB.r;
    o.moveTo(x+r,y);o.lineTo(x+w-r,y);o.quadraticCurveTo(x+w,y,x+w,y+r);
    o.lineTo(x+w,y+h-r);o.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    o.lineTo(x+r,y+h);o.quadraticCurveTo(x,y+h,x,y+h-r);
    o.lineTo(x,y+r);o.quadraticCurveTo(x,y,x+r,y);
    const ring=o.getSpacedPoints(n).slice(0,n),pos=[],idx=[];
    for(const p of ring)pos.push(p.x,0,p.y);
    for(const p of ring)pos.push(p.x*CAB.taper,-CAB.h,p.y*CAB.taper);
    for(let i=0;i<n;i++){const j=(i+1)%n;idx.push(i,j,i+n,j,j+n,i+n)}
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
    const cab=new THREE.Mesh(g,cabRed);cab.position.y=-0.001;scene.add(cab);
  }
  // legs with steel feet
  const legGeo=new THREE.CylinderGeometry(0.06,0.042,0.5,4,1);legGeo.rotateY(Math.PI/4);
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=sx*(CAB.w/2*CAB.taper-0.08),z=sz*(CAB.l/2*CAB.taper-0.12);
    const leg=new THREE.Mesh(legGeo,graphite);leg.position.set(x,-CAB.h-0.25,z);scene.add(leg);
    const foot=new THREE.Mesh(new THREE.CylinderGeometry(0.032,0.036,0.02,20),chromeMat);foot.position.set(x,-CAB.h-0.51,z);scene.add(foot);
  }

  // landscape: scoreboard on a thin black gate over the center line, readable from both ends
  gate=new THREE.Group();scene.add(gate);
  const gx=CAB.w/2+0.016,top=0.64;
  for(const s of [-1,1]){
    const post=new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.012,top+0.2,14),graphite);
    post.position.set(s*gx,(top-0.2)/2,0);gate.add(post);
  }
  const beam=new THREE.Mesh(new THREE.BoxGeometry(2*gx+0.024,0.024,0.024),graphite);beam.position.y=top;gate.add(beam);
  const sb=new THREE.Mesh(new THREE.BoxGeometry(0.62,0.19,0.07),graphite);sb.position.y=top-0.11;gate.add(sb);
  for(const s of [-1,1]){
    const f=new THREE.Mesh(new THREE.PlaneGeometry(0.58,0.17),new THREE.MeshBasicMaterial({map:scoreTex}));
    f.position.z=s*0.036;if(s<0)f.rotation.y=Math.PI;sb.add(f);
  }
  // portrait: seen from above the gate would sit on the field, so the board stands at the far end instead
  endBoard=new THREE.Group();scene.add(endBoard);
  const eb=new THREE.Group();eb.position.set(0,0.25,-CAB.l/2-0.05);eb.rotation.x=-0.38;endBoard.add(eb);
  eb.add(new THREE.Mesh(new THREE.BoxGeometry(0.64,0.22,0.04),graphite));
  const ef=new THREE.Mesh(new THREE.PlaneGeometry(0.6,0.1875),new THREE.MeshBasicMaterial({map:scoreTex}));
  ef.position.z=0.021;eb.add(ef);
  for(const s of [-1,1]){
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.012,0.9,14),graphite);
    pole.position.set(s*0.3,-0.2,-CAB.l/2-0.06);endBoard.add(pole);
  }

  // the Blender-built casing (blender/table.py) replaces all of the above once it loads; until then, or if it
  // fails, the code-built one stands in. The digit faces stay the game's own planes.
  // the score, lit from under the playfield: one LED panel per half, dark in play, lit for a moment after each goal
  fieldScore={
    sides:[0,1].map(i=>{
      const c=document.createElement('canvas');c.width=512;c.height=512;
      const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=renderer.capabilities.getMaxAnisotropy();
      const m=new THREE.Mesh(new THREE.PlaneGeometry(2*HW,HL),new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:0,depthWrite:false}));
      m.rotation.x=-Math.PI/2;m.position.set(0,0.0004,i===0?HL/2:-HL/2);scene.add(m);
      c.addEventListener('contextrestored',()=>drawScore(score[0],score[1]));
      return {c,tex,m,show:0};
    }),
    draw(a,b,hide){
      [a,b].forEach((v,i)=>{
        const S=this.sides[i],g=S.c.getContext('2d'),on=hide!==i;
        g.clearRect(0,0,512,512);
        // both read upright from the player's end, a little toward the center line;
        // in 2P the far half turns round to read upright for player 2
        const turn=twoP&&i===1;
        g.save();if(turn){g.translate(256,256);g.rotate(Math.PI);g.translate(-256,-256)}
        const cy=i===0||turn?0.42*512:0.58*512,w=112,h=220,gap=34;
        const ds=v>=10?[Math.floor(v/10),v%10]:[v];
        const x0=256-(ds.length*w+(ds.length-1)*gap)/2;
        ds.forEach((d,k)=>fieldDigit(g,d,x0+k*(w+gap),cy-h/2,w,h,on));
        g.restore();
        S.tex.needsUpdate=true;
      });
    },
  };
  fieldScore.draw(0,0);
  // the chrome's own room to mirror: a dim ceiling lined with bright tubes, light grey walls with a bright band
  // at eye height, a dark floor. Nothing in it is black where a trim's top or its field-side edge looks, so the
  // metal can be a sharp mirror (stronger than the red paint's gloss, as metal should be) without black patches
  const chromeRoom=()=>{
    const pm=new THREE.PMREMGenerator(renderer),room=new THREE.Scene();
    room.background=new THREE.Color(0.42,0.43,0.46);
    const flat=(w,d,c,y)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({color:new THREE.Color(c,c,c),side:THREE.DoubleSide}));
      m.position.y=y;m.rotation.x=Math.PI/2;room.add(m);return m};
    // (with only the three tubes most of a trim mirrors the ceiling between them: at 0.3 it read dark grey)
    flat(12,12,0.75,2.4);flat(12,12,0.08,-1.2);
    for(const x of TUBES.x)flat(TUBES.w,TUBES.l,6,TUBES.y).position.x=x;
    const band=new THREE.Mesh(new THREE.CylinderGeometry(5,5,0.5,48,1,true),
      new THREE.MeshBasicMaterial({color:new THREE.Color(1.8,1.8,1.8),side:THREE.BackSide}));
    band.position.y=0.6;room.add(band);
    const t=pm.fromScene(room,0.01).texture;pm.dispose();return t;
  };
  let chromeEnv=chromeRoom();
  keepDrawn(null,()=>{const old=chromeEnv;chromeEnv=chromeRoom();swapEnv(old,chromeEnv)});
  const proxyMats=[railRed,cabRed,graphite,chromeMat,pitMat,blackMat];
  // the tables: ARCADE's red one, and PRO STAGE's, the same table in black (blender/table.py with AH_VARIANT=black
  // AH_PAINT=1c1d21 AH_CAB=141518; navy and gunmetal were tried beside it), loaded the first time PRO STAGE is played
  const PRO_FINISH='black';
  const loadLook=(name,suffix,pro)=>{
    const L=looks[name]={group:new THREE.Group(),tex:null,ready:false};L.group.visible=false;scene.add(L.group);
    new GLTFLoader().load(`models/table${suffix}.glb`,gltf=>{
      for(const m of proxyMats)m.visible=false;
      // the atlas already holds the table lit by Blender's ceiling (bake.py: albedo x light), so it is shown as
      // it is (emissive) and the scene's lights add only gloss and reflections. Chrome keeps its baked silver
      // as colour so its reflections stay silver
      gltf.scene.traverse(o=>{
        if(!o.isMesh||!o.material.map)return;
        const m=o.material;
        // chrome (goal trims, bolts, feet): a polished metal mirroring chromeEnv. Not the bake (its tiny islands in
        // the atlas bled in blotches), not the room's env (its dark walls turned the field-side edge grey and the
        // top white), not a matcap (a painted gloss that never moves, weaker than the red paint's)
        if(/chrome/.test(o.name)){
          o.material=new THREE.MeshStandardMaterial({color:0xe6e9ee,metalness:1,roughness:0.12,envMap:chromeEnv,envMapIntensity:1});
          return;
        }
        m.emissiveMap=m.map;m.emissive.set(0xffffff);m.emissiveIntensity=BAKE_GAIN;m.color.set(0x000000);
        // the paint is glossy: the ceiling tubes run along the rail tops as thin white lines
        if(/paint/.test(o.name)){m.roughness=0.1;m.envMap=envTex;m.envMapIntensity=twoP?PAINT_GLOSS.flat:1;paintMats.push(m)}
        m.needsUpdate=true;
      });
      for(const node of [...gltf.scene.children]){
        // (the scoreboard housings are still in the file, no longer shown)
        if(/^(gate|endboard)/.test(node.name))node.visible=false;
        L.group.attach(node);
      }
      L.ready=true;applyLook();
    },undefined,e=>console.warn(`table${suffix}.glb:`,e));
    // the playfield under the same lamps as the table: Blender's light on it (rail shadows and all) multiplied
    // into the field's canvas, shown as it is like the table; only a faint gloss comes from the scene
    // (the field is drawn here afresh, not copied from surfaceTex's canvas, which may itself still be blank then)
    new THREE.ImageLoader().load(`models/field-light${suffix}.png`,img=>{
      const {width:W,height:H}=surfaceTex.image,c=document.createElement('canvas');
      const bake=()=>{c.width=W;c.height=H;const g=c.getContext('2d');drawSurface(g,W,H,pro);g.globalCompositeOperation='multiply';g.drawImage(img,0,0,W,H)};
      bake();
      const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();
      keepDrawn(c,()=>{bake();t.needsUpdate=true});
      L.tex=t;applyLook();
    });
  };
  // the look shown: the one asked for once both its table and its field are in, the other until then
  applyLook=()=>{
    const want=looks[look]?.ready&&looks[look].tex?look:'arcade',L=looks[want];
    for(const k in looks)looks[k].group.visible=k===want&&looks[k].ready;
    if(!L?.tex)return;
    // (lit in real time the field used to read a touch brighter than its own colour; 1.06 keeps that)
    const m=surface.material;m.emissiveMap=L.tex;m.emissive.set(0xffffff);m.emissiveIntensity=1.06;m.color.set(0x000000);
    m.envMap=envTex;m.envMapIntensity=0.25;m.needsUpdate=true;
  };
  if(!location.search.includes('proxy')){
    loadLook('arcade','',false);
    setLook=name=>{look=name;if(name==='pro'&&!looks.pro)loadLook('pro','-'+PRO_FINISH,true);applyLook()};
  }
}

// blob shadows
const shadowTex=canvasTex(128,128,(g)=>{
  const r=g.createRadialGradient(64,64,0,64,64,64);
  r.addColorStop(0,'rgba(0,0,0,.42)');r.addColorStop(0.55,'rgba(0,0,0,.25)');r.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=r;g.fillRect(0,0,128,128);
});
function blob(size){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(size,size),
    new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));
  m.rotation.x=-Math.PI/2;scene.add(m);return m;
}

// mallets: a disc and a short flat-topped knob
const malletGeo=new THREE.LatheGeometry([
  [0,0],[MR-0.004,0],[MR,0.004],[MR,0.016],[MR-0.004,0.02],[MR*0.46,0.02],[MR*0.46,0.054],[MR*0.43,0.058],[0,0.058],
].map(([x,y])=>new THREE.Vector2(x,y)),56);
function malletMesh(color){
  // glossy moulded plastic under the same three ceiling tubes as the table (a clear coat mirrors them)
  const m=new THREE.Mesh(malletGeo,new THREE.MeshPhysicalMaterial({color,roughness:0.45,clearcoat:0.7,clearcoatRoughness:0.08,
    envMap:envTex,envMapIntensity:1}));
  scene.add(m);return m;
}
const MALLET_BLUE=0x2d63d8,MALLET_YELLOW=0xf0b72a;
const meMesh=malletMesh(MALLET_BLUE),cpuMesh=malletMesh(MALLET_YELLOW);
// online, the one who made the room is blue and the one who came in is yellow, on both screens (seatSwap: this side is yellow)
function paintMallets(swap){meMesh.material.color.setHex(swap?MALLET_YELLOW:MALLET_BLUE);cpuMesh.material.color.setHex(swap?MALLET_BLUE:MALLET_YELLOW)}
const meShadow=blob(MR*2.8),cpuShadow=blob(MR*2.8);
// puck: glossy red polycarbonate, chamfered edge and a shallow ring pressed into the top
const PH=0.013,PUCK_RED=new THREE.Color(0xd8261f);
const puckGeo=new THREE.LatheGeometry([
  [0,0],[PR-0.003,0],[PR,0.003],[PR,PH-0.003],[PR-0.003,PH],[PR*0.8,PH],[PR*0.77,PH-0.0018],[PR*0.7,PH-0.0018],[PR*0.67,PH],[0,PH],
].map(([x,y])=>new THREE.Vector2(x,y)),64);
// up to three pucks for MULTI PUCK; pucks[0] is the one used in normal play
const pucks=[0,1,2].map(()=>{
  const mesh=new THREE.Mesh(puckGeo,new THREE.MeshPhysicalMaterial({color:0xd8261f,roughness:0.32,clearcoat:0.8,clearcoatRoughness:0.08,
    envMap:envTex,envMapIntensity:1}));
  mesh.visible=false;scene.add(mesh);
  return {x:0,z:0,vx:0,vz:0,y:0,tilt:0,shade:1,live:false,visible:false,anim:null,mesh,shadow:blob(PR*2.8),hist:[]};
});
const puck=pucks[0];
puck.visible=true;

// ---------- camera fit ----------
const fitPts=[
  [-HW-RT,0,HL+END],[HW+RT,0,HL+END],[-HW-RT,0,-HL-END],[HW+RT,0,-HL-END],
  [-HW-RT,-0.07,HL+END],[HW+RT,-0.07,HL+END],
].map(p=>new THREE.Vector3(...p));
// the scoreboard's top corners: over the center (gate) or at the far end
const gatePts=[[-0.31,0.65,0],[0.31,0.65,0]].map(p=>new THREE.Vector3(...p));
const endPts=[[-0.33,0.36,-HL-END-0.03],[0.33,0.36,-HL-END-0.03]].map(p=>new THREE.Vector3(...p));
const EYE={h:0.75,back:0.35,look:-0.15};
const camBase=new THREE.Vector3();
// 2P on one device: the table seen straight down, flat, its length along the screen's long side.
// Portrait: player 1 (+z) at the bottom. Landscape: player 1 on the right, player 2 on the left
const flat=new THREE.OrthographicCamera(-1,1,1,-1,0.1,10);
function fitFlat(w,h){
  const land=w>h,m=1.03,A=w/h,ax=(HW+RT)*m,az=(HL+END)*m;
  let hw=land?az:ax,hh=land?ax:az;
  if(hw/hh<A)hw=hh*A;else hh=hw/A;
  Object.assign(flat,{left:-hw,right:hw,top:hh,bottom:-hh});
  // looking down -y: up (0,0,-1) puts +x to the right; up (1,0,0) puts +z to the right
  flat.position.set(0,3,0);flat.up.set(land?1:0,0,land?0:-1);flat.lookAt(0,0,0);
  flat.updateProjectionMatrix();flat.updateMatrixWorld();
  document.body.classList.toggle('land',land);
}
let redraw=true;
function fit(){
  redraw=true;
  const w=innerWidth,h=innerHeight;
  renderer.setSize(w,h,false);
  fitFlat(w,h);
  camera.aspect=w/h;camera.clearViewOffset();
  const portrait=h>w;
  if(gate){gate.visible=false;endBoard.visible=false}
  const pts=V_B?fitPts:[...fitPts,...endPts];
  // a tall phone plays best from high above, almost a top view
  camera.fov=38;
  const elev=1.13,target=new THREE.Vector3(0,0,0.05);
  const dir=new THREE.Vector3(0,Math.sin(elev),Math.cos(elev));
  const place=d=>{camera.position.copy(target).addScaledVector(dir,d);camera.lookAt(target);
    camera.updateProjectionMatrix();camera.updateMatrixWorld()};
  const bounds=()=>{let x0=9,x1=-9,y0=9,y1=-9;
    for(const p of pts){if(!portrait&&p.y<0)continue;const v=p.clone().project(camera);x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y)}
    return {x0,x1,y0,y1}};
  const fits=b=>b.x1-b.x0<1.9&&b.y1-b.y0<1.86;
  if(portrait){
    let lo=0.5,hi=30;
    for(let i=0;i<32;i++){const d=(lo+hi)/2;place(d);if(fits(bounds()))hi=d;else lo=d}
    place(hi);
  }else{
    // a person's eyes: ~75cm above the table, a step back from the near rail; widen the lens until it all fits
    camera.position.set(0,EYE.h,HL+END+EYE.back);camera.lookAt(0,0,EYE.look);
    let lo=20,hi=110;
    for(let i=0;i<32;i++){camera.fov=(lo+hi)/2;camera.updateProjectionMatrix();camera.updateMatrixWorld();
      if(fits(bounds()))hi=camera.fov;else lo=camera.fov}
    camera.fov=hi;camera.updateProjectionMatrix();
  }
  const b=bounds(),cy=(b.y0+b.y1)/2;
  camera.setViewOffset(w,h,0,-cy*h/2,w,h);
  camBase.copy(camera.position);
}
addEventListener('resize',fit);fit();

// ---------- state ----------
const me={x:0,z:HL-0.2,vx:0,vz:0,tx:0,tz:HL-0.2,sx:0,sz:HL-0.2,maxV:0};
const cpu={x:0,z:-HL+0.2,vx:0,vz:0,tx:0,tz:-HL+0.2,maxV:3};
let level=1,mode='menu',score=[0,0],gameTime=0,timers=[];
// multi: the MULTI PUCK round in play; nextMulti: the total score that brings the next one
let multi=false,nextMulti=6;
const after=(sec,fn)=>timers.push({t:gameTime+sec,fn});
const livePucks=()=>pucks.filter(p=>p.live);

// ---------- replay ----------
// PRO STAGE's deciding goal is shown again from three cameras. Nothing is simulated again: through PRO's play the
// puck and both mallets are written down every frame (the last 4 s), with the times of the hits and the goal, and
// the replay puts them back where they were while only the camera moves. Slow motion steps between the frames
// written; each hit is heard once, as it was, at its moment
const tape=[],tapeEvents=[],TAPE_SEC=4;
let replay=null,ending=null,replayAll=false;
// ?debug: __ah.squareBlocks=true plays as before the stall fix below (the PV's PRO match was recorded so)
let squareBlocks=false;
const taping=()=>stage==='pro'&&!twoP&&(mode==='play'||mode==='goal');
function tapeFrame(){
  const p=puck;
  tape.push([gameTime,p.x,p.z,p.y,p.tilt||0,p.shade??1,p.visible?1:0,me.x,me.z,cpu.x,cpu.z]);
  while(tape.length&&tape[0][0]<gameTime-TAPE_SEC)tape.shift();
}
// f: 'hit' (sound.hit's v, x, kind, and who for a mallet) or 'goal' (sound.goal's x, v)
function tapeSound(f,a,who){
  if(!taping())return;
  tapeEvents.push({t:gameTime,f,a,who});
  while(tapeEvents.length&&tapeEvents[0].t<gameTime-TAPE_SEC)tapeEvents.shift();
}
// the table as it was at time t
function tapeAt(t){
  let i=0;while(i<tape.length-2&&tape[i+1][0]<t)i++;
  const a=tape[i],b=tape[i+1]||a,k=b[0]>a[0]?clamp((t-a[0])/(b[0]-a[0]),0,1):0,l=j=>a[j]+(b[j]-a[j])*k;
  Object.assign(puck,{x:l(1),z:l(2),y:l(3),tilt:l(4),shade:l(5),visible:!!a[6]});
  me.x=l(7);me.z=l(8);cpu.x=l(9);cpu.z=l(10);
}
// a lens about 60° across, whichever way the screen is turned. On a tall screen what the camera looks at is moved
// up by `up` of the height (centred, a third of the picture was the dark over the table's far end)
function replayLens(up=0.14){
  const w=innerWidth,h=innerHeight,A=w/h;
  camera.up.set(0,1,0);
  camera.fov=clamp(2*Math.atan(Math.tan(31*Math.PI/180)/A)*180/Math.PI,36,80);
  if(A<1)camera.setViewOffset(w,h,0,h*up,w,h);else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
// where the puck was at tape time t (for the trail)
function tapePuck(t){
  let i=0;while(i<tape.length-2&&tape[i+1][0]<t)i++;
  const a=tape[i],b=tape[i+1]||a,k=b[0]>a[0]?clamp((t-a[0])/(b[0]-a[0]),0,1):0,l=j=>a[j]+(b[j]-a[j])*k;
  return {x:l(1),z:l(2),y:l(3),v:!!a[6]};
}
// the replay's trail (fainter further back) and its white flash. The trail's meshes are made on the first replay:
// THREE's ids draw Math.random, and made at load they changed the PV's seeded matches from the serve on
const ghosts=[];
const makeGhosts=()=>{if(!ghosts.length)for(let i=0;i<6;i++){
  const m=new THREE.Mesh(puckGeo,new THREE.MeshBasicMaterial({color:0xff5a4a,transparent:true,opacity:0.38*(1-i/6),depthWrite:false}));
  m.visible=false;m.renderOrder=1;scene.add(m);ghosts.push(m);
}};
const flashEl=Object.assign(document.createElement('div'),{style:'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:5'});
document.body.appendChild(flashEl);
function startReplay(scorer,done){
  const g=tapeEvents.findLast(e=>e.f==='goal');
  if(!g||tape.length<2){done();return}
  const hitE=tapeEvents.findLast(e=>e.f==='hit'&&e.a[2]==='mallet'&&e.who===scorer&&e.t<=g.t);
  const t0=tape[0][0],hit=hitE?hitE.t:g.t-0.6,from=t=>Math.max(t0,t);
  // 1: from behind the goal, as it came (1x, from before the shot). 2 is short, so its カシャン comes one beat (BEAT
  // s) after 1's: alongside, slowed only as far as it still shows the shot (1/2 at most). 3 comes two beats after 2
  // (2026-11-04: "just slower, no punch" at one beat and 1/4): by the goal mouth, very slow from just after the
  // shot while the camera closes in, then 1x for the last moment, the camera there as the puck goes in
  const BEAT=1.3,TAIL=0.45,lead=BEAT-TAIL,r2=clamp((g.t-hit+0.1)/lead,0.5,0.8);
  // pass 3: slow (rate `slow`) until `fast` s of tape before the goal, ramping to 1x over RAMP s of tape; on the
  // goal (SHY s of tape short of it) the picture stops for HOLD s, flashing white, and goes on with the カシャン (still two beats after 2's)
  const FAST=0.14,RAMP=0.04,HOLD=0.15,SHY=0.03,pre=2*BEAT-TAIL-HOLD-SHY,slowReal=pre-RAMP/0.6-(FAST-RAMP-SHY);
  const span=clamp(g.t-FAST-(hit+0.03),0.24,0.6),slow=span/slowReal;
  const passes=[
    {cam:'goal',from:from(hit-0.9),to:g.t+TAIL,rate:1},
    {cam:'side',from:from(g.t-lead*r2),to:g.t+TAIL*r2,rate:r2},
    {cam:'mouth',from:from(g.t-FAST-span),to:g.t+0.3,rate:slow,ramp:{at:g.t-FAST,len:RAMP,goal:g.t,pre,hold:HOLD,shy:SHY}},
  ];
  makeGhosts();
  replay={scorer,passes,i:-1,done,dir:scorer===0?-1:1,gx:g.a[0],look:new THREE.Vector3(),side:0};
  mode='replay';for(const q of pucks)if(q!==puck)q.visible=false;
  // (the score in the playfield, just shown for this goal, would sit in the shot)
  if(fieldScore)for(const S of fieldScore.sides)S.show=0;
  sound.glide(0,0);
  banner('REPLAY',0.9);
  replayLens();nextPass();
}
function nextPass(){
  const R=replay;
  if(++R.i>=R.passes.length){endReplay();return}
  const P=R.passes[R.i];
  R.rt=P.from;R.pt=0;R.held=0;R.step=0;R.ev=tapeEvents.findIndex(e=>e.t>=P.from);if(R.ev<0)R.ev=tapeEvents.length;
  tapeAt(R.rt);R.cut=true;
}
function endReplay(){
  const R=replay;if(!R)return;
  replay=null;mode='goal';
  for(const m of ghosts)m.visible=false;flashEl.style.opacity=0;
  fit();
  R.done();
}
function replayStep(dt){
  const R=replay,P=R.passes[R.i];
  replayLens();
  // a ramped pass: slow, up to 1x just before the goal, a little slow again after it
  const Z=P.ramp;let rate=!Z?P.rate:R.rt<Z.at?P.rate:R.rt<Z.at+Z.len?P.rate+(1-P.rate)*(R.rt-Z.at)/Z.len:R.rt<Z.goal+0.06?1:0.3;
  // the stop just before the goal (the puck still in sight, the カシャン not yet heard) for Z.hold s, with the flash
  if(Z&&!R.held&&R.rt+dt*rate>=Z.goal-Z.shy){R.rt=Z.goal-Z.shy;R.held=Z.hold;R.flash=1}
  if(R.held>0){rate=0;R.held-=dt;if(R.held<=0)R.held=-1}
  R.rt+=dt*rate;R.pt+=dt;if(rate>0)R.step=dt*rate;
  R.flash=Math.max(0,(R.flash||0)-dt/0.35);flashEl.style.opacity=(0.8*R.flash**1.5).toFixed(3);
  while(R.ev<tapeEvents.length&&tapeEvents[R.ev].t<=R.rt){
    const e=tapeEvents[R.ev++];
    if(e.f==='goal')sound.goal(...e.a);else sound.hit(...e.a);
  }
  if(R.rt>=P.to){nextPass();if(!replay)return}
  tapeAt(R.rt);
  // a ramped pass: the puck trails where it was over the last frames shown (close behind while slow, a short streak at 1x,
  // held still with the picture)
  for(let i=0;i<ghosts.length;i++){
    const st=Math.min(2*R.step,0.008),q=R.passes[R.i].ramp&&st>0&&R.pt>0.05?tapePuck(R.rt-(i+1)*st):null;const m=ghosts[i];
    m.visible=!!q&&q.v;if(q)m.position.set(q.x,0.0006+q.y,q.z);
  }
  const Q=R.passes[R.i],d=R.dir,at=new THREE.Vector3(puck.x,0.01,puck.z);
  // (a ramped pass looks more and more at the goal mouth: at 1x the puck outran the camera, half out of the picture)
  if(Q.ramp)at.lerp(new THREE.Vector3(R.gx,0.01,d*(HL-0.06)),clamp(R.pt/Q.ramp.pre,0,1)**3);
  // the camera follows the puck a little behind it, and is on it at once after a cut
  if(R.cut){R.look.copy(at);R.side=puck.z;R.cut=false}
  else{R.look.lerp(at,1-Math.exp(-dt*(Q.ramp?30:Q.cam==='mouth'?14:Q.rate<1?6:10)));R.side+=(puck.z-R.side)*(1-Math.exp(-dt*4))}
  if(Q.cam==='goal')camera.position.set(R.look.x*0.3,0.4,d*(HL+END+0.32));
  else if(Q.cam==='side')camera.position.set(HW+RT+0.28,0.3,R.side*0.85);
  // the goal mouth from just outside the side rail by it, on the side the puck comes in by (from in front of the
  // goal the defending mallet stood in the way)
  // (a ramped pass starts drawn back, further out, higher and up the table, and closes in faster and faster)
  else{const u=Q.ramp?1-clamp(R.pt/Q.ramp.pre,0,1)**2:0,s=R.gx>0?1:-1;
    camera.position.set(s*(HW+0.12+0.22*u),0.24+0.16*u,d*(HL-0.12-0.45*u))}
  camera.lookAt(R.look);
}
// the end of a PRO match, before the result: the camera comes down to the table. WIN: it circles the winner's
// mallet, drawing back. LOSE: it looks up at the other side's mallet from low on the table, and holds there
function startEnding(won){
  ending={won,t:0};
  replayLens();
}
// (the lens is set again every frame: a resize runs fit(), which puts the play camera's back)
function endingStep(dt){
  const E=ending;E.t+=dt;
  replayLens(E.won?0.14:0.3);
  const k=1-Math.pow(1-clamp(E.t/2.4,0,1),3);
  if(E.won){
    const a=-0.5+k*1.7,r=0.22+k*0.4,h=0.09+k*0.3;
    camera.position.set(me.x+Math.sin(a)*r,h,me.z+Math.cos(a)*r);
    camera.lookAt(me.x,0.03,me.z);
  }else{
    const r=0.7-k*0.25;
    camera.position.set(cpu.x*0.7+0.05,0.05,cpu.z+r);
    camera.lookAt(cpu.x,0.06+k*0.02,cpu.z);
  }
}

// ---------- physics ----------
const lastSnd={};
function snd(key,v,x,kind){
  if(v<0.12)return;
  const t=performance.now();if(t-(lastSnd[key]||0)<45)return;lastSnd[key]=t;
  sound.hit(v,x,kind);tapeSound('hit',[v,x,kind]);
}
// PRO: the speed the player's swing sent the puck at, read out at the top of the screen for a moment, and the
// match's fastest for the result. The table is ~2.2 m long (2 units): 1 unit/s is 3.96 km/h. Only a swing counts
// (a mallet held still in front of an 85 km/h shot sends most of it back: that was not the player's)
const KMH=3.96,speedEl=document.getElementById('speed'),clockEl=document.getElementById('clock');
let topKmh=0,speedT=-9,speedShown=0;
function showSpeed(s){
  const k=Math.round(s*KMH);
  if(k<15)return;
  if(k>topKmh)topKmh=k;
  // a puck pushed along is hit several times in a row: the readout keeps the fastest of them
  if(gameTime-speedT<0.3&&k<=speedShown)return;
  speedT=gameTime;speedShown=k;speedEl.textContent=k+' km/h';speedEl.classList.add('show');
}
// the official rules' 7 seconds: a puck that has come into a half has to be sent back over the center line
// within 7 seconds, or it goes to the other side. (Without it a player ahead could sit on the puck for good.)
// The player's last 3 seconds are counted down under the speed readout
let holdSide=0,holdT=0;
const sevenSec=()=>stage==='pro'&&bestOf>1&&!twoP;
function holdClock(dt){
  let text='';
  if(mode==='play'&&sevenSec()){
    const side=puck.z>=0?0:1;
    if(side!==holdSide){holdSide=side;holdT=0}
    holdT+=dt;
    if(holdT>=7){
      mode='goal';puck.live=false;puck.visible=false;
      banner('7 SECONDS',1.1);sound.beep();
      after(1.3,()=>serve(1-side));
    }else if(side===0&&holdT>=4&&!DEMO)text=String(Math.ceil(7-holdT));
  }
  if(clockEl.textContent!==text)clockEl.textContent=text;
}
function capPuck(p){
  const s=Math.hypot(p.vx,p.vz);
  if(s>maxPuck){p.vx*=maxPuck/s;p.vz*=maxPuck/s}
}
function moveMallet(m,maxV,h,zMin,zMax){
  const tx=clamp(m.sx??m.tx,-HW+MR,HW-MR),tz=clamp(m.sz??m.tz,zMin,zMax);
  let dx=tx-m.x,dz=tz-m.z;const d=Math.hypot(dx,dz),lim=maxV*h;
  if(d>lim){dx*=lim/d;dz*=lim/d}
  m.vx=dx/h;m.vz=dz/h;m.x+=dx;m.z+=dz;
  if(accel){
    // PRO: the mallet stays right with the hand (holding it back to a hand's acceleration read as lag), but what
    // it can put into the puck is a swing's: its swing speed is what a hand speeding up at accel would have over
    // the way it has come (v² = 2·accel·distance), and starts again from nothing when it turns back, so a hard hit
    // still needs the wind-up. (Built up over time instead, a mallet keeping up with a fast finger ran its whole
    // wind-up before the swing had grown: every wind-up sent the same ~25 km/h)
    const v=Math.hypot(m.vx,m.vz),ux=v>1e-6?m.vx/v:0,uz=v>1e-6?m.vz/v:0;
    const kept=Math.max(0,(m.swing??0)*((m.ux??0)*ux+(m.uz??0)*uz));
    m.swing=Math.min(v,PRO.malletMax,Math.sqrt(kept*kept+2*accel*v*h));m.ux=ux;m.uz=uz;
  }
}
function collideMallet(m,who,p){
  const dx=p.x-m.x,dz=p.z-m.z,d=Math.hypot(dx,dz),min=PR+MR;
  if(d>=min)return;
  const nx=d>1e-6?dx/d:0,nz=d>1e-6?dz/d:(who===0?-1:1);
  // (on PRO the mallet hits with its swing speed, not with how fast it is moving)
  const mvx=accel?(m.ux??0)*(m.swing??0):m.vx,mvz=accel?(m.uz??0)*(m.swing??0):m.vz;
  const vn=(p.vx-mvx)*nx+(p.vz-mvz)*nz;
  // PRO: a mallet can't shove the puck along faster than its swing. Where the puck already leaves at least that
  // fast, the mallet is held back behind it instead (carried along, the puck was hit again and again as the
  // swing grew, and a 5 cm wind-up sent 59 km/h)
  if(accel&&vn>=0){m.x=clamp(p.x-nx*min,-HW+MR,HW-MR);m.z=p.z-nz*min;return}
  p.x=m.x+nx*min;p.z=m.z+nz*min;
  if(vn<0){
    // a gentle touch nudges the puck; only a real swing gets the full bounce
    const e=eMin+(HIT_E-eMin)*clamp(-vn/eRamp,0,1);
    p.vx-=(1+e)*vn*nx;p.vz-=(1+e)*vn*nz;capPuck(p);
    if(who===0&&accel&&!twoP&&!DEMO&&mvx*nx+mvz*nz>2.5)showSpeed(Math.hypot(p.vx,p.vz));
    // the physics is the same for both ends; how hard the CPU sends it is its level's
    const cap=who===1&&!twoP&&LEVELS[level].shotMax;
    if(cap){const s=Math.hypot(p.vx,p.vz);if(s>cap){p.vx*=cap/s;p.vz*=cap/s}}
    const t=performance.now();
    if(!pinned(p)&&-vn>=0.12&&t-(lastSnd['m'+who]||0)>=45){
      lastSnd['m'+who]=t;sound.hit(-vn,p.x,'mallet');tapeSound('hit',[-vn,p.x,'mallet'],who);
      if(online&&net)net.send({t:'hit',v:r4(-vn),x:r4(p.x)});
    }
    if(who===0&&-vn>0.8&&navigator.vibrate&&navigator.userActivation?.hasBeenActive)navigator.vibrate(Math.round(6+Math.min(1,-vn/5)*10));
  }
}
function separate(m,zMin,zMax,p){
  const dx=p.x-m.x,dz=p.z-m.z,d=Math.hypot(dx,dz),min=PR+MR;
  if(d<min&&d>1e-6){
    m.x=clamp(p.x-dx/d*min,-HW+MR,HW-MR);m.z=clamp(p.z-dz/d*min,zMin,zMax);
  }
}
// a puck a mallet holds pressed into the rail is pinned: the two shove it back and forth every step, which
// rattled out a hit every 45 ms. A pinned puck is silent until it has been free for a moment
const pinned=p=>gameTime-(p.pinT??-1)<0.12;
function collidePoint(p,px,pz){
  const dx=p.x-px,dz=p.z-pz,d=Math.hypot(dx,dz);
  if(d>=PR||d<1e-6)return;
  const nx=dx/d,nz=dz/d;p.x=px+nx*PR;p.z=pz+nz*PR;
  const vn=p.vx*nx+p.vz*nz;
  if(vn<0){if(!pinned(p))snd('post',-vn,p.x,'post');p.vx-=(1+WALL_E)*vn*nx;p.vz-=(1+WALL_E)*vn*nz}
}
// pucks knock each other like billiard balls
function collidePucks(a,b){
  const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),min=2*PR;
  if(d>=min||d<1e-6)return;
  const nx=dx/d,nz=dz/d,push=(min-d)/2;
  a.x-=nx*push;a.z-=nz*push;b.x+=nx*push;b.z+=nz*push;
  const vn=(b.vx-a.vx)*nx+(b.vz-a.vz)*nz;
  if(vn<0){
    const j=-(1+0.9)*vn/2;
    a.vx-=j*nx;a.vz-=j*nz;b.vx+=j*nx;b.vz+=j*nz;
    snd('pp',-vn,(a.x+b.x)/2,'post');
  }
}
// the air never lets a slow puck settle: a gentle push whose direction wanders, fading out as the puck speeds up
const DRIFT=0.05,DRIFT_V=0.6,DRIFT_TURN=2.2;
function stepPuck(p,h){
  const k=Math.exp(-DAMP*h);p.vx*=k;p.vz*=k;
  if(Math.abs(p.z)<HL){
    p.wa=(p.wa??Math.random()*7)+(Math.random()-0.5)*DRIFT_TURN*Math.sqrt(h)*3.46;
    const a=DRIFT*clamp(1-Math.hypot(p.vx,p.vz)/DRIFT_V,0,1)*h;
    p.vx+=Math.cos(p.wa)*a;p.vz+=Math.sin(p.wa)*a;
  }
  p.x+=p.vx*h;p.z+=p.vz*h;
  railPuck(p);
  // a goal once the whole puck is past the lip, stopped right there: the slot is only END deep, and a puck
  // let run on (it used to go to HL+1.2·PR and a step beyond) showed its edge outside the cabinet
  const gz=HL+PR;
  if(Math.abs(p.z)>gz){p.z=Math.sign(p.z)*gz;goal(p.z<0?0:1,p)}
}
// the rails and the goal posts. Run after the puck moves, and again after a mallet has pushed it out: a mallet
// pressing a puck into a corner used to push it straight through the rail into the frame
function railPuck(p){
  const x0=p.x,z0=p.z,q=pinned(p);
  // in the slot only through the mouth: a puck a mallet shoved past the end rail beside the mouth (pressed into
  // a corner) is put back by the rail, not taken into the slot (which made it a goal)
  const inMouth=Math.abs(p.x)<GW,beyond=Math.abs(p.z)>HL&&inMouth;
  if(beyond){
    // inside the goal slot
    const lim=GW-PR;
    if(Math.abs(p.x)>lim){p.x=Math.sign(p.x)*lim;p.vx*=-0.5}
  }else{
    if(p.x<-HW+PR){p.x=-HW+PR;if(p.vx<0){if(!q)snd('wall',-p.vx,p.x,'wall');p.vx*=-WALL_E}}
    if(p.x>HW-PR){p.x=HW-PR;if(p.vx>0){if(!q)snd('wall',p.vx,p.x,'wall');p.vx*=-WALL_E}}
    if(!inMouth)for(const s of [-1,1]){
      if(s*p.z>HL-PR){p.z=s*(HL-PR);
        if(s*p.vz>0){if(!q)snd('wall',Math.abs(p.vz),p.x,'wall');p.vz*=-WALL_E}}
    }
  }
  for(const s of [-1,1])for(const px of [-GW,GW])collidePoint(p,px,s*HL);
  return p.x!==x0||p.z!==z0;
}
function physics(h){
  moveMallet(me,me.maxV,h,MR,HL-MR);
  moveMallet(cpu,cpu.maxV,h,-HL+MR,-MR);
  if(mode!=='play')return;
  // online, the puck in the other half is the other side's: here it only runs on between their reports
  if(online&&!own){if(puck.live)ghostStep(puck,ghostSlow?h*0.5:h);return}
  const live=livePucks();
  // move the pucks first, then resolve any overlap with a mallet by moving the PUCK out and bouncing it.
  // (Checking before the move let a puck sink into a resting mallet; separate() then shoved the mallet back,
  // and the mallet's spring back to the hand hit the puck again: a still mallet sent it off up to 1.4x faster.)
  for(const p of live)if(p.live)stepPuck(p,h);
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++)collidePucks(live[i],live[j]);
  for(const p of live)if(p.live){collideMallet(me,0,p);collideMallet(cpu,1,p);if(railPuck(p))p.pinT=gameTime}
  // only a puck pinned against the rail is left overlapping: then the mallet gives way
  for(const p of live)if(p.live){separate(me,MR,HL-MR,p);separate(cpu,-HL+MR,-MR,p)}
  // online: over the center line and going away, it is the other side's from here
  if(online&&net&&puck.live&&puck.z<-0.02&&puck.vz<0)give();
}

// ---------- online ----------
// Two players, each at the near end of their own screen (the other's table is this one turned half round: x and z
// change sign). The puck is simulated by one side at a time, the side whose half it is in (own): there a hit is
// as immediate as against the CPU, and a goal is judged by the one defending it, on what they saw. Past the center
// line it is handed over (give) with the reliable channel; the receiver takes it as it comes, without guessing
// ahead. The side without the puck shows what the owner streams, a little late, and between two of those lets it
// run on by itself (ghostStep: walls only). Just after giving it away there is no stream yet (it takes a round trip
// to come): the puck runs on at half speed (ghostSlow). Whenever the other side's word moves the puck (a stream
// report, a hand-over), the gap to where it was shown is let out smoothly (ox, oz) instead of jumping across it.
// epoch counts the serves and hand-overs: a stream packet from before the last of them is out of date
let net=null,online=false,own=false,epoch=0,ghostSlow=false,wantAgain=[false,false];
const remote={x:0,z:-HL+0.2},r4=v=>Math.round(v*1e4)/1e4;
// The other player's mallet. Its positions come in unevenly (a network holds packets back and then lets several go
// at once): shown as they came, the mallet stood still and then jumped. So each is stamped with the sender's clock
// and they are played back a little behind, at the pace they were sent, the mallet moving between two of them.
// clockOff: the sender's clock against ours, from the packet that got here fastest; late: how far behind that the
// slowest of the recent ones was (it fades), which is how far behind the playback has to run to have them all
const rbuf=[];let clockOff=null,late=0,playBack=30;
function remoteSample(ts,x,z){
  const now=performance.now(),d=now-ts;
  // (the fastest so far, let creep up slowly so two clocks drifting apart can't strand it)
  clockOff=clockOff===null||d<clockOff?d:clockOff+0.002;
  late=Math.max(late*0.985,Math.min(d-clockOff,120));
  rbuf.push({t:ts+clockOff,x,z});
  if(rbuf.length>40)rbuf.shift();
}
function remoteMallet(dt){
  if(!rbuf.length)return;
  // one packet's gap (twice that through the relay, which sends half as often) and the lateness seen lately
  const want=clamp((net&&net.how==='relay'?45:22)+late,22,140);
  playBack+=(want-playBack)*Math.min(1,dt*3);
  const t=performance.now()-playBack;
  let i=rbuf.length-1;while(i>0&&rbuf[i].t>t)i--;
  const a=rbuf[i],b=rbuf[i+1];
  if(!b||t<=a.t){remote.x=a.x;remote.z=a.z;return}
  const k=(t-a.t)/(b.t-a.t||1);
  remote.x=a.x+(b.x-a.x)*k;remote.z=a.z+(b.z-a.z)*k;
}
function ghostStep(p,h){
  const k=Math.exp(-DAMP*h);p.vx*=k;p.vz*=k;
  p.x+=p.vx*h;p.z+=p.vz*h;
  railPuck(p);
  const gz=HL+PR;if(Math.abs(p.z)>gz){p.z=Math.sign(p.z)*gz;p.vz=0}
}
function give(){
  own=false;ghostSlow=true;epoch++;
  net.send({t:'give',e:epoch,p:[puck.x,puck.z,puck.vx,puck.vz]});
}
function netFrame(dt){
  const k=Math.exp(-dt/0.12);puck.ox=(puck.ox||0)*k;puck.oz=(puck.oz||0)*k;
  if(!net)return;
  const o={t:'s',m:[r4(me.x),r4(me.z)],e:epoch,ts:Math.round(performance.now()*10)/10};
  if(own&&mode==='play'&&puck.live)o.p=[r4(puck.x),r4(puck.z),r4(puck.vx),r4(puck.vz)];
  net.stream(o);
}
// the puck put where the other side says, where it is shown kept (and let out by netFrame)
function takeShown(x,z,vx,vz){
  const sx=puck.x+(puck.ox||0),sz=puck.z+(puck.oz||0);
  Object.assign(puck,{x,z,vx,vz,ox:sx-x,oz:sz-z});
}
function netMsg(m){
  if(m.t==='s'){
    remoteSample(m.ts,-m.m[0],-m.m[1]);
    // the owner's report is taken at once, but the puck as shown eases over to it (ox, oz): between two reports it
    // ran on by itself, and on Wi-Fi a report held back and then let through put it 20-30 cm off, a jump on screen
    if(m.p&&!own&&m.e===epoch&&mode==='play'&&puck.live){
      ghostSlow=false;
      takeShown(-m.p[0],-m.p[1],-m.p[2],-m.p[3]);
    }
  }
  else if(m.t==='give'){
    epoch=m.e;own=true;ghostSlow=false;
    takeShown(-m.p[0],-m.p[1],-m.p[2],-m.p[3]);
  }
  else if(m.t==='serve'){serve(1);epoch=m.e}
  else if(m.t==='goal'){
    if(puck.live){Object.assign(puck,{x:-m.x,z:-(HL+PR),vx:0,vz:-m.v,ox:0,oz:0});goal(0,puck)}
  }
  else if(m.t==='hit')sound.hit(m.v,-m.x,'mallet');
  // (k: a match that was cut off goes on from its score, sent as the starting side sees it)
  else if(m.t==='start'){
    // (if only this side still has the score, a page opened afresh on the other, it is sent back)
    const k=m.k?flipKept(m.k):kept;if(!m.k&&kept)net.send({t:'kept',k:kept});
    online=true;win=7;startGame(1,false,!!k);takeKept(k);
  }
  else if(m.t==='kept')takeKept(flipKept(m.k))
  else if(m.t==='again'){wantAgain[1]=true;rematch()}
}
// both have to ask for another match; the one who made the room starts it
function rematch(){
  if(wantAgain[0]&&wantAgain[1]&&net&&net.role===0){net.send({t:'start'});startGame(1)}
}
function leaveOnline(){
  if(net){net.close();net=null}
  rbuf.length=0;clockOff=null;late=0;playBack=30;
  online=false;own=false;
}

// ---------- CPU ----------
const ai={phase:'guard',t:0,aimX:0,sx:0,sz:0,target:null};
function perceived(p,delay){
  const t=gameTime-delay,h=p.hist;
  for(let i=h.length-1;i>=0;i--)if(h[i].t<=t)return h[i];
  return h[0]||p;
}
function predictX(p,zLine){
  if(Math.abs(p.vz)<1e-3)return p.x;
  const t=(zLine-p.z)/p.vz;if(t<0)return p.x;
  const lo=-HW+PR,span=2*(HW-PR);
  let u=(p.x+p.vx*t-lo)%(2*span);if(u<0)u+=2*span;if(u>span)u=2*span-u;
  return lo+u;
}
// ox: where the defender's mallet is. A level that reads it (HARD) shoots for the corner of the goal on the other
// side of it; the others anywhere in the goal (aimed at random, a mallet left in the middle of the goal line
// stopped most of HARD's shots: all its difficulty was its speed)
function pickAim(L,ox){
  const c=GW-PR-0.01,side=Math.abs(ox)<0.03?(Math.random()<0.5?-1:1):ox>0?-1:1;
  let x=(L.read?side*c:(Math.random()*2-1)*(GW-0.04))+(Math.random()+Math.random()-1)*L.aimErr*2;
  if(Math.random()<L.bank){const s=Math.random()<0.5?-1:1;x=s*2*(HW-PR)-x}
  return x;
}
// with several pucks the CPU minds the one that threatens its goal most
function threat(p){
  let s=-p.z;
  if(p.vz<0)s+=-p.vz*0.6;
  if(p.z<0)s+=1;
  return s;
}
// the AI plays from the far end; for the near end (the ?demo match) it sees the table flipped (flip = -1)
function aiStep(m,ai,flip,dt){
  const L=LEVELS[level],home=-HL+0.2,cpu={x:m.x,z:flip*m.z};
  let tx=0,tz=home,spd=L.speed*0.8;
  const live=livePucks();
  if(mode==='play'&&live.length){
    const view=p=>({x:p.x,z:flip*p.z,vx:p.vx,vz:flip*p.vz});
    const target=live.reduce((a,b)=>threat(view(b))>threat(view(a))?b:a);
    if(target!==ai.target){ai.target=target;if(ai.phase!=='strike')ai.phase='guard'}
    const p=view(perceived(target,L.reaction));
    ai.t-=dt;
    if(ai.phase==='strike'&&(ai.t<=0||p.z>0.02)){ai.phase='recover';ai.t=0.3}
    if(ai.phase==='recover'&&ai.t<=0)ai.phase='guard';
    if(ai.phase==='strike'){tx=ai.sx;tz=ai.sz;spd=ai.smash?L.smashSpeed:L.strike}
    else if(ai.phase==='recover'){tx=cpu.x*0.5;tz=home}
    else if(p.z>=0){
      ai.phase='guard';
      tx=p.vz<0?predictX(p,home)*0.8:p.x*0.35;
    }else if(p.vz<-1.4&&p.z>cpu.z){
      // coming fast: get in the way
      ai.phase='guard';tx=predictX(p,cpu.z);tz=home;spd=L.speed;
      // the watching level hits back instead of only blocking: close enough, it steps into the puck's path at full swing
      if(L.counter&&p.z-cpu.z<L.counter){const meet=home+0.14;tx=predictX(p,meet);tz=meet+0.1;spd=L.strike}
    }else{
      if(ai.phase!=='approach'){ai.phase='approach';ai.t=1.5;ai.aimX=pickAim(L,(flip===1?me:cpu).x)}
      let dx=ai.aimX-p.x,dz=HL-p.z;const dl=Math.hypot(dx,dz);dx/=dl;dz/=dl;
      const back=PR+MR+0.03,bx=p.x-dx*back,bz=Math.max(-HL+MR,p.z-dz*back);
      spd=L.speed;
      if(cpu.z>p.z-(PR+MR)*0.5){
        // the mallet is on the wrong side: go round the puck
        let side=Math.sign(cpu.x-p.x)||1;
        if(Math.abs(p.x+side*(PR+MR+0.07))>HW-MR)side=-side;
        tx=p.x+side*(PR+MR+0.07);tz=p.z-(PR+MR+0.06);
      }else{
        tx=bx;tz=bz;
        if(Math.hypot(cpu.x-bx,cpu.z-bz)<0.035||ai.t<=0){
          ai.phase='strike';ai.t=0.22;ai.sx=p.x+dx*0.22;ai.sz=p.z+dz*0.22;ai.smash=Math.random()<(L.smash??0);
        }
      }
    }
  }
  m.tx=tx;m.tz=flip*tz;m.maxV=spd;
}
// ?demo or the menu's watch button: CPU against CPU, the near mallet played by a second AI; the match
// restarts by itself until the pause card's "メニューへ"
let DEMO=new URLSearchParams(location.search).has('demo');
const aiMe={phase:'guard',t:0,aimX:0,sx:0,sz:0,target:null};
// PRO's shot selection (the pros' shot groups): of the shots its level has (the two corners; with bank, also off
// either rail into the far corner), the one that crosses the defender's line farthest from its mallet, with a
// little chance in it. (Aimed anywhere in the goal at random, a defender sitting on its goal line in the middle
// stopped nearly all of them: ELITE lost 2-0 and CHAMPION drew 0-0 in 40 s)
function proAim(L,p,ox){
  const c=GW-PR-0.01,shots=[-c,c],zd=HL-0.1;
  if(L.bank)for(const s of [-1,1])shots.push(s*2*(HW-PR)+s*c);
  const lo=-HW+PR,span=2*(HW-PR),fold=x=>{let u=(x-lo)%(2*span);if(u<0)u+=2*span;if(u>span)u=2*span-u;return lo+u};
  let best=shots[0],bs=-1;
  for(const x of shots){const sc=Math.abs(fold(p.x+(x-p.x)*(zd-p.z)/(HL-p.z))-ox)+Math.random()*0.1;if(sc>bs){bs=sc;best=x}}
  return best+(Math.random()*2-1)*L.aimErr;
}
// PRO STAGE's CPU. On PRO's physics a shot is only as hard as the swing behind it, so it plays as the pros do:
// takes the pace off a puck coming in (draws the mallet back with it), lines the puck up, backs off to wind up and
// swings through it; in front of its goal it keeps to the basic defense. Seen from its own end (flip, as aiStep)
function aiPro(m,ai,flip,dt){
  const L=LEVELS[level],home=-HL+0.2,reach=PR+MR,back=-HL+MR+0.01,me2={x:m.x,z:flip*m.z};
  let tx=0,tz=home,spd=L.speed;
  const live=livePucks();
  if(mode==='play'&&live.length){
    const view=p=>({x:p.x,z:flip*p.z,vx:p.vx,vz:flip*p.vz});
    const target=live.reduce((a,b)=>threat(view(b))>threat(view(a))?b:a);
    if(target!==ai.target){ai.target=target;if(ai.phase!=='strike')ai.phase='guard'}
    const p=view(perceived(target,L.reaction)),sp=Math.hypot(p.vx,p.vz);
    // basic defense: ~20 cm out from the goal, square to the puck's line; against a puck headed for a corner
    // (a bank) the triangle: fall back toward that corner of the goal
    // A puck too fast to trap, blocked square, comes straight back: two CPUs did that to each other for good
    // (LEGEND against LEGEND, from 29 s on, the puck going up and down the middle). After three blocks in a row
    // it takes the puck on the mallet's edge instead, sending it off to the side, away from the middle
    const glance=!squareBlocks&&(ai.blocks||0)>=3?(p.x>=0?-1:1)*reach*0.5:0;
    const guard=()=>{
      const gx=p.vz<0?predictX(p,home):p.x*0.4;
      tx=clamp(gx+glance,-GW-reach*0.5,GW+reach*0.5);tz=home-(L.triangle?0.1*clamp(Math.abs(gx)/GW,0,1):0);
    };
    ai.t-=dt;
    // after the swing it is straight back on guard, the puck in sight (a quarter second spent just walking home
    // let a quick return off the opponent's mallet bank in: 7 of them in 40 s)
    if(ai.phase==='strike'&&(ai.t<=0||p.z>0.02||p.vz>2))ai.phase='guard';
    if(ai.phase==='strike'){tx=ai.sx;tz=ai.sz;spd=L.smashSpeed;ai.blocks=0}
    else if(p.z>=0){ai.phase='guard';guard()}
    else if(p.vz<-0.6&&p.z>me2.z){
      // coming at the goal
      ai.phase='guard';
      if(sp<L.trapMax){
        // the trap: step out to meet it on its line (well clear of the goal: a puck stopped deep leaves no room to
        // wind up, and its shots came out at ~20 km/h), and as it arrives draw back with it a little slower
        // Only a puck coming straight: one that will come off a rail first is met in front of the goal (stepped
        // out to it, the bank went in behind the mallet)
        const gap=p.z-me2.z-reach,meet=Math.min(-0.35,p.z-reach-0.05);
        const straight=Math.abs(p.x+p.vx*(meet-p.z)/p.vz)<HW-PR;
        if(gap<0.18){tx=clamp(predictX(p,me2.z),-HW+MR,HW-MR);tz=Math.max(back,me2.z-0.15);spd=sp*0.85}
        else if(straight){tx=clamp(predictX(p,meet),-HW+MR,HW-MR);tz=meet;spd=L.speed}
        else guard();
      }else{ai.coming=true;guard()}
    }else if(p.vz>1.2||sp>2.2){
      // a fast one it met square on the way back out: one more block
      if(ai.coming&&p.vz>1.2){ai.blocks=(ai.blocks||0)+1;ai.coming=false}
      // on its way out already (a block, a trap that bounced), or sliding across too fast to line up (swung at,
      // those were the misses): let it go, or wait on guard for it to slow
      ai.phase='guard';guard();
    }else{
      // in our half and slow: line it up, back off behind it, swing through
      // the defender: the other mallet (the player's, or in the exhibition the far CPU's)
      const ox=(flip===1?me:cpu).x;
      if(ai.phase!=='setup'){ai.phase='setup';ai.t=L.hold;ai.aimX=proAim(L,p,ox);ai.fakeX=Math.random()<L.feint?-ai.aimX:null;ai.easing=false}
      // the feint: the first part of the hold it lines up a shot it won't hit
      const faking=ai.fakeX!==null&&ai.t>L.hold*0.65;
      // a puck still rolling (eased out, or a trap that didn't quite stop it) is led: lined up where it will be
      // once the delay in seeing it and the swing are over (lined up where it was seen, half the swings missed)
      {const lead=L.reaction+0.1;p.x=clamp(p.x+p.vx*lead,-HW+PR,HW-PR);p.z=Math.min(-PR,p.z+p.vz*lead)}
      // the room to wind up behind the puck for a shot at x: as far as the own end and the side rails allow
      const line=x=>{let dx=x-p.x,dz=HL-p.z;const dl=Math.hypot(dx,dz);dx/=dl;dz/=dl;
        const rz=(p.z-back)/Math.max(dz,1e-3),rx=dx?((dx>0?p.x+HW-MR:HW-MR-p.x))/Math.abs(dx):9;
        return {dx,dz,room:Math.max(0,Math.min(rz,rx)-reach)}};
      let aimX=faking?ai.fakeX:ai.aimX,S=line(aimX);
      // a puck too deep to wind up behind for that shot goes off a side rail instead, the side with the room
      if(S.room<L.windup*0.6)for(const sd of [-1,1]){const x=sd*2*(HW-PR)-p.x*0.5,T=line(x);if(T.room>S.room){S=T;aimX=x;if(!faking)ai.aimX=x}}
      let {dx,dz}=S;const w=Math.min(L.windup,S.room);
      const bx=clamp(p.x-dx*(reach+w),-HW+MR,HW-MR),bz=Math.max(back,p.z-dz*(reach+w));
      if(me2.z>p.z-reach*0.5){
        // on the wrong side of the puck: go round it
        let side=Math.sign(me2.x-p.x)||1;
        if(Math.abs(p.x+side*(reach+0.07))>HW-MR)side=-side;
        tx=p.x+side*(reach+0.07);tz=p.z-(reach+0.06);
      }else if(S.room<L.windup*0.6&&!faking){
        // too deep to wind up for its shot (a puck stopped at the goal's mouth sent ~20 km/h pokes): ease it out
        // up the table first, from behind, to where its whole wind-up fits, as the pros drift it into place
        let ex=-p.x*0.5,ez=Math.max(0.15,back+reach+L.windup*0.9-p.z);const el=Math.hypot(ex,ez)||1;ex/=el;ez/=el;
        const hx=clamp(p.x-ex*(reach+0.02),-HW+MR,HW-MR),hz=Math.max(back,p.z-ez*(reach+0.02));
        if(ai.easing||Math.hypot(me2.x-hx,me2.z-hz)<0.04){ai.easing=true;tx=p.x+ex*0.2;tz=p.z+ez*0.2;spd=1}
        else{tx=hx;tz=hz}
        ai.t=Math.max(ai.t,0.3);
      }else{
        tx=bx;tz=bz;
        // it swings from the wound-up spot; only a hold long overrun swings from wherever it is (swinging when the
        // hold ran out, half way there, sent half its shots off at 5-20 km/h)
        if(!faking&&(Math.hypot(me2.x-bx,me2.z-bz)<0.03||ai.t<=-1)){
          ai.phase='strike';ai.t=0.4;ai.sx=p.x+dx*L.follow;ai.sz=p.z+dz*L.follow;
        }
      }
    }
  }
  m.tx=tx;m.tz=flip*tz;m.maxV=spd;
}

// ---------- game flow ----------
const bannerEls=[document.getElementById('banner'),document.getElementById('banner2')];
// text2: what player 2 reads, when it differs (2P only)
function banner(text,sec=0.6,big=false,text2=text){
  bannerEls.forEach((el,i)=>{
    el.textContent=i?text2:text;el.classList.toggle('big',big);
    el.classList.remove('show');void el.offsetWidth;el.classList.add('show');
  });
  clearTimeout(banner.t);banner.t=setTimeout(()=>bannerEls.forEach(el=>el.classList.remove('show')),sec*1000);
}
function placeMallets(){
  Object.assign(me,{x:0,z:HL-0.2,tx:0,tz:HL-0.2,sx:0,sz:HL-0.2,vx:0,vz:0,swing:0});
  Object.assign(cpu,{x:0,z:-HL+0.2,tx:0,tz:-HL+0.2,vx:0,vz:0,swing:0});
  // in 2P the far mallet follows a hand too (followHand); the CPU drives its target directly
  if(twoP)Object.assign(cpu,{sx:0,sz:-HL+0.2});else{delete cpu.sx;delete cpu.sz}
}
function putPuck(p,x,z,vx=0,vz=0){
  Object.assign(p,{x,z,vx,vz,y:0.06,tilt:0,shade:1,live:true,visible:true,anim:{kind:'out',t:0},ox:0,oz:0});
  p.hist.length=0;
}
function serve(side){
  // the puck comes back on the side that conceded
  putPuck(puck,0,side===0?0.42:-0.42);
  holdSide=side;holdT=0;
  // online: the side it is served to has it, and tells the other
  if(online){own=side===0;ghostSlow=false;if(own&&net){epoch++;net.send({t:'serve',e:epoch})}}
  ai.phase='guard';aiMe.phase='guard';ai.blocks=aiMe.blocks=0;
  sound.puckOut(0);
  mode='play';
}
// MULTI PUCK: two pucks (three once someone reaches 10) dropped on the center line, nudged toward both sides
function serveMulti(){
  const n=Math.max(score[0],score[1])>=10?3:2;
  multi=true;mode='goal';
  banner(`MULTI PUCK ×${n}`,1.4);
  sound.multiStart();
  after(1.1,()=>{
    const xs=n===3?[-0.3,0,0.3]:[-0.22,0.22];
    xs.forEach((x,i)=>putPuck(pucks[i],x,0,(Math.random()-0.5)*0.4,(i%2?1:-1)*(0.45+Math.random()*0.2)));
    ai.phase='guard';aiMe.phase='guard';
    sound.puckOut(0);sound.bgmStart('fever');
    mode='play';
  });
}
function goal(scorer,p){
  const s=scorer===0?-1:1;
  // online: the side that has the puck (the one scored on) is the one that saw it go in
  if(online&&own&&net)net.send({t:'goal',x:r4(p.x),v:r4(Math.hypot(p.vx,p.vz))});
  p.live=false;
  p.anim={kind:'drop',t:0,s};
  sound.goal(p.x,Math.hypot(p.vx,p.vz));tapeSound('goal',[p.x,Math.hypot(p.vx,p.vz)]);
  score[scorer]++;
  // the new number blinks in
  after(0.55,()=>{drawScore(score[0],score[1]);sound.beep();if(fieldScore)for(const S of fieldScore.sides)S.show=2.2});
  for(let i=0;i<4;i++){
    after(0.75+i*0.2,()=>drawScore(score[0],score[1],scorer));
    after(0.85+i*0.2,()=>drawScore(score[0],score[1]));
  }
  const over=score[scorer]>=win;
  if(over){
    // the match is decided: everything else on the table stops where it is
    for(const q of livePucks()){q.live=false;q.visible=false}
  }
  if(livePucks().length)return;
  mode='goal';
  if(multi){multi=false;sound.bgmStart('groove')}
  const next=()=>{
    if(over)gameOver(scorer);
    // online: the side scored on serves (and its serve tells the other)
    else if(online){if(scorer===1)serve(0)}
    else if(win>9&&score[0]+score[1]>=nextMulti){nextMulti+=6;serveMulti()}
    else serve(scorer===0?1:0);
  };
  if(stage==='pro'&&!twoP&&(replayAll||over&&games[scorer]+1>=bestOf)){after(1.3,()=>startReplay(scorer,next));return}
  after(1.7,next);
}
function gameOver(scorer){
  games[scorer]++;
  if(games[scorer]>=bestOf){finish();return}
  // official rules: the games so far, then the next game from 0-0, served by the side that lost this one
  banner(`${games[0]} - ${games[1]}`,1.1,true);
  after(1.3,()=>{banner(`GAME ${games[0]+games[1]+1}`,1,true);score=[0,0];drawScore(0,0)});
  after(2.5,()=>serve(scorer===0?1:0));
}
function finish(){
  mode='over';for(const p of pucks)p.visible=false;
  sound.bgmStop();sound.end();
  pauseBtn.hidden=true;
  const won=score[0]>score[1],pro=stage==='pro';
  if(DEMO&&!twoP){if(pro)startEnding(won);after(3,()=>startGame(level));return}
  // 2P: each player is told face to face first, then the shared card
  if(twoP)banner(won?'WIN':'LOSE',2.2,true,won?'LOSE':'WIN');
  // PRO: the ending camera first (startEnding), and the card once it has come to rest
  if(pro){startEnding(won);after(0.5,()=>banner(won?'YOU WIN':'YOU LOSE',2,true))}
  after(twoP?2.4:pro?2.7:0.9,()=>{
    document.getElementById('result-title').textContent=twoP?(won?'BLUE WINS':'YELLOW WINS'):won?'YOU WIN':'YOU LOSE';
    document.getElementById('result-mode').textContent=playedCard();
    // official rules: the games, and the last game's points under them
    document.getElementById('result-score').textContent=bestOf>1?`${games[0]} - ${games[1]}`:`${score[0]} - ${score[1]}`;
    const sub=document.getElementById('result-sub');sub.hidden=bestOf<2;sub.textContent=`最終ゲーム ${score[0]} - ${score[1]}`;
    const sp=document.getElementById('result-speed');sp.hidden=!pro||twoP||!topKmh;sp.textContent=`最高球速 ${topKmh} km/h`;
    document.getElementById('back').textContent=twoP||online?'MENU':'STAGE SELECT';
    document.getElementById('title').hidden=twoP||online;
    document.getElementById('again').textContent='REMATCH';
    document.getElementById('result').classList.remove('hidden');
  });
}
// one play for the site's ranking each time a match begins (app/bit/PlayCounter.tsx listens on the page around this)
const played=()=>{if(parent!==window)try{parent.postMessage('ml-play',location.origin)}catch{}};
// (resumed: a match that was cut off going on, not a new one)
function startGame(lv,two=false,resumed=false){
  if(!DEMO&&!resumed)played();
  sound.unlock();
  twoP=two;document.body.classList.toggle('two',two);
  setPaused(false);pauseBtn.hidden=false;
  for(const m of paintMats)m.envMapIntensity=two?PAINT_GLOSS.flat:1;
  fingers.clear();owner[0]=owner[1]=null;
  const pro=stage==='pro';if(pro)win=7;else bestOf=1;games=[0,0];setLook(pro?'pro':'arcade');
  // the meshes were built at ARCADE's size: PRO's are the same shapes, narrowed (heights unchanged)
  PR=pro?PRO.puckR:PR0;MR=pro?PRO.malletR:MR0;
  for(const p of pucks){p.mesh.scale.set(PR/PR0,1,PR/PR0);p.shadow.scale.set(PR/PR0,PR/PR0,1)}
  for(const m of [meMesh,cpuMesh])m.scale.set(MR/MR0,1,MR/MR0);
  paintMallets(online&&seatSwap===true);
  for(const m of [meShadow,cpuShadow])m.scale.set(MR/MR0,MR/MR0,1);
  maxPuck=pro?PRO.maxPuck:MAX_PUCK;eMin=pro?PRO.eMin:0.35;eRamp=pro?PRO.eRamp:3;accel=pro?PRO.accel:0;step=pro?PRO.step:STEP;
  wantAgain=[false,false];
  topKmh=0;speedEl.classList.remove('show');clockEl.textContent='';
  level=lv;score=[0,0];timers=[];multi=false;nextMulti=6;drawScore(0,0);
  tape.length=0;tapeEvents.length=0;replay=null;if(ending){ending=null;fit()}
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('result').classList.add('hidden');
  placeMallets();
  for(const p of pucks){p.live=false;p.visible=false;p.anim=null}
  mode='goal';
  sound.bgmStop();sound.coin();
  // ピッ・ピッ・ピッ・ピーン
  ['3','2','1'].forEach((n,i)=>after(0.9+i*0.42,()=>{banner(n,0.36,true);sound.count(i)}));
  after(0.9+3*0.42,()=>{banner('GO!',0.5,true);sound.count(3);sound.bgmStart(pro?'pro':'groove');if(!online||net&&net.role===0)serve(0)});
}

// the menu: one screen at a time. data-go opens a screen, a data-pick row keeps one choice per screen,
// data-start begins that screen's game with its choices
const showScreen=name=>{for(const c of document.querySelectorAll('#menu [data-screen]'))c.hidden=c.dataset.screen!==name};
for(const b of document.querySelectorAll('#menu [data-go]'))b.addEventListener('click',()=>showScreen(b.dataset.go));
for(const row of document.querySelectorAll('#menu [data-pick]'))for(const b of row.querySelectorAll('button'))b.addEventListener('click',()=>{
  for(const o of row.querySelectorAll('button'))o.classList.toggle('on',o===b);
  // the line under the row says what the chosen one is
  const note=row.parentElement.querySelector(`[data-note-of="${row.dataset.pick}"]`);if(note)note.textContent=b.dataset.note||'';
});
const picked=(screen,key)=>+document.querySelector(`#menu [data-screen="${screen}"] [data-pick="${key}"] .on`).dataset.v;
for(const b of document.querySelectorAll('#menu [data-start]'))b.addEventListener('click',()=>{
  stage=b.dataset.start;
  if(stage==='two'){win=picked('two','win');startGame(1,true);return}
  if(stage==='pro')bestOf=picked('pro','games');else win=picked('arcade','win');
  startGame(picked(stage,'level'));
});
document.getElementById('again').addEventListener('click',()=>{
  if(online){
    if(!net||wantAgain[0])return;
    wantAgain[0]=true;net.send({t:'again'});
    document.getElementById('again').textContent='WAITING…';rematch();return;
  }
  startGame(level,twoP);
});
// the result says what was played: the level (or 2P) and the points to win, or PRO's rules
// (playedCard: on the result card, in the menu's own names; playedAs: in the post to X, which is in Japanese)
const playedCard=()=>online?'ONLINE VS・7 POINTS':stage==='pro'?`${LEVEL_NAMES[level]}・${bestOf>1?'OFFICIAL':'1 GAME'}`:`${twoP?'LOCAL VS':LEVEL_NAMES[level]}・${win} POINTS`;
const playedAs=()=>online?'オンライン対戦・7点先取':stage==='pro'?`${LEVEL_NAMES[level]}・${bestOf>1?'公式ルール':'1ゲーム'}`:`${twoP?'1台で2人対戦':LEVEL_NAMES[level]}・${win}点先取`;
// the shared page's ?r= picks the card X shows under the post (worker/index.ts): the stage, the level and who won
const resultCard=title=>twoP?(title==='BLUE WINS'?'2p-blue':'2p-yellow')
  :`${stage==='pro'?'pro':'arcade'}-${LEVEL_NAMES[level].toLowerCase()}-${title==='YOU WIN'?'win':'lose'}`;
document.getElementById('share').addEventListener('click',()=>{
  const title=document.getElementById('result-title').textContent;
  // a line each: the game, what was played (PRO's named, the result screen leaves it out), the result
  const text=`MarutiBit「AIR HOCKEY」\n${stage==='pro'?'PRO STAGE・':''}${playedAs()}\n${title} ${document.getElementById('result-score').textContent.replace(/ /g,'')}${document.getElementById('result-speed').hidden?'':`
最高球速 ${topKmh}km/h`}`;
  const intent=`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(`https://marutilab.com/bit/airhockey?r=${resultCard(title)}`)}`;
  // as the site's XShareButton: no feature string (noopener, or noreferrer, makes window.open return null even
  // when the tab opened, and the fallback then took this page to the composer too). The page runs in the site's
  // iframe, so a blocked popup sends the whole page there, not the frame
  const w=window.open(intent,'_blank');
  if(w)w.opener=null;else try{top.location.href=intent}catch{location.href=intent}
});
document.getElementById('back').addEventListener('click',()=>{
  if(online){toMenu();return}
  document.getElementById('result').classList.add('hidden');
  document.getElementById('menu').classList.remove('hidden');showScreen(twoP?'top':stage);
  mode='menu';twoP=false;document.body.classList.remove('two');
});
function toMenu(){
  setPaused(false);pauseBtn.hidden=true;
  leaveOnline();resetOnline();if(stage==='online')stage='arcade';
  timers=[];mode='menu';sound.bgmStop();DEMO=false;
  replay=null;if(ending){ending=null;fit()}
  for(const p of pucks){p.live=false;p.visible=false;p.anim=null}
  twoP=false;document.body.classList.remove('two');
  document.getElementById('result').classList.add('hidden');
  document.getElementById('menu').classList.remove('hidden');showScreen('top');
}
// 2P needs two fingers at once: elsewhere the button stays in the menu, greyed out
if(navigator.maxTouchPoints<2){
  document.getElementById('vs').disabled=true;
  document.getElementById('vs-hint').textContent='スマホ・タブレットで遊べます';
}
document.getElementById('vs').addEventListener('click',()=>showScreen('two'));
// the exhibition: both sides at the watching level (NORMAL's rallies were too tame, HARD's guard let almost
// nothing in). Still on ARCADE's table: ELITE against ELITE once PRO's CPU can play its own physics
document.getElementById('watch').addEventListener('click',()=>{DEMO=true;stage='watch';win=7;startGame(3)});

// online: a room is its code. The one who makes it gets a link to send; whoever opens the link (?room=) comes
// straight in, and the match starts as soon as the two are connected. The room's server is a Worker of its own
// (room/): locally `wrangler dev` on 8787, or ?roomserver=
const Q=new URLSearchParams(location.search);
// on the site the game sits in an iframe: the link to send is the page's, and whoever opens it has ?room= on the
// page, not on the frame
const pageUrl=()=>{try{return new URL(top.location.href)}catch{return new URL(location.href)}};
const ROOM_CODE=Q.get('room')||pageUrl().searchParams.get('room')||'';
const ROOM_SERVER=Q.get('roomserver')||(/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?'ws://localhost:8787':'wss://airhockey-room.mt-kiryu.workers.dev');
const onState=document.getElementById('on-state'),onMake=document.getElementById('on-make'),onCopy=document.getElementById('on-copy'),onUrl=document.getElementById('on-url'),onSeat=document.getElementById('on-seat'),onOp=document.getElementById('on-op'),onRe=document.getElementById('on-re'),onLast=document.getElementById('on-last');
const ON_HINT='部屋を作って、URLを相手に送ると始まります',ON_SENT='このURLを開いた人が相手になります',ON_EMPTY='相手はまだいません';
const ON_STATE={waiting:'相手を待っています…',joining:'相手を待っています…',connecting:'つないでいます…'};
const ON_CUT='接続が切れました。つながり直すと、続きから始まります',ON_CUT0='接続が切れました。つながり直すと、もう一度始まります';
const ON_GONE='つながりませんでした。RECONNECT で入り直せます',ON_LAST='部屋を作って、URLを相手に送ると始まります。さっきの部屋には REJOIN ROOM で戻れます';
const ON_WHY={bye:'相手が退出しました',full:'この部屋は満員です',busy:'いまは混んでいて、つなげませんでした',left:'相手が退出しました',lost:'相手との接続が切れました',closed:'部屋につながりませんでした',error:'部屋につながりませんでした'};
// a phone hands the link to its share sheet (LINE and the rest); elsewhere the button copies it
const CAN_SHARE=!!navigator.share&&navigator.maxTouchPoints>0,ON_COPY=CAN_SHARE?'SEND LINK':'COPY LINK';
// the room this page is in before the match starts. Going to another app to send the link drops the room's
// socket on a phone: while waiting, a dropped socket is joined again (the same room, a few tries), not reported
let roomCode='',roomIn=false,roomTries=0,roomTimer=0;
// a match cut off by a dropped connection: its score (kept), and what the room's screen says meanwhile
let kept=null,roomNote='';
// which colour this side is in the room, set the first time it gets in and kept through a dropped connection
let seatSwap=null;
// RECONNECT (a room whose connection went) takes the main button's place; the link's button goes under it, smaller
function setCut(on){onRe.hidden=!on;onCopy.className=on?'btn sm ico':'btn pri ico'}
// the room this device was last in, for 15 minutes (as long as a room lasts): a closed tab finds its way back
// without the link. Forgotten on leaving by hand
const LAST_KEY='ah-room',LAST_MS=15*60e3;
function lastRoom(){
  try{const r=JSON.parse(localStorage.getItem(LAST_KEY));return r&&/^[A-Z0-9]{4,8}$/.test(r.c)&&Date.now()-r.t<LAST_MS?r:null}catch{return null}
}
function saveRoom(){try{const r=lastRoom();localStorage.setItem(LAST_KEY,JSON.stringify({c:roomCode,t:r&&r.c===roomCode?r.t:Date.now(),s:seatSwap}))}catch{}}
function forgetRoom(){try{localStorage.removeItem(LAST_KEY)}catch{}}
// back at the room's screen (toMenu clears the room): the room, its colours and its kept score stay, RECONNECT shows
function backToRoom(){
  const c=roomCode,k=kept,n=roomNote,s=seatSwap,i=roomIn;
  toMenu();showScreen('online');
  roomCode=c;kept=k;roomNote=n;seatSwap=s;roomIn=i;onSeat.parentNode.classList.toggle('swap',s===true);
  showLink(c);setCut(true);onLast.hidden=true;onSeat.textContent=ON_STATE.waiting;
}
const flipKept=k=>({s:[k.s[1],k.s[0]],g:[k.g[1],k.g[0]]});
function takeKept(k){
  kept=null;if(!k)return;
  score=[...k.s];games=[...k.g];drawScore(score[0],score[1]);
}
// the room's link, shown without the scheme, the room's code picked out; the whole link is kept for the button
function showLink(code){
  const u=pageUrl();u.searchParams.set('room',code);
  const shown=u.href.replace(/^https?:\/\//,''),at=shown.lastIndexOf(code),b=document.createElement('b'),pre=document.createElement('span');
  pre.textContent=shown.slice(0,at);b.textContent=code;onUrl.replaceChildren(pre,b);onUrl.dataset.link=u.href;
  onUrl.hidden=false;onCopy.hidden=false;onMake.hidden=true;
}
const ROOM_TRIES=6;
// the link's button with its icon: a tray with an arrow out of it (the share sheet), or two sheets (a copy)
const ICO_SHARE='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 12.5V2.5M6.3 6 10 2.3 13.7 6"/><path d="M6.5 8.5H5A1.5 1.5 0 0 0 3.5 10v6A1.5 1.5 0 0 0 5 17.5h10a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 15 8.5h-1.5"/></svg>',
  ICO_COPY='<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.8"/><path d="M13 4.5v-.2A1.3 1.3 0 0 0 11.7 3H4.3A1.3 1.3 0 0 0 3 4.3v7.4A1.3 1.3 0 0 0 4.3 13h.2"/></svg>';
function copyLabel(t){onCopy.innerHTML=(CAN_SHARE?ICO_SHARE:ICO_COPY)+'<span></span>';onCopy.lastChild.textContent=t}
copyLabel(ON_COPY);
function resetOnline(){
  roomCode='';roomIn=false;roomTries=0;clearTimeout(roomTimer);kept=null;roomNote='';seatSwap=null;onSeat.parentNode.classList.remove('swap');
  const last=!!lastRoom();setCut(false);onLast.hidden=!last;
  onState.textContent=last?ON_LAST:ON_HINT;onSeat.textContent=ON_EMPTY;onOp.classList.remove('in');
  onMake.hidden=false;onCopy.hidden=true;onUrl.hidden=true;copyLabel(ON_COPY);
}
function joinRoom(code){
  leaveOnline();stage='online';clearTimeout(roomTimer);roomCode=code;
  net=new Net(`${ROOM_SERVER}/room/${code}`,{
    // the seat row says where the other player is; the line under it, what to do meanwhile
    state:s=>{onSeat.textContent=ON_STATE[s]||'';onOp.classList.toggle('in',s==='connecting');onState.textContent=s!=='connecting'&&!onUrl.hidden?roomNote||ON_SENT:''},
    joined:()=>{roomIn=true;roomTries=0;if(seatSwap===null)seatSwap=net.role===1;onSeat.parentNode.classList.toggle('swap',seatSwap);saveRoom();if(!roomNote)setCut(false)},
    // connected: the one who made the room starts the match
    ready:role=>{online=true;win=7;roomNote='';setCut(false);if(role===0){const k=kept;net.send({t:'start',k});startGame(1,false,!!k);takeKept(k)}},
    msg:netMsg,
    left:why=>{
      net=null;
      // 'full' on the way back in: the room hasn't seen the old socket go yet
      const again=!online&&roomCode&&(why==='closed'||why==='error'||(why==='full'&&roomIn));
      if(again&&roomTries<ROOM_TRIES){
        // hidden: timers barely run, so the page joins again when it comes back (below)
        if(!document.hidden)roomTimer=setTimeout(()=>joinRoom(roomCode),Math.min(5000,400+1000*roomTries++));
        return;
      }
      // a match cut off (the other's connection, or this one's): back to the same room, the score kept, and the
      // match goes on when the two are together again. Leaving on purpose ('bye') ends it as before
      if(online&&roomCode&&['left','lost','closed','error'].includes(why)){
        const code=roomCode,k=mode==='over'?null:{s:[...score],g:[...games]};
        backToRoom();
        kept=k;roomNote=k?ON_CUT:ON_CUT0;onState.textContent=roomNote;
        // (hidden: the page joins again when it comes back, as while waiting)
        if(!document.hidden)joinRoom(code);
        return;
      }
      // given up on a room this side was in: it stays on the screen, with RECONNECT to try again by hand
      if(roomCode&&roomIn&&why!=='bye'){backToRoom();onState.textContent=ON_GONE;return}
      if(why==='bye')forgetRoom();
      toMenu();showScreen('online');onState.textContent=ON_WHY[why]||ON_WHY.lost;
    },
  },{relayOnly:Q.has('relay')});
}
// back from another app: if the room's socket went meanwhile, join again at once
function rejoinRoom(){
  if(document.hidden||online||!roomCode)return;
  if(!net||net.ws.readyState>1){roomTries=0;joinRoom(roomCode)}
}
document.addEventListener('visibilitychange',rejoinRoom);
addEventListener('pageshow',rejoinRoom);addEventListener('online',rejoinRoom);
onMake.addEventListener('click',()=>{
  sound.unlock();
  const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',code=Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>A[v%A.length]).join('');
  showLink(code);onState.textContent=ON_SENT;
  joinRoom(code);
});
onRe.addEventListener('click',()=>{sound.unlock();roomTries=0;onState.textContent=roomNote||ON_SENT;joinRoom(roomCode)});
onLast.addEventListener('click',()=>{
  sound.unlock();const r=lastRoom();if(!r){resetOnline();return}
  seatSwap=r.s===true?true:r.s===false?false:null;onLast.hidden=true;showLink(r.c);onState.textContent=ON_SENT;joinRoom(r.c);
});
// leaving by hand: the room is not offered again
for(const id of ['on-back','pause-menu','title','back'])document.getElementById(id).addEventListener('click',()=>{if(online||id==='on-back')forgetRoom()},true);
onCopy.addEventListener('click',async()=>{
  const url=onUrl.dataset.link;
  if(CAN_SHARE){
    try{await navigator.share({title:'AIR HOCKEY',url});return}
    catch(e){if(e?.name==='AbortError')return}
  }
  try{await navigator.clipboard.writeText(url);copyLabel('COPIED')}catch{onState.textContent='上のURLを長押しでコピーしてください'}
});
document.getElementById('on-back').addEventListener('click',()=>{leaveOnline();resetOnline();showScreen('top')});
if(/^[A-Z0-9]{4,8}$/.test(ROOM_CODE)){showScreen('online');onMake.hidden=true;onState.textContent='';onSeat.textContent=ON_STATE.connecting;joinRoom(ROOM_CODE)}
else resetOnline();
// pause (every mode, top left, opposite the sound button). The audio context is suspended with it, so the music,
// the blower and the glide all stop where they are
let paused=false;
const pauseBtn=document.getElementById('pause'),pauseMenu=document.getElementById('pausemenu');
function setPaused(on){
  // online the match can't be held for one side: the card (to leave by) opens over a table that plays on
  if(online){pauseMenu.classList.toggle('hidden',!on);pauseBtn.style.visibility=on?'hidden':'';return}
  paused=on;pauseMenu.classList.toggle('hidden',!on);pauseBtn.style.visibility=on?'hidden':'';
  if(on){if(sound.ctx)sound.ctx.suspend().catch(()=>{})}else if(sound.ctx)sound.unlock();
}
pauseBtn.addEventListener('click',()=>setPaused(true));
document.getElementById('resume').addEventListener('click',()=>setPaused(false));
document.getElementById('pause-menu').addEventListener('click',toMenu);
document.getElementById('title').addEventListener('click',toMenu);
const canPause=()=>!pauseBtn.hidden&&!paused;
addEventListener('keydown',e=>{
  if(e.key==='Escape'||e.key==='p'||e.key==='P'){if(paused)setPaused(false);else if(canPause())setPaused(true)}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&canPause())setPaused(true)});
const soundBtn=document.getElementById('sound');
soundBtn.addEventListener('click',()=>{
  sound.unlock();sound.setOn(!sound.on);
  soundBtn.setAttribute('aria-pressed',sound.on);soundBtn.textContent=sound.on?'♪ ON':'♪ OFF';
});

// audio needs a gesture to start, and to come back after the tab was hidden or restored from bfcache
// (not while paused: the pause holds the audio until "つづける")
const wake=()=>{if(!paused)sound.unlock()};
addEventListener('pointerup',wake);
addEventListener('touchend',wake);
// an iPhone that slept comes back with a context that runs silent: the next gesture makes a new one
const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
let hiddenAt=0;
document.addEventListener('visibilitychange',()=>{
  if(!sound.ctx)return;
  if(document.hidden){hiddenAt=performance.now();sound.ctx.suspend();return}
  if(IOS&&performance.now()-hiddenAt>500)sound.stale=true;
  else if(!paused)sound.ctx.resume().catch(()=>{});
});
addEventListener('pageshow',e=>{if(e.persisted&&sound.ctx)sound.ctx.resume().catch(()=>{})});

// ---------- input ----------
const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),-0.02);
const ndc=new THREE.Vector2(),hit=new THREE.Vector3();
let touching=false;
function tablePoint(e){
  const r=canvas.getBoundingClientRect();
  ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
  ray.setFromCamera(ndc,twoP?flat:camera);
  return ray.ray.intersectPlane(plane,hit)?{x:hit.x,z:hit.z}:null;
}
// by touch the mallet keeps the offset it had from the finger when the finger came down: put a finger on the
// mallet and it moves right under it; put it anywhere else (off the table, below it) and the mallet stays where
// it is and then moves as the finger moves, so it never has to hide under the finger. Touch is captured, so the
// finger keeps steering past the table's edge and the window's. A mouse pointer is small: it sits on the mallet
const grab={x:0,z:0};
function aim(e){
  if(DEMO)return;
  const p=tablePoint(e);if(!p)return;
  const off=e.pointerType==='mouse'?{x:0,z:0}:grab;
  me.tx=p.x+off.x;me.tz=p.z+off.z;
}
function takeHold(e){
  const p=tablePoint(e);if(p){grab.x=me.x-p.x;grab.z=me.z-p.z}
}
// 2P: every finger belongs to the half it first touched. Each half's mallet follows one finger, the first down;
// any more on that half (a third finger, a palm, a friend's hand) are only remembered, and when the leading
// finger lifts the most recent of them takes over. A finger that slides over the center line keeps its mallet
const fingers=new Map(),owner=[null,null],mallets=[me,cpu];
function steer(id){
  const f=fingers.get(id);
  for(const s of [0,1])if(owner[s]===id){mallets[s].tx=f.x+f.ox;mallets[s].tz=f.z+f.oz}
}
// a finger that takes a mallet keeps its offset from it, as in 1P (the mallet is where the hand left it)
function hold(id,s){
  const f=fingers.get(id),m=mallets[s];owner[s]=id;
  f.ox=m.x-f.x;f.oz=m.z-f.z;
}
function release(id){
  const f=fingers.get(id);if(!f)return;
  fingers.delete(id);
  if(owner[f.side]!==id)return;
  let next=null;
  for(const [k,g] of fingers)if(g.side===f.side&&(next===null||g.t>fingers.get(next).t))next=k;
  owner[f.side]=null;
  if(next!==null){hold(next,f.side);steer(next)}
}
canvas.addEventListener('pointerdown',e=>{
  if(mode==='replay'){endReplay();return}
  // (throws if the pointer is already gone, e.g. a very quick tap)
  try{canvas.setPointerCapture(e.pointerId)}catch{}
  if(twoP){
    const p=tablePoint(e);if(!p)return;
    const side=p.z>=0?0:1;
    fingers.set(e.pointerId,{...p,side,t:performance.now(),ox:0,oz:0});
    if(owner[side]===null)hold(e.pointerId,side);
    steer(e.pointerId);return;
  }
  touching=true;if(e.pointerType!=='mouse')takeHold(e);aim(e);
});
canvas.addEventListener('pointermove',e=>{
  if(twoP){
    const f=fingers.get(e.pointerId);if(!f)return;
    const p=tablePoint(e);if(p){f.x=p.x;f.z=p.z;steer(e.pointerId)}
    return;
  }
  if(e.pointerType==='mouse'||touching)aim(e);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
  if(twoP)release(e.pointerId);else touching=false;
});
// Safari: no pinch zoom (gesture*), no double-tap zoom, no scroll or rubber-band, no long-press callout.
// Only touches on the table are held back, so the menu buttons still get their clicks
for(const type of ['touchstart','touchmove'])document.addEventListener(type,e=>{if(e.target===canvas)e.preventDefault()},{passive:false});
for(const type of ['gesturestart','gesturechange','gestureend'])document.addEventListener(type,e=>e.preventDefault());
canvas.addEventListener('contextmenu',e=>e.preventDefault());

if(location.search.includes('debug'))window.__ah={frame:t=>frame(t),rbuf,get playBack(){return playBack},get late(){return late},get net(){return net},get own(){return own},get online(){return online},get epoch(){return epoch},remote,scene,renderer,THREE,puck,pucks,me,cpu,goal,camera,serveMulti,sound,get score(){return score},get games(){return games},set score(v){score=v},get mode(){return mode},get replay(){return replay},get ending(){return ending},set replayAll(v){replayAll=v},set squareBlocks(v){squareBlocks=v},get win(){return win},PRO,ai,aiMe,aiStep,aiPro,get level(){return level},set level(v){level=v}};

// ---------- loop ----------
function animPuck(p,dt){
  const a=p.anim;if(!a)return;
  a.t+=dt;
  if(a.kind==='drop'){
    if(V_B){
      // ガコン: it stays where it stopped, all the way in the slot, and is gone (pulling it to a fixed depth
      // here moved it back toward the field once the goal stopped it deeper: it looked like a bounce).
      // No camera shake on a goal: the cabinet seemed to wobble
      if(a.t>0.14){p.visible=false;p.anim=null}
      return;
    }
    // ガコン: slam into the back of the pocket, tip over the edge and fall away into the dark
    const back=a.s*(HL+END-0.022-PR-0.002);
    if(a.t<0.06){p.z+=(back-p.z)*Math.min(1,dt*35)}
    else{
      const tt=a.t-0.06;
      p.z=back-a.s*Math.min(0.01,tt*0.1);
      p.y=-0.004-3.5*tt*tt;
      p.tilt=a.s*Math.min(1,tt/0.1)*1.05;
      p.shade=clamp(1+p.y/0.13,0.04,1);
      if(p.y<-0.2||!V_B&&a.t>0.3){p.visible=false;p.anim=null;p.tilt=0;p.shade=1}
    }
  }else{
    const k=Math.min(1,a.t/0.14);p.y=0.06*(1-k)*(1-k);
    if(k>=1){p.y=0;p.anim=null}
  }
}
// the mallet follows the hand at the hand's own speed: it covers this frame's gap in one frame, no faster
function followHand(m,zMin,zMax,dt){
  // (it used to ease toward the hand over 25 ms, which read as the mallet trailing the finger)
  m.sx=m.tx;m.sz=m.tz;
  m.maxV=Math.min(ME_SPEED,Math.hypot(clamp(m.sx,-HW+MR,HW-MR)-m.x,clamp(m.sz,zMin,zMax)-m.z)/Math.max(dt,1/240));
}
let last=performance.now(),acc=0;
function frame(now){
  // paused: the table holds still (time, timers, physics and AI all wait), so it is drawn again only when the
  // window changes size (which clears the canvas)
  if(paused){last=now;if(redraw){renderer.render(scene,twoP?flat:camera);redraw=false}requestAnimationFrame(frame);return}
  const dt=clamp((now-last)/1000,0,0.05);last=now;gameTime+=dt;
  const due=timers.filter(t=>t.t<=gameTime);
  if(due.length){timers=timers.filter(t=>t.t>gameTime);due.forEach(t=>t.fn())}

  // the replay puts the table where the tape says: nothing moves of itself
  if(mode==='replay')replayStep(dt);
  else{
    for(const p of pucks){
      p.hist.push({t:gameTime,x:p.x,z:p.z,vx:p.vx,vz:p.vz});
      while(p.hist.length&&p.hist[0].t<gameTime-1)p.hist.shift();
    }
    // online: the far mallet is where the other player's last was
    if(online){remoteMallet(dt);cpu.tx=remote.x;cpu.tz=remote.z;cpu.maxV=40}
    else if(twoP)followHand(cpu,-HL+MR,-MR,dt);else(stage==='pro'?aiPro:aiStep)(cpu,ai,1,dt);
    // ?demo on PRO STAGE: the near CPU plays PRO's game too
    if(DEMO&&!twoP){(stage==='pro'?aiPro:aiStep)(me,aiMe,-1,dt);me.sx=me.tx;me.sz=me.tz}
    else followHand(me,MR,HL-MR,dt);
    acc+=dt;
    while(acc>=step){physics(step);acc-=step}
    holdClock(dt);
    if(online)netFrame(dt);
    if(gameTime-speedT>1.2)speedEl.classList.remove('show');
  }

  let fastest=null,top=0;
  for(const p of pucks){
    if(mode!=='replay')animPuck(p,dt);
    const v=p.live&&mode==='play'?Math.hypot(p.vx,p.vz):0;
    if(v>top){top=v;fastest=p}
    p.mesh.visible=p.visible;
    const dx=p.x+(p.ox||0),dz=p.z+(p.oz||0);
    p.mesh.position.set(dx,0.0006+p.y,dz);
    p.mesh.rotation.x=p.tilt||0;
    p.mesh.material.color.copy(PUCK_RED).multiplyScalar(p.shade??1);
    p.shadow.position.set(dx+0.004,0.0008,dz+0.003);
    p.shadow.visible=p.visible&&p.y>=0;
  }
  sound.glide(top,fastest?fastest.x:0);
  if(taping())tapeFrame();

  meMesh.position.set(me.x,0,me.z);cpuMesh.position.set(cpu.x,0,cpu.z);
  meShadow.position.set(me.x+0.006,0.0008,me.z+0.004);cpuShadow.position.set(cpu.x+0.006,0.0008,cpu.z+0.004);
  if(ending)endingStep(dt);else if(mode!=='replay')camera.position.copy(camBase);
  // the score only rises through the playfield after a goal: both numbers, held, then fading out
  if(fieldScore)for(const S of fieldScore.sides){S.show=Math.max(0,S.show-dt);S.m.material.opacity=0.85*clamp(S.show/0.7,0,1)}

  renderer.render(scene,twoP?flat:camera);
  if(mode==='play')pace(dt);
  requestAnimationFrame(frame);
}
// a phone that can't keep up at full resolution: frames running long through play (under 45 fps for over a
// second; each late frame is the mallet that much behind the finger) draw the table at fewer pixels, 2 -> 1.5 -> 1 times the CSS size, never back up. Nothing else changes,
// and a device that keeps up never gets here
let slowFor=0,paceWait=2;
function pace(dt){
  if((paceWait-=dt)>0)return;
  slowFor=dt>1/45?slowFor+dt:Math.max(0,slowFor-dt);
  const pr=renderer.getPixelRatio();
  if(slowFor>1.2&&pr>1){renderer.setPixelRatio(pr>1.5?1.5:1);fit();slowFor=0;paceWait=2}
}
requestAnimationFrame(frame);
