import {useEffect,useRef,useState} from 'react';
export function useShowAudio(status:string,remaining:number){
 const ctx=useRef<AudioContext|null>(null),[enabled,setEnabled]=useState(false);
 const previous=useRef('');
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
 useEffect(()=>()=>{void ctx.current?.close()},[]);
 return {enabled,toggle};
}
