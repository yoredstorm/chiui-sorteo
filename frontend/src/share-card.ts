import {validTheme,type ThemeName} from './themes';
import {fitWinnerName} from './share-layout.mjs';

export const W=1080,H=1350;
const templates={
 classic:new URL('./assets/share/classic.svg',import.meta.url).href,
 christmas:new URL('./assets/share/christmas.svg',import.meta.url).href,
 halloween:new URL('./assets/share/halloween.svg',import.meta.url).href,
 birthday:new URL('./assets/share/birthday.svg',import.meta.url).href
};
const artwork={
 classic:{accent:'#f8c770',ink:'#fff4dc',headline:'¡LA SUERTE SONRÍE!',caption:'Una alegría para toda la manada'},
 christmas:{accent:'#f8d58b',ink:'#fff5df',headline:'¡NAVIDAD CON SUERTE!',caption:'La magia de compartir'},
 halloween:{accent:'#ffc16d',ink:'#ffefd7',headline:'¡UNA SUERTE DE MIEDO!',caption:'Travesuras y premios para la manada'},
 birthday:{accent:'#ffe099',ink:'#fff5f5',headline:'¡HOY CELEBRAMOS!',caption:'Que la fiesta siga con cuatro patitas'}
};
function loadImage(url:string):Promise<HTMLImageElement>{
 return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('No se pudo cargar la ilustración o el logo'));image.src=url;});
}
function centered(c:CanvasRenderingContext2D,text:string,y:number,size:number,color:string,weight=800){
 c.font=weight+' '+size+'px system-ui, sans-serif';c.fillStyle=color;c.fillText(text,540,y,940);
}
export async function renderWinnerCard(name:string,themeName:ThemeName,logoUrl:string){
 const theme=validTheme(themeName),style=artwork[theme];
 const [background,logo]=await Promise.all([loadImage(templates[theme]),loadImage(logoUrl)]);
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const c=canvas.getContext('2d');if(!c)throw new Error('No se pudo inicializar la imagen');
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(background,0,0,W,H);
 // Reuse the official logo already bundled with the application.
 c.save();c.beginPath();c.arc(540,191,106,0,Math.PI*2);c.clip();c.drawImage(logo,434,85,212,212);c.restore();
 c.textAlign='center';c.textBaseline='middle';
 centered(c,'CHIHUI',383,104,style.ink,950);
 centered(c,'S O R T E O',470,30,style.accent,850);
 centered(c,style.headline,540,44,style.ink,900);
 centered(c,style.caption,598,26,style.ink,600);
 centered(c,'¡TENEMOS GANADOR!',918,31,style.accent,850);
 const font=(size:number)=>'900 '+size+'px system-ui, sans-serif';
 const fit=fitWinnerName(name,(value:string,size:number)=>{c.font=font(size);return c.measureText(value).width});
 c.font=font(fit.size);c.fillStyle=style.ink;
 const center=1054;
 fit.lines.forEach((line:string,index:number)=>c.fillText(line,540,center+(index-(fit.lines.length-1)/2)*fit.lineHeight));
 centered(c,'LA SUERTE TIENE CUATRO PATITAS',1300,19,style.ink,700);
 return new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('No se pudo crear el PNG')),'image/png'));
}
export function downloadWinner(blob:Blob){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='chihui-ganador.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
// Invoke only from a fresh user gesture, with the image already prepared.
export async function sharePreparedWinner(blob:Blob,name:string){
 const file=new File([blob],'chihui-ganador.png',{type:'image/png'});
 const data={files:[file],title:'CHIHUI Sorteo',text:name+' ganó en CHIHUI'};
 if(typeof navigator.share==='function'&&navigator.canShare?.(data)){
  try{await navigator.share(data);return;}catch(error){if(error instanceof DOMException&&error.name==='AbortError')return;}
 }
 downloadWinner(blob);
}
