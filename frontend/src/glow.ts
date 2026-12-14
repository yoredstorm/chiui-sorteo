import * as THREE from 'three';

let shared:THREE.CanvasTexture|null=null;

export function glowTexture(){
 if(shared)return shared;
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=128;
 const g=canvas.getContext('2d')!;
 const grad=g.createRadialGradient(64,64,0,64,64,64);
 grad.addColorStop(0,'rgba(255,255,255,1)');
 grad.addColorStop(.18,'rgba(255,255,255,.85)');
 grad.addColorStop(.42,'rgba(255,255,255,.28)');
 grad.addColorStop(1,'rgba(255,255,255,0)');
 g.fillStyle=grad;
 g.fillRect(0,0,128,128);
 shared=new THREE.CanvasTexture(canvas);
 shared.colorSpace=THREE.SRGBColorSpace;
 return shared;
}

export function phaseOf(draw:{spin_at:number,finish_at:number}|null,t:number){
 if(!draw)return {active:false,celebrate:false,age:-1,spinAge:-1};
 const age=(t-draw.finish_at)/1000;
 return {active:t>=draw.spin_at&&t<draw.finish_at,celebrate:age>=0&&age<6,age,spinAge:(t-draw.spin_at)/1000};
}
