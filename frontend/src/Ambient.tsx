import React,{useEffect,useRef} from 'react';
import {pathBat,pathStar,strokeSnowflake} from './shapes';
import {themes,type ThemeName} from './themes';

type Particle={x:number,y:number,size:number,speed:number,phase:number,color:string,kind:number};

const rand=(i:number,m:number)=>{const x=Math.sin(i*127.1+m*311.7)*43758.5453;return x-Math.floor(x)};

function particles(theme:ThemeName):Particle[]{
 const count={christmas:80,halloween:34,birthday:46,classic:42}[theme];
 const palette=theme==='halloween'?['#9dff5a','#ffb347','#c9a2ff']:themes[theme].confetti;
 return Array.from({length:count},(_,i)=>({x:rand(i,1),y:rand(i,2),size:rand(i,3),speed:rand(i,4),phase:rand(i,5)*6.28,color:palette[i%palette.length],kind:rand(i,6)}));
}

function frame(c:CanvasRenderingContext2D,theme:ThemeName,list:Particle[],w:number,h:number,t:number){
 c.clearRect(0,0,w,h);
 const wrap=(v:number,max:number,margin:number)=>((v%(max+margin*2))+(max+margin*2))%(max+margin*2)-margin;
 if(theme==='christmas'){
  for(const p of list){
   const r=2+p.size*4,y=wrap(p.y*h+t*(18+p.speed*40),h,20),x=p.x*w+Math.sin(t*.6+p.phase)*24;
   c.globalAlpha=.35+p.size*.5;
   if(p.kind>.78){c.save();c.translate(x,y);c.rotate(t*.3+p.phase);c.strokeStyle='#ffffff';c.lineWidth=1.2;strokeSnowflake(c,r*1.8);c.restore()}
   else{c.fillStyle='#ffffff';c.beginPath();c.arc(x,y,r*.6,0,6.283);c.fill()}
  }
 }else if(theme==='halloween'){
  for(let i=0;i<3;i++){
   const x=wrap(w*(i*.4)+t*(14+i*6),w,w*.3),y=h*(.82+i*.05);
   const g=c.createRadialGradient(x,y,0,x,y,w*.3);
   g.addColorStop(0,'rgba(140,92,255,.16)');g.addColorStop(1,'rgba(140,92,255,0)');
   c.globalAlpha=1;c.fillStyle=g;c.fillRect(x-w*.3,y-w*.3,w*.6,w*.6);
  }
  list.forEach((p,i)=>{
   if(i<6){
    const dir=i%2?1:-1,x=wrap(p.x*w+dir*t*(40+p.speed*50),w,60),y=h*(.08+p.y*.45)+Math.sin(t*1.5+p.phase)*26;
    c.save();c.translate(x,y);c.scale(dir,1);c.globalAlpha=.75;c.fillStyle='#120a18';pathBat(c,12+p.size*14,.5+.5*Math.sin(t*14+p.phase));c.fill();c.restore();
   }else{
    const x=p.x*w+Math.sin(t*.4+p.phase)*40,y=p.y*h+Math.cos(t*.5+p.phase)*30,glow=.5+.5*Math.sin(t*2.2+p.phase*3);
    const g=c.createRadialGradient(x,y,0,x,y,9);
    g.addColorStop(0,p.color);g.addColorStop(1,'rgba(0,0,0,0)');
    c.globalAlpha=glow*.85;c.fillStyle=g;c.fillRect(x-9,y-9,18,18);
   }
  });
 }else if(theme==='birthday'){
  list.forEach((p,i)=>{
   if(i<10){
    const r=14+p.size*12,y=wrap(p.y*h-t*(22+p.speed*20),h,r*4),x=p.x*w+Math.sin(t*.7+p.phase)*18;
    c.globalAlpha=.42;c.fillStyle=p.color;
    c.beginPath();c.ellipse(x,y,r*.8,r,0,0,6.283);c.fill();
    c.globalAlpha=.3;c.fillStyle='#ffffff';c.beginPath();c.ellipse(x-r*.3,y-r*.35,r*.14,r*.24,-.4,0,6.283);c.fill();
    c.globalAlpha=.3;c.strokeStyle='#ffffff';c.lineWidth=1;c.beginPath();c.moveTo(x,y+r);c.quadraticCurveTo(x+6,y+r*2,x-2,y+r*3);c.stroke();
   }else{
    const y=wrap(p.y*h+t*(16+p.speed*24),h,10),x=p.x*w+Math.sin(t+p.phase)*14;
    c.save();c.translate(x,y);c.rotate(t*(1+p.speed)+p.phase);c.scale(1,Math.abs(Math.cos(t*2+p.phase))+.1);
    c.globalAlpha=.5;c.fillStyle=p.color;
    if(p.kind>.7){pathStar(c,4+p.size*3);c.fill()}else c.fillRect(-3,-5,6,10);
    c.restore();
   }
  });
 }else{
  list.forEach((p,i)=>{
   const x=p.x*w,y=p.y*h;
   if(i<12){
    const r=30+p.size*60,yy=y+Math.sin(t*.3+p.phase)*30;
    const g=c.createRadialGradient(x,yy,0,x,yy,r);
    g.addColorStop(0,p.color+'2a');g.addColorStop(1,p.color+'00');
    c.globalAlpha=1;c.fillStyle=g;c.fillRect(x-r,yy-r,r*2,r*2);
   }else{
    const tw=Math.max(0,Math.sin(t*(1+p.speed*2)+p.phase)),s=2+p.size*5;
    c.globalAlpha=tw*.9;c.strokeStyle='#ffe7a8';c.lineWidth=1.2;
    c.beginPath();c.moveTo(x-s*tw*1.6,y);c.lineTo(x+s*tw*1.6,y);c.moveTo(x,y-s*tw*1.6);c.lineTo(x,y+s*tw*1.6);c.stroke();
    c.fillStyle='#fff6d8';c.beginPath();c.arc(x,y,1.3,0,6.283);c.fill();
   }
  });
 }
 c.globalAlpha=1;
}

