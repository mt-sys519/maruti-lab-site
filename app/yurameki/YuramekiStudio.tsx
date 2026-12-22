"use client";
/* eslint-disable @next/next/no-html-link-for-pages -- vinext requires a document navigation for local routes */
/* eslint-disable no-irregular-whitespace -- the wide spaces are ideographic
   spaces inside YURAMEKI's own Japanese copy, set deliberately. */

import { sendUsage } from "@/lib/sendUsage";
import { ChangeEvent, PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH, canEncodeVideo } from "mediabunny";
import YuramekiGuide from "./YuramekiGuide";
import { type Frames, evenDelays, makeApng, makeGif, makeWebp, turns } from "./encode";
import { type Vec, edgeHold, gripOf, netOf, paintNet } from "./mesh";
import { type Finger, MIRROR_SECONDS, closes, curveOf, mirrorSide, nearness, spotsAt, traceToPath } from "./mirror";
import { SWAY_SECONDS, type Peek, type PeekLayers, makeLayers, openPeek, swayAt } from "./peek";
import { LOOP_SECONDS, SHORT_LOOP_SECONDS, type DepthMap, type SnowScene, depthFromPicture, drawSnow, readDepth, sceneFrom, snowList } from "./snow";
import { type Stage, openStage } from "./stage";

/* The studio paints two surfaces. Everything the browser draws - panels,
 * buttons, type - is styled in yurameki.css and reads var(--…). The canvas
 * cannot: ctx.fillStyle wants a real colour, so a custom property arrives as
 * an empty string and the mark disappears. These are that exception, gathered
 * here rather than spelled out thirty times inline, and they are meant to
 * agree with the stylesheet's palette.
 *
 * `stage` is the one with a consequence beyond the screen: the export fills
 * with it, so it is the background of every GIF, APNG, WebP and MP4 written
 * so far. Changing it changes what people get, not just what they see. */
const ink = {
  paperTop: "#fdfbf6",
  paperEdge: "#ece5d5",
  stage: "#f6f2e8",
  mark: "#e0402a",
  markWash: "#e0402a26",
  markDot: "#ffffff",
  breathSoft: "rgba(20,21,15,.82)",
  light: "#c07c1b",
  lightPale: "#fff8e8",
  lightSoft: "rgba(176,138,62,.88)",
  lightRing: "#b08a3e",
  ripple: "#1d7e86",
  ripplePale: "#f4faf7",
  rippleSoft: "rgba(29,126,134,.82)",
} as const;

import { supportUrl } from "./site-links";
import { PrAds } from "../PrAds";

type Point = { id: number; x: number; y: number; dx: number; dy: number; vx: number; vy: number; amplitude: number; stiffness: number; damping: number; radius: number; feather: number; outer: number; whole: number; speed?: number; synced?: boolean; phaseOffset?: number; curve?: boolean; polygon?: Vec[]; path?: Vec[]; lightAspect?: number; lightAngle?: number; impact?: number };
type ExportKind = "gif" | "apng" | "webp" | "mp4";
type MotionKind = "breath" | "flutter" | "light" | "ripple" | "snow" | "mirror";
type ModeEditorState = { points: Point[]; selected: number | null; draft: Vec[]; draftCurve: boolean; motionSpeed: number; rippleInterval: number };
type ReadyExport = { url: string; blob: Blob; name: string; label: string; revision: number; mode: MotionKind };
/* One frame of a file. `phase` runs round once per cycle, `sway` once over the
 * whole file. */
type Film = { g: CanvasRenderingContext2D; source: HTMLCanvasElement; phase: number; speeds?: Map<number,number>; loop: number; sway: number };
/* The sheet that shows where the eye slips in behind something, laid out like the
 * canvas, and the same with the light on it. */
type Behind = { layers: PeekLayers; cover: boolean; base: HTMLCanvasElement; g: CanvasRenderingContext2D };
type ExportCrop = { x: number; y: number; width: number; height: number };
type SaveHandle = { createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }>; remove?: () => Promise<void> };
type PickerWindow = Window & { showSaveFilePicker?: (options: { suggestedName: string; types: { description: string; accept: Record<string,string[]> }[] }) => Promise<SaveHandle> };
type NativeShareData = { files?: File[]; title?: string; text?: string; url?: string };
type ShareNavigator = Navigator & { canShare?: (data: NativeShareData) => boolean; share?: (data: NativeShareData) => Promise<void> };
const W = 720, H = 720;
const INITIAL_POINT: Point = { id:1,x:475,y:335,dx:0,dy:0,vx:0,vy:0,amplitude:4,stiffness:48,damping:62,radius:108,feather:12,outer:1,whole:0,speed:50,synced:true,phaseOffset:0,curve:true,polygon:[{x:354,y:348},{x:384,y:274},{x:454,y:254},{x:529,y:280},{x:548,y:407},{x:410,y:414}] };
const CAT_POINT: Point = { id:2,x:130,y:560,dx:0,dy:0,vx:0,vy:0,amplitude:4,stiffness:48,damping:66,radius:68,feather:10,outer:1,whole:0,speed:50,synced:false,phaseOffset:2.2,curve:true,polygon:[{x:126,y:516},{x:170,y:505},{x:202,y:545},{x:190,y:607},{x:145,y:630},{x:98,y:590}] };
const INITIAL_POINTS=[INITIAL_POINT,CAT_POINT];
const BLUE_KOINOBORI_POINT: Point = { id:1,x:500,y:250,dx:0,dy:0,vx:0,vy:0,amplitude:6,stiffness:36,damping:66,radius:132,feather:9,outer:1,whole:0,speed:50,synced:true,phaseOffset:0,curve:true,polygon:[{x:276,y:178},{x:413,y:178},{x:517,y:184},{x:603,y:184},{x:689,y:195},{x:649,y:241},{x:689,y:299},{x:603,y:316},{x:517,y:322},{x:413,y:310},{x:310,y:287},{x:276,y:235}] };
const RED_KOINOBORI_POINT: Point = { id:2,x:430,y:515,dx:0,dy:0,vx:0,vy:0,amplitude:6,stiffness:40,damping:70,radius:112,feather:9,outer:1,whole:0,speed:50,synced:false,phaseOffset:1.35,curve:true,polygon:[{x:258,y:454},{x:356,y:454},{x:459,y:465},{x:557,y:471},{x:591,y:488},{x:551,y:514},{x:580,y:554},{x:517,y:571},{x:436,y:577},{x:356,y:563},{x:287,y:540},{x:258,y:494}] };
const FLUTTER_POINTS=[BLUE_KOINOBORI_POINT,RED_KOINOBORI_POINT];
const LIGHT_POINT:Point={id:1,x:300,y:485,dx:0,dy:0,vx:0,vy:0,amplitude:24,stiffness:72,damping:68,radius:170,feather:28,outer:0,whole:8,speed:50,synced:true,phaseOffset:0,lightAspect:1.8,lightAngle:-.35};
const LIGHT_POINTS=[LIGHT_POINT];
const RIPPLE_POINT:Point={id:1,x:418,y:355,dx:0,dy:0,vx:0,vy:0,amplitude:2.6,stiffness:42,damping:72,radius:118,feather:26,outer:0,whole:8,speed:50,synced:true,phaseOffset:0,impact:25};
const RIPPLE_POINTS=[RIPPLE_POINT];
/* Snow is not put anywhere in particular, so it has one point that never shows
 * and only carries the dials: how much, how large, which way the wind goes. */
const SNOW_POINTS:Point[]=[{id:1,x:360,y:360,dx:0,dy:0,vx:0,vy:0,amplitude:50,stiffness:48,damping:62,radius:90,feather:12,outer:0,whole:50,speed:50,synced:true,phaseOffset:0,impact:50}];
/* The mirror's sample: the light goes up the paper screen, just where the cat
 * is looking, and down again over the sleeve. */
const MIRROR_POINTS:Point[]=[{id:1,x:565,y:310,dx:0,dy:0,vx:0,vy:0,amplitude:34,stiffness:30,damping:62,radius:74,feather:14,outer:0,whole:16,speed:50,synced:true,phaseOffset:0,impact:28,path:[{x:372,y:208},{x:455,y:176},{x:540,y:250},{x:584,y:372},{x:505,y:505}]}];
const demoDepth=(kind:MotionKind)=>`/yurameki/demo-${kind}-depth.png`;
const DEMO_IMAGES:Record<MotionKind,string>={snow:"/yurameki/demo-snow.webp",breath:"/yurameki/demo-breath.webp",flutter:"/yurameki/demo-flutter.webp",light:"/yurameki/demo-light.webp",ripple:"/yurameki/demo-ripple.webp",mirror:"/yurameki/demo-mirror.webp"};
const demoKindOf=(image:HTMLImageElement)=>(Object.keys(DEMO_IMAGES) as MotionKind[]).find(kind=>image.src.endsWith(DEMO_IMAGES[kind]))??null;


/* How far a freshly traced region moves before anyone touches a dial. It has
 * to be plain at a glance that the picture has started. */
const REGION_DEPTH:Record<MotionKind,number>={breath:7,flutter:12,light:34,ripple:2.6,snow:0,mirror:34};

function presetsForMode(kind:MotionKind){return kind==="flutter"?FLUTTER_POINTS:kind==="light"?LIGHT_POINTS:kind==="ripple"?RIPPLE_POINTS:kind==="snow"?SNOW_POINTS:kind==="mirror"?MIRROR_POINTS:INITIAL_POINTS}
function clonePoints(values:Point[]){return values.map(point=>({...point,polygon:point.polygon?.map(value=>({...value})),path:point.path?.map(value=>({...value}))}))}
function settledPoints(values:Point[]){return clonePoints(values).map(point=>({...point,dx:0,dy:0,vx:0,vy:0}))}
function initialModeState(kind:MotionKind):ModeEditorState{const points=clonePoints(presetsForMode(kind));return{points,selected:points[0]?.id??null,draft:[],draftCurve:true,motionSpeed:50,rippleInterval:3.4}}
function freshStates():Record<MotionKind,ModeEditorState>{return{breath:initialModeState("breath"),flutter:initialModeState("flutter"),light:initialModeState("light"),ripple:initialModeState("ripple"),snow:initialModeState("snow"),mirror:initialModeState("mirror")}}
function lightGeometry(point:Point){const aspect=Math.max(.35,Math.min(2.5,point.lightAspect??1)),angle=point.lightAngle??0,cx=point.x+point.dx,cy=point.y+point.dy,reach=point.radius*aspect,ax=cx+Math.cos(angle)*reach,ay=cy+Math.sin(angle)*reach,bx=cx-Math.cos(angle)*reach,by=cy-Math.sin(angle)*reach,overflow=(x:number,y:number)=>Math.max(0,18-x)+Math.max(0,x-(W-18))+Math.max(0,18-y)+Math.max(0,y-(H-18)),useOpposite=overflow(bx,by)<overflow(ax,ay);return{aspect,angle,cx,cy,handleX:useOpposite?bx:ax,handleY:useOpposite?by:ay}}
function rippleGeometry(point:Point){const cx=point.x+point.dx,cy=point.y+point.dy,radius=Math.max(28,point.radius),right={x:cx+radius,y:cy},left={x:cx-radius,y:cy},handle=right.x>W-18&&left.x>=18?left:right;return{cx,cy,radius,handleX:handle.x,handleY:handle.y}}
type RippleWaveState={progress:number;life:number};
/* Everything the work was made of just before one thing was done to it. */
type Moment={kind:MotionKind;points:Point[];selected:number|null;pace:number;gap:number;fit:"contain"|"cover";states:Record<MotionKind,ModeEditorState>};
type ExportLoopPlan={durationMs:number;phaseMultiplier:number;speedOverrides:Map<number,number>};
function rippleWaveStates(clock:number,point:Point,interval:number,speed:number):RippleWaveState[]{
 const safeInterval=Math.max(.4,interval),travel=Math.max(.35,2.35*50/Math.max(1,speed)),offsetRatio=point.synced===false?(((point.phaseOffset??0)/(Math.PI*2))%1+1)%1:0,offset=offsetRatio*safeInterval,newestAge=((clock-offset)%safeInterval+safeInterval)%safeInterval,waves:RippleWaveState[]=[];
 if(speed<=0)return waves;
 for(let age=newestAge;age<travel&&waves.length<24;age+=safeInterval){const progress=age/travel,life=Math.max(0,Math.min(1,progress/.07,(1-progress)/.13));if(life>0)waves.push({progress,life})}
 return waves
}

function exportLoopPlan(points:Point[],masterSpeed:number):ExportLoopPlan{
 const naturalSpeeds=points.map(point=>Math.max(0,point.synced===false?(point.speed??masterSpeed):masterSpeed)),reference=Math.max(1,masterSpeed>0?masterSpeed:naturalSpeeds.find(speed=>speed>0)??50),referencePeriod=75000/reference,maxCycles=Math.max(1,Math.min(6,Math.floor(12000/referencePeriod)));let chosenCycles=1,bestError=Infinity;
 for(let cycles=1;cycles<=maxCycles;cycles++){let error=0;for(const speed of naturalSpeeds){if(speed<=0)continue;const closedCycles=Math.max(1,Math.round(cycles*speed/reference)),closedSpeed=closedCycles*reference/cycles;error=Math.max(error,Math.abs(closedSpeed-speed)/speed)}if(error<bestError-.0001){bestError=error;chosenCycles=cycles}if(error<.005)break}
 const speedOverrides=new Map<number,number>();points.forEach((point,index)=>{const speed=naturalSpeeds[index];if(speed<=0){speedOverrides.set(point.id,0);return}const closedCycles=Math.max(1,Math.round(chosenCycles*speed/reference));speedOverrides.set(point.id,closedCycles*reference/chosenCycles)});
 return{durationMs:referencePeriod*chosenCycles,phaseMultiplier:chosenCycles*50/reference,speedOverrides}
}

/* Falling needs more frames than swaying to look like falling. A film gets
 * thirty a second; the picture formats get a shorter loop instead, because
 * every frame of theirs is a whole picture. */
function snowExportPlan(film:boolean,speed:number){const loop=film?LOOP_SECONDS:SHORT_LOOP_SECONDS,durationMs=loop*1000*50/Math.max(10,speed);return{loop,durationMs,frames:film?Math.max(24,Math.min(480,Math.round(durationMs/1000*30))):Math.max(16,Math.min(64,Math.round(durationMs/1000*12)))}}
/* Every motion is filmed at thirty a second. The picture formats take fewer. */
const FILM_RATE=30;

