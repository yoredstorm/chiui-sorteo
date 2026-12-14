import React,{useEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

type Draw={id:string,spin_at:number,land_at:number,finish_at:number};
type Props={draw:Draw|null,clock:React.RefObject<number>,reduced:boolean,quality:'low'|'high'};
const TAU=Math.PI*2;
const gold='#f9c76c',fur='#d99b5e',cream='#fff0d6',pink='#ec91a4',dark='#352338';
function Ball({position,scale,color,metal=0}:{position:[number,number,number],scale:[number,number,number],color:string,metal?:number}){return <mesh position={position} scale={scale}><sphereGeometry args={[1,20,14]}/><meshStandardMaterial color={color} roughness={.42} metalness={metal}/></mesh>}
function Chihuahua({draw,clock,reduced}:Props){
 const root=useRef<THREE.Group>(null!),head=useRef<THREE.Group>(null!),tail=useRef<THREE.Group>(null!),eyes=useRef<THREE.Group>(null!),paw=useRef<THREE.Group>(null!);
 useFrame(()=>{
  const t=Date.now()+clock.current,seconds=t/1000,after=draw?(t-draw.finish_at)/1000:-1;
  const happy=after>=0&&after<5,spinning=!!draw&&t>=draw.spin_at&&t<draw.finish_at;
  const countdown=!!draw&&t<draw.spin_at;
  root.current.position.y=-2.65+(reduced?0:happy?Math.abs(Math.sin(after*7))*.32:Math.sin(seconds*2.2)*.035);
  head.current.rotation.z=reduced?0:happy?Math.sin(after*8)*.14:Math.sin(seconds*2)*.08+(spinning?-.12:0);
  tail.current.rotation.z=reduced?0:Math.sin(seconds*(happy?18:spinning?9:4))*.28;
  eyes.current.scale.y=!reduced&&seconds%4.5>4.37?.12:1;
  paw.current.rotation.z=reduced?0:countdown?Math.sin(seconds*8)*.55:happy?Math.sin(after*8)*.6:spinning?-.28:0;
 });
 return <group ref={root} position={[2.02,-2.65,.72]} scale={.67} rotation={[0,-.12,0]}>
  <Ball position={[0,.54,0]} scale={[.51,.65,.38]} color={fur}/>
  <Ball position={[0,.46,.27]} scale={[.35,.42,.16]} color={cream}/>
  <Ball position={[-.34,.08,.16]} scale={[.23,.14,.31]} color={fur}/>
  <Ball position={[.34,.08,.16]} scale={[.23,.14,.31]} color={fur}/>
  <group ref={paw} position={[-.43,.57,.1]}><Ball position={[-.12,-.16,.05]} scale={[.17,.31,.17]} color={fur}/><Ball position={[-.13,-.36,.12]} scale={[.19,.14,.19]} color={cream}/></group>
  <Ball position={[.45,.39,.15]} scale={[.17,.31,.17]} color={fur}/>
  <group ref={tail} position={[.45,.3,-.16]} rotation={[0,0,.6]}><Ball position={[.3,.34,-.03]} scale={[.14,.49,.15]} color={fur}/><Ball position={[.38,.68,-.03]} scale={[.12,.16,.13]} color={cream}/></group>
  <mesh position={[0,.98,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.37,.065,8,32]}/><meshStandardMaterial color="#a16bf9" metalness={.35}/></mesh>
  <Ball position={[0,.9,.38]} scale={[.105,.105,.045]} color={gold} metal={.5}/>
  <group ref={head} position={[0,1.27,.07]}>
   {[-1,1].map(s=><group key={s} position={[s*.48,.4,-.02]} rotation={[0,0,-s*.39]}><Ball position={[0,.28,0]} scale={[.245,.56,.16]} color={fur}/><Ball position={[0,.29,.115]} scale={[.15,.40,.07]} color={pink}/></group>)}
   <Ball position={[0,0,0]} scale={[.64,.57,.46]} color={fur}/>
   <Ball position={[0,.18,.38]} scale={[.17,.35,.11]} color={cream}/>
   <Ball position={[0,-.19,.39]} scale={[.42,.28,.22]} color={cream}/>
   <group ref={eyes} position={[0,.08,.39]}>{[-1,1].map(s=><group key={s} position={[s*.28,0,0]}><Ball position={[0,0,0]} scale={[.15,.19,.09]} color={dark}/><Ball position={[-.045,.065,.078]} scale={[.046,.046,.025]} color="#ffffff"/><Ball position={[.05,-.04,.08]} scale={[.02,.02,.012]} color="#ffffff"/></group>)}</group>
   <Ball position={[0,-.10,.60]} scale={[.13,.085,.075]} color={dark}/>
   <Ball position={[0,-.28,.55]} scale={[.17,.085,.055]} color={dark}/>
   <Ball position={[0,-.31,.60]} scale={[.083,.075,.032]} color={pink}/>
   {[-1,1].map(s=><Ball key={s} position={[s*.40,-.16,.36]} scale={[.09,.055,.035]} color="#efa99b"/>)}
  </group>
 </group>
}
function StudioEnvironment(){const {gl,scene}=useThree();useEffect(()=>{const pmrem=new THREE.PMREMGenerator(gl),env=new RoomEnvironment(),target=pmrem.fromScene(env,.04),previous=scene.environment;scene.environment=target.texture;env.dispose();pmrem.dispose();return()=>{scene.environment=previous;target.dispose()}},[gl,scene]);return null;}
export function RimLights({draw,clock,reduced}:Omit<Props,'quality'>){
 const mesh=useRef<THREE.InstancedMesh>(null!);const dummy=useMemo(()=>new THREE.Object3D(),[]),color=useMemo(()=>new THREE.Color(),[]);
 useEffect(()=>{for(let i=0;i<48;i++){const a=i*TAU/48;dummy.position.set(2.49*Math.cos(a),2.49*Math.sin(a),.27);dummy.updateMatrix();mesh.current.setMatrixAt(i,dummy.matrix);mesh.current.setColorAt(i,color.set('#ffe2a0'))}mesh.current.instanceMatrix.needsUpdate=true;if(mesh.current.instanceColor)mesh.current.instanceColor.needsUpdate=true},[dummy,color]);
 useFrame(()=>{if(reduced)return;const t=Date.now()+clock.current;const active=draw&&t>=draw.spin_at&&t<draw.finish_at;for(let i=0;i<48;i++){const pulse=.5+.5*Math.sin(i*.65+t*(active?.019:.004));color.setHSL(active?.12+.1*pulse:.11,.9,.48+.35*pulse);mesh.current.setColorAt(i,color)}if(mesh.current.instanceColor)mesh.current.instanceColor.needsUpdate=true});
 return <instancedMesh ref={mesh} args={[undefined,undefined,48]} frustumCulled={false}><sphereGeometry args={[.046,8,6]}/><meshBasicMaterial color="#ffffff" toneMapped={false}/></instancedMesh>
}
function Atmosphere({draw,clock,quality,reduced}:Props){
 const count=quality==='high'?140:48;
 const star=useRef<THREE.Points>(null!),burst=useRef<THREE.InstancedMesh>(null!),dummy=useMemo(()=>new THREE.Object3D(),[]),color=useMemo(()=>new THREE.Color(),[]);
 const positions=useMemo(()=>{const a=new Float32Array(count*3);for(let i=0;i<count;i++){a[i*3]=Math.sin(i*127.1)*3.7;a[i*3+1]=Math.cos(i*77.9)*3.4;a[i*3+2]=-1-(i%9)*.12}return a},[count]);
 useEffect(()=>{const b=burst.current;for(let i=0;i<count;i++)b.setColorAt(i,color.set(['#ffcf70','#b58aff','#f66daf','#60eacb'][i%4]));if(b.instanceColor)b.instanceColor.needsUpdate=true},[count,color]);
 useFrame(()=>{const t=Date.now()+clock.current,age=draw?(t-draw.finish_at)/1000:-1;star.current.rotation.z=reduced?0:t*.000025;const visible=!reduced&&age>=0&&age<5;burst.current.visible=visible;if(!visible)return;for(let i=0;i<count;i++){const a=i*2.39996,v=1.5+(i%11)*.19,rad=v*age;dummy.position.set(Math.cos(a)*rad*.6,Math.sin(a)*rad*.8+age*1.9-age*age*.72,1.0+Math.sin(i*5)*.5);dummy.rotation.set(age*3+i,age*4+i*.4,age*5);dummy.scale.setScalar(Math.max(.01,Math.min(1,(5-age)*.65)));dummy.updateMatrix();burst.current.setMatrixAt(i,dummy.matrix)}burst.current.instanceMatrix.needsUpdate=true});
 return <><points ref={star}><bufferGeometry><bufferAttribute attach="attributes-position" args={[positions,3]}/></bufferGeometry><pointsMaterial color="#cbb1ff" size={.027} transparent opacity={.7} depthWrite={false}/></points><instancedMesh key={count} ref={burst} args={[undefined,undefined,count]} visible={false} frustumCulled={false}><boxGeometry args={[.055,.13,.025]}/><meshStandardMaterial color="#ffffff" metalness={.3} roughness={.35}/></instancedMesh></>
}
export function StageEffects(props:Props){const light=useRef<THREE.PointLight>(null!);useFrame(()=>{const t=Date.now()+props.clock.current;const active=props.draw&&t>=props.draw.spin_at&&t<props.draw.finish_at;light.current.intensity=props.reduced?14:active?22+12*Math.sin(t*.005):15+5*Math.sin(t*.0015)});return <>{props.quality==='high'&&<StudioEnvironment/>}<pointLight ref={light} position={[3,0,3]} color="#ff65ba" intensity={18}/><pointLight position={[-3,-1,2]} color="#8be6ff" intensity={14}/><mesh position={[0,-2.83,-.35]} scale={[1.65,.4,1]}><cylinderGeometry args={[1.38,1.65,.4,64]}/><meshStandardMaterial color="#36234f" metalness={.55} roughness={.32}/></mesh><mesh position={[0,0,-.45]}><torusGeometry args={[2.73,.023,8,96]}/><meshBasicMaterial color="#9b6aff" transparent opacity={.7}/></mesh><Atmosphere {...props}/><Chihuahua {...props}/></>}
