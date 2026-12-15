// Geometry and typography for equal-probability wheel sectors.
export const TAU = Math.PI * 2;
export function labelBox(count) {
  const n = Math.max(1, count);
  if (n <= 8) {
    const radius = 655, height = n <= 4 ? 350 : 260;
    return { radial:false, radius, height, width:Math.min(1140, 2*(radius-height/2)*Math.tan(Math.PI/Math.max(3,n))*.86), maxFont:300 };
  }
  return { radial:true, radius:590, width:650, height:Math.min(200,2*265*Math.sin(Math.PI/n)*.88), maxFont:180 };
}
export function fitLabel(text, count, measure) {
  const box = labelBox(count);
  const name = text.trim();
  const words = name.split(/\s+/);
  const candidates = [[name]];
  if(count <= 8) for(let i=1;i<words.length;i++) candidates.push([words.slice(0,i).join(' '),words.slice(i).join(' ')]);
  let best={lines:[name],font:0};
  for(const lines of candidates){
    let lo=0,hi=Math.min(box.maxFont,box.height/(1.18*lines.length));
    for(let i=0;i<18;i++){const mid=(lo+hi)/2;if(lines.every(l=>measure(l,mid)<=box.width))lo=mid;else hi=mid;}
    if(lo>best.font)best={lines,font:lo};
  }
  // At high density, preserve readable identifiers rather than illegibly tiny names.
  const min=Math.min(42,box.height/1.18);
  if(best.font<min && count>8){
    const chars=Array.from(name);
    while(chars.length && measure(chars.join('')+'…',min)>box.width)chars.pop();
    best={lines:[chars.join('')+'…'],font:min};
  }
  return {...box,...best};
}

// Coast with the inertia of a heavy disk: speed falls in a straight line
// and is exactly zero when the pointer reaches the winner. No rebound.
const CRUISE_PER_MS = TAU * 1.1 / 1000;
function legacyAngleAt(draw, count, time) {
  if (!draw || !count || time < draw.spin_at) return 0;
  const elapsed = (time - draw.spin_at) * CRUISE_PER_MS;
  if (time < draw.land_at || draw.winner_index === undefined || draw.winner_index === null) return elapsed;
  const base = (draw.land_at - draw.spin_at) * CRUISE_PER_MS;
  const final = draw.winner_index * TAU / count;
  const offset = ((final - base) % TAU + TAU) % TAU;
  const span = draw.finish_at - draw.land_at;
  if (span <= 0) return base + offset;
  const idealTurns = CRUISE_PER_MS * span / TAU / 2;
  const whole = Math.max(0, Math.round(idealTurns - offset / TAU));
  const delta = whole * TAU + offset;
  const p = Math.max(0, Math.min(1, (time - draw.land_at) / span));
  const progress = 1 - (1 - p) ** 2;
  return base + delta * progress;
}