function insidePolygon(x:number,y:number,polygon:Vec[]){let inside=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside}return inside}
function smoothPolygon(points:Vec[]){if(points.length<3)return points;const result:Vec[]=[];for(let i=0;i<points.length;i++){const p0=points[(i-1+points.length)%points.length],p1=points[i],p2=points[(i+1)%points.length],p3=points[(i+2)%points.length];for(let step=0;step<8;step++){const t=step/8,t2=t*t,t3=t2*t;result.push({x:.5*((2*p1.x)+(-p0.x+p2.x)*t+(2*p0.x-5*p1.x+4*p2.x-p3.x)*t2+(-p0.x+3*p1.x-3*p2.x+p3.x)*t3),y:.5*((2*p1.y)+(-p0.y+p2.y)*t+(2*p0.y-5*p1.y+4*p2.y-p3.y)*t2+(-p0.y+3*p1.y-3*p2.y+p3.y)*t3)})}}return result}
const smoothCache=new WeakMap<Vec[],Vec[]>();
function regionShape(point:Point){if(!point.polygon)return undefined;if(!point.curve)return point.polygon;const cached=smoothCache.get(point.polygon);if(cached)return cached;const shape=smoothPolygon(point.polygon);smoothCache.set(point.polygon,shape);return shape}
function datedName(extension:string){const d=new Date(),pad=(n:number)=>String(n).padStart(2,"0");return `yurameki-${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.${extension}`}
function breathDepthToSlider(value:number){return value<=10?value*6:60+40*Math.sqrt((value-10)/50)}
function sliderToBreathDepth(value:number){return value<=60?value/6:10+50*((value-60)/40)**2}


function makeDemo(){const c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d")!;const paper=g.createRadialGradient(360,310,20,360,360,520);paper.addColorStop(0,ink.paperTop);paper.addColorStop(1,ink.paperEdge);g.fillStyle=paper;g.fillRect(0,0,W,H);return c}
function fitImage(img:HTMLImageElement,cover:boolean,targetWidth=W,targetHeight=H){const c=document.createElement("canvas");c.width=targetWidth;c.height=targetHeight;const g=c.getContext("2d")!;g.imageSmoothingQuality="high";g.fillStyle=ink.stage;g.fillRect(0,0,targetWidth,targetHeight);const scale=(cover?Math.max:Math.min)(targetWidth/img.width,targetHeight/img.height),width=img.width*scale,height=img.height*scale;g.drawImage(img,(targetWidth-width)/2,(targetHeight-height)/2,width,height);return c}
function layBehind(layers:PeekLayers,image:HTMLImageElement,cover:boolean,side:number):Behind{
 const small=document.createElement("canvas"),base=document.createElement("canvas"),lit=document.createElement("canvas"),pixels=new Uint8ClampedArray(layers.back);small.width=layers.width;small.height=layers.height;base.width=base.height=lit.width=lit.height=side;for(let i=3;i<pixels.length;i+=4)pixels[i]=255;
 small.getContext("2d")!.putImageData(new ImageData(pixels,layers.width,layers.height),0,0);const area=fitArea(image,cover,side),g=base.getContext("2d")!,lights=lit.getContext("2d")!;g.fillStyle=ink.stage;g.fillRect(0,0,side,side);g.drawImage(small,area.x,area.y,area.width,area.height);lights.scale(side/W,side/H);return{layers,cover,base,g:lights};
}
function fitArea(img:HTMLImageElement,cover:boolean,side:number){const scale=(cover?Math.max:Math.min)(side/img.width,side/img.height),width=img.width*scale,height=img.height*scale;return{x:(side-width)/2,y:(side-height)/2,width,height}}
function exportCrop(img:HTMLImageElement|null,fitMode:"contain"|"cover",size:number):ExportCrop{const full={x:0,y:0,width:size,height:size},sourceWidth=img?.naturalWidth||img?.width||0,sourceHeight=img?.naturalHeight||img?.height||0;if(!img||fitMode==="cover"||!sourceWidth||!sourceHeight||sourceWidth===sourceHeight)return full;const evenFloor=(value:number)=>{const floored=Math.max(2,Math.floor(value));return floored%2===0?floored:floored-1};if(sourceWidth>sourceHeight){const height=evenFloor(size*sourceHeight/sourceWidth);return{x:0,y:Math.ceil((size-height)/2),width:size,height}}const width=evenFloor(size*sourceWidth/sourceHeight);return{x:Math.ceil((size-width)/2),y:0,width,height:size}}
/* A page out of sight is given no more frames, so the wait has an end of its own. */
function yieldAfterPaint(){return new Promise<void>(resolve=>{requestAnimationFrame(()=>setTimeout(resolve,0));setTimeout(resolve,120)})}
function requestDemoImage(kind:MotionKind,onload:(image:HTMLImageElement)=>void){const image=new Image();image.onload=()=>onload(image);image.src=DEMO_IMAGES[kind]}

type Step = "open" | "place" | "change" | "edit";
type Tab = "done" | "fine" | "size";
type DialSpec = { key: keyof Point; name: string; lo: string; hi: string; min: number; max: number; step?: number };

const MODES:{kind:MotionKind;name:string}[]=[{kind:"breath",name:"呼吸"},{kind:"ripple",name:"波紋"},{kind:"light",name:"灯り"},{kind:"flutter",name:"たなびき"},{kind:"snow",name:"雪"},{kind:"mirror",name:"手鏡"}];
const DIALS:Record<MotionKind,DialSpec[]>={
 breath:[{key:"amplitude",name:"息の深さ",lo:"浅い",hi:"深い",min:0,max:100},{key:"whole",name:"漂い",lo:"少ない",hi:"多い",min:0,max:60},{key:"stiffness",name:"張り",lo:"やわらか",hi:"かたい",min:5,max:90},{key:"damping",name:"名残",lo:"短い",hi:"長い",min:30,max:98},{key:"outer",name:"伝わり",lo:"狭い",hi:"広い",min:0,max:120},{key:"feather",name:"なじみ",lo:"くっきり",hi:"ぼかす",min:2,max:60}],
 flutter:[{key:"amplitude",name:"風の強さ",lo:"弱い",hi:"強い",min:0,max:60},{key:"whole",name:"風のうねり",lo:"少ない",hi:"多い",min:0,max:60},{key:"stiffness",name:"張り",lo:"やわらか",hi:"かたい",min:5,max:90},{key:"damping",name:"名残",lo:"短い",hi:"長い",min:30,max:98},{key:"outer",name:"伝わり",lo:"狭い",hi:"広い",min:0,max:120},{key:"feather",name:"なじみ",lo:"くっきり",hi:"ぼかす",min:2,max:60}],
 light:[{key:"amplitude",name:"灯りの強さ",lo:"弱い",hi:"強い",min:0,max:60},{key:"radius",name:"光の広がり",lo:"狭い",hi:"広い",min:40,max:240},{key:"stiffness",name:"ぬくもり",lo:"白い",hi:"赤い",min:5,max:90},{key:"damping",name:"またたき",lo:"静か",hi:"ゆれる",min:30,max:98},{key:"whole",name:"照り返し",lo:"少ない",hi:"多い",min:0,max:60},{key:"feather",name:"なじみ",lo:"くっきり",hi:"ぼかす",min:2,max:60}],
 snow:[{key:"amplitude",name:"雪の量",lo:"少ない",hi:"多い",min:5,max:100},{key:"whole",name:"粒の大きさ",lo:"小さい",hi:"大きい",min:0,max:100},{key:"impact",name:"風",lo:"左へ",hi:"右へ",min:0,max:100}],
 mirror:[{key:"amplitude",name:"光の強さ",lo:"弱い",hi:"強い",min:0,max:60},{key:"radius",name:"光の大きさ",lo:"小さい",hi:"大きい",min:24,max:200},{key:"impact",name:"鏡の位置",lo:"左",hi:"右",min:0,max:100},{key:"whole",name:"まわり",lo:"明るい",hi:"暗い",min:0,max:60},{key:"stiffness",name:"ぬくもり",lo:"白い",hi:"赤い",min:5,max:90},{key:"feather",name:"なじみ",lo:"くっきり",hi:"ぼかす",min:2,max:60}],
 ripple:[{key:"amplitude",name:"波紋の強さ",lo:"弱い",hi:"強い",min:0,max:12,step:.1},{key:"impact",name:"雫の気配",lo:"弱い",hi:"強い",min:0,max:100},{key:"radius",name:"届く範囲",lo:"狭い",hi:"広い",min:40,max:320},{key:"stiffness",name:"輪の間隔",lo:"狭い",hi:"広い",min:16,max:90},{key:"feather",name:"なじみ",lo:"くっきり",hi:"ぼかす",min:4,max:80}],
};
const PLACE_WORDS:Record<MotionKind,{title:string;hint:string}>={
 breath:{title:"動かしたい所を、なぞる。",hint:"離すと、そのまま動き出します"},
 flutter:{title:"動かしたい所を、なぞる。",hint:"離すと、そのまま動き出します"},
 light:{title:"灯したい所を、タップ。",hint:"タップした所に、灯りがともります"},
 ripple:{title:"広げたい所を、タップ。",hint:"タップした所から、波紋が広がります"},
 snow:{title:"雪を、降らせる。",hint:"絵の奥と手前に、雪が降ります"},
 mirror:{title:"光の通り道を、なぞる。",hint:"手鏡の光が、その道を行き来します"},
};
const TIMING_WORDS:Record<MotionKind,[string,string]>={breath:["息を合わせる","それぞれに呼吸"],flutter:["風を合わせる","それぞれにたなびく"],light:["灯りを合わせる","それぞれに灯る"],ripple:["波を合わせる","順に広がる"],snow:["",""],mirror:["光を合わせる","それぞれに動く"]};
const FORMATS:{kind:ExportKind;name:string;note:string}[]=[{kind:"mp4",name:"MP4",note:"SNS向け・最低5秒"},{kind:"gif",name:"GIF",note:"ループ"},{kind:"apng",name:"APNG",note:"高画質・ループ"},{kind:"webp",name:"WebP",note:"軽量・ループ"}];
const SIZES:{size:512|720|1080;note:string}[]=[{size:512,note:"低負荷モード"},{size:720,note:"標準画質"},{size:1080,note:"高画質・元画像を活用"}];
function newId(){return Date.now()}
/* The number that marks a drawn way sits halfway between two of its knots, where
 * it covers neither. */
function middleOf(path:Vec[]):Vec{const line=curveOf(path,false),knots=path.length-1,at=knots%2?line.length/2:line.length/2+line.length/knots/2,i=Math.min(line.length-2,Math.max(0,Math.floor(at-.5)));return path.length<3?{x:(path[0].x+path[1].x)/2,y:(path[0].y+path[1].y)/2}:{x:(line[i].x+line[i+1].x)/2,y:(line[i].y+line[i+1].y)/2}}
const isRegionKind=(kind:MotionKind)=>kind==="breath"||kind==="flutter";
/* Those that are begun with a line rather than a touch. */
const isTracedKind=(kind:MotionKind)=>isRegionKind(kind)||kind==="mirror";
/* Those that need to know how far away things are, with or without 奥行き. */
const needsDepth=(kind:MotionKind)=>kind==="snow"||kind==="mirror";
/* Where the mirror is held and how dark it is around belong to the picture and
 * not to one light. */
const SHARED:Partial<Record<MotionKind,(keyof Point)[]>>={mirror:["impact","whole"]};

function Dial({name,lo,hi,min,max,step=1,value,shown,on,disabled=false,onStart,onEnd,onValue}:{name:string;lo:string;hi:string;min:number;max:number;step?:number;value:number;shown:string;on:boolean;disabled?:boolean;onStart:()=>void;onEnd:()=>void;onValue:(value:number,at:number)=>void}){
 return <label className={`ykDial${on?" on":""}`}><span className="ykDialName">{name}<output>{shown}</output></span><span className="ykDialRow"><i>{lo}</i><input type="range" aria-label={name} min={min} max={max} step={step} value={value} disabled={disabled} onPointerDown={onStart} onPointerUp={onEnd} onPointerCancel={onEnd} onBlur={onEnd} onChange={event=>onValue(+event.target.value,event.timeStamp)}/><i>{hi}</i></span></label>
}

/* Whether this device can hand a picture file to its share sheet. Asked with
 * an empty file, so nothing has to be made before the button is offered. */
const noSubscription=()=>()=>{};
function canShareFiles(){const device=navigator as ShareNavigator;try{return Boolean(typeof device.share==="function"&&device.canShare?.({files:[new File([new Uint8Array(1)],"yurameki.mp4",{type:"video/mp4"})]}))}catch{return false}}

/* A line drawn with a finger, turned into a region.
 *
 * People do not all draw the same thing when told to trace. Most go round the
 * edge, and often past where they started; some run once along a strand of
 * hair; some scrub over the whole sleeve. All three have to come out as a
 * region that moves, so a line that holds next to no area of its own is given
 * a little width and wrapped, rather than refused. */
function ringArea(ring:Vec[]){let sum=0;ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length];sum+=a.x*b.y-b.x*a.y});return Math.abs(sum)/2}
function ringLength(ring:Vec[]){return ring.reduce((sum,a,i)=>{const b=ring[(i+1)%ring.length];return sum+Math.hypot(b.x-a.x,b.y-a.y)},0)}
/* The same reach that suits a sleeve would tear a lock of hair out of the
 * face beside it, so a small region starts with a small movement. */
function regionDepth(kind:MotionKind,ring:Vec[]){return Math.round(REGION_DEPTH[kind]*Math.max(.2,Math.min(1,Math.sqrt(ringArea(ring))/170))*10)/10}
function convexHull(values:Vec[]){const sorted=[...values].sort((a,b)=>a.x-b.x||a.y-b.y),half=(list:Vec[])=>{const out:Vec[]=[];for(const p of list){while(out.length>1){const a=out[out.length-2],b=out[out.length-1];if((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)>0)break;out.pop()}out.push(p)}out.pop();return out};return[...half(sorted),...half([...sorted].reverse())]}
function evenRing(ring:Vec[],count:number){const total=ringLength(ring),out:Vec[]=[];let index=0,walked=0;for(let n=0;n<count;n++){const target=total*n/count;for(;;){const a=ring[index%ring.length],b=ring[(index+1)%ring.length],length=Math.hypot(b.x-a.x,b.y-a.y);if(walked+length>=target||index>ring.length*2){const t=length?(target-walked)/length:0;out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});break}walked+=length;index+=1}}return out}
function traceToRegion(path:Vec[],unit:number):Vec[]|null{
 const xs=path.map(p=>p.x),ys=path.map(p=>p.y);
 if(path.length<3||Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))<16*unit)return null;
 const walked=[0];for(let i=1;i<path.length;i++)walked.push(walked[i-1]+Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y));
 let ring=path,nearest=Infinity,cut=path.length-1;for(let i=1;i<path.length;i++){if(walked[i]<walked[walked.length-1]*.6)continue;const gap=Math.hypot(path[i].x-path[0].x,path[i].y-path[0].y);if(gap<nearest){nearest=gap;cut=i}}
 if(nearest<40*unit&&cut>2)ring=path.slice(0,cut+1);
 const area=ringArea(ring),hull=convexHull(ring),hullArea=ringArea(hull);
 if(area<hullArea*.42||area/ringLength(ring)<10*unit)ring=convexHull(ring.flatMap(p=>[0,1,2,3,4,5,6,7].map(n=>({x:p.x+Math.cos(n*Math.PI/4)*14*unit,y:p.y+Math.sin(n*Math.PI/4)*14*unit}))));
 else if(area>hullArea*1.05)ring=hull;
 return evenRing(ring,Math.max(6,Math.min(14,Math.round(ringLength(ring)/70)))).map(p=>({x:Math.max(0,Math.min(W,p.x)),y:Math.max(0,Math.min(H,p.y))}))
}

