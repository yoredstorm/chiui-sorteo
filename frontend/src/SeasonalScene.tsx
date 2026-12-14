import React,{useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {glowTexture} from './glow';
import {GlowBulbs,Sparkles,StringLights,catenary} from './Lights';
import {starShape} from './shapes';
import {themes,type ThemeName} from './themes';

type Props={theme:ThemeName,reduced:boolean,quality:'low'|'high',clock:React.RefObject<number>};
type Live={clock:React.RefObject<number>,reduced:boolean};
type Vec=[number,number,number];

const now=(clock:React.RefObject<number>)=>(Date.now()+clock.current)/1000;
const garlandY=(x:number,top=3.75,sag=.62)=>{const u=(x+4.3)/8.6;return top-sag*4*u*(1-u)};

function lathe(points:[number,number][],segments:number){
 const geo=new THREE.LatheGeometry(points.map(([x,y])=>new THREE.Vector2(x,y)),segments);
 geo.computeVertexNormals();
 return geo;
}

let stripes:THREE.CanvasTexture|null=null;
function stripeTexture(){
 if(stripes)return stripes;
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=64;
 const g=canvas.getContext('2d')!;
 g.fillStyle='#fff6f0';g.fillRect(0,0,64,64);
 g.fillStyle='#d42a3a';
 for(let i=-64;i<128;i+=32){g.beginPath();g.moveTo(i,0);g.lineTo(i+16,0);g.lineTo(i+16+64,64);g.lineTo(i+64,64);g.closePath();g.fill()}
 stripes=new THREE.CanvasTexture(canvas);
 stripes.colorSpace=THREE.SRGBColorSpace;
 stripes.wrapS=stripes.wrapT=THREE.RepeatWrapping;
 return stripes;
}

function Halo({p,size,color,clock,reduced,flicker=0,phase=0,opacity=1}:Live&{p:Vec,size:number|[number,number],color:string,flicker?:number,phase?:number,opacity?:number}){
 const material=useRef<THREE.MeshBasicMaterial>(null!);
 useFrame(()=>{
  if(!flicker||reduced)return;
  const t=now(clock);
  material.current.opacity=opacity*(1-flicker+flicker*(.55+.25*Math.sin(t*13+phase)+.2*Math.sin(t*31+phase*2)));
 });
 const [w,h]=typeof size==='number'?[size,size]:size;
 return <mesh position={p} renderOrder={3}>
  <planeGeometry args={[w,h]}/>
  <meshBasicMaterial ref={material} map={glowTexture()} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false}/>
 </mesh>;
}

function Hanging({x,length,phase=0,clock,reduced,children,thread='#d9d0c4',top=3.75,sag=.62,z=-.4}:Live&{x:number,length:number,phase?:number,children:React.ReactNode,thread?:string,top?:number,sag?:number,z?:number}){
 const ref=useRef<THREE.Group>(null!);
 useFrame(()=>{if(!reduced)ref.current.rotation.z=Math.sin(now(clock)*1.5+phase)*.14});
 return <group ref={ref} position={[x,garlandY(x,top,sag)-.04,z]}>
  <mesh position={[0,-length/2,0]}><cylinderGeometry args={[.006,.006,length,4]}/><meshBasicMaterial color={thread}/></mesh>
  <group position={[0,-length,0]}>{children}</group>
 </group>;
}

function Gift({p,color,size=1,ribbon='#e8c56d',spin=0}:{p:Vec,color:string,size?:number,ribbon?:string,spin?:number}){
 return <group position={p} scale={size} rotation={[0,spin,0]}>
  <mesh position={[0,.22,0]} castShadow><boxGeometry args={[.52,.44,.46]}/><meshStandardMaterial color={color} roughness={.55}/></mesh>
  <mesh position={[0,.46,0]}><boxGeometry args={[.56,.08,.5]}/><meshStandardMaterial color={color} roughness={.5}/></mesh>
  <mesh position={[0,.24,.24]}><boxGeometry args={[.07,.48,.02]}/><meshStandardMaterial color={ribbon} metalness={.25} roughness={.4}/></mesh>
  <mesh position={[0,.5,0]}><boxGeometry args={[.07,.02,.5]}/><meshStandardMaterial color={ribbon} metalness={.25} roughness={.4}/></mesh>
  <mesh position={[0,.5,0]}><boxGeometry args={[.56,.02,.07]}/><meshStandardMaterial color={ribbon} metalness={.25} roughness={.4}/></mesh>
  {[-1,1].map(i=><mesh key={i} position={[i*.1,.58,0]} rotation={[0,0,i*.7]}><torusGeometry args={[.09,.02,8,16]}/><meshStandardMaterial color={ribbon} metalness={.3} roughness={.38}/></mesh>)}
 </group>;
}

/* ---------- Navidad ---------- */

