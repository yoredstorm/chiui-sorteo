import React,{useEffect,useRef} from 'react';
import {pathBat,pathHeart,pathStar,strokeSnowflake} from './shapes';
import {themes,type ThemeName} from './themes';

const LIFE=5.2;
type Kind='rect'|'dot'|'star'|'heart'|'bat'|'flake'|'pumpkin'|'ribbon';
type Piece={kind:Kind,x:number,y:number,vx:number,vy:number,k:number,delay:number,w:number,h:number,rot:number,spin:number,flip:number,flipRate:number,sway:number,swayRate:number,phase:number,front:string,back:string};

const mix:Record<ThemeName,[Kind,number][]>={
 classic:[['rect',.5],['dot',.15],['star',.25],['ribbon',.1]],
 christmas:[['rect',.4],['dot',.1],['star',.25],['flake',.25]],
 halloween:[['rect',.42],['dot',.1],['bat',.28],['pumpkin',.2]],
 birthday:[['rect',.36],['dot',.12],['heart',.18],['star',.14],['ribbon',.2]]
};
const special:Partial<Record<Kind,readonly string[]>>={
 flake:['#ffffff','#dff1ff'],
 bat:['#1d1226','#2d1a3d'],
 pumpkin:['#ff8a1f','#ff9f3a'],
 star:['#ffd447','#fff0b0']
};

function seeded(text:string){
 let h=1779033703^text.length;
 for(let i=0;i<text.length;i++){h=Math.imul(h^text.charCodeAt(i),3432918353);h=h<<13|h>>>19}
 return ()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);h^=h>>>16;return (h>>>0)/4294967296};
}

function shade(hex:string){
 const n=parseInt(hex.slice(1),16),f=.62;
 return `rgb(${Math.round((n>>16&255)*f)},${Math.round((n>>8&255)*f)},${Math.round((n&255)*f)})`;
}

function pick(rand:()=>number,theme:ThemeName):Kind{
 let r=rand();
 for(const [kind,weight] of mix[theme]){if((r-=weight)<=0)return kind}
 return 'rect';
}

function build(id:string,theme:ThemeName,width:number,height:number){
 const rand=seeded(id+theme),unit=Math.min(width,height),list:Piece[]=[],palette=themes[theme].confetti;
 const add=(count:number,make:()=>Pick<Piece,'x'|'y'|'vx'|'vy'|'delay'>)=>{
  for(let i=0;i<count;i++){
   const kind=pick(rand,theme);
   const colors=(theme==='classic'||theme==='birthday')&&kind==='star'?palette:special[kind]??palette;
   const color=colors[Math.floor(rand()*colors.length)];
   const size=unit*(.009+rand()*.008)*(kind==='bat'||kind==='flake'||kind==='star'||kind==='heart'||kind==='pumpkin'?1.6:1);
   list.push({kind,k:1.7+rand()*1.3,w:size,h:size*(kind==='ribbon'?4:1.4+rand()*.9),rot:rand()*6.28,spin:(rand()-.5)*(kind==='flake'?3:9),flip:rand()*6.28,flipRate:kind==='bat'?14:5+rand()*9,sway:unit*(.01+rand()*.025),swayRate:2+rand()*3,phase:rand()*6.28,front:color,back:shade(color),...make()});
  }
 };
 for(const side of [-1,1])add(75,()=>{
  const angle=(.4+rand()*.5)*(side<0?1:-1),speed=height*(1.5+rand()*1.3);
  return {x:side<0?-10:width+10,y:height*.92,vx:Math.sin(angle)*speed,vy:-Math.cos(angle)*speed*.95,delay:rand()*.25};
 });
 add(70,()=>({x:rand()*width,y:-unit*.05-rand()*unit*.3,vx:(rand()-.5)*unit*.3,vy:unit*(.1+rand()*.2),delay:.45+rand()*.9}));
 return list;
}