export function AmbientBackdrop({theme}:{theme:ThemeName}){
 const ref=useRef<HTMLCanvasElement>(null!);
 useEffect(()=>{
  const canvas=ref.current,c=canvas.getContext('2d');
  if(!c)return;
  const list=particles(theme),media=matchMedia('(prefers-reduced-motion: reduce)');
  let id=0,w=0,h=0;
  const resize=()=>{const dpr=Math.min(devicePixelRatio||1,1.5);w=innerWidth;h=innerHeight;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);c.setTransform(dpr,0,0,dpr,0,0);if(media.matches)frame(c,theme,list,w,h,0)};
  const loop=(ms:number)=>{frame(c,theme,list,w,h,ms/1000);id=requestAnimationFrame(loop)};
  const start=()=>{cancelAnimationFrame(id);if(media.matches)frame(c,theme,list,w,h,0);else id=requestAnimationFrame(loop)};
  resize();start();
  addEventListener('resize',resize);
  media.addEventListener('change',start);
  return ()=>{cancelAnimationFrame(id);removeEventListener('resize',resize);media.removeEventListener('change',start)};
 },[theme]);
 return <canvas ref={ref} className="ambient" aria-hidden="true"/>;
}

const WAVES=12;
const wire='M0,3 '+Array.from({length:WAVES},(_,i)=>{const a=i*100/WAVES,b=a+100/WAVES;return `Q${a+50/WAVES},15 ${b},3`}).join(' ');

export function ThemeGarland({theme}:{theme:ThemeName}){
 const per=theme==='birthday'?3:2;
 const count=WAVES*per;
 return <div className={'garland garland-'+theme} aria-hidden="true">
  <svg viewBox="0 0 100 18" preserveAspectRatio="none"><path d={wire} fill="none" vectorEffect="non-scaling-stroke"/></svg>
  {Array.from({length:count},(_,i)=>{
   const left=(i+.5)*100/count,u=((left/(100/WAVES))%1),sag=4*u*(1-u);
   return <span key={i} className={theme==='birthday'&&i%3!==1?'flag':'bulb'} style={{left:left+'%',top:(3+6*sag)/18*100+'%','--i':i,'--c':themes[theme].bulbs[i%themes[theme].bulbs.length]} as React.CSSProperties}/>;
  })}
 </div>;
}