function Tree({clock,reduced}:Live){
 const foliage=useMemo(()=>lathe([[.02,.28],[.58,.36],[.12,.56],[.48,.64],[.1,.86],[.36,.94],[.05,1.16],[.02,1.4]],24),[]);
 useEffect(()=>()=>foliage.dispose(),[foliage]);
 const spots=useMemo(()=>Array.from({length:16},(_,i)=>{
  const y=.4+(i%6)*.15,a=i*2.35+.6,r=.52-(y-.3)*.34;
  return new THREE.Vector3(Math.cos(a)*r*.9,y,Math.abs(Math.sin(a))*r+.04);
 }),[]);
 return <group position={[-3.32,-2.62,-1]}>
  <mesh position={[0,.16,0]}><cylinderGeometry args={[.07,.09,.32,10]}/><meshStandardMaterial color="#6d4a34" roughness={.86}/></mesh>
  <mesh geometry={foliage} castShadow><meshStandardMaterial color="#1f6b4d" roughness={.84}/></mesh>
  <GlowBulbs points={spots} palette={themes.christmas.bulbs} size={.045} halo={.32} clock={clock} reduced={reduced} pattern={(i,t)=>{const w=.5+.5*Math.sin(t*(2+i%3)+i*1.9);return .25+.75*w*w}}/>
  <mesh position={[0,1.46,0]}><extrudeGeometry args={[starShape(.13,.055),{depth:.03,bevelEnabled:false}]}/><meshBasicMaterial color="#ffe58a" toneMapped={false}/></mesh>
  <Halo p={[0,1.46,.12]} size={.9} color="#ffd36b" clock={clock} reduced={reduced} flicker={.35}/>
 </group>;
}

function Bauble({color}:{color:string}){
 return <group>
  <mesh position={[0,.02,0]}><cylinderGeometry args={[.025,.025,.04,8]}/><meshStandardMaterial color="#e8c56d" metalness={.8} roughness={.3}/></mesh>
  <mesh position={[0,-.1,0]}><sphereGeometry args={[.12,20,16]}/><meshPhysicalMaterial color={color} metalness={.55} roughness={.16} clearcoat={1} clearcoatRoughness={.08}/></mesh>
  <mesh position={[-.04,-.06,.1]}><sphereGeometry args={[.025,8,6]}/><meshBasicMaterial color="#ffffff" transparent opacity={.8}/></mesh>
 </group>;
}

function Snowman({p}:{p:Vec}){
 return <group position={p} rotation={[0,-.35,0]}>
  <mesh position={[0,.38,0]} castShadow><sphereGeometry args={[.42,28,20]}/><meshStandardMaterial color="#f6f8ff" roughness={.85}/></mesh>
  <mesh position={[0,.95,0]} castShadow><sphereGeometry args={[.3,26,18]}/><meshStandardMaterial color="#f6f8ff" roughness={.85}/></mesh>
  <mesh position={[0,1.38,0]} castShadow><sphereGeometry args={[.22,24,18]}/><meshStandardMaterial color="#f6f8ff" roughness={.85}/></mesh>
  {[-1,1].map(i=><mesh key={i} position={[i*.075,1.43,.19]}><sphereGeometry args={[.028,8,6]}/><meshStandardMaterial color="#1b1418"/></mesh>)}
  <mesh position={[0,1.37,.24]} rotation={[Math.PI/2,0,0]}><coneGeometry args={[.035,.2,10]}/><meshStandardMaterial color="#f07a1c" roughness={.5}/></mesh>
  {[-2,-1,0,1,2].map(i=><mesh key={i} position={[i*.045,1.28-Math.abs(i)*-.012,.2]}><sphereGeometry args={[.016,6,5]}/><meshStandardMaterial color="#1b1418"/></mesh>)}
  {[0,1,2].map(i=><mesh key={i} position={[0,.82+i*.12,.29-Math.abs(i-1)*.02]}><sphereGeometry args={[.03,8,6]}/><meshStandardMaterial color="#1b1418"/></mesh>)}
  <mesh position={[0,1.18,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.2,.055,10,24]}/><meshStandardMaterial color="#d42a3a" roughness={.8}/></mesh>
  <mesh position={[.13,1.02,.16]} rotation={[0,0,.2]}><boxGeometry args={[.09,.28,.04]}/><meshStandardMaterial color="#d42a3a" roughness={.8}/></mesh>
  <mesh position={[0,1.57,0]}><cylinderGeometry args={[.25,.25,.025,24]}/><meshStandardMaterial color="#1f1a24" roughness={.6}/></mesh>
  <mesh position={[0,1.72,0]}><cylinderGeometry args={[.15,.16,.3,24]}/><meshStandardMaterial color="#1f1a24" roughness={.6}/></mesh>
  <mesh position={[0,1.61,0]}><cylinderGeometry args={[.162,.162,.05,24]}/><meshStandardMaterial color="#2f8a55" roughness={.6}/></mesh>
  {[-1,1].map(i=><mesh key={i} position={[i*.38,1.02,0]} rotation={[0,0,i*-1]}><cylinderGeometry args={[.015,.02,.45,5]}/><meshStandardMaterial color="#5b3a26" roughness={.9}/></mesh>)}
 </group>;
}

