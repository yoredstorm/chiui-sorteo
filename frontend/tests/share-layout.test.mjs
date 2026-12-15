import test from 'node:test';
import assert from 'node:assert/strict';
import {fitWinnerName, fitPrizeLabel} from '../src/share-layout.mjs';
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

import {PREMIUM_NAME_BOX, PREMIUM_NAME_BOX_WITH_PRIZE} from '../src/share-premium-layout.mjs';
for(const prize of ['Bicicleta','Una cena para dos en el mejor restaurante de la ciudad','Premio muy largo '.repeat(8).trim()]){
 test('prize label fits below the winner name: '+prize.slice(0,22),()=>{
  const fit=fitPrizeLabel('Premio: '+prize,measure,780,26,15,2);
  assert.ok(fit);
  assert.ok(fit.lines.length<=2);
  assert.ok(fit.lines.every(l=>measure(l,fit.size)<=780));
  if(prize==='Bicicleta'){assert.equal(fit.size,26);assert.equal(fit.lines.join(' '),'Premio: Bicicleta');}
 });
}
test('prize label ignores empty text',()=>{assert.equal(fitPrizeLabel('   ',measure),null);});
test('name with prize still uses the complete winner name inside the reduced box',()=>{
 const name='María Fernanda Pimentel de los Santos';
 const fit=fitWinnerName(name,measure,PREMIUM_NAME_BOX_WITH_PRIZE.width,PREMIUM_NAME_BOX_WITH_PRIZE.height);
 assert.ok(fit.lines.length*fit.lineHeight<=PREMIUM_NAME_BOX_WITH_PRIZE.height);
 assert.equal(fit.lines.join('').replace(/\s/gu,''),name.replace(/\s/gu,''));
 assert.ok(PREMIUM_NAME_BOX_WITH_PRIZE.y+PREMIUM_NAME_BOX_WITH_PRIZE.height<PREMIUM_NAME_BOX.y+PREMIUM_NAME_BOX.height);
});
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
