import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Canvas} from '@react-three/fiber';
import {Wheel,WheelFallback as Fallback} from './WheelView';
import {Roster} from './Roster';
import {ConfettiOverlay} from './ConfettiOverlay';
import {StageEffects} from './StageEffects';
import {useShowAudio} from './useShowAudio';
import {validTheme} from './themes';
import {WinnerShare} from './WinnerShare';
import {ReactionIcon} from './ReactionIcon';
import {WinnerScene} from './WinnerScene';
import {QrCode} from './QrCode';
import {SpeakerIcon,ThemeIcon} from './Icons';
import {Mascot} from './Mascot';
import {buildWheelScene} from './wheel-scene';
import {normalizeBranding,sponsorNames} from './branding';
import {SponsorStrip} from './SponsorStrip';
import {PredictionTally,PredictionVerdict,PredictionBox,eligiblePeople} from './Prediction';
import {ReplayOverlay,REPLAY_MS} from './ReplayOverlay';
import {CrowdMosaic,HushOverlay,NearMiss} from './ShowRitual';
import {confettiEchoMs,neighborLabels,ritualBeat} from './show-ritual.mjs';
import {validIntensity} from './types';
import type {Branding,Room,ReactionCounts,HistoryEntry} from './types';

const REVEAL_HOLD_MS=480, WINNER_EXIT_MS=340;
function AttractMode({url,prize,branding}:{url:string;prize:string;branding:Branding}){
 let label=url;try{const u=new URL(url);label=u.host+u.pathname;}catch{/* keep raw */}
 const sponsors=sponsorNames(branding);
 return <div className="attract-mode" role="complementary" aria-label="Modo atracción">
  <div className="attract-copy">
   <span className="attract-kicker">EN VIVO · {branding.title||'CHIHUI SORTEO'}</span>
   <h2>La suerte está a punto de girar</h2>
   <p className="attract-lead">Escanea el QR y vive el sorteo desde tu móvil.</p>
   {prize&&<p className="attract-prize"><span>Premio</span>{prize}</p>}
   <ol className="attract-steps">
    <li><b>1</b><span>Escanea con la cámara</span></li>
    <li><b>2</b><span>Mira la ruleta en directo</span></li>
    <li><b>3</b><span>Reacciona y celebra al ganador</span></li>
   </ol>
   {sponsors.length>0&&<p className="attract-sponsors">Con el apoyo de {sponsors.join(' · ')}</p>}
   <small>{label}</small>
  </div>
  <div className="attract-qr"><QrCode value={url} size={230} label="Código QR para unirse al sorteo en directo"/></div>
 </div>;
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
 attractDelayMs?:number;
 onCrowd?:()=>void;
 predict?:(personId:string)=>void;
};

type WinnerSnapshot={id:string,name:string,round:number,prize:string,count:number};
function sizeClass(name:string){return name.length>40?'is-xlong':name.length>18?'is-long':'';}