function CandyCane({p,rotation=0}:{p:Vec,rotation?:number}){
 const geo=useMemo(()=>{
  const pts=[new THREE.Vector3(0,0,0),new THREE.Vector3(0,.5,0),new THREE.Vector3(0,.82,0)];
  for(let i=1;i<=8;i++){const a=Math.PI-i*Math.PI/8;pts.push(new THREE.Vector3(.16+Math.cos(a)*.16,.82+Math.sin(a)*.16,0))}
  pts.push(new THREE.Vector3(.32,.7,0));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),64,.045,12,false);
 },[]);
 useEffect(()=>()=>geo.dispose(),[geo]);
 const map=useMemo(()=>{const t=stripeTexture().clone();t.repeat.set(14,1);t.needsUpdate=true;return t},[]);
 useEffect(()=>()=>map.dispose(),[map]);
 return <mesh geometry={geo} position={p} rotation={[0,rotation,0]} castShadow><meshPhysicalMaterial map={map} roughness={.3} clearcoat={.8} clearcoatRoughness={.2}/></mesh>;
}

function SnowMounds(){
 return <>{([[-2.45,-2.86,.3,.75],[2.5,-2.86,.35,.7],[-3.9,-2.86,-.2,.8],[3.95,-2.86,-.3,.75]] as [number,number,number,number][]).map(([x,y,z,s],i)=>
  <mesh key={i} position={[x,y,z]} scale={[s,.17,.42]}><sphereGeometry args={[1,24,12]}/><meshStandardMaterial color="#f4f7ff" roughness={.9}/></mesh>)}</>;
}

function Snow({clock,reduced,quality}:Props){
 const count=quality==='high'?150:60;
 const ref=useRef<THREE.Points>(null!);
 const positions=useMemo(()=>new Float32Array(Array.from({length:count*3},(_,i)=>i%3===2?-.8:Math.sin(i*73.23)*3.6)),[count]);
 useFrame(()=>{
  if(reduced)return;
  const t=now(clock);
  const a=ref.current.geometry.attributes.position;
  for(let i=0;i<count;i++)a.setXYZ(i,Math.sin(i*73.23)*3.9+.12*Math.sin(t+i),((i*.71-t*.2)%8+8)%8-4,-.9+Math.sin(i)*.6);
  a.needsUpdate=true;
 });
 return <points ref={ref} frustumCulled={false}><bufferGeometry><bufferAttribute attach="attributes-position" args={[positions,3]}/></bufferGeometry><pointsMaterial map={glowTexture()} color="#ffffff" size={.12} opacity={.85} transparent depthWrite={false} sizeAttenuation/></points>;
}

function Christmas(props:Props){
 const {clock,reduced}=props;
 return <>
  <StringLights palette={themes.christmas.bulbs} clock={clock} reduced={reduced} wire="#143322" size={.062} stretch={1.6} cap="#16402a" count={22} halo={.7}/>
  {[[-3.3,.42,'#d42a3a'],[-2.2,.3,'#e8c56d'],[-1.35,.22,'#2f8a55'],[1.35,.24,'#3d7fd6'],[2.25,.34,'#d42a3a'],[3.25,.46,'#e8c56d']].map(([x,l,c],i)=>
   <Hanging key={i} x={x as number} length={l as number} phase={i*1.3} clock={clock} reduced={reduced}><Bauble color={c as string}/></Hanging>)}
  <Tree clock={clock} reduced={reduced}/>
  <Gift p={[-2.95,-2.78,.15]} color="#9c2b3c" size={.78}/>
  <Gift p={[-3.55,-2.78,-.2]} color="#1f6a48" size={.62} spin={.4}/>
  <Snowman p={[3.15,-2.82,-.35]}/>
  <CandyCane p={[3.78,-2.82,-.75]} rotation={-.5}/>
  <CandyCane p={[-2.4,-2.82,-.6]} rotation={.6}/>
  <Gift p={[2.45,-2.8,.42]} color="#315c80" size={.45} ribbon="#f4efe6" spin={-.3}/>
  <SnowMounds/>
  <Snow {...props}/>
  <Sparkles clock={clock} reduced={reduced} colors={['#ffe9a8','#ffffff']} count={22}/>
 </>;
}

/* ---------- Halloween ---------- */

function Pumpkin({p,size=1,clock,reduced,phase=0}:Live&{p:Vec,size?:number,phase?:number}){
 const geo=useMemo(()=>{
  const g=lathe([[.04,0],[.2,.05],[.34,.16],[.38,.32],[.3,.48],[.12,.58],[.04,.62]],32);
  const pos=g.attributes.position;
  const v=new THREE.Vector3();
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i);
   const ridge=1+.07*Math.cos(Math.atan2(v.x,v.z)*8);
   pos.setXYZ(i,v.x*ridge,v.y,v.z*ridge);
  }
  g.computeVertexNormals();
  return g;
 },[]);
 useEffect(()=>()=>geo.dispose(),[geo]);
 return <group position={p} scale={size}>
  <mesh geometry={geo} castShadow><meshStandardMaterial color="#e07a2c" roughness={.72}/></mesh>
  <mesh position={[0,.6,0]} rotation={[.1,0,.25]}><cylinderGeometry args={[.035,.05,.16,8]}/><meshStandardMaterial color="#5d6a38" roughness={.8}/></mesh>
  {[-1,1].map(i=><mesh key={i} position={[i*.11,.35,.345]} rotation={[0,i*.25,0]}><coneGeometry args={[.062,.11,3]}/><meshBasicMaterial color="#ffc247" toneMapped={false}/></mesh>)}
  <mesh position={[0,.2,.36]}><boxGeometry args={[.2,.05,.02]}/><meshBasicMaterial color="#ffc247" toneMapped={false}/></mesh>
  {[-1,0,1].map(i=><mesh key={i} position={[i*.06,.235,.362]} rotation={[0,0,Math.PI/4]}><boxGeometry args={[.035,.035,.02]}/><meshBasicMaterial color="#ffc247" toneMapped={false}/></mesh>)}
  <Halo p={[0,.29,.42]} size={.85} color="#ff8a1f" clock={clock} reduced={reduced} flicker={.6} phase={phase} opacity={.85}/>
 </group>;
}

