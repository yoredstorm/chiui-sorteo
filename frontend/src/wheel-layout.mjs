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
export function angleAt(draw,count,time){
 if(!draw||!count||time<draw.spin_at)return 0;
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
