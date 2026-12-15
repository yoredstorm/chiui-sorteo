import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Canvas,useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {angleAt,fitLabel,TAU,pointerAt,winnerWedgeRotation} from './wheel-layout.mjs';
import {Roster} from './Roster';
import {ConfettiOverlay} from './ConfettiOverlay';
import {StageEffects,RimLights} from './StageEffects';
import {useShowAudio} from './useShowAudio';
import {themes,validTheme,type ThemeName} from './themes';
import {WinnerShare} from './WinnerShare';
import {ReactionIcon} from './ReactionIcon';
import {WinnerScene} from './WinnerScene';
import {QrCode} from './QrCode';
import {SpeakerIcon,ThemeIcon} from './Icons';
import type {Person,Room,ReactionCounts,HistoryEntry} from './types';

const REVEAL_HOLD_MS=480;
const WINNER_EXIT_MS=340;

function wheelPeople(room:Room):Person[]{
 const pool=room.draw?.pool;
 if(pool?.length){
  const byId=new Map(room.participants.map(person=>[person.id,person]));
  const mapped:Person[]=[];
  for(const id of pool){const person=byId.get(id);if(!person)return room.participants;mapped.push(person);}
  return mapped;
 }
 if(!room.draw&&room.unique_winners){
  const won=new Set(room.history.map(entry=>entry.winner.id));
  return room.participants.filter(person=>!won.has(person.id));
 }
 return room.participants;
}
function visualRoom(room:Room):Room{
 const people=wheelPeople(room);
 return people===room.participants?room:{...room,participants:people};
}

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

function Wheel({room,clock,reduced,fontsReady}:{room:Room,clock:React.RefObject<number>,reduced:boolean,fontsReady:boolean}){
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

function Fallback({room,clock,reduced=false,fontsReady=false}:{room:Room,clock:React.RefObject<number>,reduced?:boolean,fontsReady?:boolean}){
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

class GraphicsBoundary extends React.Component<{children:React.ReactNode,fallback:React.ReactNode,onFlat:(flat:boolean)=>void},{failed:boolean,attempt:number}>{
 state={failed:false,attempt:0};timer?:number;
 static getDerivedStateFromError(){return {failed:true}}
 componentDidCatch(){this.props.onFlat(true);if(this.state.attempt<1)this.timer=window.setTimeout(()=>this.setState(s=>({failed:false,attempt:s.attempt+1})),0)}
 componentDidUpdate(_:unknown,prev:{failed:boolean}){if(prev.failed&&!this.state.failed)this.props.onFlat(false)}
 componentWillUnmount(){if(this.timer)window.clearTimeout(this.timer)}
 render(){return this.state.failed?this.props.fallback:this.props.children}
}

export function Reactions({counts,send,online}:{counts?:ReactionCounts,send:(kind:'heart'|'paw')=>void,online:boolean}){
 const [cooldown,setCooldown]=useState(false);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current)},[]);
 return <div className="reactions">{(['heart','paw'] as const).map(kind=>
  <button type="button" key={kind} disabled={!online||cooldown} aria-label={kind==='heart'?'Enviar corazón':'Enviar huellita'} onClick={()=>{send(kind);setCooldown(true);timer.current=setTimeout(()=>setCooldown(false),2100)}}>
   <span aria-hidden="true" className="reaction-icon"><ReactionIcon kind={kind}/></span>
   <b key={counts?.[kind]??0}>{counts?.[kind]??0}</b>
  </button>
 )}</div>;
}

