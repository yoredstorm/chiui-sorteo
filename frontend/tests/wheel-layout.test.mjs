import test from 'node:test';
import assert from 'node:assert/strict';
import {fitLabel,labelBox} from '../src/wheel-layout.mjs';
const measure=(s,size)=>Array.from(s).length*size*.62;
test('short names use a much larger font on a five-person wheel',()=>{for(const s of ['Kira','Gizmito','Perlita','Riu','Teza'])assert.ok(fitLabel(s,5,measure).font>130,s);});
test('long names wrap and remain inside the sector box',()=>{const fit=fitLabel('María Fernanda Pimentel de los Santos',5,measure);assert.equal(fit.lines.length,2);assert.ok(fit.lines.every(l=>measure(l,fit.font)<=fit.width+.001));assert.ok(fit.lines.length*fit.font*1.18<=fit.height+.001);});
test('dense wheel labels have bounded height and width',()=>{for(const n of [9,25,100,500]){const fit=fitLabel(n>100?'500':'Nombre muy largo de participante',n,measure);assert.ok(fit.font*1.18<=labelBox(n).height+.001);assert.ok(fit.lines.every(l=>measure(l,fit.font)<=fit.width+.001));}});
