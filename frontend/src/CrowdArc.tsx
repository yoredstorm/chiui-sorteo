import React,{useEffect,useRef} from 'react';
import {angleAt,pointerAt,sectorAt,TAU} from './wheel-layout.mjs';
import {themes,type ThemeName} from './themes';
import type {Room} from './types';

type Props={
 wheelRoom:Room;
 clock:React.RefObject<number>;
 phase:string;
 reduced:boolean;
 theme:ThemeName;
 winnerName:string;
 onName:(name:string,index:number,speed:number)=>void;
};

const mod=(value:number,base:number)=>((value%base)+base)%base;

function fitLabel(ctx:CanvasRenderingContext2D,text:string,maxWidth:number){
 if(ctx.measureText(text).width<=maxWidth)return text;
 const chars=Array.from(text);
 while(chars.length>1&&ctx.measureText(chars.join('')+'…').width>maxWidth)chars.pop();
 return chars.join('')+'…';
}

function rimArc(ctx:CanvasRenderingContext2D,cx:number,cy:number,r:number,alpha:number,color:string,width:number,glow=0){
 ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';
 if(glow>0){ctx.shadowColor=color;ctx.shadowBlur=glow;}
 ctx.beginPath();ctx.arc(cx,cy,r,Math.PI,TAU);ctx.stroke();ctx.restore();
}

// Glass fair bulb: dark socket, colored globe, hot core and a specular chip.
function fairBulb(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,color:string,w:number,calm:boolean){
 ctx.save();ctx.shadowBlur=0;ctx.globalAlpha=1;ctx.fillStyle='#2a1a12';
 ctx.beginPath();ctx.arc(x,y,r*.78,0,TAU);ctx.fill();
 ctx.strokeStyle='#b88945';ctx.lineWidth=Math.max(.7,r*.14);ctx.stroke();
 ctx.shadowColor=color;ctx.shadowBlur=calm?0:r*(1.5+4.6*w);
 const glass=ctx.createRadialGradient(x-r*.28,y-r*.32,r*.05,x,y,r*.9);
 glass.addColorStop(0,w>.55?'#fffaf0':color);glass.addColorStop(.38,color);glass.addColorStop(1,'#1a100c');
 ctx.globalAlpha=.2+.8*w;ctx.fillStyle=glass;ctx.beginPath();ctx.arc(x,y,r*.84,0,TAU);ctx.fill();
 ctx.shadowBlur=0;ctx.globalAlpha=.15+.8*w;ctx.fillStyle='#fffef8';
 ctx.beginPath();ctx.ellipse(x-r*.22,y-r*.28,r*.2,r*.12,-.7,0,TAU);ctx.fill();
 ctx.restore();
}

// Spring flapper. `flex` is the same pointerAt angle the big wheel uses, so the
// tongue bends into each peg and snaps back after it passes.
function fairFlapper(ctx:CanvasRenderingContext2D,cx:number,pivotY:number,arm:number,flex:number){
 const half=Math.max(6,arm*.28);
 ctx.save();ctx.translate(cx,pivotY);ctx.rotate(flex);
 ctx.save();ctx.translate(1.2,1.6);ctx.globalAlpha=.22;ctx.fillStyle='#000';
 ctx.beginPath();ctx.moveTo(-half,arm*.06);ctx.quadraticCurveTo(-half*.4,arm*.6,-half*.16,arm*.94);ctx.quadraticCurveTo(0,arm+half*.4,half*.16,arm*.94);ctx.quadraticCurveTo(half*.4,arm*.6,half,arm*.06);ctx.closePath();ctx.fill();ctx.restore();
 const body=ctx.createLinearGradient(-half,0,half,arm);
 body.addColorStop(0,'#7a5520');body.addColorStop(.32,'#ffe6ad');body.addColorStop(.68,'#e7b45a');body.addColorStop(1,'#8d5e28');
 ctx.fillStyle=body;ctx.strokeStyle='#5c3e16';ctx.lineWidth=Math.max(1,arm*.04);ctx.lineJoin='round';
 ctx.beginPath();ctx.moveTo(-half*1.05,arm*.05);ctx.quadraticCurveTo(-half*.42,arm*.58,-half*.15,arm*.95);ctx.quadraticCurveTo(0,arm+half*.38,half*.15,arm*.95);ctx.quadraticCurveTo(half*.42,arm*.58,half*1.05,arm*.05);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.globalAlpha=.5;ctx.strokeStyle='#fff6d8';ctx.lineWidth=Math.max(.8,arm*.025);
 ctx.beginPath();ctx.moveTo(0,arm*.16);ctx.lineTo(0,arm*.78);ctx.stroke();
 ctx.restore();
 ctx.save();ctx.translate(cx,pivotY);
 const cap=Math.max(5,arm*.2);
 const brass=ctx.createRadialGradient(-cap*.3,-cap*.35,cap*.1,0,0,cap);
 brass.addColorStop(0,'#fff4d2');brass.addColorStop(.45,'#e2b15c');brass.addColorStop(1,'#7a5424');
 ctx.fillStyle=brass;ctx.beginPath();ctx.arc(0,0,cap,0,TAU);ctx.fill();
 ctx.strokeStyle='#5a3d16';ctx.lineWidth=Math.max(.8,cap*.12);ctx.stroke();
 ctx.fillStyle='#4a3214';ctx.beginPath();ctx.arc(0,0,cap*.28,0,TAU);ctx.fill();
 ctx.restore();
}

