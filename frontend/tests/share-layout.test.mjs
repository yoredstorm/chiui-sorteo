import test from 'node:test';
import assert from 'node:assert/strict';
import {fitWinnerName} from '../src/share-layout.mjs';
const measure=(text,size)=>Array.from(text).length*size*.62;
for(const name of ['Kira','María Fernanda Pimentel de los Santos','A'.repeat(80),'Ana '.repeat(20).trim(),'🐶'.repeat(40),'Perlita de los Ángeles y sus Amigos']){
 test('full name fits without truncation: '+name.slice(0,18),()=>{
  const fit=fitWinnerName(name,measure);
  assert.ok(fit.lines.length<=4);
  assert.ok(fit.lines.length*fit.lineHeight<=224);
  assert.ok(fit.lines.every(l=>measure(l,fit.size)<=848));
  assert.equal(fit.lines.join('').replace(/\s/gu,''),name.replace(/\s/gu,''));
  if(name==='Kira')assert.equal(fit.size,108);
 });
}

import {PREMIUM_NAME_BOX} from '../src/share-premium-layout.mjs';
for(const name of ['Kira','Gizmito','María Fernanda Pimentel de los Santos','W'.repeat(80),'Ana '.repeat(20).trim(),'🐶'.repeat(40)]){
 test('premium plaque fits entire name: '+name.slice(0,18),()=>{
  const b=PREMIUM_NAME_BOX,fit=fitWinnerName(name,measure,b.width,b.height);
  assert.ok(fit.lines.length<=4);
  assert.ok(fit.lines.length*fit.lineHeight<=b.height);
  assert.ok(fit.lines.every(l=>measure(l,fit.size)<=b.width));
  assert.equal(fit.lines.join('').replace(/\s/gu,''),name.replace(/\s/gu,''));
  if(name==='Kira')assert.equal(fit.size,108);
 });
}