type Floater={id:number,kind:'heart'|'paw',x:number,y:number,dx:number,delay:number};
function ReactionFloats({counts,enabled,reduced}:{counts?:ReactionCounts,enabled:boolean,reduced:boolean}){
 const [floats,setFloats]=useState<Floater[]>([]);
 const prior=useRef<ReactionCounts|undefined>(counts);
 const sequence=useRef(0);
 useEffect(()=>{
  const before=prior.current;prior.current=counts;
  if(!enabled||reduced||!counts||!before)return;
  const fresh:Floater[]=[];
  for(const kind of ['heart','paw'] as const){
   const delta=Math.max(0,(counts[kind]??0)-(before[kind]??0));
   for(let i=0;i<Math.min(delta,5);i++){
    const n=sequence.current++;
    fresh.push({id:n,kind,x:22+((n*37+11)%56),y:58+((n*23+7)%28),dx:(n%2?1:-1)*(12+(n*11)%34),delay:(i%3)*70});
   }
  }
  if(!fresh.length)return;
  setFloats(active=>[...active.slice(-22),...fresh.slice(-8)]);
 },[counts,enabled,reduced]);
 if(!enabled||reduced||!floats.length)return null;
 return <div className="reaction-floats" aria-hidden="true">{floats.map(float=>
  <span key={float.id} className={'reaction-float is-'+float.kind} style={{left:`${float.x}%`,top:`${float.y}%`,animationDelay:`${float.delay}ms`,'--dx':`${float.dx}px`} as React.CSSProperties} onAnimationEnd={()=>setFloats(active=>active.filter(item=>item.id!==float.id))}>
   <ReactionIcon kind={float.kind}/>
  </span>
 )}</div>;
}

function PastWinners({entries}:{entries:HistoryEntry[]}){
 const recent=entries.slice(-3).reverse();
 if(!recent.length)return null;
 return <div className="past-winners" role="group" aria-label="Últimos ganadores">
  <span className="past-title">Últimos ganadores</span>
  <ol>{recent.map((entry,index)=><li key={entry.id}>
   <span className="past-round">#{entries.length-index}</span>
   <b>{entry.winner.name}</b>
   {entry.prize&&<small>{entry.prize}</small>}
  </li>)}</ol>
 </div>;
}

function ScreenJoin({url}:{url:string}){
 let label=url;
 try{const parsed=new URL(url);label=parsed.host+parsed.pathname;}catch{/* keep raw */}
 return <aside className="screen-join" aria-label="Unirse al directo">
  <QrCode value={url} size={116} label="Código QR para ver el sorteo en directo"/>
  <div><strong>Vive el sorteo</strong><span>Escanea para mirar y reaccionar</span><small>{label}</small></div>
 </aside>;
}

export type StageProps={
 room:Room;
 clock:React.RefObject<number>;
 online:boolean;
 react?:(kind:'heart'|'paw')=>void;
 logoUrl:string;
 presentation?:boolean;
 admin?:boolean;
 clean?:boolean;
 rehearsal?:boolean;
 qrUrl?:string;
};

type WinnerSnapshot={id:string,name:string,round:number,prize:string,count:number};
function sizeClass(name:string){return name.length>40?'is-xlong':name.length>18?'is-long':'';}

