import React from 'react';
import type {ThemeName} from './themes';

type Vars=React.CSSProperties&Record<`--${string}`,string|number>;

const SNOW=Array.from({length:14},(_,i)=>({
  left:(i*37+9)%100, delay:-((i%7)*.8), fall:170+(i%5)*28, size:2+(i%4)*1.4, drift:(i%2?1:-1)*(10+i%4*5), duration:4.8+(i%5)*.8
}));
const BATS=[
  {left:8,top:18,delay:0,duration:6.4,dx:52,scale:.65},
  {left:76,top:10,delay:-2.1,duration:7.2,dx:-60,scale:.85},
  {left:60,top:58,delay:-4,duration:8,dx:44,scale:.5},
  {left:16,top:66,delay:-5.3,duration:6.8,dx:38,scale:.55}
];
const BALLOONS=[
  {left:8,bottom:4,delay:0,duration:7.4,rise:230,dx:22,color:'#ff7ebc',size:24},
  {left:82,bottom:8,delay:-2.6,duration:8.2,rise:260,dx:-18,color:'#ffd84a',size:20},
  {left:20,bottom:22,delay:-4.8,duration:7.8,rise:210,dx:-24,color:'#4ae3ff',size:17},
  {left:69,bottom:20,delay:-6.1,duration:8.6,rise:250,dx:28,color:'#a77bff',size:22}
];
const SPARKS=[
  {left:9,top:24,delay:0,size:14},{left:86,top:18,delay:-1.2,size:10},{left:74,top:70,delay:-2.2,size:12},
  {left:16,top:72,delay:-3,size:9},{left:92,top:54,delay:-1.8,size:8},{left:38,top:12,delay:-2.8,size:8}
];

function Bat(){return <svg viewBox="0 0 48 24" aria-hidden="true"><path d="M24 8c1.8-4.5 5.6-5.5 8.4-3.2 1.4-2.8 5.8-3.8 10.6-1.8-2.4 2-2.8 5-1.6 8.6-4.6-2.2-9-.2-11.4 4.2-2-1.8-3.8-2.6-6-2.6s-4 .8-6 2.6c-2.4-4.4-6.8-6.4-11.4-4.2 1.2-3.6.8-6.6-1.6-8.6C9.8 1.1 14.2 2 15.6 4.8 18.4 2.5 22.2 3.5 24 8Z"/></svg>;}

export function WinnerScene({theme}:{theme:ThemeName}){
  if(theme==='christmas'){
    return <div className="winner-scene scene-christmas" aria-hidden="true">{SNOW.map((flake,index)=><i key={index} style={{left:`${flake.left}%`,animationDelay:`${flake.delay}s`,animationDuration:`${flake.duration}s`,width:`${flake.size}px`,height:`${flake.size}px`,'--fall':`${flake.fall}px`,'--dx':`${flake.drift}px`} as Vars}/>)}</div>;
  }
  if(theme==='halloween'){
    return <div className="winner-scene scene-halloween" aria-hidden="true">{BATS.map((bat,index)=><span key={index} style={{left:`${bat.left}%`,top:`${bat.top}%`,animationDelay:`${bat.delay}s`,animationDuration:`${bat.duration}s`,transform:`scale(${bat.scale})`,'--dx':`${bat.dx}px`} as Vars}><Bat/></span>)}</div>;
  }
  if(theme==='birthday'){
    return <div className="winner-scene scene-birthday" aria-hidden="true">{BALLOONS.map((balloon,index)=><i key={index} style={{left:`${balloon.left}%`,bottom:`${balloon.bottom}%`,background:balloon.color,width:`${balloon.size}px`,height:`${Math.round(balloon.size*1.24)}px`,animationDelay:`${balloon.delay}s`,animationDuration:`${balloon.duration}s`,'--rise':`${balloon.rise}px`,'--dx':`${balloon.dx}px`} as Vars}/>)}</div>;
  }
  return <div className="winner-scene scene-classic" aria-hidden="true">{SPARKS.map((spark,index)=><i key={index} style={{left:`${spark.left}%`,top:`${spark.top}%`,fontSize:`${spark.size}px`,animationDelay:`${spark.delay}s`} as Vars}/>)}</div>;
}
