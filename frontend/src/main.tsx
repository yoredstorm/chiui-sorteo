import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './styles.css';
import {Stage} from './Stage';
import {Admin} from './Admin';
import {AmbientBackdrop,ThemeGarland} from './Ambient';
import {themes,validTheme,type ThemeName} from './themes';
import {useSoundPreference,setSoundPreference} from './sound-preference';
import {EMPTY_ROOM,type Draw,type HistoryEntry,type Person,type Room} from './types';
import {RefreshIcon,SpeakerIcon} from './Icons';

const LOGO=new URL('./assets/amigos-chihuis.webp',import.meta.url).href;
type LiveMode='viewer'|'admin'|'screen';

function Logo(){return <img className="brand-logo" src={LOGO} width={320} height={320} alt="Amigos Chihuis" decoding="async"/>;}

function visitor(){
 let id='';
 try{id=localStorage.getItem('chiui-visitor')??'';}catch{id='';}
 if(!id){id=globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random();try{localStorage.setItem('chiui-visitor',id)}catch{/* ignore */}}
 return id;
}

function useLive(mode:LiveMode){
 const [room,setRoom]=useState<Room>(()=>({...EMPTY_ROOM,server_time:0}));
 const [online,setOnline]=useState(false);
 const clock=useRef(0),socket=useRef<WebSocket|null>(null);
 useEffect(()=>{
  let ws:WebSocket,closed=false,retry=0;
  let timer:ReturnType<typeof setTimeout>;
  let heartbeat:ReturnType<typeof setInterval>;
  const connect=()=>{
   if(closed)return;
   ws=new WebSocket((location.protocol==='https:'?'wss':'ws')+'://'+location.host+'/ws/live?visitor='+encodeURIComponent(visitor())+'&mode='+mode);
   socket.current=ws;
   ws.onopen=()=>{setOnline(true);retry=0;heartbeat=setInterval(()=>{if(ws.readyState===1)ws.send('heartbeat')},10000)};
   ws.onmessage=event=>{const state=JSON.parse(event.data) as Room;clock.current=state.server_time-Date.now();setRoom(state)};
   ws.onclose=()=>{setOnline(false);clearInterval(heartbeat);if(!closed)timer=setTimeout(connect,Math.min(10000,500*2**retry++))};
   ws.onerror=()=>ws.close();
  };
  connect();
  return()=>{closed=true;clearTimeout(timer);clearInterval(heartbeat);ws?.close()};
 },[mode]);
 return {room,online,clock,react:(kind:'heart'|'paw')=>{if(socket.current?.readyState===1)socket.current.send('reaction:'+kind)}};
}

function BrandHeader({theme,room,online}:{theme:ThemeName,room:Room,online:boolean}){
 return <header>
  <div className="brand"><Logo/><div>CHIHUI <span>SORTEO</span></div></div>
  <div className="live"><i style={{background:online?'#65e9b4':'#eab05d'}}/>{online?'EN VIVO':'SIN CONEXIÓN'} · {room.viewers} conectados</div>
  <ThemeGarland theme={theme}/>
 </header>;
}

function LiveApp({mode,clean}:{mode:LiveMode,clean:boolean}){
 const {room,online,clock,react}=useLive(mode);
 const theme=validTheme(room.theme);
 const config=themes[theme];
 const atmosphere=!clean;
 return <div className={`app-theme mode-${mode}${clean?' mode-clean':''}`} data-theme={theme} style={{'--accent':config.accent,'--stage-background':config.background} as React.CSSProperties}>
  {atmosphere&&<AmbientBackdrop theme={theme}/>}
  {mode!=='screen'&&<BrandHeader theme={theme} room={room} online={online}/>}
  {mode==='admin'
   ? <Admin room={room} online={online} clock={clock} logoUrl={LOGO}/>
   : <Stage room={room} clock={clock} online={online} react={mode==='viewer'?react:undefined} logoUrl={LOGO} presentation={mode==='screen'} clean={clean} qrUrl={mode==='screen'?location.origin+'/live':undefined}/>}
 </div>;
}

const PRACTICE_PRIZE='Bicicleta de práctica';
const REHEARSAL_PEOPLE:Person[]=[
 {id:'r1',name:'Kira'},{id:'r2',name:'Gizmito'},{id:'r3',name:'Perlita'},{id:'r4',name:'Riu'},
 {id:'r5',name:'María Fernanda Pimentel de los Santos',alias:'María P.'},{id:'r6',name:'Joaquín'},{id:'r7',name:'Sofía'}
];