// Top half of the real wheel, drawn large enough to fill the phone. The angle
// comes from the same deterministic wheel-layout functions used by the 3D
// stage, so the name crossing the top pointer matches the big screen.
export function CrowdArc({wheelRoom,clock,phase,reduced,theme,winnerName,onName}:Props){
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const live=useRef({wheelRoom,clock,phase,reduced,theme,winnerName,onName});
 live.current={wheelRoom,clock,phase,reduced,theme,winnerName,onName};

 useEffect(()=>{
  const canvas=canvasRef.current;if(!canvas)return;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  let width=340,height=184,dpr=1,raf=0;
  let lastIndex=-2,lastLabel='',lastEmit=0;
  const resize=()=>{
   const rect=canvas.getBoundingClientRect();
   width=Math.max(240,Math.round(rect.width||340));
   height=Math.max(130,Math.round(rect.height||width*.54));
   dpr=Math.min(window.devicePixelRatio||1,2);
   canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  };
  resize();
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;
  observer?.observe(canvas);window.addEventListener('resize',resize);

  const draw=()=>{
   const liveNow=live.current;
   const {wheelRoom:room,clock:clockRef,phase:currentPhase,reduced:calm,theme:themeName,winnerName:winner,onName:emit}=liveNow;
   const colors=themes[themeName];
   const people=room.participants,n=people.length,d=room.draw;
   const nowMs=Date.now(),now=nowMs+clockRef.current,perf=performance.now();
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
   const sidePad=Math.max(8,width*0.012);
   const cx=width/2,cy=height-Math.max(3,height*0.015);
   const pointerRoom=Math.max(36,Math.min(68,height*0.12));
   const R=Math.min(width/2-sidePad,cy-pointerRoom),rIn=R*.56,rLabel=(R+rIn)/2;

   let angle=0,speed=0;
   const moving=!!d&&(currentPhase==='spinning'||currentPhase==='revealing');
   if(d&&(currentPhase==='spinning'||currentPhase==='revealing'||currentPhase==='winner')){
    if(calm){angle=0;}
    else if(currentPhase==='winner'){angle=angleAt(d,n,d.finish_at+1);}
    else{angle=angleAt(d,n,now);const a2=angleAt(d,n,now+8),a1=angleAt(d,n,now-8);speed=Math.abs((a2-a1)/16)/(TAU/1000);}
   }else if(!calm&&currentPhase==='waiting'){angle=-.045*Math.sin(perf/4200);}

   // Clip drawing to the top half; the CSS mask softly fades both ends.
   ctx.save();ctx.beginPath();ctx.rect(0,0,width,cy+2);ctx.clip();

   if(n>0){
    const step=TAU/n,half=step/2;
    for(let i=0;i<n;i++){
     const center=-Math.PI/2+i*step-angle;
     const c=mod(center+Math.PI,TAU)-Math.PI;
     if(c+half<=-Math.PI||c-half>=0)continue;
     const a1=Math.max(-Math.PI,c-half),a2=Math.min(0,c+half);
     const winnerSector=currentPhase==='winner'&&i===sectorAt(angle,n);
     ctx.save();
     ctx.beginPath();ctx.arc(cx,cy,R,a1,a2);ctx.arc(cx,cy,rIn,a2,a1,true);ctx.closePath();
     let alpha=currentPhase==='waiting'?.42:currentPhase==='countdown'?.55:.72;
     if(calm)alpha*=.8;
     if(currentPhase==='winner')alpha=winnerSector?.97:.2;
     if(currentPhase==='revealing')alpha=.64;
     ctx.fillStyle=colors.colors[i%colors.colors.length];ctx.globalAlpha=alpha;ctx.fill();
     ctx.globalAlpha=Math.min(.9,alpha+.12);ctx.strokeStyle='#120a1ccc';ctx.lineWidth=Math.max(1.25,R*0.005);ctx.stroke();
     ctx.restore();
    }
   }else{
    ctx.save();ctx.beginPath();ctx.arc(cx,cy,R,Math.PI,TAU);ctx.arc(cx,cy,rIn,TAU,Math.PI,true);ctx.closePath();
    ctx.fillStyle=colors.stage;ctx.globalAlpha=.55;ctx.fill();ctx.restore();
   }

   // Inner shadow to keep the name inside the hollow readable.
   const hollow=ctx.createRadialGradient(cx,cy,rIn*.08,cx,cy,rIn);
   hollow.addColorStop(0,colors.background+'ee');hollow.addColorStop(.7,colors.background+'99');hollow.addColorStop(1,colors.background+'00');
   ctx.save();ctx.globalAlpha=.82;ctx.fillStyle=hollow;ctx.beginPath();ctx.arc(cx,cy,rIn,Math.PI,TAU);ctx.lineTo(cx+rIn,cy);ctx.lineTo(cx-rIn,cy);ctx.closePath();ctx.fill();ctx.restore();

   ctx.restore(); // end clip

   ctx.save();ctx.beginPath();ctx.rect(0,0,width,cy+2);ctx.clip();
   const gold=colors.metal;
   const rimW=Math.max(2.8,R*(currentPhase==='winner'?0.02:0.013));
   const glow=calm?0:currentPhase==='winner'?R*.055:(currentPhase==='countdown'||moving?R*.032:R*.014);
   rimArc(ctx,cx,cy,R,currentPhase==='winner'?1:.88,gold,rimW,glow);
   rimArc(ctx,cx,cy,R*.972,.72,colors.bulbs[0],Math.max(1.25,R*0.0045));
   rimArc(ctx,cx,cy,rIn,.48,colors.bulbs[0],Math.max(1.15,R*0.004));

   // Fair marquee: a chase while it spins, a running sparkle on the winner, a slow breath at rest.
   const bulbR=Math.max(3.4,R*(currentPhase==='winner'?0.022:0.018));
   const bulbs=Math.max(16,Math.min(34,Math.round(Math.PI*R/42)));
   const orbit=R-bulbR*.15;
   for(let b=0;b<bulbs;b++){
    const a=-Math.PI+(b+.5)*Math.PI/bulbs;
    let w=.72;
    if(!calm){
     if(currentPhase==='countdown')w=Math.floor(perf/160)%2===b%2?1:.28;
     else if(moving){const wave=.5+.5*Math.sin(b*TAU/bulbs*5-perf*.02);w=.34+.66*wave*wave*wave;}
     else if(currentPhase==='winner'){const chase=.5+.5*Math.sin(b*.85-perf*.011);w=.42+.58*chase*chase;}
     else{const wave=.5+.5*Math.sin(b*TAU/bulbs*3-perf*.0024);w=.32+.68*wave*wave;}
    }
    const bx=cx+Math.cos(a)*orbit,by=cy+Math.sin(a)*orbit;
    fairBulb(ctx,bx,by,bulbR,colors.bulbs[b%colors.bulbs.length],w,calm);
   }

   // Brass pegs on the sector edges, drawn over the lamps so each tooth stays visible.
   if(n>=2&&n<=64){
    const step=TAU/n,pegR=Math.max(2.8,R*0.015);
    for(let i=0;i<n;i++){
     const peg=-Math.PI/2+(i+.5)*step-angle;
     const c=mod(peg+Math.PI,TAU)-Math.PI;
     if(c<=-Math.PI*.98||c>=-.02)continue;
     const px=cx+Math.cos(c)*(R-pegR*1.15),py=cy+Math.sin(c)*(R-pegR*1.15);
     ctx.save();ctx.translate(px,py);ctx.rotate(c+Math.PI/2);
     ctx.fillStyle='#3d2a14';ctx.fillRect(-pegR*.38,0,pegR*.76,pegR*1.35);
     const head=ctx.createRadialGradient(-pegR*.22,-pegR*.28,pegR*.08,0,0,pegR);
     head.addColorStop(0,'#fff6d4');head.addColorStop(.42,'#f0c36a');head.addColorStop(1,'#6d4a1e');
     ctx.fillStyle=head;ctx.beginPath();ctx.arc(0,0,pegR,0,TAU);ctx.fill();
     ctx.strokeStyle='#4a3014';ctx.lineWidth=Math.max(.6,pegR*.12);ctx.stroke();
     ctx.restore();
    }
   }

   // Speed trail near the top, fades out as the wheel brakes.
   if(moving&&!calm&&speed>.3){
    const trail=Math.min(Math.PI*.92,.12+speed*.5);
    ctx.save();ctx.globalAlpha=Math.min(.7,speed*.38);ctx.strokeStyle=colors.bulbs[0];ctx.lineWidth=Math.max(4,R*0.014);ctx.lineCap='round';ctx.shadowColor=colors.bulbs[0];ctx.shadowBlur=Math.max(10,R*0.03);
    ctx.beginPath();ctx.arc(cx,cy,orbit,-Math.PI/2-trail/2,-Math.PI/2+trail/2);ctx.stroke();ctx.restore();
   }

   // Traveling names on the arc (hidden when there are too many sectors to read).
   if(n>0&&n<=48&&currentPhase!=='countdown'){
    const step=TAU/n,half=step/2;
    const fontPx=Math.max(13,R*(n<=8?.052:n<=20?.04:.032));
    for(let i=0;i<n;i++){
     const center=-Math.PI/2+i*step-angle;
     const c=mod(center+Math.PI,TAU)-Math.PI;
     if(c<=-Math.PI*.96||c>=-.04)continue;
     const closeness=Math.max(0,Math.cos(c+Math.PI/2));
     if(closeness<.06)continue;
     const winnerSector=currentPhase==='winner'&&i===sectorAt(angle,n);
     const raw=people[i]?.alias?.trim()||people[i]?.name||'';
     if(!raw)continue;
     ctx.save();
     ctx.translate(cx+Math.cos(c)*rLabel,cy+Math.sin(c)*rLabel);
     ctx.rotate(c+Math.PI/2);
     ctx.font='700 '+fontPx+'px Manrope, system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
     const maxWidth=Math.max(30,2*rLabel*Math.sin(Math.min(half,Math.PI/2))*.84);
     const text=fitLabel(ctx,raw,maxWidth);
     ctx.globalAlpha=currentPhase==='winner'?(winnerSector?1:.32):(.28+.68*closeness)*(calm?.8:1);
     ctx.lineJoin='round';ctx.lineWidth=Math.max(3,fontPx*.22);ctx.strokeStyle='#100a1dbb';ctx.strokeText(text,0,0);
     ctx.fillStyle=winnerSector?'#fff7e2':'#fff5e6';ctx.fillText(text,0,0);
     ctx.restore();
    }
   }

   // Flapper pivoted above the rim. Canvas Y grows downward, so the sign matches the 2D stage.
   const rimTop=cy-R;
   const roomAbove=Math.max(28,rimTop-2);
   const arm=Math.min(Math.max(26,R*0.16),roomAbove*.84);
   const pivotY=Math.max(arm*.22,rimTop-arm-Math.max(1.5,R*0.004));
   const flex=calm||!d||n<2?0:-pointerAt(d,n,now);
   fairFlapper(ctx,cx,pivotY,arm,flex);
   ctx.restore();

   // Emit the name currently under the pointer, throttled while spinning fast.
   if(n>0){
    const index=sectorAt(angle,n);
    const label=currentPhase==='winner'?(winner||people[index]?.name||''):(people[index]?.name??'');
    const interval=currentPhase==='spinning'?68:currentPhase==='revealing'?110:220;
    const shouldEmit=label&&(index!==lastIndex||label!==lastLabel)&&(perf-lastEmit>=interval||currentPhase==='winner');
    if(shouldEmit){
     lastIndex=index;lastLabel=label;lastEmit=perf;
     emit(label,index,calm?0:speed);
    }
   }

   raf=requestAnimationFrame(draw);
  };
  raf=requestAnimationFrame(draw);
  return()=>{cancelAnimationFrame(raf);observer?.disconnect();window.removeEventListener('resize',resize);};
 },[theme]);

 return <canvas ref={canvasRef} className="crowd-arc" aria-hidden="true"/>;
}
