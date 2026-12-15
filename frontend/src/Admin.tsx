import React,{useEffect,useRef,useState} from 'react';
import {History} from './History';
import {Stage} from './Stage';
import {themes,validTheme,type ThemeName} from './themes';
import {useSoundPreference,setSoundPreference} from './sound-preference';
import {renderWinnerCard,downloadWinner} from './share-card';
import {downloadHistoryCsv} from './csv';
import {ArrowUpRightIcon,CloseIcon,FullscreenIcon} from './Icons';
import type {HistoryEntry,Room} from './types';

type DraftPerson={name:string,alias:string};
type ApiResult={ok:boolean,data?:Record<string,unknown>};

function normalizePrize(value:string){return String(value??'').replace(/\s+/g,' ').trim();}
function parseLines(raw:string):{people:DraftPerson[],invalid:number}{
 const people:DraftPerson[]=[];let invalid=0;
 for(const line of raw.split(/\r?\n/)){
  if(!line.trim())continue;
  const pieces=line.split('|');
  const name=(pieces.shift()??'').trim();
  const alias=pieces.join('|').trim();
  if(!name){invalid++;continue;}
  people.push({name,alias});
 }
 return {people,invalid};
}
function peopleKey(people:{name:string,alias?:string}[]){return people.map(person=>person.name+'|'+(person.alias??'')).join('\n');}
function textFromPeople(people:{name:string,alias?:string}[]){return people.map(person=>person.alias?`${person.name} | ${person.alias}`:person.name).join('\n');}
function isTypingTarget(target:EventTarget|null){
 const element=target as HTMLElement|null;
 if(!element)return false;
 const tag=element.tagName;
 return tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||element.isContentEditable;
}
function slug(value:string){return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').toLowerCase()||'ganador';}

function ActaDialog({entries,theme,logoUrl,onClose}:{entries:HistoryEntry[],theme:ThemeName,logoUrl:string,onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [cards,setCards]=useState<Record<number,{url?:string,blob?:Blob,error?:string}>>({});
 useEffect(()=>{
  const node=dialog.current;if(node&&!node.open)node.showModal();
  return()=>{if(node?.open)node.close()};
 },[]);
 useEffect(()=>{
  let cancelled=false;const urls:string[]=[];
  (async()=>{
   for(let index=0;index<entries.length;index++){
    if(cancelled)break;
    try{
     const blob=await renderWinnerCard(entries[index].winner.name,theme,logoUrl,entries[index].prize??'');
     if(cancelled)continue;
     const url=URL.createObjectURL(blob);urls.push(url);
     setCards(previous=>({...previous,[index]:{url,blob}}));
    }catch(error){
     if(!cancelled)setCards(previous=>({...previous,[index]:{error:error instanceof Error?error.message:'No se pudo crear la tarjeta'}}));
    }
    await new Promise(resolve=>setTimeout(resolve,0));
   }
  })();
  return ()=>{cancelled=true;urls.forEach(url=>URL.revokeObjectURL(url));};
 },[entries,theme,logoUrl]);
 return <dialog ref={dialog} className="acta-dialog" aria-labelledby="acta-title" onCancel={event=>{event.preventDefault();onClose();}}>
  <div className="acta-head">
   <div><span className="eyebrow">CIERRE DEL EVENTO</span><h2 id="acta-title">Acta del evento</h2><p>{entries.length} {entries.length===1?'ronda registrada':'rondas registradas'} · {new Set(entries.map(entry=>entry.winner.id)).size} {new Set(entries.map(entry=>entry.winner.id)).size===1?'ganador único':'ganadores únicos'}</p></div>
   <div className="acta-head-actions"><button type="button" className="btn-secondary" onClick={()=>downloadHistoryCsv(entries)}>Descargar CSV</button><button type="button" className="btn-primary" onClick={onClose}>Cerrar</button></div>
  </div>
  <div className="acta-grid">
   {entries.map((entry,index)=>{
    const card=cards[index];
    const round=index+1;
    return <article className="acta-card" key={entry.id}>
     <div className="acta-card-image">
      {card?.url?<img src={card.url} alt={'Tarjeta de '+entry.winner.name+(entry.prize?' · '+entry.prize:'')}/>:card?.error?<p role="alert">{card.error}</p>:<p role="status">Preparando tarjeta…</p>}
     </div>
     <div className="acta-card-info">
      <span className="acta-round">Ronda {round}</span>
      <strong>{entry.winner.name}</strong>
      {entry.prize&&<small className="acta-prize">Premio: {entry.prize}</small>}
      <time dateTime={new Date(entry.finish_at).toISOString()}>{new Date(entry.finish_at).toLocaleString('es-PE',{dateStyle:'short',timeStyle:'short'})}</time>
      <button type="button" className="btn-secondary" disabled={!card?.blob} onClick={()=>card?.blob&&downloadWinner(card.blob,`chihui-ronda-${round}-${slug(entry.winner.name)}.png`)}>Descargar tarjeta</button>
     </div>
    </article>;
   })}
  </div>
 </dialog>;
}

export function Admin({room,online,clock,logoUrl}:{room:Room,online:boolean,clock:React.RefObject<number>,logoUrl:string}){
 const [password,setPassword]=useState('');
 const [auth,setAuth]=useState(false);
 const [names,setNames]=useState('');
 const [savedPeopleKey,setSavedPeopleKey]=useState('');
 const [prize,setPrize]=useState('');
 const [savedPrize,setSavedPrize]=useState('');
 const [message,setMessage]=useState('');
 const [participantNote,setParticipantNote]=useState('');
 const [prizeNote,setPrizeNote]=useState('');
 const [linkNote,setLinkNote]=useState('');
 const [busy,setBusy]=useState(false);
 const [pendingStart,setPendingStart]=useState(false);
 const [confirmOpen,setConfirmOpen]=useState(false);
 const [showLive,setShowLive]=useState(()=>['COUNTDOWN','SPINNING','REVEALING'].includes(room.status));
 const [resetRevision,setResetRevision]=useState<number|null>(null);
 const [actaEntries,setActaEntries]=useState<HistoryEntry[]|null>(null);
 const [isFullscreen,setIsFullscreen]=useState(false);
 const soundOn=useSoundPreference();
 const seenEvent=useRef(room.event_id);
 const actionsRef=useRef({requestStart:()=>{},launchRound:async()=>{},toggleFullscreen:()=>{}});

 const locked=!['WAITING','COMPLETED'].includes(room.status);
 const done=room.status==='COMPLETED';
 const theme=validTheme(room.theme);
 const activeDraw=room.draw;
 const draft=parseLines(names);
 const draftKey=peopleKey(draft.people);
 const namesDirty=auth&&draftKey!==savedPeopleKey;
 const prizeDirty=auth&&normalizePrize(prize)!==savedPrize;
 const duplicates:Record<string,number>={};
 for(const person of draft.people)duplicates[person.name]=(duplicates[person.name]??0)+1;
 const duplicateCount=Object.values(duplicates).reduce((sum,count)=>sum+Math.max(0,count-1),0);
 const invalidName=draft.people.some(person=>person.name.length>80)||draft.invalid>0;
 const invalidAlias=draft.people.some(person=>person.alias.length>24);
 const draftInvalid=invalidName||invalidAlias||draft.people.length>500;
 const wonIds=new Set(room.history.map(entry=>entry.winner.id));
 const eligibleNext=room.unique_winners?room.participants.filter(person=>!wonIds.has(person.id)).length:room.participants.length;
 const nextRound=room.history.length+1;
 const currentRound=locked?room.history.length+1:done?Math.max(1,room.history.length):nextRound;
 const currentPool=locked?(activeDraw?.pool?.length??eligibleNext):eligibleNext;
 const winnerName=done?activeDraw?.winner?.name??room.history[room.history.length-1]?.winner.name??'':''; 
 const winnerPrize=done?(activeDraw?.prize??room.history[room.history.length-1]?.prize??''):'';
 const normalizedPrize=normalizePrize(prize);
 let startBlocker='';
 if(!online)startBlocker='Sin conexión con el servidor.';
 else if(draftInvalid)startBlocker=invalidAlias?'Revisa los alias: máximo 24 caracteres.':'Revisa los participantes: nombres de 1 a 80 caracteres.';
 else if(draft.people.length<2)startBlocker='Agrega al menos dos participantes.';
 else if(namesDirty)startBlocker='Guarda los participantes antes de iniciar la ronda.';
 else if(eligibleNext<2)startBlocker=room.unique_winners?`Quedan ${eligibleNext} en la ruleta. Hacen falta al menos dos, o desactiva un premio por persona.`:'Agrega al menos dos participantes.';
 const canStart=!busy&&!locked&&!pendingStart&&!startBlocker;

 async function api(path:string,method='GET',body?:unknown):Promise<ApiResult>{
  setBusy(true);
  try{
   const response=await fetch(path,{method,headers:{Authorization:'Bearer '+password,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
   let data:Record<string,unknown>={};
   try{data=await response.json();}catch{data={};}
   if(!response.ok)throw new Error(typeof data.detail==='string'?data.detail:'Operación inválida');
   return {ok:true,data};
  }catch(error){
   const text=error instanceof Error?error.message.replace(/^Error:\s*/,''):'No se pudo completar la operación';
   setMessage(text);
   return {ok:false};
  }finally{setBusy(false);}
 }

 useEffect(()=>{if(locked&&pendingStart)setPendingStart(false);},[locked,pendingStart]);
 useEffect(()=>{if(locked)setShowLive(true);},[locked,room.draw?.id]);
 useEffect(()=>{
  if(!auth||seenEvent.current===room.event_id)return;
  seenEvent.current=room.event_id;
  setNames('');setSavedPeopleKey('');setPrize('');setSavedPrize('');
  setResetRevision(null);setConfirmOpen(false);setShowLive(false);setActaEntries(null);setMessage('');
 },[room.event_id,auth]);
 useEffect(()=>{
  const change=()=>setIsFullscreen(!!document.fullscreenElement);
  document.addEventListener('fullscreenchange',change);
  return()=>document.removeEventListener('fullscreenchange',change);
 },[]);

 function hydrateFromRoom(){
  seenEvent.current=room.event_id;
  const initial=textFromPeople(room.participants);
  setNames(initial);setSavedPeopleKey(peopleKey(room.participants));
  setPrize(room.prize??'');setSavedPrize(normalizePrize(room.prize??''));
  setMessage('');setParticipantNote('');setPrizeNote('');setLinkNote('');
  setConfirmOpen(false);setResetRevision(null);setActaEntries(null);setPendingStart(false);
  setShowLive(['COUNTDOWN','SPINNING','REVEALING'].includes(room.status));
 }

 async function login(event:React.FormEvent){
  event.preventDefault();
  setMessage('');
  const result=await api('/api/admin/check');
  if(result.ok){setAuth(true);hydrateFromRoom();}
 }

 async function saveParticipants(){
  if(busy||locked)return;
  if(draftInvalid){setMessage(invalidAlias?'Revisa los alias: máximo 24 caracteres.':'Revisa los participantes: nombres de 1 a 80 caracteres.');return;}
  if(draft.people.length<2){setMessage('Agrega al menos dos participantes.');return;}
  const payload={names:draft.people.map(person=>person.name),aliases:draft.people.map(person=>person.alias)};
  const result=await api('/api/admin/participants','PUT',payload);
  if(result.ok){
   const normalized=textFromPeople(draft.people);
   setNames(normalized);setSavedPeopleKey(peopleKey(draft.people));
   setParticipantNote('Lista guardada.');setMessage('');
  }
 }

 async function savePrize():Promise<boolean>{
  if(busy||locked)return false;
  const result=await api('/api/admin/prize','PUT',{prize:normalizedPrize});
  if(!result.ok)return false;
  const saved=normalizePrize(typeof result.data?.prize==='string'?result.data.prize:normalizedPrize);
  setPrize(saved);setSavedPrize(saved);setPrizeNote('Premio guardado.');setMessage('');
  return true;
 }

 async function changeTheme(value:string){
  const result=await api('/api/admin/theme','PUT',{theme:value});
  if(result.ok)setMessage('');
 }

 async function toggleThemeAuto(){
  const result=await api('/api/admin/theme-auto','PUT',{auto:!room.theme_auto});
  if(result.ok)setMessage('');
 }

 async function toggleRule(){
  const result=await api('/api/admin/rules','PUT',{unique_winners:!room.unique_winners});
  if(result.ok)setMessage('');
 }

 function requestStart(){
  if(busy||locked||pendingStart)return;
  if(startBlocker){setMessage(startBlocker);return;}
  setConfirmOpen(true);
 }

 async function launchRound(){
  if(busy||locked||pendingStart)return;
  if(startBlocker){setMessage(startBlocker);setConfirmOpen(false);return;}
  if(prizeDirty){
   const saved=await savePrize();
   if(!saved)return;
  }
  const result=await api('/api/admin/start','POST');
  if(result.ok){setConfirmOpen(false);setShowLive(true);setPendingStart(true);setMessage('');}
 }

 function toggleFullscreen(){
  try{
   if(document.fullscreenElement)void document.exitFullscreen();
   else void document.documentElement.requestFullscreen();
  }catch{setMessage('No se pudo cambiar el modo de pantalla completa.');}
 }

 async function copyLiveLink(){
  const url=location.origin+'/live';
  try{await navigator.clipboard.writeText(url);setLinkNote('Enlace público copiado.');}
  catch{setLinkNote(url);}
 }

 async function resetEvent(){
  if(resetRevision===null||busy||locked)return;
  const result=await api('/api/admin/new-event','POST',{confirm:true,expected_revision:resetRevision});
  setResetRevision(null);
  if(result.ok){
   const nextEvent=typeof result.data?.event_id==='string'?result.data.event_id:room.event_id;
   seenEvent.current=nextEvent as string;
   setNames('');setSavedPeopleKey('');setPrize('');setSavedPrize('');
   setShowLive(false);setConfirmOpen(false);setActaEntries(null);setPendingStart(false);
   setPrizeNote('');setLinkNote('');setMessage('');
   setParticipantNote('Nuevo evento listo. Agrega los participantes.');
  }
 }

 actionsRef.current={requestStart,launchRound,toggleFullscreen};

 useEffect(()=>{
  if(!auth)return;
  const onKey=(event:KeyboardEvent)=>{
   if(document.querySelector('dialog[open]'))return;
   if((event.ctrlKey||event.metaKey)&&event.key==='Enter'&&!isTypingTarget(event.target)){
    event.preventDefault();
    if(!confirmOpen)actionsRef.current.requestStart();else void actionsRef.current.launchRound();
    return;
   }
   if(!isTypingTarget(event.target)&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&(event.key==='f'||event.key==='F')){
    event.preventDefault();actionsRef.current.toggleFullscreen();
   }
  };
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[auth,confirmOpen]);

 if(!auth){
  return <div className="admin admin-login">
   <section className="control login-card">
    <span className="eyebrow">CABINA DE OPERACIÓN</span>
    <h2>Entrar a la cabina</h2>
    <p className="login-copy">Administra la lista, el premio y las rondas del evento. Los espectadores no necesitan cuenta.</p>
    <form onSubmit={login}>
     <label>Contraseña de administrador<input type="password" autoComplete="current-password" value={password} onChange={event=>setPassword(event.target.value)} required/></label>
     {message&&<p role="alert" className="admin-alert">{message}</p>}
     <button className="btn-primary" disabled={busy}>{busy?'Comprobando…':'Ingresar'}</button>
    </form>
   </section>
   <div className="admin-login-stage"><Stage room={room} clock={clock} online={online} logoUrl={logoUrl} admin/></div>
  </div>;
 }

 const ctaLabel=pendingStart?'Iniciando ronda…':locked?`Ronda ${currentRound} en curso`:(showLive&&done?`Preparar ronda ${nextRound}`:`Iniciar ronda ${nextRound}`);
 const ctaDisabled=locked||pendingStart||(showLive&&done?false:!canStart);
 const onCta=()=>{if(showLive&&done){setShowLive(false);setConfirmOpen(false);}else requestStart();};
 const statusTitle=locked?`Ronda ${currentRound} · ${currentPool} en juego`:done?`Ronda ${currentRound} completada`:`Ronda ${nextRound} · ${eligibleNext} en juego`;
 const statusSummary=locked?(room.status==='COUNTDOWN'?'Cuenta atrás en curso':room.status==='REVEALING'?'La rueda está por detenerse':'La rueda está girando'):done?`Ganador: ${winnerName}${winnerPrize?' · Premio: '+winnerPrize:''}`:startBlocker||(online?'Lista para iniciar la ronda':'Sin conexión');
 const activeScreens=room.screens??0;

 return <div className={'admin'+(showLive?' is-live':'')}>
  <section className="pilot" aria-label="Piloto de ronda">
   <div className="pilot-main">
    <span className="pilot-kicker">{locked?'EN CURSO':done?'RONDA COMPLETADA':'PRÓXIMA RONDA'}</span>
    <h2 className="pilot-title">{statusTitle}</h2>
    <p className={'pilot-summary'+(startBlocker&&!locked&&!done?' is-warn':'')}>{statusSummary}</p>
   </div>
   <div className="pilot-chips">
    <button type="button" className={'pilot-chip'+(activeScreens>0?' is-on':' is-warn')} onClick={()=>window.open('/screen','_blank','noopener')} title="Abrir pantalla de presentación">
     <i aria-hidden="true"/>{activeScreens>0?`Pantalla conectada${activeScreens>1?' ×'+activeScreens:''}`:'Sin pantalla'}
    </button>
    <button type="button" className={'pilot-chip'+(soundOn?' is-on':'')} aria-pressed={soundOn} onClick={()=>setSoundPreference(!soundOn)} title="Preferencia de sonido para este navegador">
     <i aria-hidden="true"/>{soundOn?'Sonido activado':'Sonido apagado'}
    </button>
    <button type="button" className="pilot-icon-btn" onClick={toggleFullscreen} aria-label={isFullscreen?'Salir de pantalla completa':'Pantalla completa'} title="Pantalla completa (F)"><FullscreenIcon/></button>
   </div>
   <div className="pilot-cta">
    {locked&&!showLive&&<button type="button" className="btn-secondary" onClick={()=>setShowLive(true)}>Ver ronda</button>}
    <button type="button" className="btn-primary pilot-start" disabled={ctaDisabled} onClick={onCta} aria-label={ctaLabel}>{ctaLabel}</button>
   </div>
   <p className="pilot-shortcut" aria-hidden="true"><kbd>Ctrl</kbd> + <kbd>Enter</kbd> inicia · <kbd>F</kbd> pantalla completa</p>
  </section>

  {message&&<div className="admin-alert admin-alert-bar" role="alert"><span>{message}</span><button type="button" aria-label="Cerrar aviso" onClick={()=>setMessage('')}><CloseIcon/></button></div>}

  {confirmOpen&&!locked&&<section className="pilot-confirm" role="group" aria-labelledby="pilot-confirm-title">
   <div>
    <h3 id="pilot-confirm-title">¿Iniciar la ronda {nextRound}?</h3>
    <p><b>{eligibleNext}</b> participantes en la ruleta · <b>{room.unique_winners?'Un premio por persona':'Se permite repetir ganador'}</b></p>
    <p>{normalizedPrize?<>Premio: <b>{normalizedPrize}</b></>:'Sin premio asignado'} · Temática: <b>{themes[theme].label}</b>{prizeDirty?' · El premio se guardará antes de iniciar.':''}</p>
   </div>
   <div className="pilot-confirm-actions">
    <button type="button" className="btn-secondary" disabled={busy} onClick={()=>setConfirmOpen(false)}>Cancelar</button>
    <button type="button" className="btn-primary" autoFocus disabled={busy||!online||pendingStart} onClick={()=>void launchRound()}>{busy?'Iniciando…':`Confirmar e iniciar ronda ${nextRound}`}</button>
   </div>
  </section>}

  <div className={'admin-workspace'+(showLive?' is-live':' is-setup')}>
   <div className="admin-controls">
    <section className="panel participants-panel">
     <div className="panel-head"><span className="step-number">1</span><div><h3>Participantes</h3><p>Uno por línea. Opcional: <code>Nombre oficial | Alias para la rueda</code>.</p></div></div>
     <label className="field-label" htmlFor="participants-input">Participantes (uno por línea)</label>
     <textarea id="participants-input" rows={8} value={names} onChange={event=>{setNames(event.target.value);setParticipantNote('');}} disabled={locked} placeholder={'Kira\nMaría Fernanda Pimentel | María P.\nLuis'} aria-describedby="participants-help" spellCheck={false}/>
     <p id="participants-help" className="field-help">El nombre oficial se usa en el resultado, historial y tarjeta. El alias solo cambia la etiqueta de la rueda (máximo 24 caracteres).</p>
     <div className="draft-meta">
      <span><b>{draft.people.length}</b> participantes</span>
      {duplicateCount>0&&<span className="meta-warn">{duplicateCount} {duplicateCount===1?'nombre repetido':'nombres repetidos'}: se sortearán como entradas separadas.</span>}
      {draftInvalid&&<span className="meta-error" role="alert">{invalidAlias?'Hay un alias de más de 24 caracteres.':'Revisa los nombres: máximo 80 caracteres por línea.'}</span>}
      {namesDirty&&!draftInvalid&&<span className="meta-dirty">Cambios sin guardar</span>}
     </div>
     <div className="panel-actions">
      <button type="button" className="btn-secondary" disabled={busy||locked||!online||!namesDirty||draftInvalid} onClick={()=>void saveParticipants()}>Guardar participantes</button>
      {namesDirty&&<span className="inline-hint">Guarda la lista para poder iniciar la ronda.</span>}
     </div>
     {participantNote&&<p className="inline-note" role="status">{participantNote}</p>}
    </section>

    <section className="panel round-panel">
     <div className="panel-head"><span className="step-number">2</span><div><h3>Detalles de la ronda</h3><p>Premio, ambiente y regla de participación.</p></div></div>
     <label className="field-label" htmlFor="prize-input">Premio o título de la ronda <span>(opcional)</span></label>
     <div className="prize-row">
      <input id="prize-input" type="text" value={prize} maxLength={80} placeholder="Ej. Bicicleta, cena para dos…" onChange={event=>{setPrize(event.target.value);setPrizeNote('');}} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();if(prizeDirty&&!locked)void savePrize();}}} disabled={locked}/>
      <button type="button" className="btn-secondary" disabled={busy||locked||!online||!prizeDirty} onClick={()=>void savePrize()}>Guardar premio</button>
     </div>
     <p className="field-help">Aparece en la placa del ganador, el historial, la tarjeta para compartir y el CSV. {prize.length}/80</p>
     {prizeDirty&&!locked&&<span className="meta-dirty">Premio sin guardar: se guardará también al iniciar la ronda.</span>}
     {prizeNote&&<p className="inline-note" role="status">{prizeNote}</p>}

     <div className="option-group">
      <label className="field-label" htmlFor="theme-select">Temática del escenario</label>
      <select id="theme-select" aria-label="Temática del escenario" disabled={busy||locked||!online} value={theme} onChange={event=>void changeTheme(event.target.value)}>
       {Object.entries(themes).map(([id,item])=><option key={id} value={id}>{item.label}</option>)}
      </select>
      <button type="button" className="rule-toggle" aria-pressed={!!room.theme_auto} disabled={busy||locked||!online} onClick={()=>void toggleThemeAuto()}>{room.theme_auto?'Tema automático: activado':'Tema automático: apagado'}</button>
      <p className="field-help">Automático: Navidad en diciembre, Halloween en octubre y clásico el resto del año.</p>
     </div>

     <div className="option-group">
      <button type="button" className="rule-toggle" aria-pressed={!!room.unique_winners} disabled={busy||locked||!online} onClick={()=>void toggleRule()}>{room.unique_winners?'Un premio por persona: activo':'Un premio por persona: apagado'}</button>
      <p className="field-help">Quien gane sale de la siguiente ruleta y queda marcado como ya ganó. Apágalo para que puedan repetir.</p>
     </div>
    </section>

    <section className="panel screen-panel">
     <div className="panel-head"><span className="step-number">3</span><div><h3>Pantalla y enlaces</h3><p>{activeScreens>0?`${activeScreens} ${activeScreens===1?'pantalla conectada':'pantallas conectadas'} al evento.`:'Ninguna pantalla de presentación abierta todavía.'}</p></div></div>
     <div className="link-actions">
      <button type="button" className="btn-secondary" onClick={()=>void copyLiveLink()}>Copiar enlace público</button>
      <a className="btn-link" href="/screen" target="_blank" rel="noreferrer">Abrir pantalla de presentación <ArrowUpRightIcon/></a>
      <a className="btn-link" href={`/screen?ensayo=1&tema=${theme}`} target="_blank" rel="noreferrer">Probar en pantalla (ensayo) <ArrowUpRightIcon/></a>
      <a className="btn-link" href="/screen?clean=1" target="_blank" rel="noreferrer">Modo limpio para OBS <ArrowUpRightIcon/></a>
     </div>
     {linkNote&&<p className="inline-note" role="status">{linkNote}</p>}
    </section>

    <section className="panel history-panel-wrap">
     <History key={room.event_id??'legacy'} entries={room.history}/>
     <div className="panel-actions">
      <button type="button" className="btn-secondary" disabled={!room.history.length} onClick={()=>setActaEntries([...room.history])}>Abrir acta del evento</button>
     </div>
    </section>

    <section className="panel danger-panel">
     <div><h3>Zona de riesgo</h3><p>Empezar de cero elimina participantes, premio, ganadores, historial y reacciones del evento actual.</p></div>
     <button type="button" className="new-event" disabled={busy||locked||!online||!room.event_id} onClick={()=>setResetRevision(room.revision)}>Nuevo evento</button>
     {resetRevision!==null&&<section className="reset-confirm" role="group" aria-labelledby="reset-title">
      <h3 id="reset-title">¿Empezar desde cero?</h3>
      <p>Se eliminarán los participantes, el ganador, las {room.history.length} rondas del historial, el premio y las reacciones. Esta acción no se puede deshacer.</p>
      <p>Se conservarán la temática y los espectadores conectados. Puedes descargar el CSV antes de continuar.</p>
      <div className="reset-actions">
       <button type="button" disabled={busy} onClick={()=>setResetRevision(null)}>Cancelar</button>
       <button type="button" className="reset-danger" disabled={busy||locked||!online} onClick={()=>void resetEvent()}>Borrar y empezar</button>
      </div>
     </section>}
    </section>

    <button type="button" className="logout-btn" onClick={()=>{setAuth(false);setPassword('');setResetRevision(null);setShowLive(false);setConfirmOpen(false);setMessage('');}}>Cerrar sesión</button>
   </div>

   <div className="admin-stage"><Stage room={room} clock={clock} online={online} logoUrl={logoUrl} admin/></div>
  </div>

  {actaEntries&&<ActaDialog entries={actaEntries} theme={theme} logoUrl={logoUrl} onClose={()=>setActaEntries(null)}/>}
 </div>;
}
