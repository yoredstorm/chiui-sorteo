import React,{useMemo,useRef,useEffect} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {Costume} from './SeasonalScene';
import type {ThemeName} from './themes';
type Props={draw:{spin_at:number,finish_at:number}|null,clock:React.RefObject<number>,reduced:boolean,quality:'low'|'high',theme:ThemeName};
const coat='#b87540',light='#c58b52',cream='#e3cfaf',inner='#c48779',nose='#30221e';
function Shape({p,s,c,rough=.77}:{p:[number,number,number],s:[number,number,number],c:string,rough?:number}){return <mesh position={p} scale={s} castShadow><sphereGeometry args={[1,28,20]}/><meshStandardMaterial color={c} roughness={rough}/></mesh>}
function Ear({side}:{side:number}){
 const geo=useMemo(()=>{const shape=new THREE.Shape();shape.moveTo(-.25,-.15);shape.bezierCurveTo(-.37,.17,-.29,.55,-.06,.88);shape.bezierCurveTo(.02,1,.15,.78,.25,.54);shape.bezierCurveTo(.39,.22,.28,-.06,.12,-.18);shape.closePath();return new THREE.ExtrudeGeometry(shape,{depth:.085,bevelEnabled:true,bevelThickness:.065,bevelSize:.065,bevelSegments:4,steps:1,curveSegments:18})},[]);
 useEffect(()=>()=>geo.dispose(),[geo]);
 return <group position={[side*.41,.23,-.08]} rotation={[.07,side*.12,-side*.47]}><mesh geometry={geo} castShadow><meshStandardMaterial color={coat} roughness={.82}/></mesh><mesh geometry={geo} position={[0,.045,.12]} scale={[.66,.77,.45]}><meshStandardMaterial color={inner} roughness={.9}/></mesh><Shape p={[0,-.04,.12]} s={[.25,.25,.12]} c={light}/></group>
}
function Smile({side}:{side:number}){const curve=useMemo(()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,-.22,.63),new THREE.Vector3(side*.13,-.28,.59),new THREE.Vector3(side*.24,-.25,.51)]),16,.012,6,false),[side]);useEffect(()=>()=>curve.dispose(),[curve]);return <mesh geometry={curve}><meshStandardMaterial color="#6b4638" roughness={.9}/></mesh>}
export function ChiuiMascot({draw,clock,reduced,quality,theme}:Props){
 const root=useRef<THREE.Group>(null!),head=useRef<THREE.Group>(null!),tail=useRef<THREE.Group>(null!),eyeL=useRef<THREE.Group>(null!),eyeR=useRef<THREE.Group>(null!),paw=useRef<THREE.Group>(null!);
 const tailGeo=useMemo(()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(.25,.16,-.04),new THREE.Vector3(.43,.46,-.03),new THREE.Vector3(.34,.66,.03),new THREE.Vector3(.16,.69,.12)]),30,.105,10,false),[]);
 useEffect(()=>()=>tailGeo.dispose(),[tailGeo]);
 useFrame(()=>{const t=Date.now()+clock.current,s=t/1000,age=draw?(t-draw.finish_at)/1000:-1,happy=age>=0&&age<5,active=!!draw&&t>=draw.spin_at&&t<draw.finish_at;root.current.position.y=-2.79+(reduced?0:happy?Math.abs(Math.sin(age*5.6))*.15:Math.sin(s*2)*.012);head.current.rotation.z=reduced?0:happy?Math.sin(age*6)*.08:Math.sin(s*1.6)*.045;head.current.rotation.y=reduced?0:active?-.18:Math.sin(s*.7)*.06;tail.current.rotation.y=reduced?0:Math.sin(s*(happy?13:5))*.34;const blink=!reduced&&s%5.1>4.98?.07:1;eyeL.current.scale.y=blink;eyeR.current.scale.y=blink;paw.current.rotation.x=reduced?0:happy?-.24*Math.abs(Math.sin(age*6)):0;});
 return <group ref={root} position={[2.64,-2.79,.35]} scale={.72} rotation={[0,-.19,0]}>
  <group ref={tail} position={[.35,.27,-.42]}><mesh geometry={tailGeo} castShadow><meshStandardMaterial color={coat} roughness={.85}/></mesh><Shape p={[.16,.69,.12]} s={[.12,.13,.12]} c={light}/></group>
  <Shape p={[0,.42,-.13]} s={[.43,.54,.50]} c={coat}/><Shape p={[0,.55,.22]} s={[.32,.40,.25]} c={cream}/>
  {[-1,1].map(side=><group key={side}><Shape p={[side*.35,.20,-.14]} s={[.25,.27,.32]} c={light}/><Shape p={[side*.30,.075,.26]} s={[.19,.105,.23]} c={cream}/></group>)}
  <group ref={paw} position={[-.22,.37,.28]}><Shape p={[0,-.08,.05]} s={[.125,.27,.13]} c={light}/><Shape p={[0,-.29,.12]} s={[.145,.09,.18]} c={cream}/></group>
  <Shape p={[.22,.28,.34]} s={[.125,.27,.13]} c={light}/><Shape p={[.22,.075,.42]} s={[.145,.09,.18]} c={cream}/>
  <Shape p={[0,.88,.08]} s={[.31,.31,.31]} c={light}/><mesh position={[0,.80,.08]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.28,.041,10,40]}/><meshStandardMaterial color="#6543a4" roughness={.45}/></mesh><Shape p={[0,.74,.40]} s={[.075,.08,.026]} c="#dbab59" rough={.3}/>
  <group ref={head} position={[0,1.15,.15]}>
   <Ear side={-1}/><Ear side={1}/><Costume theme={theme}/>
   <Shape p={[0,.08,0]} s={[.54,.49,.42]} c={light}/>
   <Shape p={[0,.27,.29]} s={[.15,.22,.12]} c={cream}/>
   {[-1,1].map(side=><group key={side} position={[side*.25,.06,.32]} rotation={[0,side*.24,0]}><Shape p={[0,0,0]} s={[.157,.145,.09]} c="#9c623b"/><group ref={side===-1?eyeL:eyeR}><Shape p={[0,.006,.049]} s={[.117,.112,.063]} c="#3b281e" rough={.2}/><Shape p={[0,.006,.093]} s={[.078,.082,.031]} c="#211714" rough={.12}/><Shape p={[-.032,.037,.113]} s={[.025,.025,.009]} c="#fff8e9" rough={.2}/></group><Shape p={[0,.20,-.013]} s={[.107,.041,.05]} c={coat}/></group>)}
   <Shape p={[0,-.16,.34]} s={[.32,.245,.28]} c={cream}/>
   <Shape p={[-.112,-.16,.49]} s={[.185,.135,.14]} c={cream}/><Shape p={[.112,-.16,.49]} s={[.185,.135,.14]} c={cream}/>
   <Shape p={[0,-.10,.625]} s={[.12,.075,.068]} c={nose} rough={.27}/><Shape p={[0,-.27,.40]} s={[.20,.083,.14]} c={cream}/>
   <Smile side={-1}/><Smile side={1}/>
   {quality==='high'&&[-1,1].map(side=><group key={side}>{[0,1,2].map(i=><Shape key={i} p={[side*(.40-i*.035),-.22-i*.035,.23]} s={[.115,.09,.14]} c={i===0?light:cream}/>)}</group>)}
  </group>
 </group>
}
