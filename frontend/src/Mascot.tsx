import React,{useEffect,useMemo,useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {themes,type ThemeName} from './themes';
import type {Intensity} from './types';

const MASCOT_URL=new URL('./assets/mascot-chihuahua.glb',import.meta.url).href;
const BASE=[2.72,-2.62,1.12] as const;

function makeSign(round:number,theme:ThemeName){
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=300;
 const c=canvas.getContext('2d');if(!c)return null;
 const colors=themes[theme];
 const r=(x:number,y:number,w:number,h:number,radius:number)=>{c.beginPath();c.roundRect(x,y,w,h,radius);};
 c.clearRect(0,0,640,300);
 r(14,14,612,272,44);c.fillStyle='#1b1230ee';c.fill();c.lineWidth=8;c.strokeStyle=colors.bulbs[0];c.stroke();
 r(32,32,576,236,30);c.lineWidth=2;c.strokeStyle=colors.accent+'88';c.stroke();
 c.textAlign='center';c.textBaseline='middle';c.fillStyle=colors.bulbs[0];c.font='800 38px Manrope, system-ui, sans-serif';c.fillText('RONDA',320,86);
 c.fillStyle='#fff8e9';c.font='800 142px "Bricolage Grotesque", system-ui, sans-serif';c.fillText(String(round),320,190);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}

type Nodes={root:THREE.Object3D,head:THREE.Object3D|null,earL:THREE.Object3D|null,earR:THREE.Object3D|null,armL:THREE.Object3D|null,armR:THREE.Object3D|null,tail:THREE.Object3D|null};

export function Mascot({phase,round,reduced,theme,intensity='show'}:{phase:string,round:number,reduced:boolean,theme:ThemeName,intensity?:Intensity}){
 const [scene,setScene]=useState<THREE.Group|null>(null);
 const nodes=useRef<Nodes|null>(null);
 useEffect(()=>{
  let active=true;
  const loader=new GLTFLoader();
  loader.load(MASCOT_URL,gltf=>{
   if(!active){gltf.scene.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh){m.geometry?.dispose();(Array.isArray(m.material)?m.material:[m.material]).forEach(mat=>mat.dispose());}});return;}
   const root=gltf.scene;
   const find=(name:string)=>root.getObjectByName(name)??null;
   nodes.current={root,head:find('Head'),earL:find('EarL'),earR:find('EarR'),armL:find('ArmL'),armR:find('ArmR'),tail:find('Tail')};
   setScene(root);
  },undefined,()=>{/* optional host: ignore missing asset */});
  return()=>{active=false;};
 },[]);
 useEffect(()=>()=>{
  if(!scene)return;
  scene.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh){m.geometry?.dispose();(Array.isArray(m.material)?m.material:[m.material]).forEach(mat=>mat.dispose());}});
 }, [scene]);
 const sign=useMemo(()=>{
  if(phase!=='bridge'&&phase!=='leaving')return null;
  return makeSign(round,theme);
 },[phase,round,theme]);
 useEffect(()=>()=>{sign?.dispose();},[sign]);
 useFrame(()=>{
  const current=nodes.current;if(!current)return;
  const {root,head:headNode,earL:earLNode,earR:earRNode,armL:armLNode,armR:armRNode,tail:tailNode}=current;
  const t=performance.now()/1000;
  root.rotation.set(0,0,0);
  const baseArmL=reduced?-.28:0, baseArmR=reduced?.28:0;
  let armL=baseArmL,armR=baseArmR,armLX=0,armRX=0,headY=0,headZ=0,bob=0,sway=0;
  const signMode=phase==='bridge'||phase==='leaving';
  const cheer=phase==='winner'||phase==='reveal';
  const point=phase==='countdown';
  const hide=phase==='spinning';
  const peek=phase==='revealing';
  const active=hide||peek;
  if(reduced){
   if(signMode){armL=-2.05;armR=2.05;}
   if(cheer){armL=-1.9;armR=1.9;}
   if(point){armL=-2.05;headY=-.28;}
   if(hide){armL=-2.85;armR=2.85;armLX=1.15;armRX=1.15;}
   if(peek){armL=-2.55;armR=1.85;armLX=1.02;armRX=.42;headY=-.16;}
  }else if(signMode){
   bob=Math.sin(t*2.4)*.025;armL=-2.55+Math.sin(t*2.4)*.05;armR=2.55-Math.sin(t*2.4)*.05;headZ=Math.sin(t*2.4)*.04;
  }else if(point){
   bob=Math.sin(t*3.2)*.02;armL=-2.25+Math.sin(t*5.2)*.08;armR=.35;headY=-.36;headZ=.03;
  }else if(cheer){
   const hop=phase==='winner'?(intensity==='gala'?.16:.11):.05;
   bob=Math.abs(Math.sin(t*(intensity==='gala'?6.2:5.2)))*hop;
   armL=-2.45+Math.sin(t*7)*.16;armR=2.45-Math.sin(t*7)*.16;headZ=Math.sin(t*5.2)*.07;sway=Math.sin(t*2.6)*.035;
  }else if(hide){
   bob=Math.abs(Math.sin(t*4.2))*.03;armL=-2.95+Math.sin(t*3.1)*.04;armR=2.95-Math.sin(t*3.1)*.04;armLX=1.22;armRX=1.22;headZ=Math.sin(t*2.2)*.03;
  }else if(peek){
   bob=Math.sin(t*5.4)*.02;armL=-2.72+Math.sin(t*4.4)*.05;armR=1.95+Math.sin(t*6.2)*.12;armLX=1.08;armRX=.48;headY=-.2;headZ=.06;
  }else{
   bob=Math.sin(t*1.7)*.02;armL=-.05+Math.sin(t*1.5)*.06;armR=.05-Math.sin(t*1.5)*.06;headZ=Math.sin(t*1.1)*.04;headY=Math.sin(t*.7)*.08;
  }
  root.position.set(0,bob,0);
  root.rotation.z=sway;
  if(armLNode){armLNode.rotation.z=armL;armLNode.rotation.x=armLX;}
  if(armRNode){armRNode.rotation.z=armR;armRNode.rotation.x=armRX;}
  if(headNode){headNode.rotation.y=headY;headNode.rotation.z=headZ;}
  if(earLNode)earLNode.rotation.z=-.3+(reduced?0:Math.sin(t*3.4)*.05+(cheer?.12:0));
  if(earRNode)earRNode.rotation.z=.3-(reduced?0:Math.sin(t*3.4+.6)*.05+(cheer?.12:0));
  if(tailNode)tailNode.rotation.z=reduced?0:Math.sin(t*(cheer?11:active?8:4))*(cheer?.55:.32);
 });
 if(!scene)return null;
 const hide=phase==='spinning';
 const peek=phase==='revealing';
 return <group position={[BASE[0],BASE[1],BASE[2]]} rotation={[0,-.24,0]} scale={.76}>
  <primitive object={scene}/>
  {(hide||peek)&&<>
   <mesh position={[-.15,1.2,.34]} scale={[1,.82,1.05]}>
    <sphereGeometry args={[.09,16,12]}/>
    <meshStandardMaterial color="#fff1dc" roughness={.86}/>
   </mesh>
   <mesh position={[peek?.2:.15,peek?1.05:1.2,.34]} scale={[1,.82,1.05]}>
    <sphereGeometry args={[.09,16,12]}/>
    <meshStandardMaterial color="#fff1dc" roughness={.86}/>
   </mesh>
  </>}
  {sign&&<mesh position={[0,2.28,.08]}>
   <planeGeometry args={[1.22,.58]}/>
   <meshBasicMaterial map={sign} transparent depthWrite={false} toneMapped={false}/>
  </mesh>}
 </group>;
}