function drawPiece(c:CanvasRenderingContext2D,p:Piece,tilt:number,t:number){
 const face=tilt>0?p.front:p.back;
 c.fillStyle=face;
 switch(p.kind){
  case 'dot':c.beginPath();c.arc(0,0,p.w*.55,0,6.283);c.fill();break;
  case 'star':pathStar(c,p.w*.7);c.fill();break;
  case 'heart':pathHeart(c,p.w*.65);c.fill();break;
  case 'bat':pathBat(c,p.w*.8,.5+.5*Math.sin(t*16+p.phase));c.fill();break;
  case 'flake':c.strokeStyle=face;c.lineWidth=Math.max(1,p.w*.12);c.lineCap='round';strokeSnowflake(c,p.w*.7);break;
  case 'pumpkin':
   c.beginPath();c.ellipse(0,0,p.w*.7,p.w*.55,0,0,6.283);c.fill();
   c.fillStyle='#4f7a2a';c.fillRect(-p.w*.08,-p.w*.75,p.w*.16,p.w*.25);
   c.fillStyle='#ffe08a';c.beginPath();c.moveTo(-p.w*.35,-p.w*.1);c.lineTo(-p.w*.15,-p.w*.1);c.lineTo(-p.w*.25,-p.w*.28);c.fill();
   c.beginPath();c.moveTo(p.w*.35,-p.w*.1);c.lineTo(p.w*.15,-p.w*.1);c.lineTo(p.w*.25,-p.w*.28);c.fill();
   c.fillRect(-p.w*.3,p.w*.12,p.w*.6,p.w*.1);break;
  case 'ribbon':
   c.strokeStyle=face;c.lineWidth=Math.max(1.5,p.w*.35);c.lineCap='round';c.beginPath();
   for(let i=0;i<=12;i++){const u=i/12,y=(u-.5)*p.h,x=Math.sin(u*Math.PI*3+t*4+p.phase)*p.w*.6;if(i===0)c.moveTo(x,y);else c.lineTo(x,y)}
   c.stroke();break;
  default:c.fillRect(-p.w/2,-p.h/2,p.w,p.h);
 }
}

export function ConfettiOverlay({id,finishAt,clock,theme,delayMs=0}:{id:string,finishAt:number,clock:React.RefObject<number>,theme:ThemeName,delayMs?:number}){
 const ref=useRef<HTMLCanvasElement>(null!);
 useEffect(()=>{
  const canvas=ref.current,ctx=canvas.getContext('2d');
  if(!ctx)return;
  let frame=0,list:Piece[]=[],width=0,height=0,dpr=1;
  const resize=()=>{
   dpr=Math.min(devicePixelRatio||1,2);width=innerWidth;height=innerHeight;
   canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
   list=build(id,theme,width,height);
  };
  resize();
  addEventListener('resize',resize);
  const draw=()=>{
   const age=(Date.now()+clock.current-finishAt-delayMs)/1000;
   ctx.setTransform(1,0,0,1,0,0);
   ctx.clearRect(0,0,canvas.width,canvas.height);
   if(age>LIFE)return;
   frame=requestAnimationFrame(draw);
   if(age<0)return;
   ctx.setTransform(dpr,0,0,dpr,0,0);
   const gravity=Math.min(width,height)*.42;
   ctx.globalAlpha=Math.min(1,(LIFE-age)/1.2);
   for(const p of list){
    const t=age-p.delay;
    if(t<=0)continue;
    const decay=(1-Math.exp(-p.k*t))/p.k,terminal=gravity/p.k,flutter=Math.min(1,t);
    const x=p.x+p.vx*decay+Math.sin(t*p.swayRate+p.phase)*p.sway*flutter;
    const y=p.y+terminal*t+(p.vy-terminal)*decay;
    if(y>height+40)continue;
    const tilt=p.kind==='bat'||p.kind==='flake'?1:Math.cos(p.flip+t*p.flipRate);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(p.kind==='bat'?Math.sin(t*2+p.phase)*.4:p.rot+t*p.spin);
    ctx.scale(1,Math.max(.08,Math.abs(tilt)));
    drawPiece(ctx,p,tilt,t);
    ctx.restore();
   }
  };
  frame=requestAnimationFrame(draw);
  return ()=>{cancelAnimationFrame(frame);removeEventListener('resize',resize)};
 },[id,finishAt,clock,theme,delayMs]);
 return <canvas ref={ref} className="confetti-overlay" aria-hidden="true"/>;
}
