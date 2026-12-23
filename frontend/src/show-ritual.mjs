// Shared timing for the hush, freeze, near-miss, confetti echo and stadium wave.
// Visual only: winner selection and draw timestamps stay on the server.
export const HUSH_MS=3000;
export const FREEZE_MS=450;
export const NEAR_MISS_MS=1000;
export const CONFETTI_ECHO_MS=320;
export const WAVE_MS=2400;

export function ritualBeat(draw,status,time,reduced=false){
 if(!draw)return {hush:false,freeze:false,nearMiss:false,remainMs:0};
 const revealing=status==='REVEALING'||(time>=draw.land_at&&time<draw.finish_at);
 const remainMs=Math.max(0,draw.finish_at-time);
 const hushWindow=Math.min(HUSH_MS,Math.max(0,draw.finish_at-draw.land_at));
 const hush=revealing&&remainMs>0&&remainMs<=hushWindow;
 const freeze=hush&&!reduced&&remainMs<=FREEZE_MS;
 const age=time-draw.finish_at;
 const nearMiss=(status==='COMPLETED'||time>=draw.finish_at)&&age>=0&&age<NEAR_MISS_MS;
 return {hush,freeze,nearMiss,remainMs};
}

export function neighborLabels(people,winnerIndex){
 const n=people?.length??0;
 if(n<2||winnerIndex==null||winnerIndex<0||winnerIndex>=n)return [];
 const label=person=>String(person?.alias??'').trim()||String(person?.name??'');
 if(n===2)return [label(people[1-winnerIndex])].filter(Boolean);
 return [label(people[(winnerIndex-1+n)%n]),label(people[(winnerIndex+1)%n])].filter(Boolean);
}

export function confettiEchoMs(presentation){
 return presentation?0:CONFETTI_ECHO_MS;
}

export function waveLevel(index,count,time,period=WAVE_MS){
 if(count<1||index<0||index>=count)return 0;
 const pos=((time%period)+period)%period/period*count;
 const raw=Math.abs(index-pos);
 const dist=Math.min(raw,count-raw);
 return Math.max(0,1-dist/1.65);
}
