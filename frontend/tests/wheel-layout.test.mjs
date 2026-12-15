import test from 'node:test';
import assert from 'node:assert/strict';
import {angleAt,fitLabel,labelBox,TAU,sectorAt,pointerAt,winnerWedgeRotation} from '../src/wheel-layout.mjs';
const measure=(s,size)=>Array.from(s).length*size*.62;
test('short names use a much larger font on a five-person wheel',()=>{for(const s of ['Kira','Gizmito','Perlita','Riu','Teza'])assert.ok(fitLabel(s,5,measure).font>130,s);});
test('long names wrap and remain inside the sector box',()=>{const fit=fitLabel('María Fernanda Pimentel de los Santos',5,measure);assert.equal(fit.lines.length,2);assert.ok(fit.lines.every(l=>measure(l,fit.font)<=fit.width+.001));assert.ok(fit.lines.length*fit.font*1.18<=fit.height+.001);});
test('dense wheel labels have bounded height and width',()=>{for(const n of [9,25,100,500]){const fit=fitLabel(n>100?'500':'Nombre muy largo de participante',n,measure);assert.ok(fit.font*1.18<=labelBox(n).height+.001);assert.ok(fit.lines.every(l=>measure(l,fit.font)<=fit.width+.001));}});

function coast(index,count){return {spin_at:0,land_at:6000,finish_at:15000,winner_index:index,count};}
test('the wheel stops on the winning sector',()=>{
  for(const count of [4,12,30]) for(let index=0;index<count;index++){
    const draw=coast(index,count);
    const landed=((angleAt(draw,count,draw.finish_at)%TAU)+TAU)%TAU;
    const expected=index*TAU/count;
    const gap=Math.min(Math.abs(landed-expected),TAU-Math.abs(landed-expected));
    assert.ok(gap<1e-5,`count ${count} index ${index} gap ${gap}`);
  }
});
test('the coast only moves forward and is still traveling one second before the stop',()=>{
  const draw=coast(2,12);
  let previous=0;
  for(let time=draw.spin_at;time<=draw.finish_at;time+=50){
    const angle=angleAt(draw,12,time);
    assert.ok(angle+1e-8>=previous);
    previous=angle;
  }
  const travel=angleAt(draw,12,draw.finish_at)-angleAt(draw,12,draw.land_at);
  assert.ok(travel>=4.4*TAU && travel<=5.6*TAU,travel/TAU);
  const remaining=angleAt(draw,12,draw.finish_at)-angleAt(draw,12,draw.finish_at-1000);
  assert.ok(remaining>0.04*TAU,remaining);
  const cruise=TAU*1.1/1000;
  const entry=(angleAt(draw,12,draw.land_at+40)-angleAt(draw,12,draw.land_at))/40/cruise;
  assert.ok(entry>0.75 && entry<1.15,entry);
});
test('without a published winner the wheel keeps its cruise speed',()=>{
  const draw={spin_at:0,land_at:6000,finish_at:15000};
  assert.ok(Math.abs(angleAt(draw,5,7000)-7000*TAU*1.1/1000)<1e-9);
  assert.equal(angleAt(null,5,7000),0);
});

function weighted(index,id='a'){return {...coast(index,5),id,motion:'weighted-v1'}}
test('weighted wheel lands in the selected sector, including dense and two-person wheels',()=>{
 for(const count of [2,3,5,12,48,80,100,500])for(let i=0;i<count;i++)for(const id of ['a','b','c']){
  const d=weighted(i,id),end=angleAt(d,count,d.finish_at);
  assert.equal(sectorAt(end,count),i);
  assert.equal(angleAt(d,count,d.finish_at+10000),end);
  assert.ok(Math.abs(winnerWedgeRotation(d,count,d.finish_at))<TAU/count/2);
  assert.equal(pointerAt(d,count,d.finish_at),0);
 }
});
test('weighted wheel starts with inertia and brakes continuously, then rebounds and settles',()=>{
 for(const count of [2,5,12,500])for(const id of ['a','b','c']){
  const d=weighted(count-1,id),brake=d.land_at+1000,peak=d.finish_at-1350;
  const v=t=>(angleAt(d,count,t+1)-angleAt(d,count,t-1))/2;
  assert.ok(v(100)<v(700)&&v(700)<v(1400));
  assert.ok(Math.abs(v(brake-2)-v(brake+2))<.00001);
  let last=v(brake+10);
  for(let t=brake+30;t<peak-20;t+=20){const speed=v(t);assert.ok(speed>=0);assert.ok(speed<=last+1e-8);last=speed;}
  assert.ok(Math.abs(v(peak))<.00001);
  assert.ok(v(peak+500)<0);
  assert.ok(v(d.finish_at-200)>0);
  assert.ok(Math.abs(v(d.finish_at))<.00001);
 }
});
test('weighted trajectory is deterministic and shares the hidden-winner lead-in',()=>{
 for(const count of [2,5,500]){
  const d=weighted(1),hidden={...d,winner_index:undefined};
  for(let t=0;t<=d.land_at+1000;t+=25)assert.equal(angleAt(d,count,t),angleAt(hidden,count,t));
  const samples=[0,1000,6200,7000,9000,13700,14400,15000];
  const first=samples.map(t=>angleAt(d,count,t));
  assert.deepEqual([...samples].reverse().map(t=>angleAt(d,count,t)).reverse(),first);
 }
});
test('some trajectories cross the next boundary, others catch before it, and all return to the same winner',()=>{
 const count=5,idx=2;
 const seen=new Set();
 for(let i=0;i<40;i++){const d=weighted(idx,String(i));seen.add(sectorAt(angleAt(d,count,d.finish_at-1350),count));assert.equal(sectorAt(angleAt(d,count,d.finish_at),count),idx)}
 assert.deepEqual([...seen].sort(),[2,3]);
});
test('pointer contact is finite and bounded for forward and reverse motion',()=>{
 for(const n of [2,5,48,500]){const d=weighted(1);let flex=false;
 for(let t=0;t<=d.finish_at;t+=13){const a=pointerAt(d,n,t);assert.ok(Number.isFinite(a)&&Math.abs(a)<.9);if(Math.abs(a)>.01)flex=true;}
 assert.ok(flex);}
});

