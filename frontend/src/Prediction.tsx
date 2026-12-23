import React,{useEffect,useId,useMemo,useRef,useState} from 'react';
import {CloseIcon} from './Icons';
import type {Person,PredictionState,Room} from './types';

const MAX_OPTIONS=80;

function plain(value:string){
 return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
}

// Same eligible pool the backend uses for a new round: with "one prize per
// person" active, past winners leave the next wheel and the next prediction.
export function eligiblePeople(room:Room){
 const won=new Set(room.history.map(entry=>entry.winner.id));
 return room.unique_winners?room.participants.filter(person=>!won.has(person.id)):room.participants;
}

// Presentation screen: top three crowd picks while the room waits.
export function PredictionTally({prediction}:{prediction?:PredictionState}){
 if(!prediction||!prediction.open||prediction.total<=0||!prediction.top.length)return null;
 const top=prediction.top.slice(0,3);
 const leader=top[0]?.votes||1;
 return <section className="prediction-tally" aria-label="Porra de la grada">
  <div className="prediction-tally-head">
   <span className="prediction-kicker">PORRA DE LA GRADA</span>
   <h3>La grada cree que gana…</h3>
   <small>{prediction.total} {prediction.total===1?'voto':'votos'}</small>
  </div>
  <ol>
   {top.map((row,index)=>{
    const width=Math.max(8,Math.round(row.votes/leader*100));
    return <li key={row.id}>
     <span className="prediction-rank" aria-hidden="true">{index+1}</span>
     <div className="prediction-row">
      <b title={row.name}>{row.name}</b>
      <i aria-hidden="true"><em style={{width:width+'%'}}/></i>
     </div>
     <span className="prediction-votes" aria-label={row.votes+' '+(row.votes===1?'voto':'votos')}>{row.votes}</span>
    </li>;
   })}
  </ol>
 </section>;
}

// Winner plate verdict for the round that just finished.
export function PredictionVerdict({prediction,status}:{prediction?:PredictionState,status:string}){
 if(status!=='COMPLETED')return null;
 const result=prediction?.result;
 if(!result||result.total===0)return null;
 if(result.matched){
  return <div className="prediction-verdict is-hit" role="status">
   <span className="prediction-verdict-label">PORRA DE LA GRADA</span>
   <b>¡La grada acertó!</b>
   <small>{result.top_name} era la apuesta favorita · {result.total} {result.total===1?'voto':'votos'}</small>
  </div>;
 }
 return <div className="prediction-verdict is-miss" role="status">
  <span className="prediction-verdict-label">PORRA DE LA GRADA</span>
  <b>¡Sorpresa total!</b>
  <small>{result.top_name?`La grada apostaba por ${result.top_name}.`:'La grada no acertó esta vez.'}</small>
 </div>;
}

type BoxProps={
 prediction?:PredictionState;
 people:Person[];
 online:boolean;
 send:(personId:string)=>void;
 variant:'waiting'|'compact';
};

