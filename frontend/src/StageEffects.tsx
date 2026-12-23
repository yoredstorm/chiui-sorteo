import React,{useEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {CameraMotion} from './Cinematic';
import {Confetti3D} from './Confetti3D';
import {GlowBulbs} from './Lights';
import {SeasonalScene} from './SeasonalScene';
import {themes,type ThemeName} from './themes';
import type {Intensity} from './types';

type Draw={id:string,spin_at:number,land_at:number,finish_at:number};
type Props={draw:Draw|null,clock:React.RefObject<number>,reduced:boolean,quality:'low'|'high',theme:ThemeName,clean?:boolean,celebrationDelay?:number,phase?:string,intensity?:Intensity};
const TAU=Math.PI*2;

function StudioEnvironment(){
 const {gl,scene}=useThree();
 useEffect(()=>{
  const pmrem=new THREE.PMREMGenerator(gl);
  const env=new RoomEnvironment();
  const target=pmrem.fromScene(env,.04);
  const previous=scene.environment;
  const oldIntensity=scene.environmentIntensity;
  scene.environment=target.texture;
  scene.environmentIntensity=.2;
  env.dispose();
  pmrem.dispose();
  return ()=>{scene.environment=previous;scene.environmentIntensity=oldIntensity;target.dispose()};
 },[gl,scene]);
 return null;
}

const MARQUEE=36;
const marqueePoints=Array.from({length:MARQUEE},(_,i)=>{const a=i*TAU/MARQUEE;return new THREE.Vector3(2.49*Math.cos(a),2.49*Math.sin(a),.27)});

export function RimLights({draw,clock,reduced,theme}:Omit<Props,'quality'>){
 return <GlowBulbs points={marqueePoints} palette={themes[theme].bulbs} size={.066} halo={.58} clock={clock} reduced={reduced} pattern={(i,t)=>{
  const ms=t*1000;
  if(draw&&ms>=draw.finish_at&&ms<draw.finish_at+6000)return (Math.floor(t*7)+i)%2?1:.1;
  if(draw&&ms>=draw.spin_at&&ms<draw.finish_at){const w=.5+.5*Math.sin(i*TAU/MARQUEE*6-t*18);return .08+w*w*w}
  if(draw&&ms<draw.spin_at)return Math.floor(t*4)%2===i%2?1:.2;
  const w=.5+.5*Math.sin(i*TAU/MARQUEE*3-t*2.6);
  return .3+.7*w*w;
 }}/>;
}

function LightRig({draw,clock,reduced,quality,theme,intensity='show'}:Props){
 const key=useRef<THREE.DirectionalLight>(null!);
 const level=intensity==='gala'?1.12:intensity==='intimate'?.86:1;
 useFrame(()=>{
  const t=Date.now()+clock.current;
  const active=!!draw&&t>=draw.spin_at&&t<draw.finish_at;
  const age=draw?(t-draw.finish_at)/1000:-1;
  const celebrate=!reduced&&age>=0&&age<5;
  key.current.intensity=(reduced?1.2:active?1.38+.08*Math.sin(t*.005):celebrate?1.48:1.26+.04*Math.sin(t*.0014))*level;
 });
 return <>
  <hemisphereLight args={['#fff4e6','#463258',.4]}/>
  <directionalLight ref={key} position={[1.6,5.4,6.6]} intensity={1.26} color="#ffe3c4" castShadow={quality==='high'} shadow-mapSize={[1024,1024]} shadow-camera-near={.5} shadow-camera-far={22} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} shadow-bias={-.0006} shadow-normalBias={.03}/>
  <directionalLight position={[-5.2,2.2,4.8]} intensity={.42} color="#d4e2ff"/>
  <directionalLight position={[3.4,3.1,-4.4]} intensity={.62} color={themes[theme].light}/>
 </>;
}

export function StageEffects(props:Props){
 const metal=themes[props.theme].metal;
 const confettiDraw=props.draw?{...props.draw,finish_at:props.draw.finish_at+(props.celebrationDelay??0)}:null;
 return <>
  <CameraMotion draw={props.draw} clock={props.clock} reduced={props.reduced} phase={props.phase} intensity={props.intensity}/>
  <LightRig {...props}/>
  {props.quality==='high'&&<StudioEnvironment/>}
  <mesh receiveShadow position={[0,-2.83,-.35]} scale={[1.65,.4,1]}>
   <cylinderGeometry args={[1.38,1.65,.4,64]}/>
   <meshStandardMaterial color={themes[props.theme].stage} metalness={.28} roughness={.52}/>
  </mesh>
  <mesh position={[0,-2.74,-.35]} rotation={[Math.PI/2,0,0]}>
   <torusGeometry args={[2.22,.022,8,72]}/>
   <meshStandardMaterial color={metal} metalness={.72} roughness={.34}/>
  </mesh>
  <mesh position={[0,0,-.45]}>
   <torusGeometry args={[2.73,.023,8,96]}/>
   <meshBasicMaterial color={themes[props.theme].accent} transparent opacity={.55}/>
  </mesh>
  {props.clean?null:<Confetti3D {...props} draw={confettiDraw} intensity={props.intensity}/>}
  {props.clean?null:<SeasonalScene theme={props.theme} reduced={props.reduced} quality={props.quality} clock={props.clock}/>}
  <PrizeTrophy {...props}/>
 </>;
}

function PrizeTrophy({draw,clock,reduced,theme}:Props){
 const ref=useRef<THREE.Group>(null!);
 useFrame(()=>{
  const t=Date.now()+clock.current,age=draw?(t-draw.finish_at)/1000:-1;
  ref.current.visible=age>=0;
  ref.current.scale.setScalar(age<0?.001:reduced?.55:.55*Math.min(1,age*2.5));
  ref.current.rotation.y=reduced?0:Math.sin(Math.max(0,age)*1.2)*.3;
 });
 const metal=themes[theme].metal;
 return <group ref={ref} position={[-2.66,-2.05,.55]} visible={false}>
  <mesh position={[0,.3,0]} castShadow>
   <latheGeometry args={[[new THREE.Vector2(.1,0),new THREE.Vector2(.3,.1),new THREE.Vector2(.43,.42),new THREE.Vector2(.48,.74),new THREE.Vector2(.42,.75),new THREE.Vector2(.37,.42),new THREE.Vector2(.25,.16),new THREE.Vector2(.08,.05)],40]}/>
   <meshPhysicalMaterial color={metal} metalness={.86} roughness={.24} clearcoat={.25} clearcoatRoughness={.4}/>
  </mesh>
  {[-1,1].map(i=><mesh key={i} position={[i*.43,.76,0]}>
   <torusGeometry args={[.22,.048,10,32]}/>
   <meshPhysicalMaterial color={metal} metalness={.82} roughness={.26} clearcoat={.2} clearcoatRoughness={.4}/>
  </mesh>)}
  <mesh position={[0,.18,0]}>
   <cylinderGeometry args={[.09,.14,.28,24]}/>
   <meshStandardMaterial color={metal} metalness={.7} roughness={.3}/>
  </mesh>
  <mesh>
   <cylinderGeometry args={[.34,.4,.13,32]}/>
   <meshStandardMaterial color="#3e2d43" roughness={.48}/>
  </mesh>
 </group>;
}