function RehearsalScreen({clean}:{clean:boolean}){
 const params=new URLSearchParams(location.search);
 const theme=validTheme(params.get('tema'));
 const [runId,setRunId]=useState(0);
 const [room,setRoom]=useState<Room>(()=>({...EMPTY_ROOM,event_id:'ensayo',participants:REHEARSAL_PEOPLE,status:'WAITING',theme,prize:PRACTICE_PRIZE,viewers:1,screens:1,server_time:Date.now(),reactions:{heart:0,paw:0}}));
 const clock=useRef(0);
 const soundOn=useSoundPreference();
 useEffect(()=>{
  let cancelled=false;
  const timers:number[]=[];
  setRoom({...EMPTY_ROOM,event_id:'ensayo',participants:REHEARSAL_PEOPLE,status:'WAITING',theme,prize:PRACTICE_PRIZE,viewers:1,screens:1,server_time:Date.now(),reactions:{heart:0,paw:0}});
  const begin=()=>{
   if(cancelled)return;
   const now=Date.now();
   const winnerIndex=Math.floor(Math.random()*REHEARSAL_PEOPLE.length);
   const total=8500+Math.floor(Math.random()*3000);
   const spinAt=now+5000,finish=spinAt+total,land=finish-Math.floor(total*3/5);
   const draw:Draw={id:'ensayo-'+now,spin_at:spinAt,land_at:land,finish_at:finish,winner_index:winnerIndex,motion:'weighted-v3',pool:REHEARSAL_PEOPLE.map(person=>person.id),prize:PRACTICE_PRIZE};
   const winner=REHEARSAL_PEOPLE[winnerIndex];
   const entry:HistoryEntry={id:draw.id,winner,finish_at:finish,prize:PRACTICE_PRIZE};
   setRoom(previous=>({...previous,status:'COUNTDOWN',draw,server_time:Date.now()}));
   timers.push(window.setTimeout(()=>{if(!cancelled)setRoom(previous=>({...previous,status:'SPINNING',server_time:Date.now()}))},Math.max(0,spinAt-now)));
   timers.push(window.setTimeout(()=>{if(!cancelled)setRoom(previous=>({...previous,status:'REVEALING',server_time:Date.now()}))},Math.max(0,land-now)));
   timers.push(window.setTimeout(()=>{if(!cancelled)setRoom(previous=>({...previous,status:'COMPLETED',draw:{...draw,winner},history:[entry],server_time:Date.now()}))},Math.max(0,finish-now)));
  };
  timers.push(window.setTimeout(begin,650));
  return ()=>{cancelled=true;timers.forEach(id=>window.clearTimeout(id));};
 },[runId,theme]);
 const config=themes[theme];
 return <div className={`app-theme mode-screen is-rehearsal${clean?' mode-clean':''}`} data-theme={theme} style={{'--accent':config.accent,'--stage-background':config.background} as React.CSSProperties}>
  {!clean&&<AmbientBackdrop theme={theme}/>}
  <Stage room={room} clock={clock} online logoUrl={LOGO} presentation clean={clean} rehearsal/>
  <div className="rehearsal-bar" role="group" aria-label="Modo ensayo">
   <span className="rehearsal-badge"><i aria-hidden="true"/>ENSAYO · SIN REGISTRO</span>
   <button type="button" onClick={()=>setRunId(id=>id+1)}><RefreshIcon/><span>Repetir ensayo</span></button>
   <button type="button" aria-pressed={soundOn} onClick={()=>setSoundPreference(!soundOn)}><SpeakerIcon on={soundOn}/><span>{soundOn?'Sonido activado':'Activar sonido'}</span></button>
   <a href="/admin">Volver a la cabina</a>
  </div>
 </div>;
}

function App(){
 const mode:LiveMode=location.pathname==='/admin'?'admin':location.pathname==='/screen'?'screen':'viewer';
 const params=new URLSearchParams(location.search);
 const flag=(name:string)=>params.has(name)&&params.get(name)!=='0';
 const clean=mode==='screen'&&flag('clean');
 const rehearsal=mode==='screen'&&flag('ensayo');
 if(rehearsal)return <RehearsalScreen clean={clean}/>;
 return <LiveApp mode={mode} clean={clean}/>;
}

createRoot(document.getElementById('root')!).render(<App/>);