function Mist({clock,reduced}:Live){
 const ref=useRef<THREE.Group>(null!);
 useFrame(()=>{
  if(reduced)return;
  const t=now(clock);
  const items=ref.current.children;
  for(let i=0;i<items.length;i++)items[i].position.x=-3+i*1.5+Math.sin(t*.25+i*1.3)*.5;
 });
 return <group ref={ref}>
  {[0,1,2,3,4].map(i=><mesh key={i} position={[-3+i*1.5,-2.55+(i%2)*.18,-.4+(i%3)*.4]}>
   <planeGeometry args={[3.2,1.1]}/>
   <meshBasicMaterial map={glowTexture()} color="#8c5cff" transparent opacity={.24} depthWrite={false}/>
  </mesh>)}
 </group>;
}

function Bat({p,clock,reduced,phase,orbit}:Live&{p:Vec,phase:number,orbit?:{rx:number,ry:number,speed:number}}){
 const root=useRef<THREE.Group>(null!),l=useRef<THREE.Group>(null!),r=useRef<THREE.Group>(null!);
 const geometry=useMemo(()=>{
  const s=new THREE.Shape();
  s.moveTo(0,0);s.quadraticCurveTo(.22,.22,.5,.1);s.lineTo(.4,-.08);s.quadraticCurveTo(.28,.02,.2,-.16);s.quadraticCurveTo(.1,-.02,0,-.1);s.closePath();
  return new THREE.ShapeGeometry(s);
 },[]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 useFrame(()=>{
  const t=now(clock);
  const flap=reduced?0:Math.sin(t*(orbit?11:7)+phase)*.65;
  l.current.rotation.y=flap;
  r.current.rotation.y=-flap;
  if(orbit&&!reduced){
   const a=t*orbit.speed+phase;
   root.current.position.set(Math.cos(a)*orbit.rx,Math.sin(a)*orbit.ry+.3,p[2]+Math.sin(a*2)*.4);
   root.current.rotation.z=Math.cos(a)*.3;
  }else root.current.position.y=p[1]+(reduced?0:.08*Math.sin(t*1.8+phase));
 });
 return <group ref={root} position={p} scale={.62}>
  <mesh scale={[.13,.17,.1]}><sphereGeometry args={[1,12,10]}/><meshStandardMaterial color="#2a1d36" roughness={.7}/></mesh>
  {[-1,1].map(i=><mesh key={i} position={[i*.05,.06,.09]}><sphereGeometry args={[.025,6,5]}/><meshBasicMaterial color="#ff4a3a" toneMapped={false}/></mesh>)}
  <group ref={r}><mesh geometry={geometry}><meshStandardMaterial color="#4a3560" side={THREE.DoubleSide} roughness={.8}/></mesh></group>
  <group ref={l}><mesh geometry={geometry} scale={[-1,1,1]}><meshStandardMaterial color="#4a3560" side={THREE.DoubleSide} roughness={.8}/></mesh></group>
 </group>;
}

function Ghost({p,clock,reduced,phase=0,size=1}:Live&{p:Vec,phase?:number,size?:number}){
 const ref=useRef<THREE.Group>(null!);
 const geo=useMemo(()=>{
  const g=lathe([[.001,.95],[.16,.92],[.27,.8],[.32,.6],[.34,.35],[.37,.12],[.42,0]],36);
  const pos=g.attributes.position,v=new THREE.Vector3();
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i);
   if(v.y<.15)pos.setY(i,v.y+.07*Math.sin(Math.atan2(v.x,v.z)*7)*(1-v.y/.15));
  }
  g.computeVertexNormals();
  return g;
 },[]);
 useEffect(()=>()=>geo.dispose(),[geo]);
 useFrame(()=>{
  if(reduced)return;
  const t=now(clock);
  ref.current.position.y=p[1]+Math.sin(t*1.3+phase)*.16;
  ref.current.position.x=p[0]+Math.sin(t*.6+phase)*.12;
  ref.current.rotation.z=Math.sin(t*1.1+phase)*.12;
 });
 return <group ref={ref} position={p} scale={size}>
  <mesh geometry={geo}><meshStandardMaterial color="#f4f1ff" emissive="#b9b4ff" emissiveIntensity={.25} roughness={.6} transparent opacity={.9} side={THREE.DoubleSide}/></mesh>
  {[-1,1].map(i=><mesh key={i} position={[i*.1,.66,.28]} scale={[.05,.075,.03]}><sphereGeometry args={[1,10,8]}/><meshBasicMaterial color="#1a1020"/></mesh>)}
  <mesh position={[0,.5,.31]} scale={[.06,.07,.03]}><sphereGeometry args={[1,10,8]}/><meshBasicMaterial color="#1a1020"/></mesh>
  {[-1,1].map(i=><mesh key={i} position={[i*.36,.4,0]} rotation={[0,0,i*-.9]} scale={[.07,.16,.07]}><sphereGeometry args={[1,10,8]}/><meshStandardMaterial color="#f4f1ff" emissive="#b9b4ff" emissiveIntensity={.25} transparent opacity={.9}/></mesh>)}
  <Halo p={[0,.5,-.2]} size={1.4} color="#9c8cff" clock={clock} reduced={reduced} opacity={.35}/>
 </group>;
}