export default function Home(){
 const canvasRef=useRef<HTMLCanvasElement>(null),sourceRef=useRef<{image:HTMLImageElement|null;cover:boolean;side:number;canvas:HTMLCanvasElement}|null>(null),stageRef=useRef<Stage|null|undefined>(undefined),behindRef=useRef<Behind|null>(null),originalImageRef=useRef<HTMLImageElement|null>(null),pointsRef=useRef<Point[]>(INITIAL_POINTS),pointRailRef=useRef<HTMLDivElement>(null),draftRef=useRef<Vec[]>([]),draftCurveRef=useRef(true),dragRef=useRef<{id:number;lastX:number;lastY:number;vertex?:number;lightHandle?:boolean;rippleHandle?:boolean;wholeRegion?:boolean;started?:boolean;startClientX?:number;startClientY?:number}|null>(null),heldRef=useRef(new Map<number,Vec>()),pinchRef=useRef<{distance:number;x:number;y:number}|null>(null),tapRef=useRef<Vec|null>(null),strokeRef=useRef(false),viewRef=useRef({k:1,x:0,y:0}),frameRef=useRef<HTMLDivElement>(null),studioRef=useRef<HTMLElement>(null),stepRef=useRef<Step>("open"),autoRef=useRef(true),speedRef=useRef(50),rippleIntervalRef=useRef(3.4),phaseRef=useRef(0),ownPhasesRef=useRef(new Map<number,number>()),rippleClockRef=useRef(0),rippleGapRef=useRef(3.4),rafRef=useRef(0),previewVisibleRef=useRef(true),scrollingRef=useRef(false),scrollTimerRef=useRef<ReturnType<typeof setTimeout>|null>(null),dragDepthRef=useRef(0),historyRef=useRef<Moment[]>([]),turnRef=useRef<{was:Moment|null;held:boolean;at:number}>({was:null,held:false,at:0}),readyRef=useRef<ReadyExport|null>(null),editRevisionRef=useRef(0),pointIdsRef=useRef("1,2"),previousRippleIntervalRef=useRef(3.4),modeStatesRef=useRef<Record<MotionKind,ModeEditorState>>(freshStates()),effectRef=useRef<MotionKind>("breath"),snowRef=useRef<{image:HTMLImageElement;scene:SnowScene}|null>(null),snowTurnRef=useRef(0),mirrorRef=useRef<{image:HTMLImageElement;layers:PeekLayers|null}|null>(null),mirrorTurnRef=useRef(0),fingerRef=useRef<Finger&{toX:number;toY:number}>({x:0,y:0,toX:0,toY:0,depth:.5,hold:0,on:false}),depthTurnRef=useRef(0),layersJobRef=useRef<{image:HTMLImageElement;layers:Promise<PeekLayers|null>}|null>(null),depthJobRef=useRef<{image:HTMLImageElement;map:Promise<DepthMap|null>}|null>(null),peekOnRef=useRef(false),peekRef=useRef<{image:HTMLImageElement;layers:PeekLayers;screen:Peek}|null>(null),peekTurnRef=useRef(0),peekEyeRef=useRef({x:0,y:0,toX:0,toY:0,depth:0,held:1,clock:0}),peekGrabRef=useRef<{x:number;y:number;fromX:number;fromY:number;span:number;at:number;lastX:number;lastY:number;vx:number;vy:number}|null>(null),exportingRef=useRef(false),busyRef=useRef(false),paceRef=useRef({level:0,slow:16,count:0}),shownRef=useRef<unknown[]>([]);
 const [points,setPoints]=useState<Point[]>(INITIAL_POINTS),[draft,setDraft]=useState<Vec[]>([]),[draftCurve,setDraftCurve]=useState(true),[selected,setSelected]=useState<number|null>(1),[auto,setAuto]=useState(true),[motionSpeed,setMotionSpeed]=useState(50),[rippleInterval,setRippleInterval]=useState(3.4),[outputSize,setOutputSize]=useState<512|720|1080>(720),[fitMode,setFitMode]=useState<"contain"|"cover">("contain"),[status,setStatus]=useState(""),[exporting,setExporting]=useState(false),[exportProgress,setExportProgress]=useState(0),[selectedFormat,setSelectedFormat]=useState<ExportKind>("mp4"),[ready,setReady]=useState<ReadyExport|null>(null),[hasCustom,setHasCustom]=useState(false),[isDragging,setIsDragging]=useState(false),[historySize,setHistorySize]=useState(0),[effectMode,setEffectMode]=useState<MotionKind>("breath"),[step,setStep]=useState<Step>("open"),[tab,setTab]=useState<Tab>("done"),[placeHow,setPlaceHow]=useState<"trace"|"points">("trace"),[dialOn,setDialOn]=useState("amplitude"),[sliding,setSliding]=useState(false),[zoomed,setZoomed]=useState(false),[depth,setDepth]=useState<"none"|"reading"|"ready"|"failed">("none"),[depthShare,setDepthShare]=useState(0),[peek,setPeek]=useState(false),[peekState,setPeekState]=useState<"none"|"making"|"ready"|"failed">("none");
 /* The marks are for placing and shaping. They step aside while a dial is
  * being turned, because what the dial did is under them. */
 const showGuides=step==="place"||(step==="edit"&&tab==="fine"&&!sliding),lying=step==="place"||(step==="edit"&&tab==="fine"&&effectMode!=="snow"),shareable=useSyncExternalStore(noSubscription,canShareFiles,()=>true);
 const discardReady=useCallback(()=>{const current=readyRef.current;if(current)URL.revokeObjectURL(current.url);readyRef.current=null;setReady(null);setExportProgress(0)},[]);
 const markEdited=useCallback(()=>{editRevisionRef.current+=1;setStatus("");discardReady()},[discardReady]);
 /* How far away things are is only asked for when snow or 奥行き wants it, and
  * once per picture. The samples carry theirs with them. */
 const depthOf=useCallback((image:HTMLImageElement)=>{if(depthJobRef.current?.image===image)return depthJobRef.current.map;const demo=demoKindOf(image);setDepthShare(demo?1:0);const job:{image:HTMLImageElement;map:Promise<DepthMap|null>}={image,map:(demo?depthFromPicture(demoDepth(demo)):readDepth(image,share=>{if(depthJobRef.current===job)setDepthShare(share)})).catch(err=>{if(depthJobRef.current===job){console.error(err);depthJobRef.current=null}return null})};depthJobRef.current=job;return job.map},[]);
 const layersOf=useCallback((image:HTMLImageElement)=>{if(layersJobRef.current?.image===image)return layersJobRef.current.layers;const job:{image:HTMLImageElement;layers:Promise<PeekLayers|null>}={image,layers:depthOf(image).then(map=>map?makeLayers(image,map):null).catch(err=>{console.error(err);return null}).then(layers=>{if(!layers&&layersJobRef.current===job)layersJobRef.current=null;return layers})};layersJobRef.current=job;return job.layers},[depthOf]);
 /* If the reader cannot be had the snow still falls, all of it in front, and
  * the mirror's light still falls, as on a flat wall. */
 const prepareDepth=useCallback(async(image:HTMLImageElement,kind:MotionKind)=>{if(!needsDepth(kind))return;const turn=++depthTurnRef.current,snowing=kind==="snow";if(snowing?snowRef.current?.image===image&&snowRef.current.scene.map:mirrorRef.current?.image===image&&mirrorRef.current.layers){setDepth("ready");return}setDepth("reading");let known=false;if(snowing){const map=await depthOf(image);if(originalImageRef.current!==image)return;snowRef.current={image,scene:sceneFrom(map)};known=Boolean(map)}else{const layers=await layersOf(image);if(originalImageRef.current!==image)return;mirrorRef.current={image,layers};known=Boolean(layers)}if(depthTurnRef.current===turn)setDepth(known?"ready":"failed")},[depthOf,layersOf]);
 const closePeek=useCallback(()=>{peekTurnRef.current+=1;peekRef.current?.screen.close();peekRef.current=null;peekGrabRef.current=null},[]);
 const preparePeek=useCallback(async(image:HTMLImageElement)=>{if(peekRef.current?.image===image){setPeekState("ready");return}closePeek();const turn=peekTurnRef.current;setPeekState("making");try{const layers=await layersOf(image);if(peekTurnRef.current!==turn)return;if(!layers)throw new Error("no depth");const screen=openPeek(layers);if(!screen)throw new Error("no WebGL");peekRef.current={image,layers,screen};Object.assign(peekEyeRef.current,{x:0,y:0,toX:0,toY:0,depth:0,held:1,clock:0});setPeekState("ready")}catch(err){console.error(err);if(peekTurnRef.current===turn)setPeekState("failed")}},[closePeek,layersOf]);
 const switchPeek=(on:boolean)=>{markEdited();peekOnRef.current=on;setPeek(on);const image=originalImageRef.current;if(on&&image)void preparePeek(image);else{closePeek();setPeekState("none")}};
 useEffect(()=>()=>{closePeek();stageRef.current?.close();stageRef.current=undefined},[closePeek]);
 const restoreDemo=useCallback(()=>{markEdited();const resetStates=freshStates();modeStatesRef.current=resetStates;const restored=clonePoints(resetStates[effectMode].points);pointsRef.current=restored;setPoints(restored);setSelected(resetStates[effectMode].selected);setDraft([]);draftRef.current=[];setMotionSpeed(50);speedRef.current=50;setRippleInterval(3.4);rippleIntervalRef.current=3.4;requestDemoImage(effectMode,image=>{originalImageRef.current=image;void prepareDepth(image,effectMode);if(peekOnRef.current)void preparePeek(image);setHasCustom(false);setFitMode("contain");historyRef.current=[];setHistorySize(0)})},[effectMode,markEdited,prepareDepth,preparePeek]);
 useEffect(()=>{pointsRef.current=points},[points]);useEffect(()=>{draftRef.current=draft},[draft]);useEffect(()=>{draftCurveRef.current=draftCurve},[draftCurve]);useEffect(()=>{autoRef.current=auto},[auto]);useEffect(()=>{speedRef.current=motionSpeed},[motionSpeed]);useEffect(()=>{rippleIntervalRef.current=rippleInterval},[rippleInterval]);useEffect(()=>{readyRef.current=ready},[ready]);useEffect(()=>{effectRef.current=effectMode},[effectMode]);
 const pointIdSignature=points.map(point=>point.id).join(",");
 useEffect(()=>{if(pointIdsRef.current===pointIdSignature)return;pointIdsRef.current=pointIdSignature;markEdited()},[pointIdSignature,markEdited]);
 useEffect(()=>{if(previousRippleIntervalRef.current===rippleInterval)return;previousRippleIntervalRef.current=rippleInterval;markEdited()},[rippleInterval,markEdited]);
 useEffect(()=>{const frame=requestAnimationFrame(()=>{const rail=pointRailRef.current,button=selected===null?null:rail?.querySelector<HTMLElement>(`[data-point-id="${selected}"]`);if(rail&&button){const left=button.offsetLeft,right=left+button.offsetWidth;if(left<rail.scrollLeft)rail.scrollTo({left:Math.max(0,left-6),behavior:"smooth"});else if(right>rail.scrollLeft+rail.clientWidth)rail.scrollTo({left:right-rail.clientWidth+6,behavior:"smooth"})}});return()=>cancelAnimationFrame(frame)},[points.length,selected]);
 useEffect(()=>{const canvas=canvasRef.current;if(!canvas)return;const observer=new IntersectionObserver(entries=>{previewVisibleRef.current=entries[0]?.isIntersecting??true},{threshold:.01}),stopScrollPause=()=>{scrollingRef.current=false;scrollTimerRef.current=null},pauseForScroll=()=>{scrollingRef.current=true;if(scrollTimerRef.current!==null)clearTimeout(scrollTimerRef.current);scrollTimerRef.current=setTimeout(stopScrollPause,180)};observer.observe(canvas);window.addEventListener("scroll",pauseForScroll,{passive:true});window.visualViewport?.addEventListener("scroll",pauseForScroll,{passive:true});return()=>{observer.disconnect();window.removeEventListener("scroll",pauseForScroll);window.visualViewport?.removeEventListener("scroll",pauseForScroll);if(scrollTimerRef.current!==null)clearTimeout(scrollTimerRef.current)}},[]);
 useEffect(()=>{if(hasCustom)return;let cancelled=false;requestDemoImage(effectMode,image=>{if(cancelled)return;originalImageRef.current=image;void prepareDepth(image,effectMode);if(peekOnRef.current)void preparePeek(image);setFitMode("contain")});return()=>{cancelled=true}},[effectMode,hasCustom,prepareDepth,preparePeek]);
 /* The one surface for whatever moves. It is opened when first wanted, and
  * again if the device has taken it back; where there is none, the older and
  * slower ways are used. */
 const stageOf=useCallback(()=>{let stage=stageRef.current;if(stage?.lost()){stage.close();stage=undefined}if(stage===undefined){try{stage=openStage()}catch(err){console.error(err);stage=null}stageRef.current=stage}return stage},[]);
 const onStage=useCallback((work:(stage:Stage)=>void)=>{const stage=stageOf();if(!stage)return false;try{work(stage);return true}catch(err){console.error(err);stage.close();stageRef.current=null;return false}},[stageOf]);
 const draw=useCallback((film?:Film)=>{
  const canvas=canvasRef.current,image=originalImageRef.current;if(!canvas)return;
  const cover=fitMode==="cover",wide=canvas.clientWidth,mobileCanvas=wide<=520,level=paceRef.current.level;let g:CanvasRenderingContext2D,src:HTMLCanvasElement;
  if(film){g=film.g;src=film.source}
  else{
   /* As many pixels as the screen can show of it, and no more than the device keeps up with. */
   const side=level?W:Math.min(1080,Math.max(W,Math.ceil(wide*(window.devicePixelRatio||1)/60)*60));if(canvas.width!==side)canvas.width=canvas.height=side;
   const known=sourceRef.current;if(!known||known.image!==image||known.cover!==cover||known.side!==side)sourceRef.current={image,cover,side,canvas:image?fitImage(image,cover,side,side):makeDemo()};
   src=sourceRef.current!.canvas;g=canvas.getContext("2d")!;g.setTransform(side/W,0,0,side/H,0,0);
  }
  const flat=g,current=pointsRef.current,turnOf=(own:number)=>film?film.phase/(Math.PI*2)%1:own%1,phaseOf=(p:Point)=>film?film.phase*(film.speeds?.get(p.id)??speedRef.current)/50+(p.synced===false?p.phaseOffset??0:0):p.synced===false?(ownPhasesRef.current.get(p.id)??phaseRef.current)+(p.phaseOffset??0):phaseRef.current,rippleClock=film?film.phase/(Math.PI*2)*rippleIntervalRef.current:rippleClockRef.current,rippleStates=new Map(effectMode==="ripple"?current.map(point=>[point.id,rippleWaveStates(rippleClock,point,rippleIntervalRef.current,speedRef.current)]):[]);
  const looking=peekOnRef.current&&peekRef.current?.image===image?peekRef.current:null,area=image?fitArea(image,cover,g.canvas.width):null,bounds=image?fitArea(image,cover,W):{x:0,y:0,width:W,height:H};let flakes:Float32Array|null=null,behind:Behind|null=null;
  if(looking&&image&&(effectMode==="mirror"||effectMode==="light")&&(film||peekEyeRef.current.depth>.003)){behind=behindRef.current;if(!behind||behind.layers!==looking.layers||behind.cover!==cover||behind.base.width!==g.canvas.width)behind=behindRef.current=layBehind(looking.layers,image,cover,g.canvas.width);behind.g.drawImage(behind.base,0,0,W,H)}
  g.drawImage(src,0,0,W,H);
  if((effectMode==="breath"||effectMode==="flutter"||effectMode==="ripple")&&current.length){
   const net=netOf(effectMode==="ripple"?80:50),hold=edgeHold(net,bounds),{rest,at,cells}=net;at.set(rest);
   for(const p of current){
    if(effectMode==="ripple"){
     const cx=p.x+p.dx,cy=p.y+p.dy,extent=Math.max(28,p.radius),waves=rippleStates.get(p.id)??[];if(!waves.length)continue;
     const spacing=Math.max(12,p.stiffness),packetWidth=Math.max(6,spacing*(.45+Math.max(0,Math.min(80,p.feather))/80*.65)),impact=Math.max(0,Math.min(1,(p.impact??25)/100)),cell=W/cells,from=(v:number)=>Math.max(0,Math.ceil((v-extent)/cell)),to=(v:number)=>Math.min(cells,Math.floor((v+extent)/cell));
     for(let row=from(cy);row<=to(cy);row++)for(let column=from(cx);column<=to(cx);column++){
      const i=row*(cells+1)+column,rx=rest[i*2]-cx,ry=rest[i*2+1]-cy,distance=Math.hypot(rx,ry);if(distance>=extent||distance<.001)continue;const centerFade=Math.min(1,distance/Math.max(6,spacing*.35));let wave=0;
      for(const state of waves){const offset=distance-state.progress*(extent+spacing*1.15);wave+=Math.sin(offset/spacing*Math.PI*2)*Math.exp(-((offset/packetWidth)**2)*1.35)*p.amplitude*state.life*centerFade;if(impact>0&&state.progress<.13)wave-=Math.exp(-((distance/Math.max(5,spacing*(.16+state.progress*2)))**2)*1.8)*Math.sin(state.progress/.13*Math.PI)*impact*4.5}
      wave=Math.max(-p.amplitude*1.8,Math.min(p.amplitude*1.8,wave))*hold[i];at[i*2]+=rx/distance*wave;at[i*2+1]+=ry/distance*wave
     }
     continue
    }
    const grip=gripOf(net,p,regionShape(p)),phase=phaseOf(p),spring=(90-p.stiffness)/85*(.14+(p.damping-30)/68*.38),drift=Math.sin(phase)*p.whole;
    if(effectMode==="flutter")for(let i=0;i<grip.length;i++){const k=grip[i]*hold[i];if(k<.0004)continue;const x=rest[i*2]/W,wave=(Math.sin(phase-x*Math.PI*2.2)+Math.sin(phase*2-x*Math.PI*1.15+rest[i*2+1]/H*.65)*spring)*p.amplitude;at[i*2]+=(p.dx+wave+drift*.45)*k;at[i*2+1]+=(p.dy+wave*.18)*k}
    else{const wave=(Math.sin(phase)+Math.sin(phase*2-.45)*spring)*p.amplitude,ox=p.dx+wave*.28+drift,oy=p.dy+wave;for(let i=0;i<grip.length;i++){const k=grip[i]*hold[i];if(k<.0004)continue;at[i*2]+=ox*k;at[i*2+1]+=oy*k}}
   }
   if(!onStage(stage=>stage.warp(g,src,net)))paintNet(g,src,net)
  }
  if(effectMode==="snow"){const snow=snowRef.current,dials=current[0];if(area&&dials&&snow?.image===image){const turn=turnOf(snowTurnRef.current),loop=film?.loop??LOOP_SECONDS,set={amount:dials.amplitude,size:dials.whole,wind:dials.impact??50},list=snowList(snow.scene,g.canvas.width,turn,loop,set);if(looking)flakes=list;else if(!onStage(stage=>stage.snow(g,area,snow.scene.open?snow.scene.map:null,list)))drawSnow(g,snow.scene,area,turn,loop,set)}}
  if(effectMode==="mirror"&&area&&current.length){
   const layers=mirrorRef.current?.image===image?mirrorRef.current.layers:null,first=current[0],spots=spotsAt(current,turnOf(mirrorTurnRef.current),layers,bounds,film?null:fingerRef.current),side=mirrorSide(first.impact??28),around=1-first.whole/60*.62;
   if(!onStage(stage=>{stage.shine(g,src,area,layers,spots,side,around);if(behind)stage.shine(behind.g,behind.base,area,behind.layers,spots,side,around,true)})){g.save();g.globalCompositeOperation="overlay";for(const spot of spots){const glow=g.createRadialGradient(spot.x,spot.y,0,spot.x,spot.y,spot.radius);glow.addColorStop(0,`rgba(255,240,205,${spot.strength})`);glow.addColorStop(.8,`rgba(255,240,205,${spot.strength*.8})`);glow.addColorStop(1,"rgba(255,240,205,0)");g.fillStyle=glow;g.fillRect(spot.x-spot.radius,spot.y-spot.radius,spot.radius*2,spot.radius*2)}g.restore()}
  }
  if(effectMode==="light")for(const g of behind?[flat,behind.g]:[flat]){
   g.save();g.globalCompositeOperation="screen";
   for(const p of current){const px=p.x+p.dx,py=p.y+p.dy,{aspect,angle}=lightGeometry(p),localPhase=phaseOf(p),irregular=(Math.sin(localPhase*2)+Math.sin(localPhase*4+1.2)*.45+Math.sin(localPhase*7+.4)*.18)/1.63,flicker=Math.max(0,Math.min(1,(p.damping-30)/68)),motionAmount=.18+flicker*.28,pulse=1+irregular*motionAmount,intensity=Math.max(0,p.amplitude/60)*pulse,warmth=Math.max(0,Math.min(1,(p.stiffness-5)/85)),baseRadius=Math.max(20,p.radius),radius=baseRadius*(1+irregular*(.05+flicker*.07)),glowX=px+Math.sin(localPhase*5+.8)*(1+flicker*2.2),glowY=py+irregular*(-3-flicker*8),red=255,green=Math.round(236-warmth*56),blue=Math.round(190-warmth*96),alpha=Math.min(.78,.1+intensity*.62),softness=Math.max(.2,Math.min(.58,.2+p.feather/158)),spill=Math.max(0,Math.min(1,p.whole/60));g.save();g.translate(glowX,glowY);g.rotate(angle);g.scale(aspect,1);const gradient=g.createRadialGradient(0,0,0,0,0,radius);gradient.addColorStop(0,`rgba(${red},${green},${blue},${alpha})`);gradient.addColorStop(softness,`rgba(${red},${green},${blue},${alpha*(.36+spill*.22)})`);gradient.addColorStop(.72,`rgba(${red},${green},${blue},${alpha*(.08+spill*.12)})`);gradient.addColorStop(1,`rgba(${red},${green},${blue},0)`);g.fillStyle=gradient;g.fillRect(-radius,-radius,radius*2,radius*2);g.restore();g.globalCompositeOperation="source-over";const tintAlpha=Math.min(.38,.05+intensity*.42),tintRadius=radius*.82;g.save();g.translate(glowX,glowY);g.rotate(angle);g.scale(aspect,1);const tint=g.createRadialGradient(0,0,0,0,0,tintRadius);tint.addColorStop(0,`rgba(${red},${green},${blue},${tintAlpha})`);tint.addColorStop(.42,`rgba(${red},${green},${blue},${tintAlpha*.38})`);tint.addColorStop(1,`rgba(${red},${green},${blue},0)`);g.fillStyle=tint;g.fillRect(-tintRadius,-tintRadius,tintRadius*2,tintRadius*2);g.restore();g.globalCompositeOperation="screen"}
   g.restore();
  }
  if(effectMode==="ripple"){
   for(const p of current){const{cx,cy,radius}=rippleGeometry(p),spacing=Math.max(12,p.stiffness),strength=Math.max(0,Math.min(1,p.whole/60)),impact=Math.max(0,Math.min(1,(p.impact??25)/100));for(const state of rippleStates.get(p.id)??[]){const front=state.progress*(radius+spacing*1.15),shadowRadius=front-spacing*.22,highlightRadius=front+spacing*.22;
    if(impact>0&&state.progress<.13){const impactLife=Math.sin(state.progress/.13*Math.PI)*impact,dropRadius=2.5+state.progress*spacing*.8;g.save();const dimple=g.createRadialGradient(cx,cy,0,cx,cy,dropRadius*2.4);dimple.addColorStop(0,`rgba(24,72,78,${.12*impactLife})`);dimple.addColorStop(.55,`rgba(24,72,78,${.045*impactLife})`);dimple.addColorStop(1,"rgba(24,72,78,0)");g.fillStyle=dimple;g.beginPath();g.arc(cx,cy,dropRadius*2.4,0,Math.PI*2);g.fill();g.globalCompositeOperation="screen";g.beginPath();g.arc(cx,cy,dropRadius,0,Math.PI*2);g.strokeStyle=`rgba(248,253,247,${.16*impactLife})`;g.lineWidth=1+impact*1.2;g.stroke();g.restore()}
    if(shadowRadius>2&&shadowRadius<radius){g.save();g.globalCompositeOperation="source-over";g.beginPath();g.arc(cx,cy,shadowRadius,0,Math.PI*2);g.strokeStyle=`rgba(27,82,87,${(.018+strength*.035)*state.life})`;g.lineWidth=1.4+strength*1.8;g.stroke();g.restore()}
    if(highlightRadius>2&&highlightRadius<radius){g.save();g.globalCompositeOperation="screen";g.beginPath();g.arc(cx,cy,highlightRadius,0,Math.PI*2);g.strokeStyle=`rgba(244,251,242,${(.028+strength*.06)*state.life})`;g.lineWidth=1.1+strength*1.7;g.stroke();g.restore()}
   }
   }
  }
  /* The motion is finished; now the eye moves. The marks for shaping are only
   * true to the flat picture, so while they are up the picture lies flat. */
  if(looking&&area){const eye=peekEyeRef.current,side=g.canvas.width,fine=film?side>720?1.6:2:level>1?.75:level?1:Math.max(1,Math.min(2,(mobileCanvas?1080:1440)/side));if(!looking.screen.draw(g,area,film?swayAt(film.sway):eye,film?1:eye.depth,fine,flakes,behind?.g.canvas)){looking.screen.close();const again=openPeek(looking.layers);if(again)peekRef.current={...looking,screen:again};else{peekRef.current=null;setPeekState("failed")}}}
  const guides=()=>{if(!film&&showGuides&&effectMode!=="snow"){const u=(mobileCanvas?375/Math.max(200,canvas.clientWidth):1)/viewRef.current.k;
   if(effectMode==="light")current.forEach(p=>{if(p.id!==selected)return;const{aspect,angle,cx,cy,handleX,handleY}=lightGeometry(p);g.save();g.beginPath();g.ellipse(cx,cy,p.radius*aspect,p.radius,angle,0,Math.PI*2);g.setLineDash([8*u,8*u]);g.strokeStyle="rgba(173,148,101,.78)";g.lineWidth=2*u;g.stroke();g.setLineDash([]);g.beginPath();g.moveTo(cx,cy);g.lineTo(handleX,handleY);g.strokeStyle="rgba(173,148,101,.72)";g.lineWidth=1.5*u;g.stroke();g.beginPath();g.arc(handleX,handleY,(mobileCanvas?16:7)*u,0,Math.PI*2);g.fillStyle=ink.lightPale;g.fill();g.strokeStyle=ink.lightRing;g.lineWidth=2*u;g.stroke();g.restore()});
   if(effectMode==="ripple")current.forEach(p=>{if(p.id!==selected)return;const{cx,cy,radius,handleX,handleY}=rippleGeometry(p);g.save();g.beginPath();g.arc(cx,cy,radius,0,Math.PI*2);g.setLineDash([8*u,8*u]);g.strokeStyle="rgba(47,108,113,.72)";g.lineWidth=2*u;g.stroke();g.setLineDash([]);g.beginPath();g.moveTo(cx,cy);g.lineTo(handleX,handleY);g.strokeStyle="rgba(47,108,113,.65)";g.lineWidth=1.5*u;g.stroke();g.beginPath();g.arc(handleX,handleY,(mobileCanvas?16:7)*u,0,Math.PI*2);g.fillStyle=ink.ripplePale;g.fill();g.strokeStyle=ink.ripple;g.lineWidth=2*u;g.stroke();g.restore()});
   current.forEach(p=>{if(p.id===selected||!p.polygon)return;const outline=regionShape(p)!;g.save();g.beginPath();outline.forEach((v,i)=>i?g.lineTo(v.x,v.y):g.moveTo(v.x,v.y));g.closePath();g.setLineDash([6*u,6*u]);g.strokeStyle="rgba(168,92,88,.62)";g.lineWidth=1.5*u;g.stroke();g.restore()});
   const selectedPoint=current.find(p=>p.id===selected);if(selectedPoint?.polygon){g.save();const outline=regionShape(selectedPoint)!;g.beginPath();outline.forEach((v,i)=>i?g.lineTo(v.x,v.y):g.moveTo(v.x,v.y));g.closePath();g.fillStyle=ink.markWash;g.fill();g.strokeStyle=ink.mark;g.lineWidth=3*u;g.stroke();selectedPoint.polygon.forEach(v=>{g.beginPath();g.arc(v.x,v.y,(mobileCanvas?13:6)*u,0,Math.PI*2);g.fillStyle=ink.markDot;g.fill();g.strokeStyle=ink.mark;g.lineWidth=2*u;g.stroke()});g.restore()}
   if(effectMode==="mirror")current.forEach(p=>{if(!p.path)return;const own=p.id===selected,round=closes(p.path),line=curveOf(round?p.path.slice(0,-1):p.path,round);g.save();g.lineCap=g.lineJoin="round";g.beginPath();line.forEach((v,i)=>i?g.lineTo(v.x,v.y):g.moveTo(v.x,v.y));if(own){g.strokeStyle=ink.markDot;g.lineWidth=5*u;g.stroke()}else g.setLineDash([7*u,7*u]);g.strokeStyle=own?ink.light:ink.lightSoft;g.lineWidth=(own?2.6:1.8)*u;g.stroke();g.setLineDash([]);if(own)p.path.forEach(v=>{g.beginPath();g.arc(v.x,v.y,(mobileCanvas?12:6)*u,0,Math.PI*2);g.fillStyle=ink.markDot;g.fill();g.strokeStyle=ink.light;g.lineWidth=2*u;g.stroke()});g.restore()});
   const creating=draftRef.current;if(creating.length){g.save();g.beginPath();creating.forEach((v,i)=>i?g.lineTo(v.x,v.y):g.moveTo(v.x,v.y));if(strokeRef.current){g.lineCap=g.lineJoin="round";g.strokeStyle=ink.markDot;g.lineWidth=(mobileCanvas?13:8)*u;g.stroke();g.strokeStyle=effectMode==="mirror"?ink.light:ink.mark;g.lineWidth=(mobileCanvas?7:4)*u;g.stroke();g.restore();return}g.strokeStyle=ink.mark;g.lineWidth=3*u;g.setLineDash([8*u,6*u]);g.stroke();g.setLineDash([]);for(const v of creating){g.beginPath();g.arc(v.x,v.y,(mobileCanvas?13:7)*u,0,Math.PI*2);g.fillStyle=ink.mark;g.fill();g.strokeStyle=ink.markDot;g.lineWidth=2*u;g.stroke()}g.restore()}
   current.forEach((p,index)=>{const px=p.x+p.dx,py=p.y+p.dy;g.beginPath();g.arc(px,py,(mobileCanvas?(selected===p.id?24:21):(selected===p.id?13:11))*u,0,Math.PI*2);g.fillStyle=effectMode==="light"||effectMode==="mirror"?(selected===p.id?ink.light:ink.lightSoft):effectMode==="ripple"?(selected===p.id?ink.ripple:ink.rippleSoft):(selected===p.id?ink.mark:ink.breathSoft);g.fill();g.strokeStyle=ink.markDot;g.lineWidth=2*u;g.stroke();g.fillStyle=ink.markDot;g.font=`700 ${(mobileCanvas?25:13)*u}px system-ui`;g.textAlign="center";g.textBaseline="middle";g.fillText(String(index+1),px,py+.5*u)})
  }};guides()
 },[effectMode,fitMode,onStage,selected,showGuides]);
 /* A finger pulls the near things along with it. Let go, and the eye rests a
  * moment, then drifts back into its own slow sway. */
 const moveEye=useCallback((elapsed:number)=>{
  const finger=fingerRef.current;finger.hold+=((finger.on?1:0)-finger.hold)*(1-Math.exp(-elapsed*(finger.on?14:3)));if(!finger.on&&finger.hold<.002)finger.hold=0;
  if(finger.on){const k=1-Math.exp(-elapsed*24),image=originalImageRef.current,layers=mirrorRef.current;finger.x+=(finger.toX-finger.x)*k;finger.y+=(finger.toY-finger.y)*k;if(image&&layers?.image===image)finger.depth+=(nearness(layers.layers,fitArea(image,fitMode==="cover",W),finger)-finger.depth)*(1-Math.exp(-elapsed*12))}
  const eye=peekEyeRef.current;if(!peekOnRef.current||!peekRef.current)return;
  eye.depth+=((lying?0:1)-eye.depth)*(1-Math.exp(-elapsed*6));if(lying&&eye.depth<.002)eye.depth=0;
  if(!peekGrabRef.current){if(autoRef.current)eye.clock+=elapsed;eye.held=Math.min(1,eye.held+elapsed/2);const sway=swayAt(eye.clock/SWAY_SECONDS),k=Math.min(1,elapsed*2.4*Math.max(0,eye.held));eye.toX+=(sway.x-eye.toX)*k;eye.toY+=(sway.y-eye.toY)*k}
  const k=1-Math.exp(-elapsed*14);eye.x+=(eye.toX-eye.x)*k;eye.y+=(eye.toY-eye.y)*k
 },[fitMode,lying]);
 useEffect(()=>{let last=performance.now();const tick=(now:number)=>{
  rafRef.current=requestAnimationFrame(tick);
  /* Some sixty pictures a second are enough, whatever the screen could show. */
  const gap=now-last;if(gap<11)return;last=now;
  if(!previewVisibleRef.current||scrollingRef.current||exportingRef.current)return;
  const elapsed=Math.min(gap/1000,.25),dt=Math.min(elapsed,.035),pace=paceRef.current;
  /* Where the device cannot keep up, the picture is drawn coarser, not slower. */
  if(gap<250&&!busyRef.current&&autoRef.current){pace.slow+=(gap-pace.slow)*.05;pace.count+=1;if(pace.count>90&&pace.slow>30&&pace.level<2){pace.level+=1;pace.count=0;pace.slow=16}}
  /* Every place keeps its own time, so a change of speed carries on from where
   * the movement is instead of leaping to where it would have been. */
  if(autoRef.current){const beat=elapsed*Math.PI*2/75,own=ownPhasesRef.current;for(const p of pointsRef.current)own.set(p.id,(own.get(p.id)??phaseRef.current)+beat*(p.synced===false?p.speed??speedRef.current:speedRef.current));phaseRef.current+=beat*speedRef.current;rippleClockRef.current+=elapsed;snowTurnRef.current+=elapsed*speedRef.current/50/LOOP_SECONDS;mirrorTurnRef.current+=elapsed*speedRef.current/50/MIRROR_SECONDS}
  if(rippleGapRef.current!==rippleIntervalRef.current){rippleClockRef.current*=rippleIntervalRef.current/rippleGapRef.current;rippleGapRef.current=rippleIntervalRef.current}
  moveEye(elapsed);let changed=false;const next=pointsRef.current.map(p=>{if(dragRef.current?.id===p.id||!(p.dx||p.dy||p.vx||p.vy))return p;let{dx,dy,vx,vy}=p;vx+=-dx*p.stiffness*dt;vy+=-dy*p.stiffness*dt;const damp=Math.pow(p.damping/100,dt*7);vx*=damp;vy*=damp;dx+=vx*dt;dy+=vy*dt;if(Math.abs(dx)+Math.abs(dy)>.01)changed=true;return{...p,dx,dy,vx,vy}});if(changed){pointsRef.current=next;setPoints(next)}
  /* Stopped, the picture is only drawn again when something about it changes. */
  if(!autoRef.current){const eye=peekEyeRef.current,finger=fingerRef.current,to=(value:number)=>Math.round(value*2000),now=[draw,pointsRef.current,draftRef.current,draftRef.current.length,originalImageRef.current,snowRef.current,mirrorRef.current,peekRef.current,rippleIntervalRef.current,speedRef.current,viewRef.current.k,canvasRef.current?.clientWidth,pace.level,to(eye.x),to(eye.y),to(eye.depth),to(finger.hold),to(finger.x),to(finger.y),to(finger.depth)],same=shownRef.current.length===now.length&&now.every((value,index)=>value===shownRef.current[index]);if(same)return;shownRef.current=now}else shownRef.current=[];
  draw()
 };rafRef.current=requestAnimationFrame(tick);return()=>cancelAnimationFrame(rafRef.current)},[draw,moveEye]);
 const pos=(e:ReactPointerEvent<HTMLCanvasElement>)=>{const r=e.currentTarget.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}};
 /* The work as it stands, to be put away before something is done to it. */
 const momentNow=():Moment=>({kind:effectMode,points:clonePoints(pointsRef.current),selected,pace:speedRef.current,gap:rippleIntervalRef.current,fit:fitMode,states:{...modeStatesRef.current}});
 const saveHistory=(was:Moment=momentNow())=>{historyRef.current=[...historyRef.current.slice(-29),was];setHistorySize(historyRef.current.length)};
 /* Where the work is up to. The picture never moves or leaves the screen
  * between these: only what sits under it (or beside it) is exchanged. */
 const clearDraft=()=>{strokeRef.current=false;tapRef.current=null;draftRef.current=[];setDraft([])};
 const openTab=(next:Tab)=>{setTab(next);setStatus("");setSliding(false);if(next!=="fine")resetView()};
 const showResult=(id:number,next:Tab)=>{clearDraft();setSelected(id);setStep("edit");openTab(next)};
 const startPlace=(how:"trace"|"points")=>{clearDraft();setDraftCurve(true);draftCurveRef.current=true;setPlaceHow(how);setSelected(null);setStatus("");setStep("place")};
 const backToEdit=()=>{clearDraft();setSelected(current=>current??pointsRef.current[0]?.id??null);setStatus("");setStep("edit")};
 const bringIntoView=()=>{if(window.matchMedia("(max-width:900px)").matches)requestAnimationFrame(()=>studioRef.current?.scrollIntoView({block:"start"}))};
 const tryDemo=()=>{setStatus("");setTab("done");setStep("edit");bringIntoView()};
 const leaveWork=()=>{if(hasCustom&&pointsRef.current.length&&!window.confirm("つくりかけの動きは消えます。最初の画面に戻りますか？"))return;resetView();clearDraft();peekOnRef.current=false;setPeek(false);closePeek();setPeekState("none");restoreDemo();setTab("done");setStep("open")};
 const removeChosen=()=>{saveHistory();markEdited();const next=pointsRef.current.filter(point=>point.id!==selected);pointsRef.current=next;setPoints(next);if(next.length)setSelected(next[0].id);else startPlace("trace")};
 /* The picture can be brought closer with two fingers (or ctrl and the wheel).
  * Only the element is scaled: the canvas keeps its own coordinates, and pos()
  * reads them back through getBoundingClientRect, so nothing else has to know. */
 const applyView=useCallback(()=>{const canvas=canvasRef.current;if(!canvas)return;const v=viewRef.current,size=canvas.clientWidth;v.k=Math.max(1,Math.min(5,v.k));v.x=Math.max(size*(1-v.k),Math.min(0,v.x));v.y=Math.max(size*(1-v.k),Math.min(0,v.y));canvas.style.transform=v.k===1?"":`translate(${v.x}px,${v.y}px) scale(${v.k})`;setZoomed(v.k>1.01)},[]);
 const resetView=()=>{viewRef.current={k:1,x:0,y:0};applyView()};
 const zoomAt=useCallback((clientX:number,clientY:number,factor:number)=>{const box=frameRef.current?.getBoundingClientRect();if(!box)return;const v=viewRef.current,k=Math.max(1,Math.min(5,v.k*factor)),x=clientX-box.left,y=clientY-box.top;viewRef.current={k,x:x-(x-v.x)/v.k*k,y:y-(y-v.y)/v.k*k};applyView()},[applyView]);
 useEffect(()=>{stepRef.current=step});
 useEffect(()=>{const frame=frameRef.current;if(!frame)return;const wheel=(event:WheelEvent)=>{if(stepRef.current==="open")return;if(event.ctrlKey){event.preventDefault();zoomAt(event.clientX,event.clientY,Math.exp(-event.deltaY*.0035))}else if(viewRef.current.k>1.01){event.preventDefault();viewRef.current.x-=event.deltaX;viewRef.current.y-=event.deltaY;applyView()}},resize=()=>applyView();frame.addEventListener("wheel",wheel,{passive:false});window.addEventListener("resize",resize);return()=>{frame.removeEventListener("wheel",wheel);window.removeEventListener("resize",resize)}},[applyView,zoomAt]);
 const unitOf=(canvas:HTMLCanvasElement)=>W/Math.max(1,canvas.clientWidth*viewRef.current.k);
 /* Handles are measured in canvas units, so they are kept the same size under
  * the finger whether the picture is shown small or brought close. */
 const reach=(canvas:HTMLCanvasElement,wide:number,small:number)=>canvas.clientWidth<=520?small*375/Math.max(200,canvas.clientWidth)/viewRef.current.k:wide/viewRef.current.k;
 const placeSpot=(q:Vec)=>{
  saveHistory();markEdited();const id=newId();if(effectMode==="mirror"){addLight(q);return}const base={id,x:q.x,y:q.y,dx:0,dy:0,vx:0,vy:0,outer:0,speed:motionSpeed,synced:false},point:Point=effectMode==="light"?{...base,amplitude:34,stiffness:72,damping:64,radius:142,feather:30,whole:18,lightAspect:1,lightAngle:0,phaseOffset:(id%997)/997*Math.PI*2}:{...base,amplitude:2.6,stiffness:42,damping:72,radius:118,feather:26,whole:8,phaseOffset:0,impact:25};
  let next=[...pointsRef.current,point];if(effectMode==="ripple"&&next.length>1)next=next.map((value,index)=>({...value,synced:index===0,phaseOffset:index/next.length*Math.PI*2,speed:motionSpeed}));
  pointsRef.current=next;setPoints(next);showResult(id,"done")
 };
 /* The way a light goes, or a single place for it to rest. A second one sets out
  * at another moment, or the two would move as one. */
 const addLight=(spot:Vec,path?:Vec[])=>{
  const before=pointsRef.current,first=before[0],id=newId(),place=path?middleOf(path):spot,point:Point={id,...place,dx:0,dy:0,vx:0,vy:0,amplitude:34,stiffness:30,damping:62,radius:74,feather:14,outer:0,whole:first?.whole??16,impact:first?.impact??28,speed:motionSpeed,synced:!first,phaseOffset:first?before.length*2.3%(Math.PI*2):0,path},next=[...before,point];
  if(!first)mirrorTurnRef.current=0;pointsRef.current=next;setPoints(next);showResult(id,"done")
 };
 const addRegion=(polygon:Vec[],curve:boolean,nextTab:Tab)=>{
  saveHistory();markEdited();const id=newId(),center=polygon.reduce((a,v)=>({x:a.x+v.x/polygon.length,y:a.y+v.y/polygon.length}),{x:0,y:0}),point:Point={id,x:center.x,y:center.y,dx:0,dy:0,vx:0,vy:0,amplitude:regionDepth(effectMode,polygon),stiffness:48,damping:effectMode==="flutter"?68:62,radius:90,feather:14,outer:2,whole:0,speed:motionSpeed,synced:false,phaseOffset:pointsRef.current.length?(id%997)/997*Math.PI*2:0,curve,polygon},next=[...pointsRef.current,point];
  pointsRef.current=next;setPoints(next);showResult(id,nextTab)
 };
 const undoDraft=()=>{const next=draftRef.current.slice(0,-1);draftRef.current=next;setDraft(next)};
 const finishPoints=()=>{if(draftRef.current.length>=3)addRegion(draftRef.current.map(v=>({...v})),draftCurveRef.current,"fine")};
 const pointerDown=(e:ReactPointerEvent<HTMLCanvasElement>)=>{
  if(step==="open"||exporting||e.button!==0)return;
  /* A first finger with others already down means their leaving was never told. */
  const canvas=e.currentTarget,held=heldRef.current;if(e.isPrimary&&held.size){held.clear();pinchRef.current=null}held.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);
  if(held.size===2){
   /* A second finger means "closer", not "here". Whatever the first one had
    * begun is taken back before the picture starts to move. */
   if(strokeRef.current){strokeRef.current=false;draftRef.current=[]}
   tapRef.current=null;peekGrabRef.current=null;fingerRef.current.on=false;const drag=dragRef.current;dragRef.current=null;
   if(drag&&(!drag.wholeRegion||drag.started)){const before=historyRef.current.pop();if(before){pointsRef.current=before.points;setPoints(before.points);setHistorySize(historyRef.current.length)}}
   const[a,b]=[...held.values()];pinchRef.current={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2};return
  }
  if(held.size>2||pinchRef.current)return;
  const q=pos(e);
  if(step==="place"){
   if(placeHow==="trace"&&isTracedKind(effectMode)){strokeRef.current=true;draftRef.current=[q];setStatus("")}
   else tapRef.current={x:e.clientX,y:e.clientY};
   return
  }
  /* The eye is taken up exactly where it is. */
  if(!lying){const undo=(value:number)=>Math.atanh(Math.max(-.98,Math.min(.98,value)));if(peekOnRef.current&&peekRef.current){const eye=peekEyeRef.current;peekGrabRef.current={x:e.clientX,y:e.clientY,fromX:undo(eye.toX),fromY:undo(eye.toY/.6),span:Math.max(200,canvas.clientWidth),at:e.timeStamp,lastX:e.clientX,lastY:e.clientY,vx:0,vy:0};eye.held=0;canvas.style.cursor="grabbing"}else if(effectMode==="mirror"&&pointsRef.current.length){const finger=fingerRef.current;finger.toX=q.x;finger.toY=q.y;if(finger.hold<.02){finger.x=q.x;finger.y=q.y;const image=originalImageRef.current;finger.depth=image?nearness(mirrorRef.current?.image===image?mirrorRef.current.layers:null,fitArea(image,fitMode==="cover",W),q):.5}finger.on=true;canvas.style.cursor="grabbing"}return}
  if(step!=="edit"||tab!=="fine")return;
  const vertexHit=reach(canvas,22,46),pointHit=reach(canvas,28,50),handleHit=reach(canvas,16,52),active=pointsRef.current.find(p=>p.id===selected),grab=(drag:NonNullable<typeof dragRef.current>)=>{saveHistory();markEdited();dragRef.current=drag;canvas.style.cursor="grabbing"};
  if(active&&effectMode==="light"){const handle=lightGeometry(active);if(Math.hypot(q.x-handle.handleX,q.y-handle.handleY)<handleHit){grab({id:active.id,lastX:q.x,lastY:q.y,lightHandle:true});return}}
  if(active&&effectMode==="ripple"){const handle=rippleGeometry(active);if(Math.hypot(q.x-handle.handleX,q.y-handle.handleY)<handleHit){grab({id:active.id,lastX:q.x,lastY:q.y,rippleHandle:true});return}}
  let vertex=-1,nearest=vertexHit;(active?.polygon??active?.path)?.forEach((v,index)=>{const gap=Math.hypot(q.x-v.x,q.y-v.y);if(gap<nearest){nearest=gap;vertex=index}});
  const point=[...pointsRef.current].reverse().find(p=>Math.hypot(q.x-(p.x+p.dx),q.y-(p.y+p.dy))<pointHit),pointGap=point?Math.hypot(q.x-(point.x+point.dx),q.y-(point.y+point.dy)):Infinity;
  if(active&&vertex>=0&&nearest<=pointGap){grab({id:active.id,lastX:q.x,lastY:q.y,vertex});return}
  if(point){setSelected(point.id);dragRef.current={id:point.id,lastX:q.x,lastY:q.y,wholeRegion:true,started:false,startClientX:e.clientX,startClientY:e.clientY};return}
  const region=[...pointsRef.current].reverse().find(p=>{const shape=regionShape(p);return Boolean(shape&&insidePolygon(q.x,q.y,shape))});if(region)setSelected(region.id)
 };
 const pointerMove=(e:ReactPointerEvent<HTMLCanvasElement>)=>{
  const canvas=e.currentTarget,held=heldRef.current;if(held.has(e.pointerId))held.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const pinch=pinchRef.current;
  if(pinch){if(held.size<2)return;const[a,b]=[...held.values()],distance=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x=(a.x+b.x)/2,y=(a.y+b.y)/2;viewRef.current.x+=x-pinch.x;viewRef.current.y+=y-pinch.y;zoomAt(x,y,distance/pinch.distance);pinchRef.current={distance,x,y};return}
  const look=peekGrabRef.current;if(look){const eye=peekEyeRef.current,gap=Math.max(1,e.timeStamp-look.at);look.vx+=((e.clientX-look.lastX)/gap-look.vx)*.4;look.vy+=((e.clientY-look.lastY)/gap-look.vy)*.4;look.at=e.timeStamp;look.lastX=e.clientX;look.lastY=e.clientY;eye.toX=Math.tanh(look.fromX-(e.clientX-look.x)/look.span*2.6);eye.toY=Math.tanh(look.fromY-(e.clientY-look.y)/look.span*2.6)*.6;return}
  const q=pos(e),finger=fingerRef.current;if(finger.on){finger.toX=q.x;finger.toY=q.y;return}
  if(strokeRef.current){const path=draftRef.current,last=path[path.length-1];if(!last||Math.hypot(q.x-last.x,q.y-last.y)>3*unitOf(canvas))path.push(q);return}
  if(!dragRef.current){if(step!=="edit"||tab!=="fine"||effectMode==="snow"){canvas.style.cursor=step==="place"?"crosshair":(peekOnRef.current&&peekRef.current)||(step==="edit"&&effectMode==="mirror")?"grab":"default";return}const active=pointsRef.current.find(p=>p.id===selected),near=(x:number,y:number,hit:number)=>Math.hypot(q.x-x,q.y-y)<hit,light=active&&effectMode==="light"?lightGeometry(active):null,ripple=active&&effectMode==="ripple"?rippleGeometry(active):null,handleHit=reach(canvas,16,52);canvas.style.cursor=(light&&near(light.handleX,light.handleY,handleHit))||(ripple&&near(ripple.handleX,ripple.handleY,handleHit))||(active?.polygon??active?.path)?.some(v=>near(v.x,v.y,reach(canvas,22,46)))||pointsRef.current.some(p=>near(p.x+p.dx,p.y+p.dy,reach(canvas,28,50)))?"grab":"default";return}
  const d=dragRef.current;
  if(d.wholeRegion&&!d.started){if(Math.hypot(e.clientX-(d.startClientX??e.clientX),e.clientY-(d.startClientY??e.clientY))<6)return;saveHistory();markEdited();d.started=true;canvas.style.cursor="grabbing"}
  const n=pointsRef.current.map(p=>{if(p.id!==d.id)return p;if(d.lightHandle){const cx=p.x+p.dx,cy=p.y+p.dy,distance=Math.hypot(q.x-cx,q.y-cy),aspect=Math.max(.35,Math.min(2.5,distance/Math.max(20,p.radius)));return{...p,lightAspect:aspect,lightAngle:Math.atan2(q.y-cy,q.x-cx)}}if(d.rippleHandle){const cx=p.x+p.dx,cy=p.y+p.dy,radius=Math.max(28,Math.min(320,Math.hypot(q.x-cx,q.y-cy)));return{...p,radius}}if(d.vertex!==undefined&&p.path){const path=p.path.map((v,i)=>i===d.vertex?{x:Math.max(0,Math.min(W,q.x)),y:Math.max(0,Math.min(H,q.y))}:v);return{...p,path,...middleOf(path)}}if(d.vertex!==undefined&&p.polygon){const polygon=p.polygon.map((v,i)=>i===d.vertex?{x:q.x,y:q.y}:v);return{...p,polygon}}if(d.wholeRegion){const nextX=Math.max(28,Math.min(W-28,p.x+q.x-d.lastX)),nextY=Math.max(28,Math.min(H-28,p.y+q.y-d.lastY)),shiftX=nextX-p.x,shiftY=nextY-p.y;return{...p,x:nextX,y:nextY,dx:0,dy:0,vx:0,vy:0,polygon:p.polygon?.map(v=>({x:v.x+shiftX,y:v.y+shiftY})),path:p.path?.map(v=>({x:v.x+shiftX,y:v.y+shiftY}))}}return p});d.lastX=q.x;d.lastY=q.y;pointsRef.current=n;setPoints(n)
 };
 const pointerUp=(e:ReactPointerEvent<HTMLCanvasElement>)=>{
  const canvas=e.currentTarget,held=heldRef.current,cancelled=e.type==="pointercancel";held.delete(e.pointerId);
  if(pinchRef.current){if(!held.size)pinchRef.current=null;return}
  /* Let go in passing, the eye glides on a little. */
  const look=peekGrabRef.current;if(look){peekGrabRef.current=null;canvas.style.cursor="grab";const eye=peekEyeRef.current;eye.held=-.25;if(!cancelled&&e.timeStamp-look.at<90){const undo=(value:number)=>Math.atanh(Math.max(-.98,Math.min(.98,value)));eye.toX=Math.tanh(undo(eye.toX)-look.vx*110/look.span*2.6);eye.toY=Math.tanh(undo(eye.toY/.6)-look.vy*110/look.span*2.6)*.6}return}
  if(fingerRef.current.on){fingerRef.current.on=false;canvas.style.cursor="grab";return}
  dragRef.current=null;
  if(strokeRef.current){strokeRef.current=false;const path=draftRef.current;draftRef.current=[];if(cancelled)return;if(effectMode==="mirror"){const way=traceToPath(path,unitOf(canvas));if(way||path[0]){saveHistory();markEdited();addLight(path[0],way??undefined)}return}const region=traceToRegion(path,unitOf(canvas));if(region)addRegion(region,true,"done");else setStatus("指を離さずに、ぐるっとなぞってください");return}
  const tap=tapRef.current;tapRef.current=null;
  if(tap&&!cancelled&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<12){const q=pos(e);if(isRegionKind(effectMode)){const next=[...draftRef.current,q];draftRef.current=next;setDraft(next)}else placeSpot(q)}
 };
 const chosen=points.find(p=>p.id===selected),pointValue=(key:keyof Point)=>{const value=chosen?.[key];return typeof value==="number"?value:key==="impact"?25:0},update=(key:keyof Point,value:number)=>{markEdited();const shared=SHARED[effectMode]?.includes(key),next=pointsRef.current.map(p=>shared||p.id===selected?{...p,[key]:value}:p);pointsRef.current=next;setPoints(next)};
 const updateChosen=(changes:Partial<Point>)=>{markEdited();const next=pointsRef.current.map(point=>point.id===selected?{...point,...changes}:point);pointsRef.current=next;setPoints(next)};
 const chosenSpeed=effectMode==="ripple"||effectMode==="mirror"?motionSpeed:chosen?.synced===false?(chosen.speed??motionSpeed):motionSpeed,changeChosenSpeed=(value:number)=>{if(!chosen)return;if(effectMode==="ripple"||effectMode==="mirror"){markEdited();speedRef.current=value;setMotionSpeed(value);return}if(chosen.synced===false)updateChosen({speed:value});else{markEdited();speedRef.current=value;setMotionSpeed(value)}},changeRippleInterval=(value:number)=>{markEdited();rippleIntervalRef.current=value;setRippleInterval(value)};
 /* The one dial under the finished picture turns everything at once. A place
  * that was given a pace of its own keeps its share of the difference. */
 const changeAllSpeeds=(value:number)=>{markEdited();const before=Math.max(1,speedRef.current),next=pointsRef.current.map(point=>({...point,speed:Math.max(0,Math.min(200,(point.speed??before)*value/before))}));speedRef.current=value;setMotionSpeed(value);pointsRef.current=next;setPoints(next)};
 const loadImageFile=useCallback((file:File)=>{if(!file.type.startsWith("image/")){setStatus("画像ファイルを選んでください");return}const img=new Image();img.onload=()=>{sendUsage("yurameki");markEdited();originalImageRef.current=img;setFitMode("contain");setHasCustom(true);const emptyState=(kind:MotionKind):ModeEditorState=>({...initialModeState(kind),points:[],selected:null});modeStatesRef.current={breath:emptyState("breath"),flutter:emptyState("flutter"),light:emptyState("light"),ripple:emptyState("ripple"),mirror:emptyState("mirror"),snow:initialModeState("snow")};const snowing=effectRef.current==="snow",first=snowing?clonePoints(SNOW_POINTS):[];setPoints(first);pointsRef.current=first;void prepareDepth(img,effectRef.current);if(peekOnRef.current)void preparePeek(img);historyRef.current=[];setHistorySize(0);setSelected(snowing?1:null);setDraft([]);draftRef.current=[];setMotionSpeed(50);speedRef.current=50;setRippleInterval(3.4);rippleIntervalRef.current=3.4;setTab("done");setPlaceHow("trace");setStep(snowing?"edit":"place");setStatus("");viewRef.current={k:1,x:0,y:0};if(canvasRef.current)canvasRef.current.style.transform="";setZoomed(false);if(window.matchMedia("(max-width:900px)").matches)requestAnimationFrame(()=>studioRef.current?.scrollIntoView({block:"start"}));URL.revokeObjectURL(img.src)};img.onerror=()=>{setStatus("画像を読み込めませんでした");URL.revokeObjectURL(img.src)};img.src=URL.createObjectURL(file)},[markEdited,prepareDepth,preparePeek]);
 const upload=(e:ChangeEvent<HTMLInputElement>)=>{const file=e.target.files?.[0];if(file)loadImageFile(file);e.target.value=""};
 /* Filling the square enlarges the picture about its middle, so every region
  * is carried along with the thing it was drawn round. */
 const changeFit=(mode:"contain"|"cover")=>{if(mode===fitMode)return;saveHistory();markEdited();setFitMode(mode);const image=originalImageRef.current;if(!image)return;const ratio=Math.max(image.width/image.height,image.height/image.width),k=mode==="cover"?ratio:1/ratio,carry=(v:Vec)=>({x:(v.x-W/2)*k+W/2,y:(v.y-H/2)*k+H/2}),carried=(list:Point[])=>list.map(point=>({...point,...carry(point),radius:point.radius*k,polygon:point.polygon?.map(carry),path:point.path?.map(carry)})),states=modeStatesRef.current;for(const kind of Object.keys(states) as MotionKind[])if(kind!=="snow")states[kind]={...states[kind],points:carried(states[kind].points)};const next=carried(pointsRef.current);pointsRef.current=next;setPoints(next)};
 useEffect(()=>{const paste=(event:ClipboardEvent)=>{const item=[...(event.clipboardData?.items??[])].find(value=>value.type.startsWith("image/"));const file=item?.getAsFile();if(file){event.preventDefault();loadImageFile(file)}};window.addEventListener("paste",paste);return()=>window.removeEventListener("paste",paste)},[loadImageFile]);
 const dragEnter=(event:React.DragEvent<HTMLElement>)=>{if(!event.dataTransfer.types.includes("Files"))return;event.preventDefault();dragDepthRef.current+=1;setIsDragging(true)};
 const dragLeave=(event:React.DragEvent<HTMLElement>)=>{event.preventDefault();dragDepthRef.current=Math.max(0,dragDepthRef.current-1);if(dragDepthRef.current===0)setIsDragging(false)};
 const drop=(event:React.DragEvent<HTMLElement>)=>{event.preventDefault();dragDepthRef.current=0;setIsDragging(false);const file=[...event.dataTransfer.files].find(value=>value.type.startsWith("image/"));if(file)loadImageFile(file);else setStatus("画像ファイルをドロップしてください")};
 /* A film of the frames, thirty a second. A motion that comes round quickly is
  * shown more than once. */
 const encodeMp4=async(source:HTMLCanvasElement,seconds:number,frames:number,paint:(i:number)=>void,pause:(done:number)=>Promise<void>)=>{
  if(!await canEncodeVideo("avc",{width:source.width,height:source.height,quality:QUALITY_HIGH}))throw new Error("UNSUPPORTED video/mp4");
  const target=new BufferTarget(),output=new Output({format:new Mp4OutputFormat({fastStart:"in-memory"}),target}),track=new CanvasSource(source,{codec:"avc",quality:QUALITY_HIGH,keyFrameInterval:2,latencyMode:"quality"}),length=seconds/frames;output.addVideoTrack(track);
  try{await output.start();for(let i=0;i<frames;i++){paint(i);await track.add(i*length,length,{keyFrame:i===0});await pause(i+1)}await output.finalize()}catch(err){await output.cancel();throw err}
  if(!target.buffer)throw new Error("MP4_EMPTY");return new Blob([target.buffer],{type:"video/mp4"});
 };
 /* How long one round of the motion lasts and how many frames it is worth. */
 const motionPlan=(film:boolean):{ms:number;frames:number;rounds:number;scale:number;speeds?:Map<number,number>;loop:number}=>{
  const speed=speedRef.current,slow=Math.max(10,speed),per=(ms:number,rate:number,least:number,most:number)=>Math.max(least,Math.min(most,Math.round(ms/1000*rate)));
  if(effectMode==="snow"){const plan=snowExportPlan(film,speed);return{ms:plan.durationMs,frames:plan.frames,rounds:1,scale:1,loop:plan.loop}}
  if(effectMode==="mirror"){const ms=MIRROR_SECONDS*1000*50/slow;return{ms,frames:film?per(ms,FILM_RATE,24,600):per(ms,12,16,72),rounds:1,scale:1,loop:1}}
  if(effectMode==="ripple"){const ms=rippleIntervalRef.current*1000;return{ms,frames:film?per(ms,FILM_RATE,12,600):per(ms,12,16,72),rounds:2,scale:1,loop:1}}
  const plan=exportLoopPlan(pointsRef.current,speed);return{ms:plan.durationMs,frames:film?per(plan.durationMs,FILM_RATE,12,900):per(plan.durationMs,16,16,96),rounds:2,scale:plan.phaseMultiplier,speeds:plan.speedOverrides,loop:1}
 };
 const clearReady=()=>discardReady();
 const chooseOutputSize=(size:512|720|1080)=>{setOutputSize(size);clearReady()};
 const chooseExportFormat=(kind:ExportKind)=>{setSelectedFormat(kind);clearReady()};
 const exportFile=async(kind:ExportKind):Promise<ReadyExport|null>=>{
  const revisionAtStart=editRevisionRef.current,modeAtStart=effectMode,film=kind==="mp4";let awake:{release:()=>Promise<void>}|null=null;
  discardReady();setExporting(true);exportingRef.current=true;setExportProgress(0);setStatus("");
  try{
   awake=await (navigator as Navigator&{wakeLock?:{request:(kind:"screen")=>Promise<{release:()=>Promise<void>}>}}).wakeLock?.request("screen").catch(()=>null)??null;await yieldAfterPaint();
   const image=originalImageRef.current,source=image?fitImage(image,fitMode==="cover",outputSize,outputSize):makeDemo(),crop=exportCrop(image,fitMode,outputSize),plan=motionPlan(film),looking=Boolean(peekOnRef.current&&peekRef.current?.image===image);
   /* The eye goes out and back once in a file, and needs some seconds for it,
    * so a short motion is repeated under it. */
   const rounds=film?Math.max(plan.rounds,Math.ceil((looking?SWAY_SECONDS:5)*1000/plan.ms-.01)):looking?Math.max(1,Math.ceil(4000/plan.ms-.01)):1,per=looking&&!film?Math.max(8,Math.min(plan.frames,Math.floor((kind==="apng"?40:60)/rounds))):plan.frames,frames=per*rounds,total=plan.ms*rounds;
   const sheet=document.createElement("canvas"),cut=document.createElement("canvas");sheet.width=sheet.height=outputSize;cut.width=crop.width;cut.height=crop.height;const g=sheet.getContext("2d")!,out=cut.getContext("2d",{willReadFrequently:!film})!;g.scale(outputSize/W,outputSize/H);
   const paint=(i:number)=>{draw({g,source,phase:(i%per)/per*Math.PI*2*plan.scale,speeds:plan.speeds,loop:plan.loop,sway:i/frames});out.drawImage(sheet,crop.x,crop.y,crop.width,crop.height,0,0,crop.width,crop.height)};
   /* Meanwhile the studio shows the frame that is being made. */
   const turn=turns(),pause=(done:number)=>turn(()=>{setExportProgress(Math.round(done/frames*100));const canvas=canvasRef.current,shown=canvas?.getContext("2d");if(canvas&&shown){shown.setTransform(1,0,0,1,0,0);shown.drawImage(sheet,0,0,canvas.width,canvas.height)}});
   const job=(delays:number[]):Frames=>({count:frames,width:crop.width,height:crop.height,delays,draw:i=>{paint(i);return cut},pause});let blob:Blob;
   if(kind==="gif")blob=await makeGif(job(evenDelays(frames,total,10,20)),looking?160:255,looking?9:0);
   else if(kind==="apng")blob=await makeApng(job(evenDelays(frames,total,1,16)));
   else if(kind==="webp")blob=await makeWebp(job(evenDelays(frames,total,1,16)));
   else blob=await encodeMp4(cut,total/1000,frames,paint,pause);
   sheet.width=sheet.height=cut.width=cut.height=1;
   if(editRevisionRef.current!==revisionAtStart||effectRef.current!==modeAtStart){setExportProgress(0);setStatus("途中で内容が変わりました。もう一度押してください");return null}
   const completed:ReadyExport={url:URL.createObjectURL(blob),blob,name:datedName(kind),label:kind.toUpperCase(),revision:revisionAtStart,mode:modeAtStart};readyRef.current=completed;setReady(completed);setExportProgress(100);return completed
  }catch(err){console.error(err);if(err instanceof Error&&err.message.startsWith("UNSUPPORTED")){setSelectedFormat("gif");setStatus(`${kind==="mp4"?"MP4":"WebP"}を作れない端末なので、GIFを選び直しました`)}else setStatus("書き出せませんでした。別の形式でお試しください");return null}
  finally{exportingRef.current=false;setExporting(false);void awake?.release().catch(()=>{})}
 };
 const upToDate=()=>{const current=readyRef.current;return current&&current.revision===editRevisionRef.current&&current.mode===effectMode?current:null};
 const countDemo=()=>{if(!hasCustom)sendUsage("yurameki")};
 /* Asking where to save has to happen while the press is still fresh, so the
  * question comes first and the picture is made afterwards. */
 const saveWork=async()=>{const askWhere=(window as PickerWindow).showSaveFilePicker,extension=selectedFormat==="apng"?"apng":selectedFormat,type=selectedFormat==="mp4"?"video/mp4":`image/${selectedFormat}`;let handle:SaveHandle|null=null;setStatus("");if(askWhere){try{handle=await askWhere.call(window,{suggestedName:upToDate()?.name??datedName(extension),types:[{description:`${selectedFormat.toUpperCase()} animation`,accept:{[type]:[`.${extension}`]}}]})}catch(err){if(err instanceof DOMException&&err.name==="AbortError")return}}const made=upToDate()??await exportFile(selectedFormat);if(!made){await handle?.remove?.().catch(()=>{});return}countDemo();if(handle){try{const writable=await handle.createWritable();await writable.write(made.blob);await writable.close();setStatus("保存しました")}catch(err){console.error(err);setStatus("保存できませんでした。もう一度お試しください")}return}const link=document.createElement("a");link.href=made.url;link.download=made.name;document.body.appendChild(link);link.click();link.remove();setStatus("ダウンロードしました")};
 /* A share sheet only opens on a fresh press, and making the picture can take
  * longer than a press stays fresh. When it does, the button asks once more
  * and the second press opens the sheet straight away. */
 const shareWork=async()=>{setStatus("");const made=upToDate()??await exportFile(selectedFormat);if(!made)return;const ask="できました。もう一度押すと、共有先を選べます";if(navigator.userActivation&&!navigator.userActivation.isActive){setStatus(ask);return}const files=[new File([made.blob],made.name,{type:made.blob.type,lastModified:Date.now()})],device=navigator as ShareNavigator;if(!device.share||!device.canShare?.({files})){setStatus("この形式は共有できません。保存してお使いください");return}try{await device.share({files,title:"YURAMEKI",text:"静かな気配を、一枚の絵に。\nYURAMEKIでつくりました。\nhttps://marutilab.com/yurameki"});countDemo();setStatus("共有先へ渡しました")}catch(err){if(err instanceof DOMException&&err.name==="AbortError")return;if(err instanceof DOMException&&err.name==="NotAllowedError"){setStatus(ask);return}console.error(err);setStatus("共有できませんでした。保存してお使いください")}};
 const chooseEffect=(kind:MotionKind)=>{if(kind===effectMode)return;if(step==="open"){historyRef.current=[];setHistorySize(0)}else saveHistory();const before=settledPoints(pointsRef.current);modeStatesRef.current[effectMode]={points:settledPoints(pointsRef.current),selected,draft:draftRef.current.map(value=>({...value})),draftCurve:draftCurveRef.current,motionSpeed:speedRef.current,rippleInterval:rippleIntervalRef.current};const restored=modeStatesRef.current[kind]??initialModeState(kind),carried=hasCustom&&!restored.points.length&&isRegionKind(kind)&&isRegionKind(effectMode)?before.map(point=>({...point,amplitude:regionDepth(kind,point.polygon??[])})):null,restoredPoints=carried??settledPoints(restored.points);pointsRef.current=restoredPoints;setPoints(restoredPoints);setSelected(carried?carried[0]?.id??null:restored.selected);const restoredDraft=restored.draft.map(value=>({...value}));draftRef.current=restoredDraft;setDraft(restoredDraft);draftCurveRef.current=restored.draftCurve;setDraftCurve(restored.draftCurve);const pace=carried?speedRef.current:restored.motionSpeed;speedRef.current=pace;setMotionSpeed(pace);rippleIntervalRef.current=restored.rippleInterval;setRippleInterval(restored.rippleInterval);setEffectMode(kind);if(hasCustom&&originalImageRef.current)void prepareDepth(originalImageRef.current,kind);discardReady();setDialOn("amplitude");setStatus("")};
 /* In the middle of the work, choosing a motion is choosing what happens to
  * what is already there: if there is something to move it moves at once, and
  * if not the picture is waiting to be shown where. */
 const changeMotion=(kind:MotionKind)=>{if(kind===effectMode){if(step==="change")backToEdit();return}chooseEffect(kind);strokeRef.current=false;if(pointsRef.current.length){setSelected(current=>current??pointsRef.current[0].id);setTab("done");setStep("edit")}else{clearDraft();setPlaceHow("trace");setSelected(null);setStep("place")}};
 /* One press takes back the last thing done, whatever it was: a place, a
  * dial, a motion or how the picture is fitted. Starting to add another place
  * or to change the motion counts as well, and is simply left again. */
 const undo=()=>{
  if(exporting||dragRef.current||strokeRef.current)return;
  if(step==="place"&&draftRef.current.length){undoDraft();return}
  if(step!=="edit"&&pointsRef.current.length){backToEdit();return}
  const last=historyRef.current.pop();if(!last)return;setHistorySize(historyRef.current.length);markEdited();clearDraft();
  modeStatesRef.current=last.states;pointsRef.current=last.points;setPoints(last.points);speedRef.current=last.pace;setMotionSpeed(last.pace);rippleIntervalRef.current=last.gap;setRippleInterval(last.gap);setFitMode(last.fit);
  if(last.kind!==effectMode){setEffectMode(last.kind);setDialOn("amplitude");if(hasCustom&&originalImageRef.current)void prepareDepth(originalImageRef.current,last.kind)}
  if(last.points.length){setSelected(last.points.some(point=>point.id===last.selected)?last.selected:last.points[0].id);setStep("edit")}else startPlace("trace")
 };
 const undoNowRef=useRef(undo);
 useEffect(()=>{undoNowRef.current=undo});
 useEffect(()=>{const press=(event:KeyboardEvent)=>{if(!(event.ctrlKey||event.metaKey)||event.shiftKey||event.altKey||event.key.toLowerCase()!=="z"||stepRef.current==="open")return;event.preventDefault();undoNowRef.current()};window.addEventListener("keydown",press);return()=>window.removeEventListener("keydown",press)},[]);
 const words=PLACE_WORDS[effectMode],format=FORMATS.find(value=>value.kind===selectedFormat)!,regionKind=isRegionKind(effectMode),drawing=step==="place"&&placeHow==="points"&&regionKind,reading=(needsDepth(effectMode)&&depth==="reading")||(peek&&peekState==="making"),canUndo=historySize>0||(step!=="edit"&&points.length>0)||(drawing&&draft.length>0);
 /* A dial is remembered as it was when it was taken hold of, and only once it
  * has turned: a touch that changes nothing leaves nothing to take back. From
  * the keyboard, a run of presses is one turn. */
 const startSlide=()=>{turnRef.current={was:momentNow(),held:true,at:0};setSliding(true)},endSlide=()=>{turnRef.current.was=null;turnRef.current.held=false;setSliding(false)};
 const turned=(at:number)=>{const turn=turnRef.current;if(turn.was){saveHistory(turn.was);turn.was=null}else if(!turn.held&&at-turn.at>800)saveHistory();turn.at=at};
 useEffect(()=>{busyRef.current=reading},[reading]);
 const dialValue=(key:keyof Point)=>{const value=pointValue(key);return key==="amplitude"&&effectMode==="breath"?breathDepthToSlider(value):value};
 const dials=DIALS[effectMode].map(({key,...spec})=>({...spec,id:String(key),value:dialValue(key),shown:key==="amplitude"&&(effectMode==="breath"||effectMode==="ripple")?pointValue(key).toFixed(1).replace(".0",""):String(Math.round(pointValue(key)))}));
 const speedDial={id:"speed",name:"速さ",lo:"ゆっくり",hi:"はやい",min:0,max:200,step:1,value:chosenSpeed,shown:String(Math.round(chosenSpeed))},gapDial={id:"interval",name:"波の間",lo:"短い",hi:"長い",min:.4,max:8,step:.1,value:rippleInterval,shown:`${rippleInterval.toFixed(1)}秒`};
 const turnDial=(id:string,value:number,at:number)=>{turned(at);if(id==="speed")changeChosenSpeed(value);else if(id==="interval")changeRippleInterval(value);else update(id as keyof Point,id==="amplitude"&&effectMode==="breath"?sliderToBreathDepth(value):value)};
 const allDials=[...dials,...(effectMode==="ripple"?[gapDial]:[]),speedDial];
 const modePicker=(shownFor:"demo"|"work")=><div className="ykModes" role="group" aria-label="動きの種類">{MODES.map(({kind,name})=><button type="button" key={kind} data-mode={kind} aria-pressed={effectMode===kind} onClick={()=>shownFor==="demo"?chooseEffect(kind):changeMotion(kind)}><img src={`/yurameki/thumb-${kind}.webp`} width={240} height={192} alt=""/><span>{name}</span></button>)}</div>;
 const picker=(className:string,label:string)=><label className={className}><input type="file" accept="image/*" onChange={upload}/>{label}</label>;
 return <main onDragEnter={dragEnter} onDragOver={event=>event.preventDefault()} onDragLeave={dragLeave} onDrop={drop}>
  {isDragging&&<div className="dropOverlay"><div><b>ここに画像をドロップ</b><span>JPG・PNG・WebP　／　画像は外部へ送信されません</span></div></div>}
  <section className="ykStudio" ref={studioRef} data-step={step} data-effect={effectMode} aria-label="YURAMEKIの制作画面">
   <div className="ykHead">
    {step==="open"?<h1>一枚の絵に、<em>息を宿す。</em></h1>:<>
     <button type="button" className="ykBack" aria-label="最初の画面に戻る" disabled={exporting} onClick={leaveWork}>‹</button>
     {step==="edit"?<b className="ykName">YURAMEKI</b>:<h1>{step==="change"?"動きを、選び直す。":drawing?"点を打って、囲む。":words.title}</h1>}
     {step==="edit"&&<button type="button" className="ykPause" aria-pressed={!auto} aria-label={auto?"動きを止める":"動かす"} onClick={()=>setAuto(value=>!value)}>{auto?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6v12M16 6v12"/></svg>:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>}</button>}
     {step==="edit"&&!exporting&&picker("ykSwap",hasCustom?"画像を選び直す":"画像を選ぶ")}
     <button type="button" className="ykUndo" aria-label="ひとつ前に戻す" title="ひとつ前に戻す" disabled={!canUndo||exporting} onClick={undo}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14.5 4 9.5l5-5M4.5 9.5h10a5 5 0 0 1 0 10H11"/></svg></button>
    </>}
   </div>
   <div className="ykFrame" ref={frameRef}>
    <canvas ref={canvasRef} width={W} height={H} aria-label="画像アニメーション編集キャンバス" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}/>
    {zoomed&&<button type="button" className="ykWhole" onClick={resetView}>全体を見る</button>}
   </div>
   <div className="ykPanel">
    {step==="open"&&<div className="ykOpen">{modePicker("demo")}{picker("ykMain","＋ 画像を選ぶ")}<p className="ykNote" aria-live="polite">{status||<><span className="ykDropWord">ここにドロップでも。</span>写真・イラスト｜この端末内だけで処理</>}</p><button type="button" className="ykText" onClick={tryDemo}>このお手本で試してみる</button></div>}
    {(step==="place"||step==="change")&&!drawing&&<div className="ykPlace"><p className="ykAsk">どう動かす？</p>{modePicker("work")}<p className="ykNote" aria-live="polite">{step==="change"?!regionKind?"絵はそのままで、動きだけ変わります":"囲んだ所はそのままで、動きだけ変わります":status||words.hint}</p><div className="ykLinks">{step==="place"&&regionKind&&<button type="button" className="ykText" onClick={()=>startPlace("points")}>点で囲む</button>}{points.length>0&&<button type="button" className="ykText" onClick={backToEdit}>やめる</button>}</div></div>}
    {drawing&&<div className="ykPlace"><p className="ykNote" aria-live="polite">{draft.length<3?`絵をタップして、あと${3-draft.length}点打ってください`:"続けて打つか、この形で決めてください"}</p><div className="ykPair" role="group" aria-label="線の種類">{([[true,"曲線"],[false,"直線"]] as const).map(([curve,name])=><button type="button" key={name} aria-pressed={draftCurve===curve} onClick={()=>{setDraftCurve(curve);draftCurveRef.current=curve}}>{name}</button>)}</div><button type="button" className="ykMain" disabled={draft.length<3} onClick={finishPoints}>この形で決める</button><div className="ykLinks"><button type="button" className="ykText" disabled={!draft.length} onClick={undoDraft}>ひとつ前の点に戻す</button><button type="button" className="ykText" onClick={()=>points.length?backToEdit():startPlace("trace")}>やめる</button></div></div>}
    {step==="edit"&&<>
     <div className="ykBody">
      {tab==="done"&&<div className="ykDone">
       <Dial name="速さ" lo="ゆっくり" hi="はやい" min={10} max={200} value={motionSpeed} shown={String(Math.round(motionSpeed))} on disabled={exporting||reading} onStart={startSlide} onEnd={endSlide} onValue={(value,at)=>{turned(at);changeAllSpeeds(value)}}/>
       {reading?<div className="ykMaking" role="progressbar" aria-label="奥行きを読む進み具合" aria-valuenow={Math.round(depthShare*100)} aria-valuemin={0} aria-valuemax={100}><i className={depthShare<1?undefined:"ykCreep"} style={depthShare<1?{width:`${depthShare*100}%`}:undefined}/><span>{depthShare<1?peek?"奥行きの準備をしています":effectMode==="mirror"?"光の準備をしています":"雪の準備をしています":"絵の奥行きを読んでいます"}</span></div>:exporting?<div className="ykMaking" role="progressbar" aria-label="書き出しの進み具合" aria-valuenow={exportProgress} aria-valuemin={0} aria-valuemax={100}><i style={{width:`${exportProgress}%`}}/><span>書き出しています　{exportProgress}%</span></div>:<div className="ykOut">{shareable&&<button type="button" className="ykMain" onClick={shareWork}>{ready?"共有先を選ぶ":"共有する"}</button>}<button type="button" className="ykMain ykSave" onClick={saveWork}>保存する</button></div>}
       <p className="ykNote" aria-live="polite">{status||(reading?depthShare<1?"はじめの1回だけ、約25MBを読み込みます":"この端末の中だけで読みます。少しお待ちください":effectMode==="snow"&&depth==="failed"?"奥行きを読めなかったので、手前にだけ降らせています":effectMode==="mirror"&&depth==="failed"?"奥行きを読めなかったので、平らに照らしています":peek&&peekState==="failed"?"この絵の奥行きは読めませんでした":peek?"絵をなぞると、のぞき込めます":effectMode==="mirror"?"絵をなぞると、光がついてきます":`${format.name}・${outputSize}で書き出します`)}</p>
       <div className="ykLinks">{effectMode!=="snow"&&<button type="button" className="ykText" disabled={exporting} onClick={()=>startPlace("trace")}>＋ もう一か所</button>}<button type="button" className="ykText" disabled={exporting} onClick={()=>{setStatus("");setStep("change")}}>動きを変える</button><button type="button" role="switch" aria-checked={peek} className="ykText ykSwitch" disabled={exporting} onClick={()=>switchPeek(!peek)}>奥行き<i aria-hidden="true"/></button></div>
      </div>}
      {tab==="fine"&&chosen&&<div className="ykFine">
       <div className="ykSpots"><div className="ykRail" ref={pointRailRef}>{effectMode!=="snow"&&points.map((point,index)=><button type="button" key={point.id} data-point-id={point.id} aria-label={`${index+1}か所目を選ぶ`} aria-pressed={point.id===selected} onClick={()=>setSelected(point.id)}>{index+1}</button>)}</div>{regionKind&&<button type="button" className="ykText" onClick={()=>startPlace("points")}>点で囲む</button>}{effectMode!=="snow"&&<button type="button" className="ykText" onClick={removeChosen}>削除</button>}</div>
       <div className="ykChips" role="group" aria-label="整えるもの">{allDials.map(value=><button type="button" key={value.id} aria-pressed={dialOn===value.id} onClick={()=>setDialOn(value.id)}>{value.name}</button>)}{effectMode!=="snow"&&<button type="button" aria-pressed={dialOn==="timing"} disabled={points.length<2} onClick={()=>setDialOn("timing")}>タイミング</button>}</div>
       <div className="ykDials">{allDials.map(({id,...value})=><Dial key={id} {...value} on={dialOn===id} onStart={startSlide} onEnd={endSlide} onValue={(next,at)=>turnDial(id,next,at)}/>)}
        {points.length>1&&<div className={`ykPair ykTiming${dialOn==="timing"?" on":""}`} role="group" aria-label="タイミング">{TIMING_WORDS[effectMode].map((name,index)=><button type="button" key={name} aria-pressed={(chosen.synced===false)===(index===1)} onClick={()=>{if((chosen.synced===false)===(index===1))return;saveHistory();updateChosen(index?{synced:false,speed:chosen.synced===false?(chosen.speed??motionSpeed):motionSpeed,phaseOffset:chosen.phaseOffset||Math.PI*.7}:{synced:true,phaseOffset:0})}}>{name}</button>)}</div>}
       </div>
      </div>}
      {tab==="size"&&<div className="ykSize">
       <div className="ykFour" role="group" aria-label="形式">{FORMATS.map(({kind,name})=><button type="button" key={kind} aria-pressed={selectedFormat===kind} onClick={()=>chooseExportFormat(kind)}>{name}</button>)}</div>
       <div className="ykThree" role="group" aria-label="大きさ">{SIZES.map(({size})=><button type="button" key={size} aria-pressed={outputSize===size} onClick={()=>chooseOutputSize(size)}>{size}</button>)}</div>
       <div className="ykPair" role="group" aria-label="画像の収め方">{([["contain","全体を表示"],["cover","余白なし"]] as const).map(([mode,name])=><button type="button" key={mode} disabled={!hasCustom} aria-pressed={fitMode===mode} onClick={()=>changeFit(mode)}>{name}</button>)}</div>
       <p className="ykNote">{format.name}：{format.note}　{outputSize}：{SIZES.find(value=>value.size===outputSize)!.note}</p>
      </div>}
     </div>
     <div className="ykTabs" role="group" aria-label="制作メニュー">{([["done","できあがり"],["fine","もっと細かく"],["size","大きさと形式"]] as const).map(([value,name])=><button type="button" key={value} aria-pressed={tab===value} disabled={exporting} onClick={()=>openTab(value)}>{name}</button>)}</div>
    </>}
   </div>
  </section>
  <section className="ykCare" aria-label="画像の取り扱い"><div className="localOnlyNotice" role="note"><i aria-hidden="true"/><div><b>画像はアップロードされません</b><p>読み込み・加工・書き出しは、このブラウザ内だけで行われます。</p><a href="/privacy#images">画像の取扱い</a></div></div><div className="rightsNotice"><b>作品と権利を大切に</b><p>ご自身が権利を持つ画像、または加工・利用の許可を得た画像をお使いください。</p><div><a href="/terms#rights">画像利用の注意</a><a href="/privacy#images">画像の取扱い</a></div></div></section>
  <YuramekiGuide/><aside className="supportStrip"><div><span>SUPPORT YURAMEKI</span><h2>静かな道具を、育てていく。</h2><p>YURAMEKIが制作の余白であり続けられるよう、Maruti Labの開発を支援できます。</p></div>{supportUrl?<a href={supportUrl} target="_blank" rel="noreferrer"><span className="coffeeMark" aria-hidden="true">☕︎</span><span className="supportLinkCopy"><b>Buy Me a Coffee</b><small>外部の支援ページへ</small></span></a>:<span className="supportPending">SUPPORT PAGE<br/>COMING SOON</span>}</aside><section className="landscapes"><div><p className="eyebrow">NEXT BREATHSCAPES</p><h2>これからの景色</h2><p>静止画の中にある、まだ見えない気配。</p></div><div className="landscapeGrid" aria-label="準備中の動き">{/* What YURAMEKI is for: moving what the picture already holds, not drawing
      something new into it. きらめき was promising "光をひと粒添える" - a grain of
      light added - which is the other kind of tool, so it is gone, and ゆらぎ
      with it. 雨 and うつろい take their places; 陽炎 and 霞 were already
      distortions of what is there and stay. Falling snow is the one thing that
      is added rather than moved, let in on purpose in December 2026. */}
     {([["︙","雨","AME","水面に次々と輪が生まれる"],["◐","うつろい","UTSUROI","光と色がゆるやかに巡る"],["⌇","陽炎","KAGERO","熱の向こうで揺れる"],["◌","霞","KASUMI","淡く流れてほどける"]] as const).map(([icon,name,latin,copy])=><button type="button" disabled className="pending" key={name}><span aria-hidden="true">{icon}</span><b>{name}<em>{latin}</em></b><small>{copy}</small><i aria-hidden="true">準備中</i></button>)}</div></section><PrAds kind="rakuten" /><footer><span>YURAMEKI — A MARUTI LAB PROJECT</span><nav aria-label="サイト情報"><a href="/yurameki/faq">FAQ</a><a href="/terms">利用規約</a><a href="/privacy">プライバシー</a><a href="/yurameki/credits">Credits</a><a href="/contact">お問い合わせ</a><a href="/">Maruti Lab</a></nav><span>制作画像はブラウザ内で処理されます</span></footer></main>}
