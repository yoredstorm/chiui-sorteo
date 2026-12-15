import React,{useState,useMemo} from 'react';
import {downloadHistoryCsv} from './csv';
import {CheckIcon,DownloadIcon,TrophyIcon} from './Icons';
import type {HistoryEntry} from './types';

const PAGE=8;
function formatDate(value:number){return new Date(value).toLocaleString('es-PE',{dateStyle:'short',timeStyle:'short'});}

export function History({entries}:{entries:HistoryEntry[], uniqueWinners?:boolean}){
 const [query,setQuery]=useState(''),[page,setPage]=useState(0);
 const rows=useMemo(()=>entries.map((entry,index)=>({...entry,round:index+1})).reverse(),[entries]);
 const clean=query.trim().toLocaleLowerCase();
 const filtered=rows.filter(entry=>entry.winner.name.toLocaleLowerCase().includes(clean)||(entry.prize??'').toLocaleLowerCase().includes(clean));
 const pages=Math.max(1,Math.ceil(filtered.length/PAGE)),current=Math.min(page,pages-1);
 const unique=new Set(entries.map(entry=>entry.winner.name.trim().toLocaleLowerCase())).size;
 const latest=rows[0];
 return <section className="history-panel">
  <div className="history-heading">
   <div><span className="eyebrow">RESULTADOS EN DIRECTO</span><h3>Historial de rondas</h3></div>
   <button type="button" className="history-export" onClick={()=>downloadHistoryCsv(entries)} disabled={!rows.length} title="Descargar historial CSV"><DownloadIcon/><span>CSV</span></button>
  </div>
  <div className="history-kpis">
   <div><b>{entries.length}</b><small>Rondas</small></div>
   <div><b>{unique}</b><small>Nombres únicos</small></div>
  </div>
  {latest&&<div className="history-latest">
   <span className="history-trophy" aria-hidden="true"><TrophyIcon/></span>
   <div>
    <small>Último ganador · Ronda {latest.round}</small>
    <strong>{latest.winner.name}</strong>
    {latest.prize&&<span className="history-prize">{latest.prize}</span>}
   </div>
  </div>}
  <input aria-label="Buscar ganador" placeholder="Buscar por ganador o premio…" value={query} onChange={event=>{setQuery(event.target.value);setPage(0)}}/>
  <div className="history-list" role="list">
   {filtered.slice(current*PAGE,(current+1)*PAGE).map(entry=><article className="history-entry" key={entry.id} role="listitem">
    <span className="history-round">#{String(entry.round).padStart(2,'0')}</span>
    <div>
     <strong>{entry.winner.name}</strong>
     {entry.prize&&<span className="history-prize">{entry.prize}</span>}
     <time dateTime={new Date(entry.finish_at).toISOString()}>{formatDate(entry.finish_at)}</time>
    </div>
    <span className="history-check" aria-label="Resultado registrado"><CheckIcon/></span>
   </article>)}
   {!filtered.length&&<p className="history-empty">{rows.length?'No hay coincidencias.':'El primer ganador aparecerá aquí.'}</p>}
  </div>
  {pages>1&&<div className="history-pagination">
   <button type="button" aria-label="Página anterior" disabled={!current} onClick={()=>setPage(current-1)}>‹</button>
   <small>{current+1} / {pages}</small>
   <button type="button" aria-label="Página siguiente" disabled={current===pages-1} onClick={()=>setPage(current+1)}>›</button>
  </div>}
 </section>;
}