function Spider({x,clock,reduced,phase=0,max=.9}:Live&{x:number,phase?:number,max?:number}){
 const body=useRef<THREE.Group>(null!),thread=useRef<THREE.Mesh>(null!);
 const top=garlandY(x)-.04;
 useFrame(()=>{
  const t=now(clock);
  const l=reduced?max*.6:.25+(max-.25)*(.5+.5*Math.sin(t*.8+phase));
  body.current.position.y=-l;
  thread.current.scale.y=l;
  thread.current.position.y=-l/2;
  body.current.rotation.y=reduced?0:Math.sin(t*.5+phase)*.6;
 });
 return <group position={[x,top,-.35]}>
  <mesh ref={thread}><cylinderGeometry args={[.005,.005,1,4]}/><meshBasicMaterial color="#e8e1f2"/></mesh>
  <group ref={body}>
   <mesh scale={[.11,.13,.1]}><sphereGeometry args={[1,12,10]}/><meshStandardMaterial color="#17101d" roughness={.5}/></mesh>
   <mesh position={[0,-.14,.02]} scale={[.07,.07,.07]}><sphereGeometry args={[1,10,8]}/><meshStandardMaterial color="#17101d" roughness={.5}/></mesh>
   {[-1,1].map(i=><mesh key={i} position={[i*.03,-.15,.08]}><sphereGeometry args={[.015,6,5]}/><meshBasicMaterial color="#ff3b30" toneMapped={false}/></mesh>)}
   {[0,1,2,3].flatMap(k=>[-1,1].map(i=><mesh key={k+'-'+i} position={[i*.14,-.02-k*.05,0]} rotation={[0,0,i*(.5+k*.25)]}><cylinderGeometry args={[.008,.008,.2,4]}/><meshStandardMaterial color="#17101d"/></mesh>))}
  </group>
 </group>;
}

function Tombstone({p,cross=false,tilt=0}:{p:Vec,cross?:boolean,tilt?:number}){
 return <group position={p} rotation={[0,0,tilt]}>
  <mesh position={[0,.32,0]} castShadow><boxGeometry args={[.46,.64,.12]}/><meshStandardMaterial color="#6f6880" roughness={.92}/></mesh>
  <mesh position={[0,.64,0]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.23,.23,.12,24,1,false,0,Math.PI]}/><meshStandardMaterial color="#6f6880" roughness={.92}/></mesh>
  {cross?<>
   <mesh position={[0,.5,.065]}><boxGeometry args={[.05,.3,.02]}/><meshStandardMaterial color="#3e3848"/></mesh>
   <mesh position={[0,.56,.065]}><boxGeometry args={[.18,.05,.02]}/><meshStandardMaterial color="#3e3848"/></mesh>
  </>:[0,1,2].map(i=><mesh key={i} position={[0,.58-i*.1,.065]}><boxGeometry args={[.26-i*.04,.025,.02]}/><meshStandardMaterial color="#3e3848"/></mesh>)}
  <mesh position={[0,.02,.05]} scale={[.42,.07,.22]}><sphereGeometry args={[1,14,8]}/><meshStandardMaterial color="#2d2236" roughness={1}/></mesh>
 </group>;
}

