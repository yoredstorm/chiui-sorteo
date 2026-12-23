import {validTheme,type ThemeName} from './themes';
import {fitWinnerName,fitPrizeLabel} from './share-layout.mjs';
import {PREMIUM_NAME_BOX,PREMIUM_NAME_BOX_WITH_PRIZE,PREMIUM_PRIZE_BOX} from './share-premium-layout.mjs';
import {normalizeBranding} from './branding';
import type {Branding,Sponsor} from './types';

export const W=1080,H=1350;
const TAU=Math.PI*2;
const DISPLAY='"Bricolage Grotesque", Georgia, serif';
const UI='"Manrope", system-ui, sans-serif';
async function ensureCardFonts(){
 if(typeof document==='undefined'||!document.fonts)return;
 try{await Promise.all([document.fonts.load('800 96px "Bricolage Grotesque"'),document.fonts.load('700 26px "Manrope"'),document.fonts.load('800 36px "Manrope"'),document.fonts.load('700 18px "Manrope"')]);}catch{/* fall back to system fonts */}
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
const imageCache=new Map<string,Promise<HTMLImageElement>>();
function loadImage(url:string):Promise<HTMLImageElement>{
 const cached=imageCache.get(url);if(cached)return cached;
 const promise=new Promise<HTMLImageElement>((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>{imageCache.delete(url);reject(new Error('No se pudo cargar la ilustración o el logo'));};image.src=url;});
 imageCache.set(url,promise);
 return promise;
}
function centered(c:CanvasRenderingContext2D,text:string,y:number,size:number,color:string,weight=800){
 c.font=weight+' '+size+'px '+UI;c.fillStyle=color;c.fillText(text,540,y,940);
}
function fitSingleLine(c:CanvasRenderingContext2D,text:string,font:(size:number)=>string,maxWidth:number,maxSize:number,minSize:number){
 for(let size=maxSize;size>=minSize;size--){
  c.font=font(size);
  if(c.measureText(text).width<=maxWidth)return {text,size,width:c.measureText(text).width};
 }
 c.font=font(minSize);
 let value=text;
 while(value.length>1&&c.measureText(value+'…').width>maxWidth)value=value.slice(0,-1);
 return {text:value+'…',size:minSize,width:c.measureText(value+'…').width};
}
function truncateToWidth(c:CanvasRenderingContext2D,text:string,maxWidth:number){
 if(c.measureText(text).width<=maxWidth)return text;
 let value=text;
 while(value.length>1&&c.measureText(value+'…').width>maxWidth)value=value.slice(0,-1);
 return value+'…';
}
function roundRectPath(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number){
 c.beginPath();c.roundRect(x,y,w,h,r);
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
type LoadedSponsor=Sponsor&{image:HTMLImageElement|null};
async function loadSponsorImages(sponsors:Sponsor[]):Promise<LoadedSponsor[]>{
 return Promise.all(sponsors.map(async sponsor=>({...sponsor,image:sponsor.logo?await loadImage(sponsor.logo).catch(()=>null):null})));
}
async function loadOptionalImage(url?:string|null){return url?loadImage(url).catch(()=>null):Promise.resolve(null);}

// Compact event badge in the top-left safe corner of the approved artwork.
function drawEventPill(c:CanvasRenderingContext2D,brand:Branding,logo:HTMLImageElement|null){
 if(!(brand.title||brand.subtitle||brand.logo))return;
 const title=brand.title||'CHIHUI SORTEO';
 const titleFit=fitSingleLine(c,title,size=>'800 '+size+'px '+DISPLAY,380,27,17);
 let subFit:{text:string,size:number,width:number}|null=null;
 if(brand.subtitle)subFit=fitSingleLine(c,brand.subtitle,size=>'700 '+size+'px '+UI,380,15,10);
 const logoBox=logo?48:0;
 const innerW=Math.max(titleFit.width,subFit?.width??0);
 const pillW=Math.min(W-64,14+logoBox+(logoBox?10:0)+innerW+16);
 const pillH=subFit?78:60;
 const x=32,y=28;
 c.save();
 c.globalAlpha=.93;c.fillStyle='#120b22';roundRectPath(c,x,y,pillW,pillH,18);c.fill();
 c.globalAlpha=1;c.strokeStyle=brand.accent||'#ffffff55';c.lineWidth=2;c.stroke();
 let tx=x+16;
 if(logo){
  c.save();c.beginPath();c.arc(tx+24,y+pillH/2,23,0,TAU);c.clip();
  const scale=Math.min(44/logo.width,44/logo.height);
  const lw=logo.width*scale,lh=logo.height*scale;
  c.drawImage(logo,tx+24-lw/2,y+pillH/2-lh/2,lw,lh);c.restore();tx+=48+12;
 }
 c.textAlign='left';c.textBaseline='middle';
 c.fillStyle='#fff8ec';c.font='800 '+titleFit.size+'px '+DISPLAY;c.fillText(titleFit.text,tx,y+(subFit?pillH/2-12:pillH/2),innerW+2);
 if(subFit){c.fillStyle=brand.accent||'#f6dca8';c.font='700 '+subFit.size+'px '+UI;c.fillText(subFit.text,tx,y+pillH/2+15,innerW+2);}
 c.restore();
}

// Quiet "Con el apoyo de" plaque in the top-right corner for premium cards.
function drawSponsorPill(c:CanvasRenderingContext2D,sponsors:LoadedSponsor[],accent:string){
 if(!sponsors.length)return;
 const label='CON EL APOYO DE';
 const maxWidth=420,padX=14,padTop=10,padBottom=10,logoSize=22,logoGap=6;
 c.save();
 c.font='800 10px '+UI;
 const labelW=c.measureText(label).width;
 c.font='700 13px '+UI;
 const sepW=c.measureText('  ·  ').width;
 const measure=(texts:string[],size:number)=>{
  c.font='700 '+size+'px '+UI;
  const widths=texts.map(text=>c.measureText(text).width);
  const logos=sponsors.reduce((sum,item)=>sum+(item.image?logoSize+logoGap:0),0);
  const total=logos+widths.reduce((sum,width)=>sum+width,0)+Math.max(0,sponsors.length-1)*sepW;
  return {widths,logos,total};
 };
 let size=15,texts=sponsors.map(item=>item.name),metrics=measure(texts,size);
 while(metrics.total>maxWidth&&size>10){size--;metrics=measure(texts,size);}
 if(metrics.total>maxWidth){
  const names=sponsors.filter(item=>item.name).length;
  const perName=names?Math.max(24,(maxWidth-metrics.logos-Math.max(0,sponsors.length-1)*sepW)/names):0;
  texts=sponsors.map(item=>{
   if(!item.name)return '';
   c.font='700 '+size+'px '+UI;
   return truncateToWidth(c,item.name,perName);
  });
  metrics=measure(texts,size);
 }
 const contentW=Math.max(labelW,metrics.total);
 const pillW=contentW+padX*2;
 const pillH=padTop+10+4+logoSize+padBottom;
 const x=W-32-pillW,y=28;
 c.globalAlpha=.93;c.fillStyle='#120b22';roundRectPath(c,x,y,pillW,pillH,16);c.fill();
 c.globalAlpha=1;c.strokeStyle=accent||'#ffffff55';c.lineWidth=2;c.stroke();
 c.textAlign='left';c.textBaseline='top';
 c.fillStyle=accent||'#f6dca8';c.font='800 10px '+UI;c.fillText(label,x+padX,y+padTop);
 let cursor=x+padX;
 const rowY=y+padTop+10+4+logoSize/2;
 c.textBaseline='middle';
 c.font='700 '+size+'px '+UI;c.fillStyle='#fff8ec';
 sponsors.forEach((sponsor,index)=>{
  if(index>0){cursor+=sepW;}
  if(sponsor.image){
   c.save();c.beginPath();c.arc(cursor+logoSize/2,rowY,logoSize/2,0,TAU);c.clip();
   const scale=Math.min((logoSize-2)/sponsor.image.width,(logoSize-2)/sponsor.image.height);
   const iw=sponsor.image.width*scale,ih=sponsor.image.height*scale;
   c.drawImage(sponsor.image,cursor+logoSize/2-iw/2,rowY-ih/2,iw,ih);c.restore();
   cursor+=logoSize+logoGap;
  }
  if(sponsor.name){c.font='700 '+size+'px '+UI;c.fillStyle='#fff8ec';c.fillText(texts[index],cursor,rowY+1);cursor+=metrics.widths[index];}
 });
 c.restore();
}

async function renderPremiumWinner(name:string,url:string,prize='',branding?:Branding|null){
 const brand=normalizeBranding(branding);
 const [image,brandLogo,sponsors]=await Promise.all([
  loadImage(url),
  loadOptionalImage(brand.logo),
  loadSponsorImages(brand.sponsors)
 ]);
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const c=canvas.getContext('2d');if(!c)throw new Error('No se pudo inicializar la imagen');
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(image,0,0,W,H);
 if(brand.accent){
  c.save();roundRectPath(c,18,18,W-36,H-36,36);c.strokeStyle=brand.accent;c.globalAlpha=.72;c.lineWidth=5;c.stroke();c.restore();
 }
 drawEventPill(c,brand,brandLogo);
 drawSponsorPill(c,sponsors,brand.accent);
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
export async function renderWinnerCard(name:string,themeName:ThemeName,logoUrl:string,prize='',branding?:Branding|null){
 await ensureCardFonts();
 const brand=normalizeBranding(branding);
 const premium=premiumUrl(themeName);
 if(premium)return renderPremiumWinner(name,premium,prize,brand);
 const theme=validTheme(themeName),style=artwork[theme],accent=brand.accent||style.accent;
 const sponsorText=brand.sponsors.map(sponsor=>sponsor.name).filter(Boolean).join(' · ');
 const [background,logo]=await Promise.all([loadImage(templates[theme]),loadImage(brand.logo||logoUrl)]);
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const c=canvas.getContext('2d');if(!c)throw new Error('No se pudo inicializar la imagen');
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(background,0,0,W,H);
 // Reuse the official logo already bundled with the application, or the event's own.
 c.save();c.beginPath();c.arc(540,191,106,0,Math.PI*2);c.clip();
 const logoScale=Math.min(196/logo.width,196/logo.height);
 const logoW=logo.width*logoScale,logoH=logo.height*logoScale;
 c.drawImage(logo,540-logoW/2,191-logoH/2,logoW,logoH);c.restore();
 c.textAlign='center';c.textBaseline='middle';
 const title=brand.title||'CHIHUI';
 const titleFit=fitSingleLine(c,title,size=>'950 '+size+'px '+UI,860,104,42);
 c.font='950 '+titleFit.size+'px '+UI;c.fillStyle=style.ink;c.fillText(titleFit.text,540,383);
 const subtitle=brand.subtitle||'S O R T E O';
 const subFit=fitSingleLine(c,subtitle,size=>'850 '+size+'px '+UI,900,30,14);
 c.font='850 '+subFit.size+'px '+UI;c.fillStyle=accent;c.fillText(subFit.text,540,470);
 centered(c,style.headline,524,44,style.ink,900);
 centered(c,style.caption,566,26,style.ink,600);
 centered(c,'¡TENEMOS GANADOR!',918,31,accent,850);
 const font=(size:number)=>'800 '+size+'px '+DISPLAY;
 const fit=fitWinnerName(name,(value:string,size:number)=>{c.font=font(size);return c.measureText(value).width});
 c.font=font(fit.size);c.fillStyle=style.ink;
 const center=1054;
 fit.lines.forEach((line:string,index:number)=>c.fillText(line,540,center+(index-(fit.lines.length-1)/2)*fit.lineHeight));
 const cleanPrize=String(prize??'').trim();
 if(cleanPrize){
  const prizeFit=fitPrizeLabel('Premio: '+cleanPrize,(value:string,size:number)=>{c.font='700 '+size+'px '+UI;return c.measureText(value).width},860,27,16,2);
  if(prizeFit)drawPrizeLines(c,prizeFit,540,1206,accent);
 }
 if(sponsorText){
  const sponsorFit=fitSingleLine(c,'Con el apoyo de: '+sponsorText,size=>'700 '+size+'px '+UI,880,19,11);
  c.font='700 '+sponsorFit.size+'px '+UI;c.fillStyle=style.ink;c.fillText(sponsorFit.text,540,1258);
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
