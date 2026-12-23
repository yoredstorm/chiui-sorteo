import React,{useEffect,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import type {Intensity} from './types';

type Props={draw:{finish_at:number}|null,clock:React.RefObject<number>,reduced:boolean,phase?:string,intensity?:Intensity};

// Cinematic camera: subtle pointer parallax, dolly by phase and a push-in
// toward the winning sector during the reveal beat. Purely visual.
export function CameraMotion({draw,clock,reduced,phase='waiting',intensity='show'}:Props){
 const {camera}=useThree();
 const pointer=useRef({x:0,y:0});
 const target=useRef({x:0,y:0,z:10.5});
 useEffect(()=>{
  if(reduced)return;
  const move=(event:PointerEvent)=>{
   pointer.current.x=(event.clientX/innerWidth-.5)*2;
   pointer.current.y=-(event.clientY/innerHeight-.5)*2;
  };
  window.addEventListener('pointermove',move,{passive:true});
  return()=>window.removeEventListener('pointermove',move);
 },[reduced]);
 useFrame((_,delta)=>{
  const level=intensity==='gala'?1.25:intensity==='intimate'?.65:1;
  const age=draw?(Date.now()+clock.current-draw.finish_at)/1000:-1;
  let x=0,y=0,z=10.5;
  if(phase==='reveal'||(phase==='winner'&&age<1.1)){
   z=10.5-(phase==='reveal'?.95:.55)*level;
   y=phase==='reveal'?.22:.08;
  }else if(phase==='spinning'||phase==='revealing'){
   z=10.5-.22*level;
   x=Math.sin((Date.now()+clock.current)/2800)*.08*level;
  }else if(phase==='bridge'||phase==='leaving'){
   z=10.5-.32*level;
  }else if(phase==='countdown'){
   z=10.5-.42*level;
   y=.06;
  }
  if(!reduced&&(phase==='waiting'||phase==='spinning'||phase==='winner'&&age>1.4)){
   x+=pointer.current.x*.16;
   y+=pointer.current.y*.1;
  }
  target.current={x,y,z};
  const k=reduced?1:1-Math.exp(-delta*3.6);
  camera.position.x+=(target.current.x-camera.position.x)*k;
  camera.position.y+=(target.current.y-camera.position.y)*k;
  camera.position.z+=(target.current.z-camera.position.z)*k;
  camera.lookAt(0,0,0);
 });
 return null;
}