export function Stage({room,clock,online,react,logoUrl,presentation=false,admin=false,clean=false,rehearsal=false,qrUrl,attractDelayMs,onCrowd,predict}:StageProps){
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
 // Shared with the phone's Modo hinchada so both wheels show the same people,
 // blocks and timings. The final winner still comes from the backend.
 const scene=useMemo(()=>buildWheelScene(room),[room]);
 const eligible=useMemo(()=>eligiblePeople(room),[room]);
 const visual=scene.visual;
 const twoAct=scene.twoAct;
 const wheelRoom=scene.wheelRoom;
 const theme=validTheme(room.theme);
 const inPlay=room.unique_winners?room.participants.filter(person=>room.history.every(entry=>entry.winner.id!==person.id)).length:room.participants.length;
 const wheelCount=visual.participants.length;
 const winnerName=d?.winner?.name??'';
 const winnerSize=sizeClass(winnerName);
 const round=done?Math.max(1,room.history.length):room.history.length+1;
 const roundPrize=String(d?.prize??'').trim();
 const upcomingPrize=String(room.prize??'').trim();
 const intensity=validIntensity(d?.intensity??room.intensity);
 const brandingRaw=JSON.stringify(room.branding??null);
 const branding=useMemo(()=>normalizeBranding(room.branding),[brandingRaw]);
 const brandTitle=branding.title||'CHIHUI';
 const brandSubtitle=branding.subtitle||'SORTEO';
 const brandLogo=branding.logo||logoUrl;
 const customBrand=!!(branding.title||branding.subtitle||branding.logo);
 const sponsorList=branding.sponsors;
 const sponsorLine=sponsorNames(branding).join(' · ');

 const [revealedId,setRevealedId]=useState<string|null>(null);
 const [leaving,setLeaving]=useState<WinnerSnapshot|null>(null);
 const [dismissedReplay,setDismissedReplay]=useState<string|null>(null);
 const lastWinnerRef=useRef<WinnerSnapshot|null>(null);
 const prevStatusRef=useRef(room.status);
 const [attract,setAttract]=useState(false);

 useEffect(()=>{
  if(!presentation||clean||rehearsal||!qrUrl||room.status!=='WAITING'){setAttract(false);return;}
  const timer=window.setTimeout(()=>setAttract(true),Math.max(1000,attractDelayMs??25000));
  return ()=>window.clearTimeout(timer);
 },[presentation,clean,rehearsal,qrUrl,room.status,room.revision,attractDelayMs]);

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
 const beat=ritualBeat(d,room.status,t,reduced);
 const echoMs=confettiEchoMs(presentation);
 const neighbors=neighborLabels(wheelRoom.participants,wheelRoom.draw?.winner_index??d?.winner_index);
 const hushBuzz=useRef('');
 useEffect(()=>{
  if(admin||presentation||reduced||typeof navigator==='undefined'||typeof navigator.vibrate!=='function')return;
  const key=beat.hush?`hush-${d?.id??''}`:'';
  if(!key||key===hushBuzz.current)return;
  hushBuzz.current=key;
  navigator.vibrate(beat.freeze?[40,40,80]:50);
 },[admin,presentation,reduced,beat.hush,beat.freeze,d?.id]);
 const audio=useShowAudio(audioStatus,chimeRemaining,room.draw,wheelRoom.participants.length,clock,theme,!presentation||rehearsal,intensity,beat.hush);

 const phase=leaving?'leaving':revealHold?'reveal':done?'winner':room.status==='COUNTDOWN'?(bridge?'bridge':'countdown'):room.status.toLowerCase();
 const spinningPhase=room.status==='SPINNING'||room.status==='REVEALING';
 const liveMessage=!online?'Sin conexión. Reintentando…':leaving?`Comenzando ronda ${round}`:beat.hush?'Silencio. La rueda está por detenerse':revealHold?'La suerte ha hablado':showWinner&&d?.winner?'Tenemos ganador: '+d.winner.name:room.status==='COUNTDOWN'?`Cuenta atrás de la ronda ${round}`:room.status==='SPINNING'?'La ruleta está girando':room.status==='REVEALING'?'La ruleta está por detenerse':room.status==='WAITING'?(room.participants.length<2?'Aún no hay participantes suficientes':'Esperando el inicio del sorteo'):'Sorteo en curso';
 const compactRoster=done||active||revealHold||!!leaving;
 const showPastWinners=!admin&&room.history.length>0&&!showWinner&&!revealHold&&!leaving&&!countdownVisible;
 const showJoin=presentation&&!clean&&!rehearsal&&!leaving&&!revealHold&&!showWinner&&room.status==='WAITING'&&!!qrUrl;
 const replay=room.replay??null;
 const replayActive=!!(done&&d?.winner&&replay&&dismissedReplay!==replay.id&&t<replay.at+REPLAY_MS);
 const flat=<Fallback room={wheelRoom} clock={clock} reduced={reduced} fontsReady={fontsReady}/>;

 return <main className={`stage${presentation?' stage-presentation':''}${admin?' stage-admin':''}${clean?' is-clean':''}${rehearsal?' is-rehearsal':''}${beat.hush?' is-hush':''}${beat.freeze?' is-freeze':''}`} data-phase={phase} data-theme={theme} data-intensity={intensity} data-branded={branding.accent?'1':'0'} data-hush={beat.hush?'1':'0'} data-freeze={beat.freeze?'1':'0'}>
  {presentation&&<>
   <div className={'screen-brand'+(customBrand?' is-custom':'')+(branding.logo?' has-custom-logo':'')+(branding.accent?' has-custom-accent':'')} aria-hidden="true"><img src={brandLogo} alt="" width={56} height={56} decoding="async"/><span>{brandTitle} <b>{brandSubtitle}</b></span></div>
   <div className={'screen-live'+(online?' is-on':' is-off')}><i aria-hidden="true"/>{online?'EN DIRECTO':'RECONECTANDO'}</div>
  </>}
  <section className="wheel-area">
   <div className="stage-spotlight" aria-hidden="true"/>
   <div className="halo"/>
   <div className="wheel">
    <GraphicsBoundary fallback={flat} onFlat={setFlatMode}>
     <Canvas key={canvasKey} shadows="soft" camera={{position:[0,0,10.5],fov:42}} dpr={[1,1.8]} gl={{alpha:true,antialias:true,powerPreference:'high-performance'}} onCreated={({gl,scene})=>{gl.setClearColor(0x000000,0);gl.toneMappingExposure=.82;scene.background=null;const canvas=gl.domElement;const lost=(event:Event)=>{event.preventDefault()};const restored=()=>setCanvasKey(key=>key+1);canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);}} fallback={flat}>
      <StageEffects draw={room.draw} clock={clock} reduced={reduced} quality="high" theme={theme} clean={clean} celebrationDelay={(reduced?0:REVEAL_HOLD_MS)+echoMs} phase={phase} intensity={intensity}/>
      <Wheel room={wheelRoom} clock={clock} reduced={reduced} fontsReady={fontsReady}/>
      {!clean&&<Mascot phase={phase} round={round} reduced={reduced} theme={theme} intensity={intensity}/>}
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
     {beat.nearMiss&&<NearMiss names={neighbors}/>}
    </div>
   ) : showWinner&&d?.winner ? (
    <>
     <div className="winner-moment" data-theme={theme}>
      <WinnerScene theme={theme}/>
      {customBrand&&<div className={'winner-brand'+(branding.logo?' has-custom-logo':'')}>
       <img src={brandLogo} alt="" width={36} height={36} decoding="async"/>
       <span><b>{branding.title||'CHIHUI Sorteo'}</b>{branding.subtitle&&<small>{branding.subtitle}</small>}</span>
      </div>}
      <div className="winner-kicker"><span>Ganador</span><i aria-hidden="true"/><span>Ronda {round}</span></div>
      <div className={'winner-result '+winnerSize} role="heading" aria-level={1}>{d.winner.name}</div>
      {roundPrize&&<p className="winner-prize">Premio: {roundPrize}</p>}
      <p className="winner-meta">Elegido entre {wheelCount} participantes</p>
      {beat.nearMiss&&<NearMiss names={neighbors}/>}
      {!clean&&!admin&&<CrowdMosaic crowd={room.crowd} clock={clock} celebrate reduced={reduced} compact/>}
      <PredictionVerdict prediction={room.prediction} status={room.status}/>
      {sponsorLine&&<p className="winner-sponsors">Con el apoyo de {sponsorLine}</p>}
     </div>
     {!presentation&&<div className="winner-actions">
      {react&&<WinnerShare key={d.id+':'+theme+':'+roundPrize} name={d.winner.name} theme={theme} logoUrl={logoUrl} prize={roundPrize} round={round} branding={branding}/>}
      {predict&&<PredictionBox variant="compact" prediction={room.prediction} people={eligible} online={online} send={predict}/>}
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
      {twoAct&&<p className="two-act-note">{twoAct.stage===1?`Tómbola en dos actos · ${twoAct.people.length} grupos`:`Grupo ${(twoAct.groupIndex??0)+1} de ${twoAct.groupCount} · ${twoAct.people.length} nombres`}</p>}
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
      {presentation&&<PredictionTally prediction={room.prediction}/>}
      {!clean&&!admin&&<CrowdMosaic crowd={room.crowd} clock={clock} reduced={reduced} compact={!presentation}/>}
      {presentation&&!clean&&sponsorList.length>0&&<SponsorStrip sponsors={sponsorList}/>}
      {predict&&<PredictionBox variant="waiting" prediction={room.prediction} people={eligible} online={online} send={predict}/>}
      {onCrowd&&<button type="button" className="crowd-invite" onClick={onCrowd}><i aria-hidden="true"/><span><b>¿Estás en el evento?</b><small>Siente la media rueda en tu móvil: nombres viajando, suspenso y reacciones.</small></span><em>Activar</em></button>}
     </div>
     {!presentation&&!admin&&<div className="stage-secondary">
      {react&&<Reactions key={room.event_id??"legacy"} counts={room.reactions} send={react} online={online}/>}
      <div className="stage-tools"><button type="button" className="stage-button" aria-pressed={audio.enabled} onClick={()=>void audio.toggle()}><SpeakerIcon on={audio.enabled}/><span>{audio.enabled?"Sonido activado":"Activar sonido"}</span></button></div>
     </div>}
    </>
   )}
   {showPastWinners&&<PastWinners entries={room.history}/>}
   {showWinner&&!reduced&&!clean&&d&&<ConfettiOverlay key={d.id} id={d.id} finishAt={d.finish_at} clock={clock} theme={theme} delayMs={echoMs}/>}
   {showJoin&&qrUrl&&<ScreenJoin url={qrUrl}/>}
   {!admin&&!presentation&&<Roster key={compactRoster?'compact':'open'} participants={room.participants} history={room.history} uniqueWinners={!!room.unique_winners} collapsed={compactRoster}/>}
   {!admin&&!presentation&&<div className="foot">{online?'● Conexión en directo':'○ Reconectando'} · Resultados oficiales</div>}
   {attract&&room.status==='WAITING'&&!clean&&!rehearsal&&qrUrl&&<AttractMode url={qrUrl} prize={upcomingPrize} branding={branding}/>}
  </section>
  {replayActive&&replay&&<ReplayOverlay wheelRoom={wheelRoom} theme={theme} clock={clock} replay={replay} reduced={reduced} round={round} winnerName={winnerName} prize={roundPrize} presentation={presentation} onSkip={()=>setDismissedReplay(replay.id)}/>}
  <HushOverlay hush={beat.hush&&!replayActive&&!clean} freeze={beat.freeze} reduced={reduced}/>
 </main>;
}
