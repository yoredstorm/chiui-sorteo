import React, {useState,useEffect,useRef,useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas,useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import './styles.css';
import {angleAt,fitLabel,TAU} from './wheel-layout.mjs';
import {History} from './History';
import {Roster} from './Roster';
import {ConfettiOverlay} from './ConfettiOverlay';
import {AmbientBackdrop,ThemeGarland} from './Ambient';
import {StageEffects,RimLights} from './StageEffects';
import {useShowAudio} from './useShowAudio';
import {themes,validTheme,type ThemeName} from './themes';
import {shareWinner} from './share-card';

type Person={id:string,name:string};
type Draw={id:string,spin_at:number,land_at:number,finish_at:number,winner_index?:number,winner?:Person,pool?:string[]};
type Room={revision:number,event_id?:string,status:string,participants:Person[],draw:Draw|null,history:{id:string,winner:Person,finish_at:number}[],viewers:number,server_time:number,theme?:ThemeName,reactions?:{heart:number,paw:number},unique_winners?:boolean};
const EMPTY:Room={revision:0,status:'WAITING',participants:[],draw:null,history:[],viewers:0,server_time:Date.now()};
function wheelPeople(room:Room):Person[]{
  const pool=room.draw?.pool;
  if(pool?.length){
    const byId=new Map(room.participants.map(p=>[p.id,p]));
    const mapped:Person[]=[];
    for(const id of pool){const person=byId.get(id);if(!person)return room.participants;mapped.push(person);}
    return mapped;
  }
  if(!room.draw&&room.unique_winners){const won=new Set(room.history.map(h=>h.winner.id));return room.participants.filter(p=>!won.has(p.id));}
  return room.participants;
}
function visualRoom(room:Room):Room{const people=wheelPeople(room);return people===room.participants?room:{...room,participants:people};}
function visitor(){let id=localStorage.getItem('chiui-visitor');if(!id){id=globalThis.crypto?.randomUUID?.() ?? Date.now()+'-'+Math.random();localStorage.setItem('chiui-visitor',id)}return id;}
function useLive(admin:boolean){const [room,setRoom]=useState(EMPTY),[online,setOnline]=useState(false);const clock=useRef(0),socket=useRef<WebSocket|null>(null);useEffect(()=>{let ws:WebSocket,closed=false,retry=0;let timer:ReturnType<typeof setTimeout>;let heartbeat:ReturnType<typeof setInterval>;const connect=()=>{if(closed)return;ws=new WebSocket((location.protocol==='https:'?'wss':'ws')+'://'+location.host+'/ws/live?visitor='+encodeURIComponent(visitor())+'&mode='+(admin?'admin':'viewer'));socket.current=ws;ws.onopen=()=>{setOnline(true);retry=0;heartbeat=setInterval(()=>{if(ws.readyState===1)ws.send('heartbeat')},10000)};ws.onmessage=e=>{const state:Room=JSON.parse(e.data);clock.current=state.server_time-Date.now();setRoom(state)};ws.onclose=()=>{setOnline(false);clearInterval(heartbeat);if(!closed)timer=setTimeout(connect,Math.min(10000,500*2**retry++))};ws.onerror=()=>ws.close()};connect();return()=>{closed=true;clearTimeout(timer);clearInterval(heartbeat);ws?.close()}},[admin]);return {room,online,clock,react:(kind:'heart'|'paw')=>{if(socket.current?.readyState===1)socket.current.send('reaction:'+kind)}};}
const LOGO=new URL('./assets/amigos-chihuis.webp',import.meta.url).href;
function Logo(){return <img className="brand-logo" src={LOGO} width={320} height={320} alt="Amigos Chihuis" decoding="async"/>}
function wheelTexture(people:Person[],theme:ThemeName){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=2048;
 const c=canvas.getContext('2d')!,n=Math.max(people.length,1),r=990,step=TAU/n;
 c.translate(1024,1024);
 for(let i=0;i<n;i++){
  const a=-Math.PI/2+i*step;
  c.beginPath();c.moveTo(0,0);c.arc(0,0,r,a-step/2,a+step/2);c.closePath();
  const colors=themes[theme].colors,color=colors[i%colors.length],g=c.createRadialGradient(0,0,100,0,0,r);g.addColorStop(0,color+'cf');g.addColorStop(.7,color);g.addColorStop(1,color);c.fillStyle=g;c.fill();
  c.strokeStyle='#ffe9b5';c.lineWidth=Math.min(6,800/n);if(n===1){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}else c.stroke();
  const label=n>100?String(i+1):people[i]?.name??'CHIHUI';
  const font=(s:number)=>'900 '+s+'px system-ui, sans-serif';
  const fit=fitLabel(label,n,(value:string,size:number)=>{c.font=font(size);return c.measureText(value).width});
  c.save();c.rotate(a);c.translate(fit.radius,0);if(!fit.radial)c.rotate(Math.PI/2);else c.rotate(Math.PI);
  c.font=font(fit.font);c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=Math.max(1,fit.font*.075);c.strokeStyle='#1a1230aa';c.fillStyle='#fffaf1';
  fit.lines.forEach((line:string,j:number)=>{const y=(j-(fit.lines.length-1)/2)*fit.font*1.18;c.strokeText(line,0,y);c.fillText(line,0,y)});
  c.restore();
 }
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return tex;
}
function Wheel({room,clock,reduced}:{room:Room,clock:React.RefObject<number>,reduced:boolean}){
 const group=useRef<THREE.Group>(null!);
 const key=room.participants.map(p=>p.id).join(',');
 const theme=validTheme(room.theme);
 const texture=useMemo(()=>wheelTexture(room.participants,theme),[key,theme]);
 const hub=useMemo(()=>{const geo=new THREE.LatheGeometry([.02,0,.18,.015,.36,.035,.4,.058,.26,.086,.07,.102].reduce<THREE.Vector2[]>((pts,value,index,all)=>{if(index%2===0)pts.push(new THREE.Vector2(value,all[index+1]));return pts},[]),40);geo.rotateX(Math.PI/2);return geo},[]);
 const pointer=useMemo(()=>new THREE.LatheGeometry([.001,.225,.038,.12,.076,.02,.12,-.05,.038,-.012,.046,-.16,.076,-.24].reduce<THREE.Vector2[]>((pts,value,index,all)=>{if(index%2===0)pts.push(new THREE.Vector2(value,all[index+1]));return pts},[]),28),[]);
 useEffect(()=>()=>texture.dispose(),[texture]);
 useEffect(()=>()=>{hub.dispose();pointer.dispose()},[hub,pointer]);
 const n=room.participants.length,step=TAU/Math.max(n,1);
 const wedge=useMemo(()=>new THREE.RingGeometry(.42,2.37,Math.max(6,Math.ceil(96/Math.max(n,1))),1,Math.PI/2-step/2,step),[n,step]);
 useEffect(()=>()=>wedge.dispose(),[wedge]);
 const pegs=useMemo(()=>n>=2&&n<=48?Array.from({length:n},(_,i)=>{const a=Math.PI/2-i*step+step/2;return [Math.cos(a)*2.33,Math.sin(a)*2.33,.2] as [number,number,number]}):[],[n,step]);
 const flicker=useRef<THREE.Group>(null!),glow=useRef<THREE.Mesh>(null!),glowMaterial=useRef<THREE.MeshBasicMaterial>(null!);
 const edgeMaterial=useMemo(()=>new THREE.MeshBasicMaterial({color:themes[theme].bulbs[1],transparent:true,depthWrite:false,toneMapped:false}),[theme]);
 useEffect(()=>()=>edgeMaterial.dispose(),[edgeMaterial]);
 const last=useRef({angle:0,time:0,kick:0});
 useFrame((_,delta)=>{
  if(!group.current||!flicker.current||!glow.current||!glowMaterial.current)return;
  const t=Date.now()+clock.current,angle=angleAt(room.draw,n,t);
  group.current.rotation.z=angle;
  const moved=angle-last.current.angle;last.current.angle=angle;
  const rate=delta>0?moved/delta/step:0;
  const phase=((angle/step+.5)%1+1)%1;
  const target=reduced||n<2||Math.abs(moved)<1e-5?0:Math.pow(1-phase,4)*.42*Math.max(.12,Math.min(1,1.4-rate/14));
  last.current.kick+=(target-last.current.kick)*Math.min(1,delta*30);
  flicker.current.rotation.z=-last.current.kick;
  const age=room.draw?(t-room.draw.finish_at)/1000:-1;
  const show=n>=2&&room.status==='COMPLETED'&&age>=0;
  glow.current.visible=show;
  if(show){const pulse=reduced?.5:Math.sin(age*5)**2;glowMaterial.current.opacity=.1+.1*pulse;edgeMaterial.opacity=.55+.45*pulse}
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
  <group ref={flicker} position={[0,2.84,.42]}><mesh geometry={pointer} position={[0,-.27,0]} rotation={[0,0,Math.PI]}><meshPhysicalMaterial color="#ffe6b0" metalness={.35} roughness={.32} clearcoat={.25} clearcoatRoughness={.35}/></mesh></group>
  <mesh position={[0,2.84,.42]}><sphereGeometry args={[.055,14,10]}/><meshStandardMaterial color={metal} metalness={.7} roughness={.3}/></mesh>
 </>;
}
function Fallback({room,clock,reduced=false}:{room:Room,clock:React.RefObject<number>,reduced?:boolean}){const ref=useRef<HTMLCanvasElement>(null!);useEffect(()=>{const theme=validTheme(room.theme),bulbs=themes[theme].bulbs;const tex=wheelTexture(room.participants,theme);const img=tex.image;const c=ref.current.getContext('2d')!;let id:number;const draw=()=>{const t=Date.now()+clock.current,a=angleAt(room.draw,room.participants.length,t),d=room.draw;const spinning=!!d&&t>=d.spin_at&&t<d.finish_at,won=!!d&&t>=d.finish_at&&t<d.finish_at+6000;c.clearRect(0,0,600,600);c.save();c.translate(300,300);c.rotate(-a);c.drawImage(img,-284,-284,568,568);c.lineWidth=14;c.strokeStyle=themes[theme].metal;c.beginPath();c.arc(0,0,284,0,TAU);c.stroke();for(let i=0;i<24;i++){const w=reduced?.85:won?((Math.floor(t/140)+i)%2?1:.15):spinning?(.5+.5*Math.sin(i*TAU/4-t*.018))**3:.3+.7*(.5+.5*Math.sin(i*TAU/8-t*.0026))**2;const b=i*TAU/24,x=Math.cos(b)*284,y=Math.sin(b)*284;c.globalAlpha=1;c.shadowBlur=0;c.fillStyle='#2a1b33';c.beginPath();c.arc(x,y,10,0,TAU);c.fill();c.globalAlpha=.35+.65*w;c.shadowColor=bulbs[i%bulbs.length];c.shadowBlur=28*w;c.fillStyle=bulbs[i%bulbs.length];c.beginPath();c.arc(x,y,8,0,TAU);c.fill();c.shadowBlur=0;c.globalAlpha=w;c.fillStyle='#fffbe8';c.beginPath();c.arc(x-2,y-2,3,0,TAU);c.fill()}c.restore();c.globalAlpha=1;c.shadowBlur=0;c.fillStyle='#ffe5a3';c.beginPath();c.moveTo(284,2);c.lineTo(316,2);c.lineTo(300,40);c.fill();id=requestAnimationFrame(draw)};draw();return()=>{cancelAnimationFrame(id);tex.dispose()}},[room,clock,reduced]);return <canvas ref={ref} width={600} height={600} className="fallback"/>}
class GraphicsBoundary extends React.Component<{children:React.ReactNode,fallback:React.ReactNode,onFlat:(flat:boolean)=>void},{failed:boolean,attempt:number}>{state={failed:false,attempt:0};timer?:number;static getDerivedStateFromError(){return {failed:true}}componentDidCatch(){this.props.onFlat(true);if(this.state.attempt<1)this.timer=window.setTimeout(()=>this.setState(s=>({failed:false,attempt:s.attempt+1})),0)}componentDidUpdate(_:unknown,prev:{failed:boolean}){if(prev.failed&&!this.state.failed)this.props.onFlat(false)}componentWillUnmount(){if(this.timer)window.clearTimeout(this.timer)}render(){return this.state.failed?this.props.fallback:this.props.children}}
function Stage({room,clock,online,react}:{room:Room,clock:React.RefObject<number>,online:boolean,react?:(kind:'heart'|'paw')=>void}){const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)');const change=()=>setReduced(media.matches);media.addEventListener('change',change);return()=>media.removeEventListener('change',change)},[]);const [canvasKey,setCanvasKey]=useState(0);const [flatMode,setFlatMode]=useState(false);const [tick,setTick]=useState(Date.now());useEffect(()=>{const id=setInterval(()=>setTick(Date.now()),100);return()=>clearInterval(id)},[]);const t=tick+clock.current,d=room.draw;const remaining=d?Math.max(0,Math.ceil((d.spin_at-t)/1000)):0;const done=room.status==='COMPLETED';const visual=visualRoom(room);const inPlay=room.unique_winners?room.participants.filter(p=>room.history.every(h=>h.winner.id!==p.id)).length:room.participants.length;const audio=useShowAudio(room.status,remaining);const flat=<Fallback room={visual} clock={clock} reduced={reduced}/>;return <main className="stage"><section className="wheel-area"><div className="halo"/><div className="wheel"><GraphicsBoundary fallback={flat} onFlat={setFlatMode}><Canvas key={canvasKey} shadows="soft" camera={{position:[0,0,10.5],fov:42}} dpr={[1,1.8]} gl={{alpha:true,antialias:true,powerPreference:'high-performance'}} onCreated={({gl,scene})=>{gl.setClearColor(0x000000,0);gl.toneMappingExposure=.82;scene.background=null;const canvas=gl.domElement;const lost=(event:Event)=>{event.preventDefault()};const restored=()=>setCanvasKey(key=>key+1);canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);}} fallback={flat}><StageEffects draw={room.draw} clock={clock} reduced={reduced} quality="high" theme={validTheme(room.theme)}/><Wheel room={visual} clock={clock} reduced={reduced}/></Canvas></GraphicsBoundary></div><div className="stage-badge"><i/> CHIHUI STAGE · {flatMode?'2D':'3D'}</div></section><section className="show"><div className="eyebrow">LA SUERTE TIENE CUATRO PATITAS</div><h1>{done?'¡Tenemos ganador!':room.status==='WAITING'?'¡Que gane la suerte!':room.status==='COUNTDOWN'?'¡Prepárate!':'¡CHIHUI está girando!'}</h1><div className={done?"result winner-result":"result"} aria-live="polite">{!online?'Conectando al evento…':done?d?.winner?.name:room.status==='COUNTDOWN'?remaining||'¡Ya!':room.status==='WAITING'?(room.participants.length<2?'Esperando participantes…':'Esperando al administrador…'):'Sorteo en curso…'}</div><div className="stats"><div><b>{inPlay}</b><small>{room.unique_winners?'En la ruleta':'Participantes'}</small></div><div><b>{room.viewers}</b><small>Espectadores</small></div></div>{done&&!reduced&&d&&<ConfettiOverlay key={d.id} id={d.id} finishAt={d.finish_at} clock={clock} theme={validTheme(room.theme)}/>}{react&&<Reactions key={room.event_id??"legacy"} counts={room.reactions} send={react} online={online}/>}<div className="stage-tools"><button type="button" aria-pressed={audio.enabled} onClick={()=>void audio.toggle()}>{audio.enabled?"Sonido activado":"Activar sonido"}</button>{react&&done&&d?.winner&&<button type="button" onClick={()=>void shareWinner(d.winner!.name,validTheme(room.theme),LOGO)}>Compartir ganador</button>}</div><Roster participants={room.participants} history={room.history} uniqueWinners={!!room.unique_winners}/><div className="foot">{online?'● Conexión en directo':'○ Reconectando'} · Resultado centralizado</div></section></main>}
function Admin({room,online,clock}:{room:Room,online:boolean,clock:React.RefObject<number>}){const [password,setPassword]=useState(''),[auth,setAuth]=useState(false),[names,setNames]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);const [resetRevision,setResetRevision]=useState<number|null>(null);const seenEvent=useRef(room.event_id);useEffect(()=>{if(seenEvent.current!==room.event_id){seenEvent.current=room.event_id;setNames(room.participants.map(p=>p.name).join('\n'));setResetRevision(null)}},[room.event_id]);const locked=!['WAITING','COMPLETED'].includes(room.status);const wonIds=new Set(room.history.map(h=>h.winner.id));const eligibleCount=room.unique_winners?room.participants.filter(p=>!wonIds.has(p.id)).length:room.participants.length;async function call(path:string,method='GET',body?:unknown){setBusy(true);setMessage('');try{const res=await fetch(path,{method,headers:{Authorization:'Bearer '+password,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const data=await res.json();if(!res.ok)throw Error(typeof data.detail==='string'?data.detail:'Operación inválida');return true}catch(e){setMessage(String(e));return false}finally{setBusy(false)}}return <div className="admin"><section className="control"><h2>CHIHUI Admin</h2>{!auth?<form onSubmit={async e=>{e.preventDefault();if(await call('/api/admin/check')){setAuth(true);setNames(room.participants.map(p=>p.name).join('\n'))}}}><label>Contraseña de administrador<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button disabled={busy}>Ingresar</button></form>:<><button className="new-event" disabled={busy||locked||!online||!room.event_id} onClick={()=>setResetRevision(room.revision)}>＋ Nuevo sorteo</button>{resetRevision!==null&&<section className="reset-confirm" role="group" aria-labelledby="reset-title"><h3 id="reset-title">¿Empezar desde cero?</h3><p>Se eliminarán los participantes, el ganador, las {room.history.length} rondas del historial y las reacciones. Esta acción no se puede deshacer.</p><p>Se conservarán la temática y los espectadores conectados. Puedes descargar el CSV antes de continuar.</p><div className="reset-actions"><button disabled={busy} onClick={()=>setResetRevision(null)}>Cancelar</button><button className="reset-danger" disabled={busy||locked||!online} onClick={async()=>{if(await call('/api/admin/new-event','POST',{confirm:true,expected_revision:resetRevision})){setNames('');setResetRevision(null);setMessage('Nuevo sorteo creado. Agrega los nombres.')}else setResetRevision(null)}}>Borrar y empezar</button></div></section>}<label>Participantes (uno por línea)<textarea rows={8} value={names} onChange={e=>setNames(e.target.value)} disabled={locked}/></label><button disabled={busy||locked||!online} onClick={async()=>{if(await call('/api/admin/participants','PUT',{names:names.split('\n').map(n=>n.trim()).filter(Boolean)}))setMessage('Lista guardada')}}>Guardar participantes</button><button className="primary" disabled={busy||locked||!online||eligibleCount<2||names.split('\n').map(n=>n.trim()).filter(Boolean).join('\n')!==room.participants.map(p=>p.name).join('\n')} onClick={()=>call('/api/admin/start','POST')}>Iniciar sorteo en vivo</button>{room.unique_winners&&eligibleCount<2&&<p className="rule-help">Quedan {eligibleCount} en la ruleta. Hacen falta al menos dos, o desactiva un premio por persona.</p>}<button onClick={async()=>{try{await navigator.clipboard.writeText(location.origin+'/live');setMessage('Enlace copiado')}catch{setMessage(location.origin+'/live')}}}>Copiar enlace público</button><a href="/screen" target="_blank" rel="noreferrer">Abrir pantalla de presentación ↗</a><label>Temática del escenario<select aria-label="Temática del escenario" disabled={busy||locked||!online} value={validTheme(room.theme)} onChange={e=>void call('/api/admin/theme','PUT',{theme:e.target.value})}>{Object.entries(themes).map(([id,t])=><option key={id} value={id}>{t.label}</option>)}</select></label><button type="button" className="rule-toggle" aria-pressed={!!room.unique_winners} disabled={busy||locked||!online} onClick={()=>void call('/api/admin/rules','PUT',{unique_winners:!room.unique_winners})}>{room.unique_winners?'Un premio por persona: activo':'Un premio por persona: apagado'}</button><p className="rule-help">Quien gane sale de la siguiente ruleta y queda marcado como ya ganó. Apágalo para que puedan repetir.</p><History key={room.event_id??"legacy"} entries={room.history} uniqueWinners={!!room.unique_winners}/><button onClick={()=>{setAuth(false);setPassword('');setResetRevision(null)}}>Cerrar sesión</button></>}{message&&<p role="status">{message}</p>}</section><Stage room={room} clock={clock} online={online}/></div>}
function Reactions({counts,send,online}:{counts?:{heart:number,paw:number},send:(kind:'heart'|'paw')=>void,online:boolean}){const [cooldown,setCooldown]=useState(false);const timer=useRef<ReturnType<typeof setTimeout>|null>(null);useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current)},[]);return <div className="reactions">{(['heart','paw'] as const).map(kind=><button type="button" key={kind} disabled={!online||cooldown} aria-label={kind==='heart'?'Enviar corazón':'Enviar huellita'} onClick={()=>{send(kind);setCooldown(true);timer.current=setTimeout(()=>setCooldown(false),2100)}}><span aria-hidden="true">{kind==='heart'?'♥':'🐾'}</span><b key={counts?.[kind]??0}>{counts?.[kind]??0}</b></button>)}</div>}
function App(){const admin=location.pathname==='/admin';const {room,clock,online,react}=useLive(admin);const theme=themes[validTheme(room.theme)];return <div className="app-theme" data-theme={validTheme(room.theme)} style={{'--accent':theme.accent,'--stage-background':theme.background} as React.CSSProperties}><AmbientBackdrop theme={validTheme(room.theme)}/><header><div className="brand"><Logo/><div>CHIHUI <span>SORTEO</span></div></div><div className="live"><i style={{background:online?'#65e9b4':'#eab05d'}}/>{online?'EN VIVO':'SIN CONEXIÓN'} · {room.viewers} conectados</div><ThemeGarland theme={validTheme(room.theme)}/></header>{admin?<Admin room={room} clock={clock} online={online}/>:<Stage room={room} clock={clock} online={online} react={react}/>}</div>}
createRoot(document.getElementById('root')!).render(<App/>);
