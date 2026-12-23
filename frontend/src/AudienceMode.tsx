import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ReactionIcon} from './ReactionIcon';
import {CrowdArc} from './CrowdArc';
import {buildWheelScene} from './wheel-scene';
import {useShowMoment,useWakeLock} from './show-moment';
import {PredictionBox,PredictionVerdict,eligiblePeople} from './Prediction';
import {ConfettiOverlay} from './ConfettiOverlay';
import {CrowdMosaic,HushOverlay,NearMiss} from './ShowRitual';
import {CONFETTI_ECHO_MS,neighborLabels,ritualBeat} from './show-ritual.mjs';
import {validTheme} from './themes';
import type {Room} from './types';

const INTRO_KEY='chiui-crowd-intro-v2';

function cueFor(phase:string){
 if(phase==='countdown')return 'Pide silencio';
 if(phase==='spinning')return '¡Levanta tu móvil!';
 if(phase==='revealing')return 'Baja la voz…';
 if(phase==='winner')return '¡Aplaude y celebra!';
 return 'Guarda tu móvil';
}
function nameSize(name:string){return name.length>26?'is-xlong':name.length>7?'is-long':'';}

// "Modo hinchada": the top half of the real wheel fills the viewer's phone.
// Names travel with the same deterministic physics as the big stage while a
// large name under the pointer slows down until the winner locks.
export function AudienceMode({room,clock,online,react,predict,onExit}:{room:Room,clock:React.RefObject<number>,online:boolean,react?:(kind:'heart'|'paw')=>void,predict?:(personId:string)=>void,onExit:()=>void}){
 const [intro,setIntro]=useState(()=>{try{return localStorage.getItem(INTRO_KEY)!=='1';}catch{return true;}});
 const [cooldown,setCooldown]=useState(false);
 const [rolling,setRolling]=useState<{name:string,index:number,speed:number}>({name:'',index:-1,speed:0});
 const [reduced,setReduced]=useState(()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
 const cooldownTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const lastBuzz=useRef('');
 const moment=useShowMoment(room,clock);
 const {phase,remaining,round,prize,winnerName,drawId}=moment;
 const theme=validTheme(room.theme);
 const scene=useMemo(()=>buildWheelScene(room),[room]);
 const now=Date.now()+clock.current;
 const beat=ritualBeat(room.draw,room.status,now,reduced);
 const neighbors=neighborLabels(scene.wheelRoom.participants,scene.wheelRoom.draw?.winner_index??room.draw?.winner_index);
 const eligible=useMemo(()=>eligiblePeople(room),[room]);
 const handleName=useCallback((name:string,index:number,speed:number)=>setRolling({name,index,speed}),[]);
 useWakeLock(!intro);

 useEffect(()=>{
  if(typeof matchMedia!=='function')return;
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const change=()=>setReduced(media.matches);
  media.addEventListener('change',change);
  return()=>media.removeEventListener('change',change);
 },[]);
 useEffect(()=>()=>{if(cooldownTimer.current)clearTimeout(cooldownTimer.current);},[]);
 useEffect(()=>{
  if(phase==='waiting'||phase==='countdown')setRolling({name:'',index:-1,speed:0});
 },[phase,drawId]);
 useEffect(()=>{
  if(intro||typeof navigator==='undefined'||typeof navigator.vibrate!=='function')return;
  const key=beat.hush?`hush-${drawId}`:phase==='countdown'&&remaining>0&&remaining<=3?`count-${remaining}`:phase==='winner'?`win-${moment.winnerId||drawId}`:'';
  if(!key||key===lastBuzz.current)return;
  lastBuzz.current=key;
  if(key.startsWith('hush'))navigator.vibrate(beat.freeze?[40,40,90]:55);
  else if(key.startsWith('count'))navigator.vibrate(35);
  else navigator.vibrate([90,60,160]);
 },[intro,phase,remaining,moment.winnerId,drawId,beat.hush,beat.freeze]);

 function activate(){
  try{localStorage.setItem(INTRO_KEY,'1');}catch{/* storage may be unavailable */}
  setIntro(false);
 }
 function send(kind:'heart'|'paw'){
  if(!react||cooldown)return;
  react(kind);setCooldown(true);cooldownTimer.current=setTimeout(()=>setCooldown(false),2100);
 }

 if(intro){
  return <div className="crowd-intro-backdrop" role="dialog" aria-modal="true" aria-labelledby="crowd-intro-title">
   <section className="crowd-intro-card">
    <span className="eyebrow">MODO HINCHADA</span>
    <h2 id="crowd-intro-title">La rueda, en tu móvil</h2>
    <div className="crowd-intro-preview" aria-hidden="true">
     <svg viewBox="0 0 320 148">
      <defs><linearGradient id="crowdIntroArc" x1="0" x2="1"><stop offset="0" stopColor="#ffd27a"/><stop offset=".5" stopColor="#fff1c9"/><stop offset="1" stopColor="#ff9c5a"/></linearGradient></defs>
      <path d="M22 143 A138 138 0 0 1 298 143" fill="none" stroke="url(#crowdIntroArc)" strokeWidth="22" strokeLinecap="round" opacity=".82"/>
      <path d="M52 143 A108 108 0 0 1 268 143" fill="none" stroke="#ffd27a" strokeWidth="1.4" opacity=".42"/>
      <text x="60" y="68" fill="#fff4df" fontSize="10" fontWeight="700" transform="rotate(-38 60 68)" opacity=".62">Kira</text>
      <text x="136" y="29" fill="#fff4df" fontSize="11" fontWeight="700" transform="rotate(-10 136 29)" opacity=".8">Gizmito</text>
      <text x="204" y="36" fill="#fff4df" fontSize="11" fontWeight="700" transform="rotate(14 204 36)" opacity=".8">Perlita</text>
      <text x="258" y="77" fill="#fff4df" fontSize="10" fontWeight="700" transform="rotate(36 258 77)" opacity=".55">Riu</text>
      <circle cx="160" cy="7" r="3.5" fill="#ffd27a"/>
      <text x="160" y="116" textAnchor="middle" fill="#fff8e9" fontSize="37" fontWeight="800" style={{fontFamily:'var(--font-display)'}}>Riu</text>
     </svg>
    </div>
    <p className="crowd-intro-lead">Los nombres viajan por media rueda y el nombre grande cambia contigo, cada vez más despacio, hasta que queda el ganador.</p>
    <ul className="crowd-intro-steps">
     <li><b>1</b><span><strong>Siente el suspenso.</strong> La media rueda gira al ritmo de la pantalla grande: el nombre grande se vuelve borrón y luego se lee.</span></li>
     <li><b>2</b><span><strong>Te avisa sin sonido.</strong> Vibra en los últimos tres segundos y cuando hay ganador, si tu dispositivo lo permite.</span></li>
     <li><b>3</b><span><strong>Alienta desde tu asiento.</strong> Toca corazón o huellita para sumarte a las reacciones.</span></li>
    </ul>
    <p className="crowd-intro-note">Solo cambia tu pantalla. El resultado del sorteo no depende de este modo.</p>
    <div className="crowd-intro-actions">
     <button type="button" className="btn-secondary" onClick={onExit}>Ahora no</button>
     <button type="button" className="btn-primary" onClick={activate}>Activar modo hinchada</button>
    </div>
   </section>
  </div>;
 }

 const fast=!reduced&&phase==='spinning'&&rolling.speed>.4;
 const slowing=!reduced&&phase==='revealing';
 let center:React.ReactNode;
 if(phase==='countdown'){
  center=<strong className="crowd-count" key={remaining}>{remaining>0?remaining:'¡Ya!'}</strong>;
 }else if(phase==='winner'){
  center=<strong className={'crowd-name crowd-lock '+nameSize(winnerName)} key={winnerName}>{winnerName||'¡Tenemos ganador!'}</strong>;
 }else if(phase==='waiting'){
  center=<strong className="crowd-center-title">El show está por empezar</strong>;
 }else if(reduced){
  center=<strong className="crowd-rolling crowd-static">Sorteo en curso…</strong>;
 }else{
  center=<strong className={'crowd-rolling '+nameSize(rolling.name)+(fast?' is-fast':slowing?' is-slowing':'')} key={rolling.index+':'+rolling.name}>{rolling.name||'…'}</strong>;
 }
 const twoAct=scene.twoAct;
 const twoActNote=twoAct&&(phase==='spinning'||phase==='revealing')
  ? twoAct.stage===1
   ? `Tómbola en dos actos · ${twoAct.people.length} grupos`
   : `Grupo ${(twoAct.groupIndex??0)+1} de ${twoAct.groupCount} · ${twoAct.people.length} nombres`
  : '';
 const srStatus=phase==='waiting'?`Modo hinchada activo. Ronda ${round}. Esperando el inicio.`:phase==='countdown'?`Cuenta atrás de la ronda ${round}.`:phase==='spinning'?'La rueda está girando.':phase==='revealing'?'La rueda está por detenerse.':`Ganador: ${winnerName||'tenemos ganador'}.`;

 return <div className={'crowd-mode'+(beat.hush?' is-hush':'')+(beat.freeze?' is-freeze':'')} data-phase={phase} data-hush={beat.hush?'1':'0'} role="dialog" aria-modal="true" aria-label="Modo hinchada">
  <div className="crowd-glow" aria-hidden="true"><i/><i/><i/></div>
  <p className="sr-only" role="status" aria-live="polite">{srStatus}</p>
  <header className="crowd-top">
   <span className="crowd-mode-label"><i aria-hidden="true"/>MODO HINCHADA · SINCRONIZADO</span>
   <button type="button" className="crowd-exit" onClick={onExit}>Salir</button>
  </header>
  <div className="crowd-fan">
   <span className="crowd-kicker">{phase==='winner'?'¡GANADOR!':`RONDA ${round}`}</span>
   <div className="crowd-stage">
    <div className="crowd-wheel">
     <CrowdArc wheelRoom={scene.wheelRoom} clock={clock} phase={phase} reduced={reduced} theme={theme} winnerName={winnerName} onName={handleName}/>
     <div className="crowd-center" aria-hidden="true">{center}</div>
    </div>
   </div>
   {twoActNote&&<span className="crowd-twoact">{twoActNote}</span>}
   <span className="crowd-cue">{beat.hush?'Silencio':cueFor(phase)}</span>
   {phase==='winner'&&winnerName&&<span className="crowd-hint">¡Levanta tu móvil y acompáñalo con un aplauso!</span>}
   {beat.nearMiss&&<NearMiss names={neighbors}/>}
   {phase==='winner'&&<PredictionVerdict prediction={room.prediction} status={room.status}/>}
   {phase==='waiting'&&<CrowdMosaic crowd={room.crowd} clock={clock} reduced={reduced} compact/>}
   {phase==='winner'&&<CrowdMosaic crowd={room.crowd} clock={clock} celebrate reduced={reduced} compact/>}
   {phase==='waiting'&&predict&&<PredictionBox variant="compact" prediction={room.prediction} people={eligible} online={online} send={predict}/>}
   {prize&&<span className="crowd-prize">Premio: {prize}</span>}
  </div>
  {react&&<div className="crowd-reactions" aria-label="Reacciones del público">
   {(['heart','paw'] as const).map(kind=>
    <button type="button" key={kind} disabled={cooldown} aria-label={kind==='heart'?'Enviar corazón':'Enviar huellita'} onClick={()=>send(kind)}>
     <span className="crowd-reaction-icon" aria-hidden="true"><ReactionIcon kind={kind}/></span>
     <b key={room.reactions?.[kind]??0}>{room.reactions?.[kind]??0}</b>
     <small>{kind==='heart'?'Corazón':'Huellita'}</small>
    </button>
   )}
  </div>}
  {phase==='winner'&&!reduced&&room.draw&&<ConfettiOverlay key={room.draw.id} id={room.draw.id} finishAt={room.draw.finish_at} clock={clock} theme={theme} delayMs={CONFETTI_ECHO_MS}/>}
  <HushOverlay hush={beat.hush} freeze={beat.freeze} reduced={reduced}/>
 </div>;
}
