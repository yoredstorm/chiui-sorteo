import React,{useEffect,useRef,useState} from 'react';
import {History} from './History';
import {Stage} from './Stage';
import {themes,validTheme,type ThemeName} from './themes';
import {useSoundPreference,setSoundPreference} from './sound-preference';
import {renderWinnerCard,downloadWinner} from './share-card';
import {downloadHistoryCsv} from './csv';
import {ArrowUpRightIcon,CloseIcon,FullscreenIcon} from './Icons';
import {QrCode} from './QrCode';
import {normalizeBranding,brandingKey,readBrandImage} from './branding';
import {INTENSITY_LABELS,validIntensity,type Intensity} from './types';
import type {Branding,HistoryEntry,Room,Sponsor} from './types';
import {apiUrl} from './api-config';

function HostGuideDialog({onClose}:{onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [note,setNote]=useState('');
 const url=location.origin+'/presentador';
 useEffect(()=>{const node=dialog.current;if(node&&!node.open)node.showModal();return()=>{if(node?.open)node.close()};},[]);
 async function copy(){try{await navigator.clipboard.writeText(url);setNote('Enlace copiado.');}catch{setNote(url);}}
 return <dialog ref={dialog} className="host-guide-dialog" aria-labelledby="host-guide-title" onCancel={event=>{event.preventDefault();onClose();}}>
  <div className="host-guide-head"><div><span className="eyebrow">SOLO LECTURA</span><h2 id="host-guide-title">Guion del animador</h2></div><button type="button" className="host-guide-close" aria-label="Cerrar guion del animador" onClick={onClose}><CloseIcon/></button></div>
  <p className="host-guide-copy">Ábrelo en el móvil o tablet de quien anima el evento. Verá una indicación grande que avanza sola con cada fase, el nombre del ganador y el premio. No necesita contraseña y no tiene controles del sorteo.</p>
  <div className="host-guide-body">
   <QrCode value={url} size={190} label="Código QR para abrir el guion del animador"/>
   <div className="host-guide-info">
    <strong>{url}</strong>
    <div className="host-guide-actions"><button type="button" className="btn-secondary" onClick={()=>void copy()}>Copiar enlace</button><a className="btn-secondary" href="/presentador" target="_blank" rel="noreferrer">Abrir en otra pestaña <ArrowUpRightIcon/></a></div>
    {note&&<p className="inline-note" role="status">{note}</p>}
    <small>El dispositivo del animador no se cuenta como espectador ni como pantalla conectada.</small>
   </div>
  </div>
 </dialog>;
}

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

function ActaDialog({entries,theme,logoUrl,branding,onClose}:{entries:HistoryEntry[],theme:ThemeName,logoUrl:string,branding:Branding,onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const cardBrandKey=JSON.stringify(branding??null);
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
     const blob=await renderWinnerCard(entries[index].winner.name,theme,logoUrl,entries[index].prize??'',branding);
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[entries,theme,logoUrl,cardBrandKey]);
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
 const [branding,setBranding]=useState<Branding>(()=>normalizeBranding(room.branding));
 const [savedBrandingKey,setSavedBrandingKey]=useState(()=>brandingKey(normalizeBranding(room.branding)));
 const [brandingNote,setBrandingNote]=useState('');
 const [brandingError,setBrandingError]=useState('');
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
 const [hostGuideOpen,setHostGuideOpen]=useState(false);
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
 const brandingDirty=auth&&brandingKey(branding)!==savedBrandingKey;
 const themeAccent=themes[theme].accent;
 const duplicates:Record<string,number>={};
 for(const person of draft.people)duplicates[person.name]=(duplicates[person.name]??0)+1;
 const duplicateCount=Object.values(duplicates).reduce((sum,count)=>sum+Math.max(0,count-1),0);
 const invalidName=draft.people.some(person=>person.name.length>80)||draft.invalid>0;
 const invalidAlias=draft.people.some(person=>person.alias.length>24);
 const draftInvalid=invalidName||invalidAlias||draft.people.length>500;
 const serverBrandingKey=brandingKey(normalizeBranding(room.branding));
 useEffect(()=>{
  if(!auth||brandingDirty||serverBrandingKey===savedBrandingKey)return;
  const next=normalizeBranding(room.branding);
  setBranding(next);setSavedBrandingKey(serverBrandingKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[auth,serverBrandingKey,savedBrandingKey,brandingDirty]);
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
   const response=await fetch(apiUrl(path),{method,headers:{Authorization:'Bearer '+password,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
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
  setBrandingNote('');setBrandingError('');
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
  const nextBranding=normalizeBranding(room.branding);
  setBranding(nextBranding);setSavedBrandingKey(brandingKey(nextBranding));setBrandingNote('');setBrandingError('');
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

 function patchBranding(patch:Partial<Branding>){
  setBranding(previous=>({...previous,...patch}));
  setBrandingNote('');setBrandingError('');
 }
 function updateSponsor(index:number,patch:Partial<Sponsor>){
  setBranding(previous=>({...previous,sponsors:previous.sponsors.map((sponsor,position)=>position===index?{...sponsor,...patch}:sponsor)}));
  setBrandingNote('');setBrandingError('');
 }
 function addSponsor(){
  setBranding(previous=>previous.sponsors.length>=3?previous:{...previous,sponsors:[...previous.sponsors,{name:'',logo:null}]});
  setBrandingNote('');setBrandingError('');
 }
 function removeSponsor(index:number){
  setBranding(previous=>({...previous,sponsors:previous.sponsors.filter((_,position)=>position!==index)}));
  setBrandingNote('');setBrandingError('');
 }
 async function uploadBrandLogo(file:File){
  setBrandingError('');setBrandingNote('Optimizando imagen…');
  try{const uri=await readBrandImage(file);patchBranding({logo:uri});}
  catch(error){setBrandingNote('');setBrandingError(error instanceof Error?error.message:'No se pudo cargar la imagen.');}
 }
 async function uploadSponsorLogo(index:number,file:File){
  setBrandingError('');setBrandingNote('Optimizando imagen…');
  try{const uri=await readBrandImage(file);updateSponsor(index,{logo:uri});}
  catch(error){setBrandingNote('');setBrandingError(error instanceof Error?error.message:'No se pudo cargar la imagen.');}
 }
 async function saveBranding(){
  if(busy||locked)return;
  const payload=normalizeBranding(branding);
  const result=await api('/api/admin/branding','PUT',payload);
  if(!result.ok)return;
  const saved=normalizeBranding(result.data?.branding??payload);
  setBranding(saved);setSavedBrandingKey(brandingKey(saved));setBrandingNote('Marca guardada.');setBrandingError('');setMessage('');
 }
 async function triggerReplay(){
  if(busy||locked||!online)return;
  const result=await api('/api/admin/replay','POST');
  if(result.ok)setMessage('');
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

 async function changeIntensity(value:Intensity){
  const result=await api('/api/admin/intensity','PUT',{intensity:value});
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
   const keptBranding=normalizeBranding(room.branding);
   setNames('');setSavedPeopleKey('');setPrize('');setSavedPrize('');
   setBranding(keptBranding);setSavedBrandingKey(brandingKey(keptBranding));setBrandingNote('');setBrandingError('');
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
   <div className="pilot-tools">
    <div className="pilot-chips">
     <button type="button" className={'pilot-chip'+(activeScreens>0?' is-on':' is-warn')} onClick={()=>window.open('/screen','_blank','noopener')} title="Abrir pantalla de presentación">
      <i aria-hidden="true"/>{activeScreens>0?`Pantalla conectada${activeScreens>1?' ×'+activeScreens:''}`:'Sin pantalla'}
     </button>
     <button type="button" className={'pilot-chip'+(soundOn?' is-on':'')} aria-pressed={soundOn} onClick={()=>setSoundPreference(!soundOn)} title="Preferencia de sonido para este navegador">
      <i aria-hidden="true"/>{soundOn?'Sonido activado':'Sonido apagado'}
     </button>
     <button type="button" className="pilot-chip" onClick={()=>setHostGuideOpen(true)} title="Abrir el guion de solo lectura para el animador">Guion del animador</button>
     <button type="button" className="pilot-icon-btn" onClick={toggleFullscreen} aria-label={isFullscreen?'Salir de pantalla completa':'Pantalla completa'} title="Pantalla completa (F)"><FullscreenIcon/></button>
    </div>
    <div className="pilot-cta">
     {done&&<button type="button" className="btn-secondary pilot-replay" disabled={busy||!online} onClick={()=>void triggerReplay()} title="Repetir en cámara lenta los últimos segundos del giro">Repetición</button>}
     {locked&&!showLive&&<button type="button" className="btn-secondary" onClick={()=>setShowLive(true)}>Ver ronda</button>}
     <button type="button" className="btn-primary pilot-start" disabled={ctaDisabled} onClick={onCta} aria-label={ctaLabel}>{ctaLabel}</button>
    </div>
   </div>
   <p className="pilot-shortcut" aria-hidden="true"><kbd>Ctrl</kbd> + <kbd>Enter</kbd> inicia · <kbd>F</kbd> pantalla completa</p>
  </section>

  {message&&<div className="admin-alert admin-alert-bar" role="alert"><span>{message}</span><button type="button" aria-label="Cerrar aviso" onClick={()=>setMessage('')}><CloseIcon/></button></div>}

  {confirmOpen&&!locked&&<section className="pilot-confirm" role="group" aria-labelledby="pilot-confirm-title">
   <div>
    <h3 id="pilot-confirm-title">¿Iniciar la ronda {nextRound}?</h3>
    <p><b>{eligibleNext}</b> participantes en la ruleta · <b>{room.unique_winners?'Un premio por persona':'Se permite repetir ganador'}</b></p>
    <p>{normalizedPrize?<>Premio: <b>{normalizedPrize}</b></>:'Sin premio asignado'} · Temática: <b>{themes[theme].label}</b> · Intensidad: <b>{INTENSITY_LABELS[validIntensity(room.intensity)]}</b>{prizeDirty?' · El premio se guardará antes de iniciar.':''}</p>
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

     <div className="option-group">
      <span className="field-label">Intensidad de gala</span>
      <div className="intensity-picker" role="group" aria-label="Intensidad de gala">
       {(['intimate','show','gala'] as const).map(value=>
        <button type="button" key={value} className="intensity-btn" aria-pressed={validIntensity(room.intensity)===value} disabled={busy||locked||!online} onClick={()=>void changeIntensity(value)}>{INTENSITY_LABELS[value]}</button>
       )}
      </div>
      <p className="field-help">Ajusta luces, cámara, confeti y música de la próxima ronda. No influye en el resultado.</p>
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

    <section className="panel branding-panel">
     <div className="panel-head"><span className="step-number">4</span><div><h3>Marca y patrocinadores</h3><p>Nombre, logo, color y apoyos para pantalla, placa, tarjeta, video y guion.</p></div></div>
     <div className="branding-fields">
      <div>
       <label className="field-label" htmlFor="branding-title">Nombre del evento</label>
       <input id="branding-title" type="text" value={branding.title} maxLength={60} placeholder="CHIHUI Sorteo" disabled={locked} onChange={event=>patchBranding({title:event.target.value})}/>
      </div>
      <div>
       <label className="field-label" htmlFor="branding-subtitle">Subtítulo</label>
       <input id="branding-subtitle" type="text" value={branding.subtitle} maxLength={90} placeholder="La suerte tiene cuatro patitas" disabled={locked} onChange={event=>patchBranding({subtitle:event.target.value})}/>
      </div>
     </div>
     <div className="branding-field">
      <span className="field-label">Color de marca</span>
      <div className="branding-color-row">
       <input type="color" aria-label="Color de marca" value={branding.accent||themeAccent} disabled={locked} onChange={event=>patchBranding({accent:event.target.value.toLowerCase()})}/>
       <code>{branding.accent||themeAccent}</code>
       <button type="button" className="btn-secondary branding-mini-btn" disabled={locked||!branding.accent} onClick={()=>patchBranding({accent:''})}>Usar color de la temática</button>
      </div>
      <p className="field-help">Tiñe detalles de marca en la placa, la franja, la tarjeta, el video y el guion. No cambia la temática del escenario.</p>
     </div>
     <div className="branding-field">
      <label className="field-label" htmlFor="branding-logo">Logo del evento <span>(opcional)</span></label>
      <div className="branding-logo-row">
       {branding.logo&&<img className="branding-logo-preview" src={branding.logo} alt="Vista previa del logo del evento" decoding="async"/>}
       <input id="branding-logo" type="file" accept="image/png,image/jpeg,image/webp" disabled={locked} onChange={event=>{const file=event.target.files?.[0]??null;event.currentTarget.value='';if(file)void uploadBrandLogo(file);}}/>
       {branding.logo&&<button type="button" className="branding-remove" disabled={locked} onClick={()=>patchBranding({logo:null})}>Quitar logo</button>}
      </div>
      <p className="field-help">PNG, JPEG o WebP hasta 5 MB. Las imágenes grandes se optimizan automáticamente para las pantallas. Si no subes logo, se usa el de CHIHUI.</p>
     </div>
     <div className="option-group">
      <div className="branding-sponsors-head"><span className="field-label">Patrocinadores <span>(hasta 3)</span></span><small>{branding.sponsors.length}/3</small></div>
      {branding.sponsors.length===0&&<p className="field-help">Aparecen en una franja discreta durante la espera y en la placa, la tarjeta, el video y el guion.</p>}
      {branding.sponsors.map((sponsor,index)=>
       <div className="sponsor-editor" key={index}>
        <div className="sponsor-editor-head">
         <strong>Patrocinador {index+1}</strong>
         <button type="button" className="branding-remove" disabled={locked} onClick={()=>removeSponsor(index)} aria-label={`Quitar patrocinador ${index+1}`}>Quitar</button>
        </div>
        <label className="sr-only" htmlFor={`sponsor-name-${index}`}>Nombre del patrocinador {index+1}</label>
        <input id={`sponsor-name-${index}`} type="text" value={sponsor.name} maxLength={40} placeholder="Nombre del patrocinador" disabled={locked} onChange={event=>updateSponsor(index,{name:event.target.value})}/>
        <div className="branding-logo-row">
         {sponsor.logo&&<img className="branding-logo-preview" src={sponsor.logo} alt="" decoding="async"/>}
         <input id={`sponsor-logo-${index}`} type="file" accept="image/png,image/jpeg,image/webp" aria-label={`Logo del patrocinador ${index+1}`} disabled={locked} onChange={event=>{const file=event.target.files?.[0]??null;event.currentTarget.value='';if(file)void uploadSponsorLogo(index,file);}}/>
         {sponsor.logo&&<button type="button" className="branding-remove" disabled={locked} onClick={()=>updateSponsor(index,{logo:null})}>Quitar logo</button>}
        </div>
       </div>
      )}
      <button type="button" className="btn-secondary branding-add" disabled={locked||busy||branding.sponsors.length>=3} onClick={addSponsor}>Añadir patrocinador</button>
     </div>
     {brandingError&&<p className="field-error" role="alert">{brandingError}</p>}
     {brandingNote&&<p className="inline-note" role="status">{brandingNote}</p>}
     <div className="panel-actions">
      <button type="button" className="btn-secondary" disabled={busy||locked||!online||!brandingDirty} onClick={()=>void saveBranding()}>Guardar marca</button>
      {brandingDirty&&<span className="meta-dirty">Cambios sin guardar</span>}
      {locked&&<span className="inline-hint">Se bloquea durante un sorteo en curso.</span>}
     </div>
     <p className="field-help">Los cambios se aplican en vivo a todas las pantallas conectadas. Los datos de marca se conservan al crear un evento nuevo.</p>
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

  {hostGuideOpen&&<HostGuideDialog onClose={()=>setHostGuideOpen(false)}/>}
  {actaEntries&&<ActaDialog entries={actaEntries} theme={theme} logoUrl={logoUrl} branding={normalizeBranding(room.branding)} onClose={()=>setActaEntries(null)}/>}
 </div>;
}
