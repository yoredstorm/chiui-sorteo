import * as THREE from 'three';
import type {ThemeName} from './themes';

export function starShape(outer=1,inner=.45,points=5){
 const s=new THREE.Shape();
 for(let i=0;i<points*2;i++){
  const r=i%2?inner:outer,a=Math.PI/2+i*Math.PI/points;
  if(i===0)s.moveTo(Math.cos(a)*r,Math.sin(a)*r);else s.lineTo(Math.cos(a)*r,Math.sin(a)*r);
 }
 s.closePath();
 return s;
}

export function heartShape(size=1){
 const s=new THREE.Shape(),k=size;
 s.moveTo(0,-.9*k);
 s.bezierCurveTo(-.2*k,-.62*k,-1*k,-.25*k,-1*k,.25*k);
 s.bezierCurveTo(-1*k,.75*k,-.35*k,.95*k,0,.5*k);
 s.bezierCurveTo(.35*k,.95*k,1*k,.75*k,1*k,.25*k);
 s.bezierCurveTo(1*k,-.25*k,.2*k,-.62*k,0,-.9*k);
 return s;
}

export function batShape(size=1){
 const s=new THREE.Shape(),k=size;
 s.moveTo(0,.32*k);
 s.lineTo(.12*k,.5*k);s.lineTo(.18*k,.26*k);
 s.quadraticCurveTo(.55*k,.55*k,1*k,.4*k);
 s.quadraticCurveTo(.8*k,.1*k,.82*k,-.12*k);
 s.quadraticCurveTo(.62*k,-.02*k,.5*k,-.28*k);
 s.quadraticCurveTo(.35*k,-.1*k,.18*k,-.3*k);
 s.lineTo(0,-.5*k);
 s.lineTo(-.18*k,-.3*k);
 s.quadraticCurveTo(-.35*k,-.1*k,-.5*k,-.28*k);
 s.quadraticCurveTo(-.62*k,-.02*k,-.82*k,-.12*k);
 s.quadraticCurveTo(-.8*k,.1*k,-1*k,.4*k);
 s.quadraticCurveTo(-.55*k,.55*k,-.18*k,.26*k);
 s.lineTo(-.12*k,.5*k);
 s.closePath();
 return s;
}

export function themeShape(theme:ThemeName){
 if(theme==='halloween')return batShape();
 if(theme==='birthday')return heartShape();
 return starShape();
}

type Ctx=CanvasRenderingContext2D;

export function pathStar(c:Ctx,r:number,points=5,inner=.45){
 c.beginPath();
 for(let i=0;i<points*2;i++){
  const rr=i%2?r*inner:r,a=-Math.PI/2+i*Math.PI/points;
  if(i===0)c.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);else c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);
 }
 c.closePath();
}

export function pathHeart(c:Ctx,r:number){
 c.beginPath();
 c.moveTo(0,r*.9);
 c.bezierCurveTo(-r*.2,r*.62,-r,r*.25,-r,-r*.25);
 c.bezierCurveTo(-r,-r*.75,-r*.35,-r*.95,0,-r*.5);
 c.bezierCurveTo(r*.35,-r*.95,r,-r*.75,r,-r*.25);
 c.bezierCurveTo(r,r*.25,r*.2,r*.62,0,r*.9);
 c.closePath();
}

export function pathBat(c:Ctx,r:number,flap=0){
 const w=r*(1-.35*flap);
 c.beginPath();
 c.moveTo(0,-r*.32);
 c.lineTo(r*.12,-r*.5);c.lineTo(r*.18,-r*.26);
 c.quadraticCurveTo(w*.55,-r*(.55+flap*.4),w,-r*(.4+flap*.5));
 c.quadraticCurveTo(w*.8,-r*.1,w*.82,r*.12);
 c.quadraticCurveTo(w*.62,r*.02,w*.5,r*.28);
 c.quadraticCurveTo(w*.35,r*.1,r*.18,r*.3);
 c.lineTo(0,r*.5);
 c.lineTo(-r*.18,r*.3);
 c.quadraticCurveTo(-w*.35,r*.1,-w*.5,r*.28);
 c.quadraticCurveTo(-w*.62,r*.02,-w*.82,r*.12);
 c.quadraticCurveTo(-w*.8,-r*.1,-w,-r*(.4+flap*.5));
 c.quadraticCurveTo(-w*.55,-r*(.55+flap*.4),-r*.18,-r*.26);
 c.lineTo(-r*.12,-r*.5);
 c.closePath();
}

export function strokeSnowflake(c:Ctx,r:number){
 c.beginPath();
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3,x=Math.cos(a)*r,y=Math.sin(a)*r;
  c.moveTo(0,0);c.lineTo(x,y);
  const bx=Math.cos(a)*r*.55,by=Math.sin(a)*r*.55;
  c.moveTo(bx,by);c.lineTo(bx+Math.cos(a+.7)*r*.3,by+Math.sin(a+.7)*r*.3);
  c.moveTo(bx,by);c.lineTo(bx+Math.cos(a-.7)*r*.3,by+Math.sin(a-.7)*r*.3);
 }
 c.stroke();
}
