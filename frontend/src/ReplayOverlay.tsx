import React,{useEffect,useRef,useState} from 'react';
import {Canvas,useFrame} from '@react-three/fiber';
import {StageEffects} from './StageEffects';
import {Mascot} from './Mascot';
import {Wheel,WheelFallback} from './WheelView';
import {validIntensity,type ReplayEvent,type Room} from './types';
import type {ThemeName} from './themes';

export const REPLAY_MS=6500;
const SLOW_START=200;
const SLOW_END=5950;
const SOURCE_MS=1800;
const REVEAL_HOLD_MS=480;
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));

function nameSize(name:string){return name.length>40?'is-xlong':name.length>18?'is-long':'';}

function replayOffset(draw:Room['draw'],replay:ReplayEvent,reduced:boolean){
 const now=Date.now();
 const elapsed=Math.max(0,now-replay.at);
 const progress=reduced?1:clamp((elapsed-SLOW_START)/(SLOW_END-SLOW_START),0,1);
 const source=draw?draw.finish_at-SOURCE_MS+progress*SOURCE_MS:now;
 const after=progress>=1?elapsed-(reduced?0:SLOW_END):0;
 return source+after-now;
}

function replayBeat(replay:ReplayEvent,reduced:boolean){
 const elapsed=Math.max(0,Date.now()-replay.at);
 const progress=reduced?1:clamp((elapsed-SLOW_START)/(SLOW_END-SLOW_START),0,1);
 const after=progress>=1?elapsed-(reduced?0:SLOW_END):0;
 return reduced||after>=REVEAL_HOLD_MS?'winner':progress>=1?'reveal':'revealing';
}

// The replay is the same stage wheel. This clock offset makes Date.now()+clock
// land inside the last seconds of the spin, then run in real time after it settles.
function ReplayClock({clock,draw,replay,reduced,onBeat}:{
 clock:React.RefObject<number>;
 draw:Room['draw'];
 replay:ReplayEvent;
 reduced:boolean;
 onBeat:(phase:'revealing'|'reveal'|'winner')=>void;
}){
 const beat=useRef(replayBeat(replay,reduced));
 useFrame(()=>{
  clock.current=replayOffset(draw,replay,reduced);
  const next=replayBeat(replay,reduced);
  if(beat.current!==next){beat.current=next;onBeat(next);}
 });
 return null;
}

class ReplayBoundary extends React.Component<{children:React.ReactNode,fallback:React.ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true}}
 render(){return this.state.failed?this.props.fallback:this.props.children}
}

export function ReplayOverlay({wheelRoom,theme,replay,reduced,round,winnerName,prize,presentation,onSkip}:{
 wheelRoom:Room;
 theme:ThemeName;
 clock:React.RefObject<number>;
 replay:ReplayEvent;
 reduced:boolean;
 round:number;
 winnerName:string;
 prize:string;
 presentation?:boolean;
 onSkip?:()=>void;
}){
 const clock=useRef(replayOffset(wheelRoom.draw,replay,reduced));
 const [fontsReady,setFontsReady]=useState(false);
 const [phase,setPhase]=useState<'revealing'|'reveal'|'winner'>(()=>replayBeat(replay,reduced));
 const [canvasKey,setCanvasKey]=useState(0);
 const intensity=validIntensity(wheelRoom.intensity??wheelRoom.draw?.intensity);
 const flat=<div className="replay-stage"><WheelFallback room={wheelRoom} clock={clock} reduced={reduced} fontsReady={fontsReady}/></div>;
 useEffect(()=>{
  let active=true;
  const fonts=document.fonts;
  if(!fonts){setFontsReady(true);return;}
  fonts.ready.then(()=>{if(active)setFontsReady(true)}).catch(()=>{if(active)setFontsReady(true)});
  return()=>{active=false};
 },[]);

 return <div className="replay-overlay" role="region" aria-label="Repetición instantánea" data-replay-id={replay.id} data-reduced={reduced?'1':'0'}>
  <ReplayBoundary fallback={flat}>
   <div className="replay-stage">
    <div className="replay-wheel">
    <Canvas key={canvasKey} shadows="soft" camera={{position:[0,0,10.5],fov:42}} dpr={[1,1.8]} gl={{alpha:true,antialias:true,powerPreference:'high-performance'}} onCreated={({gl,scene})=>{gl.setClearColor(0x000000,0);gl.toneMappingExposure=.82;scene.background=null;const canvas=gl.domElement;const lost=(event:Event)=>{event.preventDefault()};const restored=()=>setCanvasKey(key=>key+1);canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);}} fallback={flat}>
     <ReplayClock clock={clock} draw={wheelRoom.draw} replay={replay} reduced={reduced} onBeat={setPhase}/>
     <StageEffects draw={wheelRoom.draw??null} clock={clock} reduced={reduced} quality="high" theme={theme} phase={phase} intensity={intensity} celebrationDelay={reduced?0:REVEAL_HOLD_MS}/>
     <Wheel room={wheelRoom} clock={clock} reduced={reduced} fontsReady={fontsReady}/>
     <Mascot phase={phase} round={round} reduced={reduced} theme={theme} intensity={intensity}/>
    </Canvas>
    </div>
   </div>
  </ReplayBoundary>
  <div className="replay-vignette" aria-hidden="true"/>
  <div className="replay-bug"><i aria-hidden="true"/><strong>REPLAY</strong><span>CÁMARA LENTA</span></div>
  {!presentation&&onSkip&&<button type="button" className="replay-skip" onClick={onSkip}>Volver al ganador</button>}
  <div className="replay-lower">
   <span>Ganador · Ronda {round}</span>
   <strong className={nameSize(winnerName)}>{winnerName}</strong>
   {prize&&<em>Premio: {prize}</em>}
  </div>
  <p className="sr-only">Repetición en cámara lenta de los últimos segundos de la rueda.</p>
 </div>;
}