// Viewer prediction UI: a discreet trigger plus a searchable modal list.
// The vote is advisory only; the backend remains the only authority.
export function PredictionBox({prediction,people,online,send,variant}:BoxProps){
 const [open,setOpen]=useState(false);
 const [query,setQuery]=useState('');
 const [sending,setSending]=useState<string|null>(null);
 const titleId=useId();
 const dialog=useRef<HTMLDialogElement>(null);
 const sendTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const isOpen=!!prediction?.open;
 const myVoteId=prediction?.my_vote??null;
 const voted=myVoteId?people.find(person=>person.id===myVoteId):undefined;
 const votedName=voted?.alias?.trim()||voted?.name||'';
 const topName=prediction?.top?.[0]?.name??'';

 useEffect(()=>{
  if(!isOpen&&open)setOpen(false);
 },[isOpen,open]);
 useEffect(()=>{
  if(!open)return;
  const node=dialog.current;
  if(node&&!node.open)node.showModal();
  return ()=>{if(node?.open)node.close();};
 },[open]);
 useEffect(()=>()=>{if(sendTimer.current)clearTimeout(sendTimer.current);},[]);
 useEffect(()=>{if(!open)setQuery('');},[open]);

 const matches=useMemo(()=>{
  if(!open)return {list:[],total:0};
  const term=plain(query.trim());
  const filtered=term?people.filter(person=>plain(person.name).includes(term)||plain(person.alias??'').includes(term)):people;
  return {list:filtered.slice(0,MAX_OPTIONS),total:filtered.length};
 },[people,query,open]);

 if(!isOpen||!prediction||people.length<2)return null;

 function choose(personId:string){
  if(!online||sending)return;
  setSending(personId);
  send(personId);
  if(sendTimer.current)clearTimeout(sendTimer.current);
  sendTimer.current=setTimeout(()=>setSending(null),420);
 }

 const roundLabel=prediction.round;
 const totalLabel=`${prediction.total} ${prediction.total===1?'voto':'votos'}`;
 const statusLine=votedName
  ? `Tu voto: ${votedName}. Puedes cambiarlo antes de que empiece la ronda.`
  : 'Aún no has votado. Un voto por persona; puedes cambiarlo antes de que empiece la ronda.';

 return <>
  {variant==='waiting'
   ? <button type="button" className="prediction-cta" onClick={()=>setOpen(true)} aria-haspopup="dialog" aria-disabled={!online}>
      <span className="prediction-cta-mark" aria-hidden="true">?</span>
      <span className="prediction-cta-copy">
       <b>{votedName?`Tu porra: ${votedName}`:'¿Quién crees que gana?'}</b>
       <small>{votedName?'Puedes cambiar tu voto antes de que empiece la ronda.':topName?`${totalLabel} · Lidera ${topName}`:'Sé el primero en votar. La porra no influye en el resultado.'}</small>
      </span>
      <em>{votedName?'Cambiar':'Votar'}</em>
     </button>
   : <button type="button" className="stage-button prediction-compact" onClick={()=>setOpen(true)} aria-haspopup="dialog" aria-disabled={!online}>
      <span aria-hidden="true">?</span><span>{votedName?`Tu porra: ${votedName}`:`¿Quién gana la ronda ${roundLabel}?`}</span>
     </button>}
  {open&&<dialog ref={dialog} className="prediction-dialog" aria-labelledby={titleId} onCancel={event=>{event.preventDefault();setOpen(false);}} onClick={event=>{if(event.target===event.currentTarget)setOpen(false);}}>
   <div className="prediction-dialog-head">
    <div>
     <span className="eyebrow">PORRA DE LA GRADA · RONDA {roundLabel}</span>
     <h2 id={titleId}>¿Quién crees que gana?</h2>
    </div>
    <button type="button" className="prediction-close" aria-label="Cerrar porra" onClick={()=>setOpen(false)}><CloseIcon/></button>
   </div>
   <p className="prediction-copy">Un voto por persona y ronda. Puedes cambiarlo antes de que empiece el sorteo. La porra es solo un juego: no influye en el resultado.</p>
   {people.length>4&&<label className="prediction-search"><span className="sr-only">Buscar participante</span><input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Buscar por nombre o alias…" autoComplete="off" spellCheck={false}/></label>}
   <p className="prediction-status" role="status" aria-live="polite">{!online?'Sin conexión con el servidor.':statusLine}</p>
   <div className="prediction-options" role="group" aria-label="Participantes">
    {matches.list.map(person=>{
     const selected=myVoteId===person.id;
     return <button type="button" key={person.id} className={selected?'is-selected':''} aria-pressed={selected} disabled={!online} onClick={()=>choose(person.id)}>
      <span>{person.name}</span>
      {person.alias?.trim()&&<small>{person.alias.trim()}</small>}
      {selected&&<i aria-hidden="true">✓</i>}
     </button>;
    })}
    {!matches.list.length&&<p className="prediction-empty">No hay participantes que coincidan con la búsqueda.</p>}
   </div>
   {matches.total>MAX_OPTIONS&&<p className="prediction-more">Mostrando {MAX_OPTIONS} de {matches.total}. Escribe para afinar la búsqueda.</p>}
   <div className="prediction-dialog-foot">
    <small>El resultado oficial lo decide únicamente el servidor.</small>
    <button type="button" className="btn-secondary" onClick={()=>setOpen(false)}>Listo</button>
   </div>
  </dialog>}
 </>;
}
