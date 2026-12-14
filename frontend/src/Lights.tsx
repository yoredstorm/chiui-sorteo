import React,{useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {glowTexture} from './glow';

type Pattern=(i:number,t:number)=>number;
type BulbProps={points:THREE.Vector3[],palette:readonly string[],size?:number,halo?:number,stretch?:number,cap?:string,pattern:Pattern,reduced:boolean,clock:React.RefObject<number>};

export function GlowBulbs({points,palette,size=.06,halo=.5,stretch=1,cap,pattern,reduced,clock}:BulbProps){
 const bulbs=useRef<THREE.InstancedMesh>(null!);
 const halos=useRef<THREE.InstancedMesh>(null!);
 const caps=useRef<THREE.InstancedMesh>(null);
 const colors=useMemo(()=>palette.map(c=>new THREE.Color(c)),[palette]);
 const tint=useMemo(()=>new THREE.Color(),[]);
 const patternRef=useRef(pattern);
 patternRef.current=pattern;
 const paint=(t:number)=>{
  for(let i=0;i<points.length;i++){
   const b=reduced?.85:Math.max(0,Math.min(1,patternRef.current(i,t)));
   const base=colors[i%colors.length];
   tint.copy(base).multiplyScalar(.2+.95*b);
   bulbs.current.setColorAt(i,tint);
   tint.copy(base).multiplyScalar(b*.9);
   halos.current.setColorAt(i,tint);
  }
  if(bulbs.current.instanceColor)bulbs.current.instanceColor.needsUpdate=true;
  if(halos.current.instanceColor)halos.current.instanceColor.needsUpdate=true;
 };
 useLayoutEffect(()=>{
  const dummy=new THREE.Object3D();
  points.forEach((p,i)=>{
   dummy.position.copy(p);
   dummy.scale.set(1,stretch,1);
   dummy.updateMatrix();
   bulbs.current.setMatrixAt(i,dummy.matrix);
   dummy.scale.set(1,1,1);
   dummy.position.z+=size*1.1;
   dummy.updateMatrix();
   halos.current.setMatrixAt(i,dummy.matrix);
   if(caps.current){
    dummy.position.set(p.x,p.y+size*stretch*.92,p.z);
    dummy.updateMatrix();
    caps.current.setMatrixAt(i,dummy.matrix);
   }
  });
  bulbs.current.instanceMatrix.needsUpdate=true;
  halos.current.instanceMatrix.needsUpdate=true;
  if(caps.current)caps.current.instanceMatrix.needsUpdate=true;
  paint(0);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[points,stretch,size,colors]);
 useFrame(()=>paint((Date.now()+clock.current)/1000));
 return <>
  <instancedMesh ref={bulbs} args={[undefined,undefined,points.length]} frustumCulled={false}>
   <sphereGeometry args={[size,14,10]}/>
   <meshBasicMaterial toneMapped={false}/>
  </instancedMesh>
  <instancedMesh ref={halos} args={[undefined,undefined,points.length]} frustumCulled={false} renderOrder={3}>
   <planeGeometry args={[halo,halo]}/>
   <meshBasicMaterial map={glowTexture()} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false}/>
  </instancedMesh>
  {cap&&<instancedMesh ref={caps} args={[undefined,undefined,points.length]} frustumCulled={false}>
   <cylinderGeometry args={[size*.55,size*.65,size*.7,10]}/>
   <meshStandardMaterial color={cap} roughness={.55} metalness={.2}/>
  </instancedMesh>}
 </>;
}

export function catenary(from:THREE.Vector3,to:THREE.Vector3,sag:number,count:number){
 const out:THREE.Vector3[]=[];
 for(let i=0;i<count;i++){
  const u=count===1?.5:i/(count-1);
  const p=from.clone().lerp(to,u);
  p.y-=sag*4*u*(1-u);
  out.push(p);
 }
 return out;
}

export function StringLights({palette,clock,reduced,from=[-4.3,3.75,-.4],to=[4.3,3.75,-.4],sag=.62,count=24,wire='#1f3a2c',size=.058,stretch=1.35,cap,halo=.62}:{palette:readonly string[],clock:React.RefObject<number>,reduced:boolean,from?:[number,number,number],to?:[number,number,number],sag?:number,count?:number,wire?:string,size?:number,stretch?:number,cap?:string,halo?:number}){
 const curve=useMemo(()=>catenary(new THREE.Vector3(...from),new THREE.Vector3(...to),sag,40),[from[0],from[1],to[0],to[1],sag]);
 const tube=useMemo(()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve),80,.013,5,false),[curve]);
 const points=useMemo(()=>catenary(new THREE.Vector3(...from),new THREE.Vector3(...to),sag,count).slice(1,-1).map(p=>p.add(new THREE.Vector3(0,-.07,0))),[from[0],from[1],to[0],to[1],sag,count]);
 useLayoutEffect(()=>()=>tube.dispose(),[tube]);
 const seeds=useMemo(()=>points.map((_,i)=>({speed:1.4+((i*.618)%1)*2.6,offset:i*2.1})),[points]);
 return <group>
  <mesh geometry={tube}><meshStandardMaterial color={wire} roughness={.7}/></mesh>
  <GlowBulbs key={points.length} points={points} palette={palette} size={size} halo={halo} stretch={stretch} cap={cap} clock={clock} reduced={reduced}
   pattern={(i,t)=>{const s=seeds[i];const w=.5+.5*Math.sin(t*s.speed+s.offset);return .35+.65*w*w}}/>
 </group>;
}

