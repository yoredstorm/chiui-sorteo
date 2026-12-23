import React,{useEffect,useRef,useState} from 'react';
import {renderWinnerCard,downloadWinner,sharePreparedWinner,hasPremiumTemplate} from './share-card';
import {themes,type ThemeName} from './themes';
import {CloseIcon} from './Icons';
import {canRecordWinnerClip,renderWinnerClip} from './winner-clip';
import type {Branding} from './types';
type Props={name:string,theme:ThemeName,logoUrl:string,prize?:string,round?:number,branding?:Branding};
export function WinnerShare({name,theme,logoUrl,prize='',round=1,branding}:Props){
 const cleanPrize=String(prize??'').trim();
 const brandKey=JSON.stringify(branding??null);
 const [open,setOpen]=useState(false),[preview,setPreview]=useState<{blob:Blob,url:string}|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0),[sharing,setSharing]=useState(false);
 const [clipBusy,setClipBusy]=useState(false),[clipProgress,setClipProgress]=useState(0),[clipError,setClipError]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  if(!open)return;
  const node=dialog.current;if(node&&!node.open)node.showModal();
  return()=>{if(node?.open)node.close()};
 },[open]);
 useEffect(()=>{
  if(!open)return;
  let active=true,url='';setPreview(null);setError('');
  renderWinnerCard(name,theme,logoUrl,cleanPrize,branding).then(blob=>{if(!active)return;url=URL.createObjectURL(blob);setPreview({blob,url})}).catch(e=>{if(active)setError(e instanceof Error?e.message:'No se pudo crear la imagen')});
  return()=>{active=false;if(url)URL.revokeObjectURL(url)};
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[open,name,theme,logoUrl,cleanPrize,retry,brandKey]);
 const close=()=>{setOpen(false);setPreview(null);setError('');setClipError('')};
 const alt='Tarjeta de ganador: '+name+(cleanPrize?' · Premio: '+cleanPrize:'');
 async function generateClip(){
  if(!preview||clipBusy)return;
  setClipBusy(true);setClipError('');setClipProgress(0);
  try{
   const clip=await renderWinnerClip({name,theme,prize:cleanPrize,round,logoUrl,branding,onProgress:setClipProgress});
   if(!clip){setClipError('Este navegador no permite grabar video. Descarga el PNG.');return;}
   downloadWinner(clip.blob,clip.filename);
  }catch(e){setClipError(e instanceof Error?e.message:'No se pudo generar el video');}
  finally{setClipBusy(false);}
 }
 return <><button type="button" className="share-winner" onClick={()=>setOpen(true)}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.7 6.8-4.1M8.6 13.3l6.8 4.1"/></svg><span>Compartir ganador</span></button>{open&&<dialog ref={dialog} className="share-preview" aria-labelledby="share-preview-title" onCancel={e=>{e.preventDefault();close()}}><div className="share-preview-head"><div><h2 id="share-preview-title">Comparte la alegría</h2><p>{themes[theme].label} · {hasPremiumTemplate(theme)?'Plantilla premium':'Plantilla básica'} · PNG 1080 × 1350</p></div><button type="button" aria-label="Cerrar vista previa" onClick={close}><CloseIcon/></button></div>{preview?<img className="share-preview-image" src={preview.url} alt={alt}/>:<div className="share-preview-loading" role="status">{error||'Preparando tu tarjeta…'}{error&&<button type="button" onClick={()=>setRetry(v=>v+1)}>Reintentar</button>}</div>}<div className="share-preview-actions"><button type="button" disabled={!preview} onClick={()=>preview&&downloadWinner(preview.blob)}>Descargar PNG</button><button type="button" className="share-primary" disabled={!preview||sharing} onClick={async()=>{if(!preview)return;setSharing(true);try{await sharePreparedWinner(preview.blob,name,cleanPrize)}catch{setError('No se pudo compartir. Intenta descargar el PNG.')}finally{setSharing(false)}}}>Compartir imagen</button><button type="button" className="share-clip" disabled={!preview||clipBusy||!canRecordWinnerClip()} onClick={()=>void generateClip()}>{clipBusy?`Grabando video… ${Math.round(clipProgress*100)}%`:'Descargar video (5 s)'}</button></div>{clipError&&<p role="alert">{clipError}</p>}{error&&preview&&<p role="alert">{error}</p>}</dialog>}</>;
}
