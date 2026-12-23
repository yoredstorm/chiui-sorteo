import React,{useEffect,useRef} from 'react';
import {useShowMoment,useWakeLock} from './show-moment';
import {normalizeBranding,sponsorNames} from './branding';
import type {Room} from './types';

type Step={id:string,label:string};
const STEPS:Step[]=[{id:'waiting',label:'Espera'},{id:'countdown',label:'Cuenta atrás'},{id:'giro',label:'Giro'},{id:'winner',label:'Ganador'}];

function stepIndex(phase:string){
 if(phase==='winner')return 3;
 if(phase==='countdown')return 1;
 if(phase==='spinning'||phase==='revealing')return 2;
 return 0;
}

function buildCue(phase:string,remaining:number,round:number,prize:string,winnerName:string,playerCount:number){
 const premio=prize?`Premio: ${prize}.`:'';
 if(phase==='countdown')return {
  ahora:'Pide silencio',
  detalle:`La cuenta atrás ya comenzó${remaining>0?` · ${remaining}`:''}. Señala la pantalla grande y baja el volumen de tu voz.`,
  siguiente:'Cuando la rueda empiece a girar, narra el giro con emoción.',
  script:[`Anuncia la ronda ${round}.`,'Pide silencio y señala la pantalla grande.',premio||'Recuerda qué se está sorteando.']
 };
 if(phase==='spinning')return {
  ahora:'Narra el giro',
  detalle:prize?`La suerte está en marcha por ${prize}. Mantén la atención en la rueda y no reveles nada todavía.`:'La suerte está en marcha. Mantén la atención en la rueda y no reveles nada todavía.',
  siguiente:'Cuando la rueda empiece a frenar, baja la voz.',
  script:['Narra el giro sin adelantar el resultado.',premio||'Menciona el premio en juego.','Invita al público a acompañar con palmas.']
 };
 if(phase==='revealing')return {
  ahora:'Baja la voz…',
  detalle:'La rueda está por detenerse. En los últimos segundos pide silencio total y mira la pantalla grande.',
  siguiente:'Cuando aparezca el nombre: felicita al ganador y pide un aplauso.',
  script:['Baja la voz y haz una pausa.',premio||'Recuerda el premio.',`Prepárate para anunciar al ganador de la ronda ${round}.`]
 };
 if(phase==='winner')return {
  ahora:winnerName?`Felicita a ${winnerName}`:'Felicita al ganador',
  detalle:prize&&winnerName?`Entrega ${prize} y pide un aplauso para ${winnerName}.`:'Pide un aplauso y entrega el premio.',
  siguiente:`Cuando el operador prepare la ronda ${round+1}, el guion se actualizará solo.`,
  script:[`Di en voz alta: “¡${winnerName||'Tenemos ganador'}!”.`,prize?`Entrega el premio: ${prize}.`:'Entrega el premio.', 'Pide un aplauso y agradece la participación.']
 };
 return {
  ahora:'Da la bienvenida y presenta el premio',
  detalle:`Hay ${playerCount} ${playerCount===1?'participante':'participantes'} en juego. Cuando el operador inicie la ronda, verás aquí la cuenta atrás.`,
  siguiente:'En cuanto empiece la cuenta atrás: pide silencio.',
  script:['Saluda al público y menciona el evento.',prize?`Presenta el premio: ${prize}.`:'Anuncia qué se sortea.','Pide que miren la pantalla grande y que escaneen el QR si quieren acompañar desde el móvil.']
 };
}

// Read-only host script at /presentador. Designed for the host's phone/tablet:
// no admin password, no draw controls, auto-advances with the live phase.
export function PresenterPage({room,clock,online}:{room:Room,clock:React.RefObject<number>,online:boolean}){
 const moment=useShowMoment(room,clock);
 const {phase,remaining,round,prize,winnerName,playerCount,winnerId,drawId}=moment;
 useWakeLock(true);
 const lastBuzz=useRef('');
 useEffect(()=>{
  if(typeof navigator==='undefined'||typeof navigator.vibrate!=='function')return;
  const key=phase==='countdown'&&remaining>0&&remaining<=3?`count-${remaining}`:phase==='winner'?`win-${winnerId||drawId}`:'';
  if(!key||key===lastBuzz.current)return;
  lastBuzz.current=key;
  navigator.vibrate(key.startsWith('count')?30:[80,50,140]);
 },[phase,remaining,winnerId,drawId]);
 const cue=buildCue(phase,remaining,round,prize,winnerName,playerCount);
 const current=stepIndex(phase);
 const phaseTitle=phase==='spinning'?'¡Está girando!':phase==='revealing'?'¡Ya casi…!':'¡Que gane la suerte!';
 const branding=normalizeBranding(room.branding);
 const sponsors=sponsorNames(branding);
 return <div className="host-page" data-phase={phase} data-branded={branding.accent?'1':'0'}>
  <header className="host-top">
   <div className="host-top-brand">
    <span className="host-event-brand">
     {branding.logo&&<img src={branding.logo} alt="" width={26} height={26} decoding="async"/>}
     <span>
      <strong>{branding.title||'CHIHUI Sorteo'}</strong>
      {branding.subtitle&&<small>{branding.subtitle}</small>}
     </span>
    </span>
    <span className="host-badge">GUION DEL ANIMADOR</span>
   </div>
   <div className="host-top-status">
    <span className={'host-live'+(online?' is-on':'')}><i aria-hidden="true"/>{online?'EN VIVO':'RECONECTANDO'}</span>
    <span className="host-readonly">SOLO LECTURA</span>
   </div>
  </header>
  <nav className="host-progress" aria-label="Fases del sorteo">
   {STEPS.map((step,index)=><span key={step.id} className={index<current?'is-done':index===current?'is-current':''}><i aria-hidden="true"/>{step.label}</span>)}
  </nav>
  <main className="host-main">
   <div className="host-meta"><span>Ronda {round}</span><i aria-hidden="true"/><span>{playerCount} en juego</span>{prize&&<><i aria-hidden="true"/><span>{prize}</span></>}</div>
   {phase==='winner'
    ? <h1 className="host-winner-name">{winnerName||'¡Tenemos ganador!'}</h1>
    : phase==='countdown'
     ? <div className="host-count" key={remaining}>{remaining>0?remaining:'¡Ya!'}</div>
     : <h1 className="host-phase-title">{phaseTitle}</h1>}
   {prize&&<p className="host-prize">Premio: {prize}</p>}
   <section className="host-now" aria-live="polite">
    <span className="host-now-label">AHORA</span>
    <h2>{cue.ahora}</h2>
    <p>{cue.detalle}</p>
   </section>
   <p className="host-next"><span>LO QUE VIENE</span>{cue.siguiente}</p>
   <details className="host-script">
    <summary>Ver guion completo</summary>
    <ol>{cue.script.map((line,index)=><li key={index}>{line}</li>)}</ol>
   </details>
  </main>
  <footer className="host-foot">
   {sponsors.length>0&&<p className="host-sponsors">Con el apoyo de {sponsors.join(' · ')}</p>}
   <span>Solo lectura · No tiene controles del sorteo · Se actualiza solo con el show</span>
  </footer>
 </div>;
}
