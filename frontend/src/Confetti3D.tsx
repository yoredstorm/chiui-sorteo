import React,{useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {glowTexture} from './glow';
import {themeShape} from './shapes';
import {themes,type ThemeName} from './themes';
import type {Intensity} from './types';

type Draw={finish_at:number};
type Props={draw:Draw|null,clock:React.RefObject<number>,reduced:boolean,quality:'low'|'high',theme:ThemeName,intensity?:Intensity};

const LIFE=6.5,GRAVITY=6;
const random=(seed:number)=>{const x=Math.sin(seed*127.1+311.7)*43758.5453;return x-Math.floor(x)};

type Piece={x:number,y:number,z:number,vx:number,vy:number,vz:number,k:number,delay:number,sway:number,swayRate:number,phase:number,axis:THREE.Vector3,spin:number};

function pieces(count:number,offset:number):Piece[]{
 return Array.from({length:count},(_,n)=>{
  const i=n+offset,r=(m:number)=>random(i*13+m);
  const source=r(1)<.3?0:r(1)<.65?1:2;
  const k=2.4+r(2)*1.6;
  let x=0,y=0,z=1.2,vx=0,vy=0,vz=0;
  if(source===0){
   const a=r(3)*Math.PI*2,s=4+r(4)*5;
   vx=Math.cos(a)*s;vy=Math.sin(a)*s+2.5;vz=1+r(5)*3;
  }else{
   const side=source===1?-1:1,lean=(.2+r(3)*.5)*-side,s=11+r(4)*7;
   x=3.6*side;y=-2.7;z=.6+r(5)*.8;
   vx=Math.sin(lean)*s;vy=Math.cos(lean)*s;vz=(r(6)-.3)*2;
  }
  const axis=new THREE.Vector3(r(7)-.5,r(8)-.5,r(9)-.5).normalize();
  return {x,y,z,vx,vy,vz,k,delay:source===0?0:(r(10)<.5?0:.55)+r(11)*.12,sway:.12+r(12)*.3,swayRate:2+r(13)*2.5,phase:r(14)*6.28,axis,spin:6+r(15)*10};
 });
}

function ConfettiMesh({list,palette,draw,clock,geometry}:{list:Piece[],palette:readonly string[],draw:Draw,clock:React.RefObject<number>,geometry:React.ReactNode}){
 const mesh=useRef<THREE.InstancedMesh>(null!);
 const dummy=useMemo(()=>new THREE.Object3D(),[]);
 const spin=useMemo(()=>new THREE.Quaternion(),[]);
 useLayoutEffect(()=>{
  const c=new THREE.Color();
  list.forEach((_,i)=>mesh.current.setColorAt(i,c.set(palette[(i*7)%palette.length])));
  if(mesh.current.instanceColor)mesh.current.instanceColor.needsUpdate=true;
 },[list,palette]);
 useFrame(()=>{
  const age=(Date.now()+clock.current-draw.finish_at)/1000;
  const visible=age>=0&&age<LIFE;
  mesh.current.visible=visible;
  if(!visible)return;
  for(let i=0;i<list.length;i++){
   const p=list[i],t=Math.max(0,age-p.delay);
   const decay=(1-Math.exp(-p.k*t))/p.k,terminal=GRAVITY/p.k;
   const flutter=Math.min(1,t*1.2);
   dummy.position.set(
    p.x+p.vx*decay+Math.sin(t*p.swayRate+p.phase)*p.sway*flutter,
    p.y+(p.vy+terminal)*decay-terminal*t,
    p.z+p.vz*decay+Math.cos(t*p.swayRate*.8+p.phase)*p.sway*.5*flutter
   );
   spin.setFromAxisAngle(p.axis,p.phase+t*p.spin);
   dummy.quaternion.copy(spin);
   const scale=age<p.delay?.001:Math.min(1,t*14,(LIFE-age)/1.1);
   dummy.scale.setScalar(Math.max(.001,scale));
   dummy.updateMatrix();
   mesh.current.setMatrixAt(i,dummy.matrix);
  }
  mesh.current.instanceMatrix.needsUpdate=true;
 });
 return <instancedMesh ref={mesh} args={[undefined,undefined,list.length]} visible={false} frustumCulled={false}>
  {geometry}
  <meshStandardMaterial color="#ffffff" side={THREE.DoubleSide} roughness={.42} metalness={.28}/>
 </instancedMesh>;
}

function Flash({draw,clock,color}:{draw:Draw,clock:React.RefObject<number>,color:string}){
 const mesh=useRef<THREE.Mesh>(null!);
 const material=useRef<THREE.MeshBasicMaterial>(null!);
 useFrame(()=>{
  const age=(Date.now()+clock.current-draw.finish_at)/1000;
  const on=age>=0&&age<.7;
  mesh.current.visible=on;
  if(!on)return;
  mesh.current.scale.setScalar(1+age*10);
  material.current.opacity=Math.pow(1-age/.7,2)*.85;
 });
 return <mesh ref={mesh} position={[0,0,.9]} visible={false} renderOrder={4}>
  <planeGeometry args={[1,1]}/>
  <meshBasicMaterial ref={material} map={glowTexture()} color={color} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false}/>
 </mesh>;
}

export function Confetti3D({draw,clock,reduced,quality,theme,intensity='show'}:Props){
 const level=intensity==='gala'?1.6:intensity==='intimate'?.38:1;
 const total=Math.round((quality==='high'?280:100)*level);
 const strips=useMemo(()=>pieces(Math.round(total*.58),0),[total]);
 const dots=useMemo(()=>pieces(Math.round(total*.16),1000),[total]);
 const figures=useMemo(()=>pieces(Math.round(total*.26),2000),[total]);
 const figure=useMemo(()=>{const g=new THREE.ShapeGeometry(themeShape(theme));g.scale(.085,.085,.085);return g},[theme]);
 useEffect(()=>()=>figure.dispose(),[figure]);
 if(!draw||reduced)return null;
 const palette=themes[theme].confetti;
 const figurePalette=theme==='halloween'?['#2a1838','#ff8a1f','#9b4dff']:theme==='christmas'?['#ffd447','#ffffff','#e8323f']:theme==='birthday'?['#ff5fb0','#ffd84a','#a77bff']:['#ffd27a','#fff0c2','#ad7cff'];
 return <>
  <Flash draw={draw} clock={clock} color={themes[theme].bulbs[0]}/>
  <ConfettiMesh key={'s'+total} list={strips} palette={palette} draw={draw} clock={clock} geometry={<planeGeometry args={[.075,.14]}/>}/>
  <ConfettiMesh key={'d'+total} list={dots} palette={palette} draw={draw} clock={clock} geometry={<circleGeometry args={[.05,10]}/>}/>
  <ConfettiMesh key={'f'+total+theme} list={figures} palette={figurePalette} draw={draw} clock={clock} geometry={<primitive object={figure} attach="geometry"/>}/>
 </>;
}
