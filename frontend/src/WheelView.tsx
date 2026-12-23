import React,{useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {angleAt,fitLabel,pointerAt,TAU,winnerWedgeRotation} from './wheel-layout.mjs';
import {RimLights} from './StageEffects';
import {themes,validTheme,type ThemeName} from './themes';
import type {Person,Room} from './types';

function wheelTexture(people:Person[],theme:ThemeName){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=2048;
 const c=canvas.getContext('2d')!,n=Math.max(people.length,1),r=990,step=TAU/n;
 c.translate(1024,1024);
 if(!people.length){
  const colors=themes[theme];
  const bg=c.createRadialGradient(0,0,80,0,0,r);bg.addColorStop(0,colors.stage);bg.addColorStop(1,colors.background);c.fillStyle=bg;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();
  c.save();c.strokeStyle=colors.accent+'66';c.lineWidth=5;c.setLineDash([3,24]);c.beginPath();c.arc(0,0,800,0,TAU);c.stroke();c.setLineDash([]);c.strokeStyle=colors.bulbs[0]+'55';c.lineWidth=3;c.beginPath();c.arc(0,0,560,0,TAU);c.stroke();c.restore();
  c.textAlign='center';c.textBaseline='middle';
  c.fillStyle=colors.accent+'cc';c.fillRect(-36,-462,72,4);
  c.fillStyle='#fff7e8';c.font='800 190px "Bricolage Grotesque", system-ui, sans-serif';c.fillText('CHIHUI',0,-340);
  c.fillStyle=colors.bulbs[0];c.fillRect(-70,424,140,4);
  c.font='800 58px "Manrope", system-ui, sans-serif';c.fillText('EN ESPERA',0,350);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return tex;
 }
 for(let i=0;i<n;i++){
  const a=-Math.PI/2+i*step;
  c.beginPath();c.moveTo(0,0);c.arc(0,0,r,a-step/2,a+step/2);c.closePath();
  const colors=themes[theme].colors,color=colors[i%colors.length],g=c.createRadialGradient(0,0,100,0,0,r);g.addColorStop(0,color+'cf');g.addColorStop(.7,color);g.addColorStop(1,color);c.fillStyle=g;c.fill();
  c.strokeStyle='#ffe9b5';c.lineWidth=Math.min(6,800/n);if(n===1){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}else c.stroke();
  const person=people[i];
  const label=n>100?String(i+1):(person?.alias?.trim()||person?.name||'CHIHUI');
  const font=(s:number)=>'800 '+s+'px "Bricolage Grotesque", system-ui, sans-serif';
  const fit=fitLabel(label,n,(value:string,size:number)=>{c.font=font(size);return c.measureText(value).width});
  c.save();c.rotate(a);c.translate(fit.radius,0);if(!fit.radial)c.rotate(Math.PI/2);else c.rotate(Math.PI);
  c.font=font(fit.font);c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=Math.max(1,fit.font*.075);c.strokeStyle='#1a1230aa';c.fillStyle='#fffaf1';
  fit.lines.forEach((line:string,j:number)=>{const y=(j-(fit.lines.length-1)/2)*fit.font*1.18;c.strokeText(line,0,y);c.fillText(line,0,y)});
  c.restore();
 }
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return tex;
}

export function Wheel({room,clock,reduced,fontsReady}:{room:Room,clock:React.RefObject<number>,reduced:boolean,fontsReady:boolean}){
 const group=useRef<THREE.Group>(null!);
 const key=room.participants.map(person=>person.id+':'+person.name+':'+(person.alias??'')).join(',')+'|'+fontsReady;
 const theme=validTheme(room.theme);
 const texture=useMemo(()=>wheelTexture(room.participants,theme),[key,theme]);
 const hub=useMemo(()=>{const geo=new THREE.LatheGeometry([.02,0,.18,.015,.36,.035,.4,.058,.26,.086,.07,.102].reduce<THREE.Vector2[]>((pts,value,index,all)=>{if(index%2===0)pts.push(new THREE.Vector2(value,all[index+1]));return pts},[]),40);geo.rotateX(Math.PI/2);return geo},[]);
 const pointer=useMemo(()=>new THREE.LatheGeometry([.001,.225,.038,.12,.076,.02,.12,-.05,.038,-.012,.046,-.16,.076,-.24].reduce<THREE.Vector2[]>((pts,value,index,all)=>{if(index%2===0)pts.push(new THREE.Vector2(value,all[index+1]));return pts},[]),28),[]);
 useEffect(()=>()=>texture.dispose(),[texture]);
 useEffect(()=>()=>{hub.dispose();pointer.dispose()},[hub,pointer]);
 const n=room.participants.length,step=TAU/Math.max(n,1);
 const wedge=useMemo(()=>new THREE.RingGeometry(.42,2.37,Math.max(6,Math.ceil(96/Math.max(n,1))),1,Math.PI/2-step/2,step),[n,step]);
 useEffect(()=>()=>wedge.dispose(),[wedge]);
 const pegs=useMemo(()=>n>=2&&n<=80?Array.from({length:n},(_,i)=>{const a=Math.PI/2-i*step+step/2;return [Math.cos(a)*2.37,Math.sin(a)*2.37,.28] as [number,number,number]}):[],[n,step]);
 const flicker=useRef<THREE.Group>(null!),glow=useRef<THREE.Mesh>(null!),glowMaterial=useRef<THREE.MeshBasicMaterial>(null!);
 const edgeMaterial=useMemo(()=>new THREE.MeshBasicMaterial({color:themes[theme].bulbs[1],transparent:true,depthWrite:false,toneMapped:false}),[theme]);
 useEffect(()=>()=>edgeMaterial.dispose(),[edgeMaterial]);
 useFrame(()=>{
  if(!group.current||!flicker.current||!glow.current||!glowMaterial.current)return;
  const t=Date.now()+clock.current,angle=angleAt(room.draw,n,t);
  group.current.rotation.z=angle;
  flicker.current.rotation.z=reduced?0:pointerAt(room.draw,n,t);
  const age=room.draw?(t-room.draw.finish_at)/1000:-1;
  const show=n>=2&&room.status==='COMPLETED'&&age>=0;
  glow.current.visible=show;
  if(show){glow.current.rotation.z=winnerWedgeRotation(room.draw,n,t);const pulse=reduced?.5:Math.sin(age*5)**2;glowMaterial.current.opacity=.1+.1*pulse;edgeMaterial.opacity=.55+.45*pulse}
 });
 const metal=themes[theme].metal;
 const edges=n>=2?[Math.PI/2-step/2,Math.PI/2+step/2]:[];
 return <>
  <mesh ref={glow} geometry={wedge} position={[0,0,.16]} visible={false} renderOrder={2}>
   <meshBasicMaterial ref={glowMaterial} color={themes[theme].bulbs[1]} transparent opacity={.15} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false}/>
   <mesh position={[0,0,.005]} rotation={[0,0,Math.PI/2-step/2]} material={edgeMaterial}><torusGeometry args={[2.34,.035,6,Math.max(8,Math.ceil(64/Math.max(n,1))),step]}/></mesh>
   {edges.map(a=><mesh key={a} position={[Math.cos(a)*1.395,Math.sin(a)*1.395,.005]} rotation={[0,0,a]} material={edgeMaterial}><planeGeometry args={[1.95,.06]}/></mesh>)}
  </mesh>
  <group ref={group}>
   {pegs.map((p,i)=><mesh key={i} position={p} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.026,.03,.12,10]}/><meshStandardMaterial color={metal} metalness={.85} roughness={.25}/></mesh>)}
   <mesh rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[2.58,2.58,.24,96]}/><meshPhysicalMaterial color={metal} metalness={.9} roughness={.26} clearcoat={.35} clearcoatRoughness={.42} envMapIntensity={.8}/></mesh>
   <mesh position={[0,0,.14]}><circleGeometry args={[2.45,128]}/><meshBasicMaterial map={texture} toneMapped={false}/></mesh>
   <mesh position={[0,0,.18]}><torusGeometry args={[2.49,.075,16,128]}/><meshPhysicalMaterial color={metal} metalness={.92} roughness={.22} clearcoat={.5} clearcoatRoughness={.34} envMapIntensity={.85}/></mesh>
   <mesh position={[0,0,-.08]}><torusGeometry args={[2.52,.02,8,96]}/><meshStandardMaterial color={metal} metalness={.75} roughness={.38}/></mesh>
   <RimLights draw={room.draw} clock={clock} reduced={reduced} theme={theme}/>
   <mesh geometry={hub} position={[0,0,.168]}><meshPhysicalMaterial color={metal} metalness={.84} roughness={.24} clearcoat={.4} clearcoatRoughness={.32}/></mesh>
   <mesh position={[0,0,.29]}><sphereGeometry args={[.07,18,14]}/><meshPhysicalMaterial color={themes[theme].accent} roughness={.28} metalness={.05} clearcoat={.7} clearcoatRoughness={.18}/></mesh>
  </group>
  <group ref={flicker} position={[0,2.84,.36]}><mesh geometry={pointer} position={[0,-.27,0]} rotation={[0,0,Math.PI]}><meshPhysicalMaterial color="#ffe6b0" metalness={.35} roughness={.32} clearcoat={.25} clearcoatRoughness={.35}/></mesh></group>
  <mesh position={[0,2.84,.36]}><sphereGeometry args={[.055,14,10]}/><meshStandardMaterial color={metal} metalness={.7} roughness={.3}/></mesh>
 </>;
}

