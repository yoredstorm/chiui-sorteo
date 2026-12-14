import React,{useEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {ChiuiMascot} from './ChiuiMascot';
import {CameraMotion} from './Cinematic';
import {SeasonalScene} from './SeasonalScene';
import {themes, type ThemeName} from './themes';

type Draw={id:string,spin_at:number,land_at:number,finish_at:number};
type Props={draw:Draw|null,clock:React.RefObject<number>,reduced:boolean,quality:'low'|'high',theme:ThemeName};
const TAU=Math.PI*2;
function StudioEnvironment(){const {gl,scene}=useThree();useEffect(()=>{const pmrem=new THREE.PMREMGenerator(gl),env=new RoomEnvironment(),target=pmrem.fromScene(env,.04),previous=scene.environment;const oldIntensity=scene.environmentIntensity;scene.environment=target.texture;scene.environmentIntensity=.36;env.dispose();pmrem.dispose();return()=>{scene.environment=previous;scene.environmentIntensity=oldIntensity;target.dispose()}},[gl,scene]);return null;}
export function RimLights({draw,clock,reduced}:Omit<Props,'quality'|'theme'>){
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
 useFrame(()=>{const t=Date.now()+clock.current,age=draw?(t-draw.finish_at)/1000:-1;const visible=!reduced&&age>=0&&age<5;burst.current.visible=visible;if(!visible)return;for(let i=0;i<count;i++){const a=i*2.39996,v=1.5+(i%11)*.19,rad=v*age;dummy.position.set(Math.cos(a)*rad*.6,Math.sin(a)*rad*.8+age*1.9-age*age*.72,1.0+Math.sin(i*5)*.5);dummy.rotation.set(age*3+i,age*4+i*.4,age*5);dummy.scale.setScalar(Math.max(.01,Math.min(1,(5-age)*.65)));dummy.updateMatrix();burst.current.setMatrixAt(i,dummy.matrix)}burst.current.instanceMatrix.needsUpdate=true});
 return <><instancedMesh key={count} ref={burst} args={[undefined,undefined,count]} visible={false} frustumCulled={false}><boxGeometry args={[.055,.13,.025]}/><meshStandardMaterial color="#ffffff" metalness={.3} roughness={.35}/></instancedMesh></>
}
export function StageEffects(props:Props){const light=useRef<THREE.PointLight>(null!);useFrame(()=>{const t=Date.now()+props.clock.current;const active=props.draw&&t>=props.draw.spin_at&&t<props.draw.finish_at;light.current.intensity=props.reduced?2:active?3+1.0*Math.sin(t*.005):2+.4*Math.sin(t*.0015)});return <><CameraMotion {...props}/>{props.quality==='high'&&<StudioEnvironment/>}<pointLight ref={light} position={[0,3,-2]} color={themes[props.theme].light} intensity={2}/><pointLight position={[-4,3,2]} color="#d2e8ff" intensity={2}/><mesh receiveShadow position={[0,-2.83,-.35]} scale={[1.65,.4,1]}><cylinderGeometry args={[1.38,1.65,.4,64]}/><meshStandardMaterial color="#36234f" metalness={.55} roughness={.32}/></mesh><mesh position={[0,0,-.45]}><torusGeometry args={[2.73,.023,8,96]}/><meshBasicMaterial color={themes[props.theme].accent} transparent opacity={.7}/></mesh><Atmosphere {...props}/><SeasonalScene {...props}/><ChiuiMascot {...props}/><PrizeTrophy {...props}/></>}

function PrizeTrophy({draw,clock,reduced,theme}:Props){const ref=useRef<THREE.Group>(null!);useFrame(()=>{const t=Date.now()+clock.current,age=draw?(t-draw.finish_at)/1000:-1;ref.current.visible=age>=0;ref.current.scale.setScalar(age<0?.001:reduced?.55:.55*Math.min(1,age*2.5));ref.current.rotation.y=reduced?0:Math.sin(Math.max(0,age)*1.2)*.3;});return <group ref={ref} position={[-2.66,-2.05,.55]} visible={false}><mesh position={[0,.3,0]}><latheGeometry args={[[new THREE.Vector2(.10,0),new THREE.Vector2(.30,.1),new THREE.Vector2(.43,.42),new THREE.Vector2(.48,.74),new THREE.Vector2(.42,.75),new THREE.Vector2(.37,.42),new THREE.Vector2(.25,.16),new THREE.Vector2(.08,.05)],40]}/><meshStandardMaterial color={themes[theme].metal} metalness={.85} roughness={.23}/></mesh>{[-1,1].map(i=><mesh key={i} position={[i*.43,.76,0]}><torusGeometry args={[.22,.048,10,32]}/><meshStandardMaterial color={themes[theme].metal} metalness={.8} roughness={.23}/></mesh>)}<mesh position={[0,.18,0]}><cylinderGeometry args={[.09,.14,.28,24]}/><meshStandardMaterial color={themes[theme].metal} metalness={.7} roughness={.28}/></mesh><mesh><cylinderGeometry args={[.34,.4,.13,32]}/><meshStandardMaterial color="#3e2d43" roughness={.45}/></mesh></group>}