function show(index,id='a',total=12000,motion='weighted-v3'){
 const brake=Math.floor(total*3/5);
 return {spin_at:0,land_at:total-brake-1000,finish_at:total,brakeAt:total-brake,winner_index:index,id,motion};
}
const speed=(draw,count,time)=>(angleAt(draw,count,time+1)-angleAt(draw,count,time-1))/2;
function pegTimes(draw,count){
 const step=TAU/count,times=[];let last=Math.floor(angleAt(draw,count,0)/step+.5);
 for(let t=0;t<=draw.finish_at;t+=2){const k=Math.floor(angleAt(draw,count,t)/step+.5);if(k!==last){times.push(t);last=k;}}
 return times;
}

test('game-show wheel lands on the winner and rests there',()=>{
 for(const total of [9000,12000,15000])for(const count of [2,5,12,500])for(const i of (count===500?[0,1,249,499]:Array.from({length:count},(_,n)=>n)))for(const id of ['a','m','z']){
  const d=show(i,id,total),end=angleAt(d,count,d.finish_at);
  assert.equal(sectorAt(end,count),i);
  assert.equal(angleAt(d,count,d.finish_at+8000),end);
  assert.ok(Math.abs(speed(d,count,d.finish_at-1))<.00002);
  assert.equal(pointerAt(d,count,d.finish_at),0);
 }
});
test('rounds saved as weighted-v2 replay with the same engine and winner',()=>{
 for(const count of [3,8])for(let i=0;i<count;i++){const d=show(i,'v2',11000,'weighted-v2');assert.equal(sectorAt(angleAt(d,count,d.finish_at),count),i);}
});
test('launch strength varies, and nothing before the brake reveals the winner',()=>{
 const launches=new Set();
 for(const total of [9000,15000])for(const id of ['a','b','c','d','e','f']){
  const d=show(3,id,total),hidden={...d,winner_index:undefined};
  for(let t=0;t<=d.brakeAt;t+=25)assert.equal(angleAt(d,12,t),angleAt(hidden,12,t));
  assert.ok(speed(d,12,700)>speed(d,12,200));
  assert.ok(speed(d,12,d.brakeAt-50)<speed(d,12,1000));
  assert.ok(Math.abs(speed(d,12,d.brakeAt-2)-speed(d,12,d.brakeAt+2))<.00005);
  launches.add(Math.round(speed(d,12,800)*1e5));
 }
 assert.ok(launches.size>=6,launches.size);
});
test('the wheel never turns backward',()=>{
 for(const total of [9000,12000,15000])for(const count of [2,5,12,30])for(let n=0;n<15;n++){
  const d=show(count-1,String(n),total);let previous=0;
  for(let t=0;t<=d.finish_at;t+=10){const angle=angleAt(d,count,t);assert.ok(angle+1e-7>=previous,`${total} ${count} ${n} at ${t}`);previous=angle;}
 }
});
test('the last pegs pass one by one, each slower than the one before',()=>{
 for(const count of [5,8,12])for(const id of ['a','q','m','z']){
  const gaps=pegTimes(show(1,id,12000),count).slice(-5).map((t,i,a)=>i?t-a[i-1]:0).slice(1);
  for(let i=1;i<gaps.length;i++)assert.ok(gaps[i]>gaps[i-1],`${count} ${id} ${gaps}`);
  assert.ok(gaps.at(-1)>=450,`${count} ${id} ${gaps}`);
 }
});
test('some spins barely creep over the last peg, others stop just short of the next',()=>{
 const count=5,step=TAU/count;let crept=0,shy=0;
 for(let n=0;n<40;n++){
  const d=show(2,'s'+n,12000),last=pegTimes(d,count).at(-1);
  if(Math.abs(speed(d,count,last))*1000*180/Math.PI<20)crept++;
  const offset=angleAt(d,count,d.finish_at)/step-2;
  if(offset>.3)shy++;
 }
 assert.ok(crept>=8,crept);
 assert.ok(shy>=6,shy);
});
test('the flapper flexes at every peg and stays bounded',()=>{
 for(const total of [9000,15000])for(const n of [2,5,48,500]){const d=show(1,'flap',total);let flex=false;
  for(let t=0;t<=d.finish_at;t+=17){const a=pointerAt(d,n,t);assert.ok(Number.isFinite(a)&&Math.abs(a)<.9,a);if(Math.abs(a)>.01)flex=true;}
  assert.ok(flex);}
});

