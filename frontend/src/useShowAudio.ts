import {useEffect,useRef,useState} from 'react';
import type {RefObject} from 'react';
import {angleAt,wheelTickIndex} from './wheel-layout.mjs';
type Draw={id:string,spin_at:number,land_at:number,finish_at:number,winner_index?:number,motion?:string};
export function useShowAudio(status:string,remaining:number,draw:Draw|null,count:number,clock:RefObject<number>){
 const ctx=useRef<AudioContext|null>(null),[enabled,setEnabled]=useState(false);
 const previous=useRef('');
 const live=useRef({draw,count,clock});live.current={draw,count,clock};
 async function toggle(){
  if(enabled){setEnabled(false);await ctx.current?.suspend();return;}
  try{if(!ctx.current)ctx.current=new AudioContext();await ctx.current.resume();setEnabled(true)}catch{setEnabled(false)}
 }
 useEffect(()=>{
  if(!enabled||!ctx.current)return;
  const key=status==='COUNTDOWN'?status+remaining:status;
  if(key===previous.current)return;previous.current=key;
  const context=ctx.current;if(context.state!=='running')return;
  const tone=(freq:number,offset:number,duration:number,volume=.055)=>{
   const oscillator=context.createOscillator(),gain=context.createGain(),t=context.currentTime+offset;
   oscillator.type='sine';oscillator.frequency.value=freq;gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.025);gain.gain.exponentialRampToValueAtTime(.001,t+duration);oscillator.connect(gain);gain.connect(context.destination);oscillator.start(t);oscillator.stop(t+duration+.01);
  };
  if(status==='COUNTDOWN'&&remaining>0)tone(520+Math.max(0,5-remaining)*75,0,.19);
  else if(status==='SPINNING')[330,440,660].forEach((f,i)=>tone(f,i*.12,.3));
  else if(status==='REVEALING')tone(330,0,.7);
  else if(status==='COMPLETED')[523.25,659.25,783.99,1046.5].forEach((f,i)=>tone(f,i*.13,.48,.07));
 },[enabled,status,remaining]);
 // Mechanical ticks follow actual crossed pegs, even during reverse motion.
 useEffect(()=>{
  if(!enabled)return;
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
 },[enabled]);
 useEffect(()=>()=>{void ctx.current?.close()},[]);
 return {enabled,toggle};
}