// Deterministic, time-addressable animation. The backend chooses the winner;
// this presentation simulates a heavy flywheel and a spring-loaded flapper.
const clamp01=x=>Math.max(0,Math.min(1,x));
const mod=(x,m)=>((x%m)+m)%m;
const smooth=x=>{const p=clamp01(x);return p*p*(3-2*p)};
function motionSeed(id){
 let h=2166136261;
 for(const ch of String(id??'')){h=Math.imul(h^ch.charCodeAt(0),16777619)}
 return h>>>0;
}
function runUp(ms){
 const ramp=1200;
 if(ms<=0)return 0;
 if(ms<ramp){const p=ms/ramp;return CRUISE_PER_MS*ramp*(p**3-.5*p**4);}
 return CRUISE_PER_MS*(ms-ramp/2);
}
function plan(draw,count){
 const step=TAU/count,seed=motionSeed(draw.id);
 // Some rounds barely pass the boundary; others catch on the same side.
 // Motion variation is independent of the selected winner.
 const crosses=seed%3!==0;
 const finalOffset=(.26+(seed%13)/100)*step;
 const peakOffset=(crosses?.56:.45)*step;
 const brakeAt=draw.land_at+1000;
 const peakAt=draw.finish_at-1350;
 const span=peakAt-brakeAt;
 const base=runUp(brakeAt-draw.spin_at);
 const final=draw.winner_index*step+finalOffset;
 const peak=draw.winner_index*step+peakOffset;
 const remainder=mod(peak-base,TAU);
 const distance=Math.max(0,Math.round((CRUISE_PER_MS*span/2-remainder)/TAU))*TAU+remainder;
 return {step,brakeAt,peakAt,span,base,distance,peak:base+distance,final:base+distance-(peak-final),finalOffset};
}
// Game-show wheel: a pulled launch of random strength, Coulomb friction,
// and a peg at every boundary that must bend the flapper to pass. Bending
// stores energy; most of it is lost, the rest kicks the wheel on after
// the peg. Near the end the pegs pass one by one, each slower than the
// last. Nothing before the brake depends on the winner, and the wheel
// never turns backward.
const LAUNCH_MS=650, REVEAL_LEAD_MS=1000, PEG_WORK=.3, PEG_LOSS=.55, SAMPLES=4000;
const smoother=x=>{const p=clamp01(x);return p*p*p*(p*(p*6-15)+10)};
function launchPlan(draw){
 const total=draw.finish_at-draw.spin_at,seed=motionSeed(draw.id);
 const strength=clamp01((total-9000)/6000);
 const v0=(.95+.4*strength+(((seed>>>9)%11)-5)*.025)*TAU/1000;
 return {v0,friction:v0/(total-LAUNCH_MS/2)};
}
function coast(p,ms){
 if(ms<=0)return {angle:0,speed:0};
 if(ms<LAUNCH_MS){const q=ms/LAUNCH_MS;return {angle:p.v0*LAUNCH_MS*(q-(1-(1-q)**4)/4),speed:p.v0*(1-(1-q)**3)};}
 const s=Math.min(ms-LAUNCH_MS,p.v0/p.friction);
 return {angle:p.v0*LAUNCH_MS*.75+p.v0*s-p.friction*s*s/2,speed:p.v0-p.friction*s};
}
function pegZones(step){const approach=Math.min(.42,.095/step);return {approach,release:approach*.5}}
// Friction-equivalent work (rad) to reach an angle, including every peg.
function work(theta,step,zones){
 const x=theta/step+.5,k=Math.floor(x),f=x-k;
 let bend=0;
 if(f>1-zones.approach)bend=PEG_WORK*smoother((f-(1-zones.approach))/zones.approach);
 else if(f<zones.release)bend=PEG_WORK*(1-PEG_LOSS)*(1-smoother(f/zones.release));
 return theta+step*(PEG_WORK*PEG_LOSS*k+bend);
}
// Closest a stop can follow a peg (in steps) so the kick has died out.
function clearance(zones){
 const kick=PEG_WORK*(1-PEG_LOSS);let reach=kick;
 for(let i=0;i<=64;i++){const s=i/64;reach=Math.max(reach,s*zones.release+kick*(1-smoother(s)))}
 return Math.max(reach,zones.release);
}
function stopOffset(seed,zones){
 const barely=-.5+clearance(zones)+.015+(seed%7)*.01;
 const shy=Math.max(barely+.05,.5-zones.approach-.03-((seed>>>4)%6)*.015);
 const mode=(seed>>>12)%10;
 if(mode<4)return barely;
 if(mode<7)return shy;
 return barely+(shy-barely)*(.3+((seed>>>16)%5)*.1);
}
function coastTable(start,final,speedIn,step,zones){
 const span=work(final,step,zones)-work(start,step,zones);
 const mu=speedIn*speedIn/2/span,end=work(final,step,zones),top=Math.sqrt(final-start);
 const u=new Float64Array(SAMPLES+1),f=new Float64Array(SAMPLES+1),tau=new Float64Array(SAMPLES+1);
 // θ = final - u²; dt/du stays finite at the stop.
 for(let j=0;j<=SAMPLES;j++){
  const uj=top*j/SAMPLES;u[j]=uj;
  f[j]=j===0?2/Math.sqrt(2*mu):2*uj/Math.sqrt(2*mu*Math.max(1e-18,end-work(final-uj*uj,step,zones)));
  if(j)tau[j]=tau[j-1]+(f[j]+f[j-1])*(uj-u[j-1])/2;
 }
 return {u,f,tau,duration:tau[SAMPLES],final};
}
function tableAngle(table,t){
 const {u,f,tau,duration,final}=table,left=duration-t;
 if(left<=0)return final;
 let lo=0,hi=SAMPLES;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(tau[mid]<left)lo=mid;else hi=mid;}
 const h=tau[hi]-tau[lo],s=h>0?(left-tau[lo])/h:0,s2=s*s,s3=s2*s;
 const uu=(2*s3-3*s2+1)*u[lo]+(s3-2*s2+s)*h/f[lo]+(-2*s3+3*s2)*u[hi]+(s3-s2)*h/f[hi];
 return final-Math.min(u[SAMPLES],Math.max(0,uu))**2;
}
const brakeCache=new Map();
function brakePlan(draw,count,launch,lead){
 const key=[draw.id,count,draw.winner_index,draw.spin_at,draw.land_at,draw.finish_at].join('|');
 const hit=brakeCache.get(key);if(hit)return hit;
 const step=TAU/count,zones=pegZones(step),seed=motionSeed(draw.id);
 const {angle:start,speed}=coast(launch,lead),brakeSpan=draw.finish_at-draw.spin_at-lead;
 const target=draw.winner_index*step+stopOffset(seed,zones)*step;
 const ideal=start+speed*brakeSpan/2,first=Math.ceil((start+Math.max(1.2*step,.35*TAU)-target)/TAU);
 const near=Math.max(first,Math.round((ideal-target)/TAU));
 let best=null;
 for(const n of new Set([Math.max(first,near-1),near,near+1])){
  const table=coastTable(start,target+n*TAU,speed,step,zones);
  const miss=Math.abs(Math.log(table.duration/brakeSpan));
  if(!best||miss<best.miss)best={table,miss};
 }
 // Linear time warp keeps the incoming speed and stops exactly at finish_at.
 const plan={table:best.table,brakeSpan,warp:2*(best.table.duration/brakeSpan-1)};
 if(brakeCache.size>16)brakeCache.clear();
 brakeCache.set(key,plan);
 return plan;
}
function showAngleAt(draw,count,time){
 const ms=time-draw.spin_at,lead=draw.land_at+REVEAL_LEAD_MS-draw.spin_at,launch=launchPlan(draw);
 if(ms<=lead||draw.winner_index==null)return coast(launch,ms).angle;
 const plan=brakePlan(draw,count,launch,lead);
 if(time>=draw.finish_at)return plan.table.final;
 const t=ms-lead;
 return tableAngle(plan.table,t+plan.warp*t*t/(2*plan.brakeSpan));
}
export function angleAt(draw,count,time){
 if(!draw||!count||time<draw.spin_at)return 0;
 if((draw.motion==='weighted-v3'||draw.motion==='weighted-v2')&&draw.finish_at-draw.land_at>REVEAL_LEAD_MS+2000)return showAngleAt(draw,count,time);
 if(draw.motion!=='weighted-v1'||draw.finish_at-draw.land_at<4000)return legacyAngleAt(draw,count,time);
 const elapsed=time-draw.spin_at;
 if(time<=draw.land_at+1000||draw.winner_index==null)return runUp(elapsed);
 const p=plan(draw,count);
 if(time<=p.peakAt){
  const u=clamp01((time-p.brakeAt)/p.span);
  // Cubic Hermite: exact incoming angular velocity, zero at the peak.
  return p.base+p.distance*(3*u*u-2*u*u*u)+CRUISE_PER_MS*p.span*(u*u*u-2*u*u+u);
 }
 if(time>=draw.finish_at)return p.final;
 // The flapper catches, gives back a little rotation, then settles.
 const age=time-p.peakAt;
 const undershoot=p.final-.045*p.step;
 if(age<100)return p.peak;
 if(age<950)return p.peak+(undershoot-p.peak)*smooth((age-100)/850);
 return undershoot+(p.final-undershoot)*smooth((age-950)/400);
}
export function sectorAt(angle,count){
 if(count<1)return -1;
 return mod(Math.floor(angle/(TAU/count)+.5),count);
}
export function wheelTickIndex(angle,count){return Math.floor(angle/(TAU/Math.max(1,count))+.5)}
export function pointerAt(draw,count,time){
 if(!draw||count<2||time<=draw.spin_at||time>=draw.finish_at)return 0;
 const a=angleAt(draw,count,time),v=(angleAt(draw,count,time+8)-angleAt(draw,count,time-8))/16;
 if(Math.abs(v)<1e-7)return 0;
 const dir=Math.sign(v),step=TAU/count;
 // Forward and reverse contacts use the same tooth spacing. Approach bends
 // the pointer; after crossing, a damped spring releases it.
 const phase=mod(dir*a/step+.5,1),speed=Math.abs(v);
 const width=Math.min(.42,.095/step);
 const approach=(phase>1-width)?smooth((phase-(1-width))/width):0;
 const after=phase*step/speed;
 const ring=phase<.5?.7*Math.exp(-after/55)*Math.cos(after/26):0;
 const gain=Math.min(1,Math.max(.22,.8/(1+speed*step*60)));
 return -dir*.48*gain*(approach+ring);
}
export function winnerWedgeRotation(draw,count,time){
 if(!draw||count<1||draw.winner_index==null)return 0;
 return mod(angleAt(draw,count,time)-draw.winner_index*TAU/count+Math.PI,TAU)-Math.PI;
}
