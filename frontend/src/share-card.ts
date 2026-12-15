import {validTheme,type ThemeName} from './themes';
import {fitWinnerName,fitPrizeLabel} from './share-layout.mjs';
import {PREMIUM_NAME_BOX,PREMIUM_NAME_BOX_WITH_PRIZE,PREMIUM_PRIZE_BOX} from './share-premium-layout.mjs';

export const W=1080,H=1350;
const DISPLAY='"Bricolage Grotesque", Georgia, serif';
const UI='"Manrope", system-ui, sans-serif';
async function ensureCardFonts(){
 if(typeof document==='undefined'||!document.fonts)return;
 try{await Promise.all([document.fonts.load('800 96px "Bricolage Grotesque"'),document.fonts.load('700 26px "Manrope"'),document.fonts.load('800 36px "Manrope"')]);}catch{/* fall back to system fonts */}
}
const templates={
 classic:new URL('./assets/share/classic.svg',import.meta.url).href,
 christmas:new URL('./assets/share/christmas.svg',import.meta.url).href,
 halloween:new URL('./assets/share/halloween.svg',import.meta.url).href,
 birthday:new URL('./assets/share/birthday.svg',import.meta.url).href
};
// Vite includes the approved raster assets when installed. Retain the old SVGs
// so an installation without the optional image pack still builds and shares.
const premiumTemplates=import.meta.glob<string>('./assets/share/*.png',{eager:true,query:'?url',import:'default'});
function premiumUrl(theme:ThemeName){return premiumTemplates['./assets/share/'+validTheme(theme)+'.png'];}
export function hasPremiumTemplate(theme:ThemeName){return Boolean(premiumUrl(theme));}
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
 c.font=weight+' '+size+'px '+UI;c.fillStyle=color;c.fillText(text,540,y,940);
}
function png(canvas:HTMLCanvasElement){
 return new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('No se pudo crear el PNG')),'image/png'));
}
function drawPrizeLines(c:CanvasRenderingContext2D,fit:{lines:string[],size:number,lineHeight:number},x:number,centerY:number,color:string){
 c.save();
 c.textAlign='center';c.textBaseline='middle';c.font='700 '+fit.size+'px '+UI;c.fillStyle=color;
 const total=(fit.lines.length-1)*fit.lineHeight;
 fit.lines.forEach((line,index)=>c.fillText(line,x,centerY-total/2+index*fit.lineHeight));
 c.restore();
}
async function renderPremiumWinner(name:string,url:string,prize=''){
 const image=await loadImage(url);
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const c=canvas.getContext('2d');if(!c)throw new Error('No se pudo inicializar la imagen');
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(image,0,0,W,H);
 // The approved artwork already contains the logo, title, decorations and winner banner.
 // Only the winner name (and optional prize line) is painted over the empty plaque.
 const cleanPrize=String(prize??'').trim();
 const box=cleanPrize?PREMIUM_NAME_BOX_WITH_PRIZE:PREMIUM_NAME_BOX;
 const font=(size:number)=>'800 '+size+'px '+DISPLAY;
 const fit=fitWinnerName(name,(line:string,size:number)=>{c.font=font(size);const m=c.measureText(line);return Math.max(m.width,m.actualBoundingBoxLeft+m.actualBoundingBoxRight||0)},box.width,box.height);
 c.save();
 c.beginPath();c.rect(box.x,box.y,box.width,box.height);c.clip();
 c.textAlign='center';c.textBaseline='middle';c.font=font(fit.size);c.fillStyle='#40154e';
 fit.lines.forEach((line:string,i:number)=>c.fillText(line,box.x+box.width/2,box.y+box.height/2+(i-(fit.lines.length-1)/2)*fit.lineHeight));
 c.restore();
 if(cleanPrize){
   const prizeFit=fitPrizeLabel('Premio: '+cleanPrize,(value:string,size:number)=>{c.font='700 '+size+'px '+UI;return c.measureText(value).width},PREMIUM_PRIZE_BOX.width,25,15,2);
   if(prizeFit){
     c.save();c.beginPath();c.rect(PREMIUM_PRIZE_BOX.x,PREMIUM_PRIZE_BOX.y-4,PREMIUM_PRIZE_BOX.width,PREMIUM_PRIZE_BOX.height+8);c.clip();
     drawPrizeLines(c,prizeFit,PREMIUM_PRIZE_BOX.x+PREMIUM_PRIZE_BOX.width/2,PREMIUM_PRIZE_BOX.y+PREMIUM_PRIZE_BOX.height/2,'#5b2b67');
     c.restore();
   }
 }
 return png(canvas);
}
export async function renderWinnerCard(name:string,themeName:ThemeName,logoUrl:string,prize=''){
 await ensureCardFonts();
 const premium=premiumUrl(themeName);
 if(premium)return renderPremiumWinner(name,premium,prize);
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
 centered(c,style.headline,524,44,style.ink,900);
 centered(c,style.caption,566,26,style.ink,600);
 centered(c,'¡TENEMOS GANADOR!',918,31,style.accent,850);
 const font=(size:number)=>'800 '+size+'px '+DISPLAY;
 const fit=fitWinnerName(name,(value:string,size:number)=>{c.font=font(size);return c.measureText(value).width});
 c.font=font(fit.size);c.fillStyle=style.ink;
 const center=1054;
 fit.lines.forEach((line:string,index:number)=>c.fillText(line,540,center+(index-(fit.lines.length-1)/2)*fit.lineHeight));
 const cleanPrize=String(prize??'').trim();
 if(cleanPrize){
   const prizeFit=fitPrizeLabel('Premio: '+cleanPrize,(value:string,size:number)=>{c.font='700 '+size+'px '+UI;return c.measureText(value).width},860,27,16,2);
   if(prizeFit)drawPrizeLines(c,prizeFit,540,1206,style.accent);
 }
 centered(c,'LA SUERTE TIENE CUATRO PATITAS',1300,19,style.ink,700);
 return new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('No se pudo crear el PNG')),'image/png'));
}
export function downloadWinner(blob:Blob,filename='chihui-ganador.png'){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
// Invoke only from a fresh user gesture, with the image already prepared.
export async function sharePreparedWinner(blob:Blob,name:string,prize=''){
 const file=new File([blob],'chihui-ganador.png',{type:'image/png'});
 const cleanPrize=String(prize??'').trim();
 const text=cleanPrize?name+' ganó el premio '+cleanPrize+' en CHIHUI':name+' ganó en CHIHUI';
 const data={files:[file],title:'CHIHUI Sorteo',text};
 if(typeof navigator.share==='function'&&navigator.canShare?.(data)){
  try{await navigator.share(data);return;}catch(error){if(error instanceof DOMException&&error.name==='AbortError')return;}
 }
 downloadWinner(blob);
}
