import {useEffect,useRef,useState} from 'react';
import type {RefObject} from 'react';
import {angleAt,wheelTickIndex} from './wheel-layout.mjs';
import {useSoundPreference,setSoundPreference} from './sound-preference';
import type {ThemeName} from './themes';

type Draw={id:string,spin_at:number,land_at:number,finish_at:number,winner_index?:number,motion?:string};
type Note={f:number,at:number,d:number,v?:number,type?:OscillatorType,to?:number};

const START:Record<ThemeName,Note[]>={
 classic:[{f:330,at:0,d:.28,type:'triangle'},{f:440,at:.1,d:.28,type:'triangle'},{f:660,at:.2,d:.34,v:.06,type:'triangle'}],
 christmas:[{f:523.25,at:0,d:.35,type:'sine'},{f:783.99,at:.12,d:.4,type:'sine'},{f:1046.5,at:.24,d:.5,v:.045,type:'sine'}],
 halloween:[{f:196,at:0,d:.42,v:.065,type:'triangle'},{f:233.08,at:.16,d:.42,v:.06,type:'triangle'},{f:311.13,at:.32,d:.55,v:.055,type:'triangle'}],
 birthday:[{f:392,at:0,d:.24,type:'triangle'},{f:523.25,at:.09,d:.24,type:'triangle'},{f:659.25,at:.18,d:.26,type:'triangle'},{f:783.99,at:.27,d:.36,v:.06,type:'triangle'}]
};
const REVEAL:Record<ThemeName,Note[]>={
 classic:[{f:440,at:0,d:.9,v:.035,type:'sine'},{f:659.25,at:.18,d:.9,v:.03,type:'sine'}],
 christmas:[{f:659.25,at:0,d:.9,v:.035,type:'sine'},{f:987.77,at:.2,d:.9,v:.028,type:'sine'}],
 halloween:[{f:207.65,at:0,d:.9,v:.04,type:'triangle'},{f:293.66,at:.2,d:.9,v:.032,type:'triangle'}],
 birthday:[{f:587.33,at:0,d:.9,v:.035,type:'sine'},{f:880,at:.18,d:.9,v:.028,type:'sine'}]
};
const VICTORY:Record<ThemeName,Note[]>={
 classic:[{f:523.25,at:0,d:.42,type:'triangle'},{f:659.25,at:.12,d:.42,type:'triangle'},{f:783.99,at:.24,d:.45,type:'triangle'},{f:1046.5,at:.38,d:.8,v:.07,type:'triangle'},{f:1318.5,at:.38,d:.9,v:.025,type:'sine'}],
 christmas:[{f:659.25,at:0,d:.32,v:.06,type:'sine'},{f:1318.5,at:0,d:.5,v:.018,type:'sine'},{f:659.25,at:.2,d:.3,v:.055,type:'sine'},{f:783.99,at:.4,d:.36,v:.06,type:'sine'},{f:1046.5,at:.62,d:.85,v:.06,type:'sine'},{f:2093,at:.62,d:.7,v:.012,type:'sine'}],
 halloween:[{f:220,at:0,d:.42,v:.06,type:'triangle'},{f:261.63,at:.16,d:.42,v:.06,type:'triangle'},{f:311.13,at:.32,d:.46,v:.06,type:'triangle'},{f:207.65,at:.52,d:.85,v:.07,type:'triangle'},{f:415.3,at:.68,d:.8,v:.028,type:'sine'}],
 birthday:[{f:392,at:0,d:.16,v:.065,type:'triangle'},{f:392,at:.16,d:.15,v:.06,type:'triangle'},{f:440,at:.32,d:.17,v:.06,type:'triangle'},{f:392,at:.5,d:.2,v:.06,type:'triangle'},{f:523.25,at:.72,d:.22,v:.065,type:'triangle'},{f:493.88,at:.96,d:.65,v:.06,type:'triangle'},{f:783.99,at:1.15,d:.8,v:.03,type:'sine'}]
};

