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
export function angleAt(draw, count, time) {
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
