import {useEffect,useState} from 'react';
import type {Room} from './types';

export type ShowPhase='waiting'|'countdown'|'spinning'|'revealing'|'winner';
export type ShowMoment={phase:ShowPhase;remaining:number;round:number;prize:string;winnerName:string;winnerId:string;playerCount:number;drawId:string};

// Single source of truth for the host and audience views: derives the live
// phase from the server clock and the current draw, without altering the result.
export function useShowMoment(room:Room,clock:React.RefObject<number>,tickMs=100):ShowMoment{
 const [tick,setTick]=useState(()=>Date.now());
 useEffect(()=>{const id=setInterval(()=>setTick(Date.now()),tickMs);return()=>clearInterval(id);},[tickMs]);
 const t=tick+clock.current,d=room.draw;
 let phase:ShowPhase='waiting';
 if(room.status==='COMPLETED')phase='winner';
 else if(d){
  if(t<d.spin_at)phase='countdown';
  else if(t<d.land_at)phase='spinning';
  else if(t<d.finish_at)phase='revealing';
 }
 const remaining=d?Math.max(0,Math.ceil((d.spin_at-t)/1000)):0;
 const round=phase==='winner'?Math.max(1,room.history.length):room.history.length+1;
 const lastWinner=room.history[room.history.length-1]?.winner;
 const winner=d?.winner??(phase==='winner'?lastWinner:undefined);
 const prize=String(d?.prize??(phase==='waiting'?room.prize??'':'')).trim();
 const wonIds=new Set(room.history.map(entry=>entry.winner.id));
 const eligible=room.unique_winners?room.participants.filter(person=>!wonIds.has(person.id)).length:room.participants.length;
 return {phase,remaining,round,prize,winnerName:winner?.name??'',winnerId:winner?.id??'',playerCount:d?.pool?.length??eligible,drawId:d?.id??''};
}

// Keeps the phone/tablet awake while an audience or host view is active.
export function useWakeLock(enabled:boolean){
 useEffect(()=>{
  if(!enabled)return;
  const api=(navigator as unknown as {wakeLock?:{request:(type:string)=>Promise<{release:()=>Promise<void>}>}}).wakeLock;
  if(!api?.request)return;
  let cancelled=false,sentinel:{release:()=>Promise<void>}|null=null;
  const acquire=()=>{api.request('screen').then(lock=>{if(cancelled)void lock.release().catch(()=>{});else sentinel=lock;}).catch(()=>{});};
  acquire();
  const onVisibility=()=>{if(document.visibilityState==='visible'&&!sentinel)acquire();};
  document.addEventListener('visibilitychange',onVisibility);
  return()=>{cancelled=true;document.removeEventListener('visibilitychange',onVisibility);if(sentinel)void sentinel.release().catch(()=>{});};
 },[enabled]);
}
