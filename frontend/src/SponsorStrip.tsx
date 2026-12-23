import React,{useEffect,useState} from 'react';
import type {Sponsor} from './types';

// Quiet rotating sponsor strip for waiting moments on the presentation screen.
// With reduced motion the rotation still changes but the CSS fade is disabled.
export function SponsorStrip({sponsors,className='',label='Con el apoyo de'}:{sponsors:Sponsor[],className?:string,label?:string}){
 const list=sponsors.filter(sponsor=>sponsor.name||sponsor.logo);
 const signature=list.map(sponsor=>(sponsor.name||'')+':'+(sponsor.logo||'')).join('|');
 const [active,setActive]=useState(0);
 useEffect(()=>{
  setActive(0);
  if(list.length<2)return;
  const timer=window.setInterval(()=>setActive(index=>(index+1)%list.length),4400);
  return ()=>window.clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[signature]);
 if(!list.length)return null;
 const index=Math.min(active,list.length-1);
 const sponsor=list[index];
 return <div className={'sponsor-strip'+(className?' '+className:'')} role="group" aria-label="Patrocinadores">
  <span className="sponsor-strip-label">{label}</span>
  <span className="sponsor-strip-current" key={index}>
   {sponsor.logo&&<img src={sponsor.logo} alt={sponsor.name?'':'Patrocinador'} decoding="async"/>}
   {sponsor.name&&<b>{sponsor.name}</b>}
  </span>
  {list.length>1&&<span className="sponsor-strip-dots" aria-hidden="true">{list.map((_,dot)=><i key={dot} className={dot===index?'is-on':''}/>)}</span>}
 </div>;
}