function Halloween(props:Props){
 const {clock,reduced,quality}=props;
 return <>
  <StringLights palette={['#ff7a12','#ffb347','#ff7a12','#b45cff']} clock={clock} reduced={reduced} wire="#1b1222" size={.085} stretch={.82} cap="#4f7a2a" count={18} halo={.8}/>
  <Spider x={-2.05} clock={clock} reduced={reduced} max={.95}/>
  <Spider x={2.6} clock={clock} reduced={reduced} phase={2.2} max={1.1}/>
  <mesh position={[-3.3,2.72,-1.6]}><sphereGeometry args={[.32,24,18]}/><meshBasicMaterial color="#ffe9b8" toneMapped={false}/></mesh>
  <Halo p={[-3.3,2.72,-1.4]} size={1.9} color="#ffcf7a" clock={clock} reduced={reduced} opacity={.6}/>
  <Mist clock={clock} reduced={reduced}/>
  <Pumpkin p={[-3.05,-2.42,.25]} size={.88} clock={clock} reduced={reduced}/>
  <Pumpkin p={[-2.42,-2.5,-.05]} size={.58} clock={clock} reduced={reduced} phase={2.4}/>
  <Pumpkin p={[2.55,-2.6,.4]} size={.5} clock={clock} reduced={reduced} phase={4.1}/>
  <Tombstone p={[3.2,-2.82,-.55]} cross/>
  <Tombstone p={[3.8,-2.82,-.95]} tilt={-.12}/>
  <Ghost p={[3.35,-.6,-.4]} clock={clock} reduced={reduced} size={.85}/>
  <Ghost p={[-3.5,.35,-.7]} clock={clock} reduced={reduced} phase={2} size={.7}/>
  <Bat p={[-3.0,2.6,-1.2]} clock={clock} reduced={reduced} phase={0}/>
  <Bat p={[3.15,2.3,-.9]} clock={clock} reduced={reduced} phase={1.7}/>
  {quality==='high'&&[0,2.1,4.2].map(ph=><Bat key={ph} p={[0,0,-2.2]} clock={clock} reduced={reduced} phase={ph} orbit={{rx:3.9,ry:3.3,speed:.35}}/>)}
  <Sparkles clock={clock} reduced={reduced} colors={['#9dff5a','#ffb347']} count={30}/>
 </>;
}

/* ---------- Cumpleaños ---------- */

function Bunting({palette,clock,reduced}:Live&{palette:readonly string[]}){
 const ref=useRef<THREE.Group>(null!);
 const flag=useMemo(()=>{const s=new THREE.Shape();s.moveTo(-.16,0);s.lineTo(.16,0);s.lineTo(0,-.36);s.closePath();return new THREE.ShapeGeometry(s)},[]);
 const line=useMemo(()=>catenary(new THREE.Vector3(-4.3,3.85,-.5),new THREE.Vector3(4.3,3.85,-.5),.62,40),[]);
 const tube=useMemo(()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line),80,.012,5,false),[line]);
 const all=useMemo(()=>catenary(new THREE.Vector3(-4.3,3.85,-.5),new THREE.Vector3(4.3,3.85,-.5),.62,37).slice(1,-1),[]);
 const spots=useMemo(()=>all.filter((_,i)=>i%2===0),[all]);
 const bulbs=useMemo(()=>all.filter((_,i)=>i%2===1).map(p=>p.clone().add(new THREE.Vector3(0,-.06,.02))),[all]);
 useEffect(()=>()=>{flag.dispose();tube.dispose()},[flag,tube]);
 useFrame(()=>{
  if(reduced)return;
  const t=now(clock);
  const items=ref.current.children;
  for(let i=0;i<items.length;i++)items[i].rotation.x=Math.sin(t*2.2+i*.8)*.35;
 });
 return <>
  <mesh geometry={tube}><meshStandardMaterial color="#f6e7ff" roughness={.7}/></mesh>
  <group ref={ref}>{spots.map((p,i)=><mesh key={i} geometry={flag} position={p} rotation={[0,0,(i-spots.length/2)*-.035]}><meshStandardMaterial color={palette[i%palette.length]} side={THREE.DoubleSide} roughness={.6}/></mesh>)}</group>
  <GlowBulbs points={bulbs} palette={['#fff2c2','#ffd84a']} size={.045} halo={.5} clock={clock} reduced={reduced} pattern={(i,t)=>{const w=.5+.5*Math.sin(t*3-i*.9);return .3+.7*w*w}}/>
 </>;
}

function Streamer({x,length,color,clock,reduced,phase=0}:Live&{x:number,length:number,color:string,phase?:number}){
 const ref=useRef<THREE.Group>(null!);
 const geo=useMemo(()=>{
  const pts=Array.from({length:60},(_,i)=>{const u=i/59,a=u*Math.PI*2*5;return new THREE.Vector3(Math.cos(a)*.07,-u*length,Math.sin(a)*.07)});
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),180,.014,5,false);
 },[length]);
 useEffect(()=>()=>geo.dispose(),[geo]);
 useFrame(()=>{if(!reduced){const t=now(clock);ref.current.rotation.z=Math.sin(t*1.3+phase)*.1;ref.current.rotation.y=t*.8+phase}});
 return <group ref={ref} position={[x,garlandY(x,3.85)-.05,-.5]}><mesh geometry={geo}><meshStandardMaterial color={color} roughness={.4} metalness={.25}/></mesh></group>;
}

const balloonString=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,-.05,0),new THREE.Vector3(.03,-.32,0),new THREE.Vector3(-.02,-.62,.02)]),8,.007,4,false);

function Balloon({color,scale=1}:{color:string,scale?:number}){
 return <group scale={scale}>
  <mesh position={[0,.42,0]} scale={[.22,.28,.22]}><sphereGeometry args={[1,24,18]}/><meshPhysicalMaterial color={color} roughness={.18} clearcoat={1} clearcoatRoughness={.12}/></mesh>
  <mesh position={[-.07,.52,.17]} scale={[.035,.06,.02]}><sphereGeometry args={[1,8,6]}/><meshBasicMaterial color="#ffffff" transparent opacity={.75}/></mesh>
  <mesh position={[0,.12,0]}><coneGeometry args={[.035,.05,8]}/><meshStandardMaterial color={color} roughness={.4}/></mesh>
  <mesh geometry={balloonString}><meshStandardMaterial color="#ead8ea" roughness={.7}/></mesh>
 </group>;
}

