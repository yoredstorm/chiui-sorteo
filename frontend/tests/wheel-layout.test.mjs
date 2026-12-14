import test from 'node:test';
import assert from 'node:assert/strict';
import {angleAt,fitLabel,labelBox,TAU} from '../src/wheel-layout.mjs';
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