export function Stage({room,clock,online,react,logoUrl,presentation=false,admin=false,clean=false,rehearsal=false,qrUrl}:StageProps){
 const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
 useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)');const change=()=>setReduced(media.matches);media.addEventListener('change',change);return()=>media.removeEventListener('change',change)},[]);
 const [canvasKey,setCanvasKey]=useState(0);
 const [flatMode,setFlatMode]=useState(false);
 const [fontsReady,setFontsReady]=useState(false);
 const [tick,setTick]=useState(Date.now());
 useEffect(()=>{const id=setInterval(()=>setTick(Date.now()),100);return()=>clearInterval(id)},[]);
 useEffect(()=>{
  let active=true;
  const fonts=document.fonts;
  if(!fonts){setFontsReady(true);return;}
  fonts.ready.then(()=>{if(active)setFontsReady(true)}).catch(()=>{if(active)setFontsReady(true)});
  return()=>{active=false};
 },[]);
 const t=tick+clock.current,d=room.draw;
 const remaining=d?Math.max(0,Math.ceil((d.spin_at-t)/1000)):0;
 const done=room.status==='COMPLETED';
 const active=room.status==='COUNTDOWN'||room.status==='SPINNING'||room.status==='REVEALING';
 const visual=visualRoom(room);
 const theme=validTheme(room.theme);
 const inPlay=room.unique_winners?room.participants.filter(person=>room.history.every(entry=>entry.winner.id!==person.id)).length:room.participants.length;
 const wheelCount=visual.participants.length;
 const winnerName=d?.winner?.name??'';
 const winnerSize=sizeClass(winnerName);
 const round=done?Math.max(1,room.history.length):room.history.length+1;
 const roundPrize=String(d?.prize??'').trim();
 const upcomingPrize=String(room.prize??'').trim();

 const [revealedId,setRevealedId]=useState<string|null>(null);
 const [leaving,setLeaving]=useState<WinnerSnapshot|null>(null);
 const lastWinnerRef=useRef<WinnerSnapshot|null>(null);
 const prevStatusRef=useRef(room.status);

 useEffect(()=>{
  if(!done||!d?.winner)return;
  if(revealedId===d.id)return;
  if(reduced){setRevealedId(d.id);return;}
  const timer=window.setTimeout(()=>setRevealedId(d.id),REVEAL_HOLD_MS);
  return ()=>window.clearTimeout(timer);
 },[done,d?.id,d?.winner,reduced,revealedId]);

 useEffect(()=>{
  if(done&&d?.winner)lastWinnerRef.current={id:d.id,name:d.winner.name,round:Math.max(1,room.history.length),prize:roundPrize,count:wheelCount};
 },[done,d?.id,d?.winner,room.history.length,roundPrize,wheelCount]);

 useLayoutEffect(()=>{
  const previous=prevStatusRef.current;
  prevStatusRef.current=room.status;
  if(previous==='COMPLETED'&&room.status==='COUNTDOWN'&&!reduced&&lastWinnerRef.current){
   setLeaving(lastWinnerRef.current);
   const timer=window.setTimeout(()=>setLeaving(null),WINNER_EXIT_MS);
   return ()=>window.clearTimeout(timer);
  }
  setLeaving(null);
 },[room.status,reduced]);

 const showWinner=!!(done&&d?.winner&&(reduced||revealedId===d.id));
 const revealHold=done&&!!d?.winner&&!showWinner&&!leaving;
 const countdownMode=room.status==='COUNTDOWN'&&!leaving;
 const bridge=countdownMode&&remaining>3;
 const countdownVisible=countdownMode&&!bridge;
 const audioStatus=revealHold?'REVEALING':room.status;
 const chimeRemaining=countdownVisible&&remaining>0?remaining:0;
 const audio=useShowAudio(audioStatus,chimeRemaining,room.draw,wheelCount,clock,theme,!presentation||rehearsal);

 const phase=leaving?'leaving':revealHold?'reveal':done?'winner':room.status==='COUNTDOWN'?(bridge?'bridge':'countdown'):room.status.toLowerCase();
 const spinningPhase=room.status==='SPINNING'||room.status==='REVEALING';
 const liveMessage=!online?'Sin conexión. Reintentando…':leaving?`Comenzando ronda ${round}`:revealHold?'La suerte ha hablado':showWinner&&d?.winner?'Tenemos ganador: '+d.winner.name:room.status==='COUNTDOWN'?`Cuenta atrás de la ronda ${round}`:room.status==='SPINNING'?'La ruleta está girando':room.status==='REVEALING'?'La ruleta está por detenerse':room.status==='WAITING'?(room.participants.length<2?'Aún no hay participantes suficientes':'Esperando el inicio del sorteo'):'Sorteo en curso';
 const compactRoster=done||active||revealHold||!!leaving;
 const showPastWinners=!admin&&room.history.length>0&&!showWinner&&!revealHold&&!leaving&&!countdownVisible;
 const showJoin=presentation&&!clean&&!rehearsal&&!leaving&&!revealHold&&!showWinner&&room.status==='WAITING'&&!!qrUrl;
 const flat=<Fallback room={visual} clock={clock} reduced={reduced} fontsReady={fontsReady}/>;

 return <main className={`stage${presentation?' stage-presentation':''}${admin?' stage-admin':''}${clean?' is-clean':''}${rehearsal?' is-rehearsal':''}`} data-phase={phase} data-theme={theme}>
  {presentation&&<>
   <div className="screen-brand" aria-hidden="true"><img src={logoUrl} alt="" width={56} height={56} decoding="async"/><span>CHIHUI <b>SORTEO</b></span></div>
   <div className={'screen-live'+(online?' is-on':' is-off')}><i aria-hidden="true"/>{online?'EN DIRECTO':'RECONECTANDO'}</div>
  </>}
  <section className="wheel-area">
   <div className="stage-spotlight" aria-hidden="true"/>
   <div className="halo"/>
   <div className="wheel">
    <GraphicsBoundary fallback={flat} onFlat={setFlatMode}>
     <Canvas key={canvasKey} shadows="soft" camera={{position:[0,0,10.5],fov:42}} dpr={[1,1.8]} gl={{alpha:true,antialias:true,powerPreference:'high-performance'}} onCreated={({gl,scene})=>{gl.setClearColor(0x000000,0);gl.toneMappingExposure=.82;scene.background=null;const canvas=gl.domElement;const lost=(event:Event)=>{event.preventDefault()};const restored=()=>setCanvasKey(key=>key+1);canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);}} fallback={flat}>
      <StageEffects draw={room.draw} clock={clock} reduced={reduced} quality="high" theme={theme} clean={clean} celebrationDelay={reduced?0:REVEAL_HOLD_MS}/>
      <Wheel room={visual} clock={clock} reduced={reduced} fontsReady={fontsReady}/>
     </Canvas>
    </GraphicsBoundary>
   </div>
   {flatMode&&<div className="stage-badge"><i/> Modo 2D</div>}
   {countdownVisible&&<div className="countdown-display" aria-hidden="true"><span key={remaining} className="countdown-number">{remaining>0?remaining:'¡Ya!'}</span></div>}
   <ReactionFloats key={room.event_id??'legacy'} counts={room.reactions} enabled={!admin&&!rehearsal} reduced={reduced}/>
  </section>
  <section className="show" data-phase={phase}>
   <p className="sr-only" role="status" aria-live="polite">{liveMessage}</p>
   {leaving ? (
    <div className="winner-moment is-leaving" data-theme={theme} aria-hidden="true">
     <WinnerScene theme={theme}/>
     <div className="winner-kicker"><span>Ganador</span><i aria-hidden="true"/><span>Ronda {leaving.round}</span></div>
     <div className={'winner-leaving-name '+sizeClass(leaving.name)}>{leaving.name}</div>
     {leaving.prize&&<p className="winner-prize">Premio: {leaving.prize}</p>}
     <p className="winner-meta">Elegido entre {leaving.count} participantes</p>
    </div>
   ) : revealHold ? (
    <div className="reveal-silence" aria-hidden="true">
     <div className="winner-kicker"><span>Ronda {round}</span><i/><span>Resultado</span></div>
     <p className="reveal-silence-text">La suerte ha hablado…</p>
    </div>
   ) : showWinner&&d?.winner ? (
    <>
     <div className="winner-moment" data-theme={theme}>
      <WinnerScene theme={theme}/>
      <div className="winner-kicker"><span>Ganador</span><i aria-hidden="true"/><span>Ronda {round}</span></div>
      <div className={'winner-result '+winnerSize} role="heading" aria-level={1}>{d.winner.name}</div>
      {roundPrize&&<p className="winner-prize">Premio: {roundPrize}</p>}
      <p className="winner-meta">Elegido entre {wheelCount} participantes</p>
     </div>
     {!presentation&&<div className="winner-actions">
      {react&&<WinnerShare key={d.id+':'+theme+':'+roundPrize} name={d.winner.name} theme={theme} logoUrl={logoUrl} prize={roundPrize}/>}
      {!admin&&<button type="button" className="stage-button" aria-pressed={audio.enabled} onClick={()=>void audio.toggle()}><SpeakerIcon on={audio.enabled}/><span>{audio.enabled?"Sonido activado":"Activar sonido"}</span></button>}
      {react&&<Reactions key={room.event_id??"legacy"} counts={room.reactions} send={react} online={online}/>}
     </div>}
    </>
   ) : countdownMode ? (
    bridge ? (
     <div className="ritual-panel bridge-panel">
      <div className="eyebrow">SIGUIENTE RONDA</div>
      <h1 className="bridge-title">Ronda {round}</h1>
      <p className="phase-status">{wheelCount} en juego</p>
      {roundPrize&&<p className="round-prize"><span>Premio</span>{roundPrize}</p>}
      <p className="phase-hint">Preparando la cuenta atrás…</p>
     </div>
    ) : (
     <div className="ritual-panel countdown-panel">
      <div className="show-kicker"><span>Ronda {round}</span><i aria-hidden="true"/><span>Cuenta atrás</span></div>
      <h1 className="countdown-title">¡Prepárate!</h1>
      <p className="phase-status">La rueda está a punto de girar</p>
      {roundPrize&&<p className="round-prize"><span>Premio</span>{roundPrize}</p>}
      <div className="countdown-pips" aria-hidden="true">{[3,2,1].map(value=><i key={value} className={value<=remaining?'is-on':''}/>)}</div>
     </div>
    )
   ) : spinningPhase ? (
    <>
     <div className="spin-panel">
      <div className="show-kicker"><span>Ronda {round}</span><i aria-hidden="true"/><span>En juego</span></div>
      <h1>{room.status==='REVEALING'?'¡Cada giro cuenta!':'¡CHIHUI está girando!'}</h1>
      {roundPrize&&<p className="round-prize"><span>Premio</span>{roundPrize}</p>}
      <p className="phase-status">{room.status==='REVEALING'?'La rueda está por detenerse…':'La suerte está en marcha…'}</p>
      <div className="phase-meta"><span>{inPlay} {room.unique_winners?'en la ruleta':'participantes'}</span><span>{room.viewers} espectadores</span></div>
     </div>
     {!presentation&&!admin&&<div className="stage-secondary">
      <button type="button" className="stage-button" aria-pressed={audio.enabled} onClick={()=>void audio.toggle()}><SpeakerIcon on={audio.enabled}/><span>{audio.enabled?"Sonido activado":"Activar sonido"}</span></button>
      {react&&<Reactions key={room.event_id??"legacy"} counts={room.reactions} send={react} online={online}/>}
     </div>}
    </>
   ) : (
    <>
     <div className="waiting-panel">
      <div className="eyebrow"><span className="eyebrow-icon" aria-hidden="true"><ThemeIcon theme={theme}/></span>LA SUERTE TIENE CUATRO PATITAS<span className="eyebrow-icon" aria-hidden="true"><ThemeIcon theme={theme}/></span></div>
      <h1>¡Que gane la suerte!</h1>
      {upcomingPrize&&<p className="round-prize"><span>Premio</span>{upcomingPrize}</p>}
      <div className="result phase-result">{!online?'Conectando al evento…':room.participants.length<2?'Esperando participantes…':'Esperando al administrador…'}</div>
      <div className="stats"><div><b>{inPlay}</b><small>{room.unique_winners?'En la ruleta':'Participantes'}</small></div><div><b>{room.viewers}</b><small>Espectadores</small></div></div>
     </div>
     {!presentation&&!admin&&<div className="stage-secondary">
      {react&&<Reactions key={room.event_id??"legacy"} counts={room.reactions} send={react} online={online}/>}
      <div className="stage-tools"><button type="button" className="stage-button" aria-pressed={audio.enabled} onClick={()=>void audio.toggle()}><SpeakerIcon on={audio.enabled}/><span>{audio.enabled?"Sonido activado":"Activar sonido"}</span></button></div>
     </div>}
    </>
   )}
   {showPastWinners&&<PastWinners entries={room.history}/>}
   {showWinner&&!reduced&&!clean&&d&&<ConfettiOverlay key={d.id} id={d.id} finishAt={d.finish_at} clock={clock} theme={theme}/>}
   {showJoin&&qrUrl&&<ScreenJoin url={qrUrl}/>}
   {!admin&&!presentation&&<Roster key={compactRoster?'compact':'open'} participants={room.participants} history={room.history} uniqueWinners={!!room.unique_winners} collapsed={compactRoster}/>}
   {!admin&&!presentation&&<div className="foot">{online?'● Conexión en directo':'○ Reconectando'} · Resultados oficiales</div>}
  </section>
 </main>;
}