function Balloons({clock,reduced,p,colors,phase=0}:Live&{p:Vec,colors:string[],phase?:number}){
 const ref=useRef<THREE.Group>(null!);
 useFrame(()=>{if(reduced)return;const t=now(clock)*1.1+phase;ref.current.rotation.z=Math.sin(t)*.05;ref.current.position.y=p[1]+Math.sin(t*1.3)*.06});
 return <group ref={ref} position={p}>
  {[-1,0,1].map(i=><group key={i} position={[i*.28,Math.abs(i)*-.16,0]}><Balloon color={colors[i+1]}/></group>)}
 </group>;
}

function RisingBalloons({clock,reduced}:Live){
 const ref=useRef<THREE.Group>(null!);
 const seeds=useMemo(()=>Array.from({length:6},(_,i)=>({x:(i%2?1:-1)*(3.15+((i*.37)%1)*.7),speed:.32+((i*.61)%1)*.2,offset:i*1.6,color:themes.birthday.confetti[i%themes.birthday.confetti.length]})),[]);
 useFrame(()=>{
  if(reduced)return;
  const t=now(clock),items=ref.current.children;
  for(let i=0;i<items.length;i++){const s=seeds[i];items[i].position.set(s.x+Math.sin(t*.9+i)*.15,((t*s.speed+s.offset)%9)-5,-2.4)}
 });
 return <group ref={ref}>{seeds.map((s,i)=><group key={i} position={[s.x,-5+i*1.4,-2.4]}><Balloon color={s.color} scale={.8}/></group>)}</group>;
}

function PartyHat({p,color,tilt=0}:{p:Vec,color:string,tilt?:number}){
 return <group position={p} rotation={[0,0,tilt]}>
  <mesh position={[0,.22,0]} castShadow><coneGeometry args={[.16,.44,24]}/><meshStandardMaterial color={color} roughness={.45}/></mesh>
  {[0,1].map(i=><mesh key={i} position={[0,.1+i*.13,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.13-i*.045,.014,6,20]}/><meshStandardMaterial color="#fff2a8"/></mesh>)}
  <mesh position={[0,.46,0]}><sphereGeometry args={[.05,10,8]}/><meshStandardMaterial color="#fff2a8" roughness={.9}/></mesh>
 </group>;
}

function Cake({p,clock,reduced}:Live&{p:Vec}){
 return <group position={p} scale={.82}>
  <mesh position={[0,.15,0]} castShadow><cylinderGeometry args={[.42,.44,.3,36]}/><meshStandardMaterial color="#ff8fc8" roughness={.55}/></mesh>
  <mesh position={[0,.3,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.41,.045,10,36]}/><meshStandardMaterial color="#fff4fb" roughness={.5}/></mesh>
  <mesh position={[0,.43,0]} castShadow><cylinderGeometry args={[.28,.3,.24,32]}/><meshStandardMaterial color="#fff1e0" roughness={.5}/></mesh>
  <mesh position={[0,.55,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.28,.035,10,32]}/><meshStandardMaterial color="#ffd84a" roughness={.45}/></mesh>
  {[-.13,0,.13].map((x,i)=><group key={i} position={[x,.55,i===1?.06:-.02]}>
   <mesh position={[0,.12,0]}><cylinderGeometry args={[.022,.022,.24,8]}/><meshStandardMaterial color={['#4ae3ff','#ff5fb0','#a77bff'][i]} roughness={.5}/></mesh>
   <mesh position={[0,.29,0]} scale={[.035,.06,.035]}><sphereGeometry args={[1,10,8]}/><meshBasicMaterial color="#ffd36b" toneMapped={false}/></mesh>
   <Halo p={[0,.3,.05]} size={.42} color="#ffb347" clock={clock} reduced={reduced} flicker={.5} phase={i*2}/>
  </group>)}
 </group>;
}