export function Sparkles({clock,reduced,colors,count=26,radius=3.6}:{clock:React.RefObject<number>,reduced:boolean,colors:readonly string[],count?:number,radius?:number}){
 const mesh=useRef<THREE.InstancedMesh>(null!);
 const dummy=useMemo(()=>new THREE.Object3D(),[]);
 const tints=useMemo(()=>colors.map(c=>new THREE.Color(c)),[colors]);
 const tmp=useMemo(()=>new THREE.Color(),[]);
 const seeds=useMemo(()=>Array.from({length:count},(_,i)=>{
  const a=i*2.39996,r=2.95+((i*.37)%1)*(radius-2.95);
  return {x:Math.cos(a)*r,y:Math.sin(a)*r*.98,speed:1.2+((i*.71)%1)*2.4,phase:i*1.7,size:.18+((i*.53)%1)*.26};
 }),[count,radius]);
 useFrame(()=>{
  const t=(Date.now()+clock.current)/1000;
  for(let i=0;i<seeds.length;i++){
   const s=seeds[i];
   const w=reduced?.6:Math.max(0,Math.sin(t*s.speed+s.phase));
   dummy.position.set(s.x,s.y,-.6);
   dummy.rotation.set(0,0,t*.4+i);
   dummy.scale.setScalar(s.size*(.3+w*w));
   dummy.updateMatrix();
   mesh.current.setMatrixAt(i,dummy.matrix);
   mesh.current.setColorAt(i,tmp.copy(tints[i%tints.length]).multiplyScalar(w*w));
  }
  mesh.current.instanceMatrix.needsUpdate=true;
  if(mesh.current.instanceColor)mesh.current.instanceColor.needsUpdate=true;
 });
 return <instancedMesh ref={mesh} args={[undefined,undefined,count]} frustumCulled={false}>
  <planeGeometry args={[1,1]}/>
  <meshBasicMaterial map={sparkTexture()} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false}/>
 </instancedMesh>;
}

let spark:THREE.CanvasTexture|null=null;
export function sparkTexture(){
 if(spark)return spark;
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=128;
 const g=canvas.getContext('2d')!;
 const core=g.createRadialGradient(64,64,0,64,64,22);
 core.addColorStop(0,'rgba(255,255,255,1)');
 core.addColorStop(1,'rgba(255,255,255,0)');
 g.fillStyle=core;
 g.fillRect(0,0,128,128);
 g.globalCompositeOperation='lighter';
 for(const [w,h] of [[128,6],[6,128]]){
  const ray=g.createRadialGradient(64,64,0,64,64,64);
  ray.addColorStop(0,'rgba(255,255,255,.95)');
  ray.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=ray;
  g.fillRect(64-w/2,64-h/2,w,h);
 }
 spark=new THREE.CanvasTexture(canvas);
 spark.colorSpace=THREE.SRGBColorSpace;
 return spark;
}