export function useShowAudio(status:string,remaining:number,draw:Draw|null,count:number,clock:RefObject<number>,theme:ThemeName,allow=true){
 const enabled=useSoundPreference();
 const ctx=useRef<AudioContext|null>(null);
 const [running,setRunning]=useState(false);
 const previous=useRef('');
 const live=useRef({draw,count,clock});live.current={draw,count,clock};

 function ensureContext(){
  if(ctx.current)return ctx.current;
  const Ctor=window.AudioContext??(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  if(!Ctor)return null;
  ctx.current=new Ctor();
  return ctx.current;
 }
 async function resumeAudio(){
  try{const context=ensureContext();if(!context)return;if(context.state!=='running')await context.resume();setRunning(context.state==='running');}
  catch{setRunning(false)}
 }
 async function toggle(){
  if(enabled){
   setSoundPreference(false);setRunning(false);
   try{await ctx.current?.suspend()}catch{/* ignore */}return;
  }
  setSoundPreference(true);
  await resumeAudio();
 }
 // If sound was remembered as on, the first interaction of this visit unlocks audio.
 useEffect(()=>{
  if(!allow||!enabled||running)return;
  let active=true;
  const unlock=()=>{if(!active)return;void resumeAudio()};
  window.addEventListener('pointerdown',unlock,{passive:true});
  window.addEventListener('keydown',unlock);
  void unlock();
  return ()=>{active=false;window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock)};
 },[allow,enabled,running]);

 function tones(context:AudioContext,notes:Note[],base=0){
  const start=context.currentTime+base;
  for(const note of notes){
   const t=start+note.at,osc=context.createOscillator(),gain=context.createGain();
   osc.type=note.type??'sine';osc.frequency.setValueAtTime(note.f,t);
   if(note.to)osc.frequency.exponentialRampToValueAtTime(note.to,t+note.d);
   gain.gain.setValueAtTime(.0001,t);
   gain.gain.exponentialRampToValueAtTime(note.v??.05,t+.018);
   gain.gain.exponentialRampToValueAtTime(.0001,t+note.d);
   osc.connect(gain);gain.connect(context.destination);osc.start(t);osc.stop(t+note.d+.03);
  }
 }
 useEffect(()=>{
  if(!allow||!enabled||!ctx.current||ctx.current.state!=='running')return;
  const key=status==='COUNTDOWN'?`COUNTDOWN:${remaining}`:status;
  if(key===previous.current)return;previous.current=key;
  const context=ctx.current;
  if(status==='COUNTDOWN'&&remaining>0)tones(context,[
   {f:920,at:0,d:.055,v:.07,type:'triangle'},
   {f:610+(5-remaining)*45,at:0,d:.17,v:.035,type:'sine'},
   ...(remaining===1?[{f:920,at:.11,d:.055,v:.055,type:'triangle' as OscillatorType}]:[])
  ]);
  else if(status==='SPINNING')tones(context,START[theme]);
  else if(status==='REVEALING')tones(context,REVEAL[theme]);
  else if(status==='COMPLETED')tones(context,VICTORY[theme]);
 },[allow,enabled,status,remaining,theme,running]);
 // Mechanical ticks follow actual crossed pegs, even during reverse motion.
 useEffect(()=>{
  if(!allow||!enabled)return;
  let frame=0,lastId='',lastTooth=0,lastTime=0,lastSound=0;
  function tick(){
   const {draw,count,clock}=live.current,context=ctx.current,t=Date.now()+clock.current;
   if(draw&&count>=2&&t>=draw.spin_at&&t<draw.finish_at&&context?.state==='running'){
    const tooth=wheelTickIndex(angleAt(draw,count,t),count);
    if(lastId===draw.id&&t>=lastTime&&t-lastTime<180&&tooth!==lastTooth&&t-lastSound>=48){
     const now=context.currentTime,osc=context.createOscillator(),gain=context.createGain();
     osc.type='triangle';osc.frequency.setValueAtTime(1450,now);osc.frequency.exponentialRampToValueAtTime(380,now+.023);
     gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.055,now+.002);gain.gain.exponentialRampToValueAtTime(.0001,now+.035);
     osc.connect(gain);gain.connect(context.destination);osc.start(now);osc.stop(now+.04);lastSound=t;
    }
    lastId=draw.id;lastTooth=tooth;lastTime=t;
   }else lastId='';
   frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[allow,enabled]);
 useEffect(()=>()=>{void ctx.current?.close()},[]);
 return {enabled,toggle};
}