function Birthday(props:Props){
 const {clock,reduced,quality}=props;
 const palette=themes.birthday.confetti;
 return <>
  <Bunting palette={palette} clock={clock} reduced={reduced}/>
  {[[-3.65,1.1,'#ff5fb0'],[-2.85,.75,'#4ae3ff'],[2.85,.8,'#ffd84a'],[3.65,1.15,'#a77bff']].map(([x,l,c],i)=>
   <Streamer key={i} x={x as number} length={l as number} color={c as string} clock={clock} reduced={reduced} phase={i}/>)}
  <Balloons clock={clock} reduced={reduced} p={[3.15,1.1,-.7]} colors={['#ff5fb0','#ffd84a','#4ae3ff']}/>
  <Balloons clock={clock} reduced={reduced} p={[-3.2,1.0,-.8]} colors={['#a77bff','#4ae3ff','#ffd84a']} phase={1.9}/>
  {quality==='high'&&<RisingBalloons clock={clock} reduced={reduced}/>}
  <Cake p={[-3.2,-2.78,.1]} clock={clock} reduced={reduced}/>
  <Gift p={[-2.5,-2.78,-.25]} color="#3a7eae" size={.6} ribbon="#ffd84a"/>
  <Gift p={[3.2,-2.8,-.35]} color="#b43d86" size={.72} ribbon="#4ae3ff"/>
  <Gift p={[3.22,-2.36,-.35]} color="#ffd84a" size={.5} ribbon="#ff5fb0" spin={.5}/>
  <Gift p={[3.2,-2.05,-.35]} color="#4ae3ff" size={.34} ribbon="#a77bff" spin={-.3}/>
  <PartyHat p={[2.5,-2.8,.4]} color="#ff5fb0" tilt={.15}/>
  <PartyHat p={[3.85,-2.8,-.1]} color="#a77bff" tilt={-.2}/>
  <Sparkles clock={clock} reduced={reduced} colors={palette} count={34}/>
 </>;
}

/* ---------- Clásico ---------- */

function Curtain({side}:{side:1|-1}){
 const geo=useMemo(()=>{
  const g=new THREE.PlaneGeometry(1.7,7.6,40,1);
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){const x=pos.getX(i);pos.setZ(i,Math.sin(x*11)*.09+Math.sin(x*4.3)*.05)}
  g.computeVertexNormals();
  return g;
 },[]);
 useEffect(()=>()=>geo.dispose(),[geo]);
 return <group position={[side*4.45,.85,-.9]}>
  <mesh geometry={geo}><meshStandardMaterial color="#5a1f86" roughness={.58} metalness={.05} side={THREE.DoubleSide}/></mesh>
  <mesh position={[-side*.86,0,.08]}><boxGeometry args={[.05,7.6,.05]}/><meshStandardMaterial color="#e0b26d" metalness={.75} roughness={.3}/></mesh>
  <mesh position={[0,-3.78,.06]}><boxGeometry args={[1.75,.08,.12]}/><meshStandardMaterial color="#e0b26d" metalness={.75} roughness={.3}/></mesh>
  <mesh position={[-side*.62,-2.05,.18]} rotation={[0,Math.PI/2,0]}><torusGeometry args={[.22,.045,10,24]}/><meshStandardMaterial color="#e0b26d" metalness={.8} roughness={.28}/></mesh>
  <mesh position={[-side*.62,-2.4,.2]}><coneGeometry args={[.08,.32,12]}/><meshStandardMaterial color="#e0b26d" metalness={.7} roughness={.35}/></mesh>
 </group>;
}

function GoldStar({spin=0,clock,reduced}:Live&{spin?:number}){
 const ref=useRef<THREE.Mesh>(null!);
 const geo=useMemo(()=>{const g=new THREE.ExtrudeGeometry(starShape(.17,.075),{depth:.04,bevelEnabled:true,bevelSize:.015,bevelThickness:.015,bevelSegments:2});g.center();return g},[]);
 useEffect(()=>()=>geo.dispose(),[geo]);
 useFrame(()=>{if(!reduced)ref.current.rotation.y=now(clock)*1.2+spin});
 return <group>
  <mesh ref={ref} geometry={geo} position={[0,-.17,0]}><meshStandardMaterial color="#ffd27a" metalness={.85} roughness={.22} emissive="#7a4a10" emissiveIntensity={.25}/></mesh>
  <Halo p={[0,-.17,.1]} size={.6} color="#ffd27a" clock={clock} reduced={reduced} flicker={.4} phase={spin}/>
 </group>;
}

function FloorPools(){
 return <>{[-1.6,1.6].map(x=><mesh key={x} position={[x,-2.84,.4]} rotation={[-Math.PI/2,0,0]} renderOrder={1}>
  <planeGeometry args={[2.4,1.2]}/>
  <meshBasicMaterial map={glowTexture()} color="#ffcf7a" transparent opacity={.35} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false}/>
 </mesh>)}</>;
}

function Classic({clock,reduced}:Props){
 return <>
  <Curtain side={-1}/>
  <Curtain side={1}/>
  <StringLights palette={themes.classic.bulbs} clock={clock} reduced={reduced} wire="#3a2a52" sag={.5} count={26} cap="#b8862f" size={.06} stretch={1.1}/>
  {[-3.1,-2.0,-1.3,1.3,2.0,3.1].map((x,i)=><Hanging key={x} x={x} length={[.5,.3,.2,.2,.3,.5][i]} phase={i} clock={clock} reduced={reduced} sag={.5} thread="#e0b26d"><GoldStar spin={i*1.1} clock={clock} reduced={reduced}/></Hanging>)}
  <FloorPools/>
  <Sparkles clock={clock} reduced={reduced} colors={[themes.classic.bulbs[1],'#ffffff','#d9b8ff']} count={40}/>
 </>;
}

export function SeasonalScene(props:Props){
 if(props.theme==='christmas')return <Christmas {...props}/>;
 if(props.theme==='halloween')return <Halloween {...props}/>;
 if(props.theme==='birthday')return <Birthday {...props}/>;
 return <Classic {...props}/>;
}