export function WheelFallback({room,clock,reduced=false,fontsReady=false}:{room:Room,clock:React.RefObject<number>,reduced?:boolean,fontsReady?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null!);
 useEffect(()=>{
  const theme=validTheme(room.theme),bulbs=themes[theme].bulbs;
  const tex=wheelTexture(room.participants,theme);const img=tex.image;
  const c=ref.current.getContext('2d')!;let id:number;
  const draw=()=>{
   const t=Date.now()+clock.current,a=angleAt(room.draw,room.participants.length,t),d=room.draw;
   const spinning=!!d&&t>=d.spin_at&&t<d.finish_at,won=!!d&&t>=d.finish_at&&t<d.finish_at+6000;
   c.clearRect(0,0,600,600);
   c.save();c.translate(300,300);c.rotate(-a);c.drawImage(img,-284,-284,568,568);
   c.lineWidth=14;c.strokeStyle=themes[theme].metal;c.beginPath();c.arc(0,0,284,0,TAU);c.stroke();
   for(let i=0;i<24;i++){
    const w=reduced?.85:won?((Math.floor(t/140)+i)%2?1:.15):spinning?(.5+.5*Math.sin(i*TAU/4-t*.018))**3:.3+.7*(.5+.5*Math.sin(i*TAU/8-t*.0026))**2;
    const b=i*TAU/24,x=Math.cos(b)*284,y=Math.sin(b)*284;
    c.globalAlpha=1;c.shadowBlur=0;c.fillStyle='#2a1b33';c.beginPath();c.arc(x,y,10,0,TAU);c.fill();
    c.globalAlpha=.35+.65*w;c.shadowColor=bulbs[i%bulbs.length];c.shadowBlur=28*w;c.fillStyle=bulbs[i%bulbs.length];c.beginPath();c.arc(x,y,8,0,TAU);c.fill();
    c.shadowBlur=0;c.globalAlpha=w;c.fillStyle='#fffbe8';c.beginPath();c.arc(x-2,y-2,3,0,TAU);c.fill();
   }
   c.restore();c.globalAlpha=1;c.shadowBlur=0;
   if(d&&room.status==='COMPLETED'&&room.participants.length>=2){
    const step=TAU/room.participants.length;
    const offset=winnerWedgeRotation(d,room.participants.length,t);
    c.save();c.translate(300,300);c.rotate(-offset);
    c.beginPath();c.moveTo(0,0);c.arc(0,0,267,-Math.PI/2-step/2,-Math.PI/2+step/2);c.closePath();
    c.fillStyle='#ffe7a82b';c.fill();c.strokeStyle='#ffe7a8';c.lineWidth=2;c.stroke();c.restore();
   }
   c.save();c.translate(300,3);c.rotate(reduced?0:-pointerAt(d,room.participants.length,t));
   c.fillStyle='#ffe5a3';c.beginPath();c.moveTo(-16,0);c.lineTo(16,0);c.lineTo(0,37);c.closePath();c.fill();c.restore();
   id=requestAnimationFrame(draw);
  };
  draw();return()=>{cancelAnimationFrame(id);tex.dispose()};
 },[room,clock,reduced,fontsReady]);
 return <canvas ref={ref} width={600} height={600} className="fallback"/>;
}
