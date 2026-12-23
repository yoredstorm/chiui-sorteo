import React,{useEffect,useRef} from 'react';
import {waveLevel} from './show-ritual.mjs';
import type {CrowdState} from './types';

export function HushOverlay({hush,freeze,reduced}:{hush:boolean,freeze:boolean,reduced:boolean}){
 if(!hush)return null;
 return <div className={'hush-ritual'+(freeze?' is-freeze':'')+(reduced?' is-reduced':'')} aria-hidden="true">
  <i className="hush-heart"/>
  <span>{freeze?'…':'Silencio'}</span>
 </div>;
}

export function NearMiss({names}:{names:string[]}){
 if(!names.length)return null;
 return <p className="near-miss" role="status">Casi se queda en {names.join(' · ')}</p>;
}

export function CrowdMosaic({crowd,clock,celebrate=false,reduced=false,compact=false}:{crowd?:CrowdState,clock:React.RefObject<number>,celebrate?:boolean,reduced?:boolean,compact?:boolean}){
 const tiles=crowd?.tiles??[];
 const you=crowd?.you??null;
 const total=crowd?.total??tiles.length;
 const canvas=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(reduced||!tiles.length)return;
  let frame=0;
  const draw=()=>{
   const root=canvas.current;
   if(root){
    const time=Date.now()+clock.current;
    const nodes=root.querySelectorAll<HTMLElement>('[data-tile]');
    nodes.forEach((node,index)=>{
     const wave=celebrate?1:waveLevel(index,nodes.length,time);
     node.style.setProperty('--wave',wave.toFixed(3));
    });
   }
   frame=requestAnimationFrame(draw);
  };
  frame=requestAnimationFrame(draw);
  return()=>cancelAnimationFrame(frame);
 },[tiles.length,clock,celebrate,reduced]);
 if(!tiles.length)return null;
 return <div className={'crowd-mosaic'+(compact?' is-compact':'')+(celebrate?' is-celebrate':'')} role="img" aria-label={`Mosaico de la sala, ${total} ${total===1?'luz':'luces'}`}>
  <div className="crowd-mosaic-head">
   <span>La sala</span>
   <b>{total}</b>
   {you&&<small>Tú eres esta luz</small>}
  </div>
  <div className="crowd-mosaic-grid" ref={canvas}>
   {tiles.map(tile=><i key={tile.k} data-tile="" className={tile.k===you?'is-you':''} style={{'--hue':String(tile.hue),'--wave':reduced?(celebrate?'1':'.45'):'.2'} as React.CSSProperties}/>)}
  </div>
 </div>;
}
