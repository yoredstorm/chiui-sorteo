import {themes,validTheme,type ThemeName} from './themes';
import {fitWinnerName,fitPrizeLabel} from './share-layout.mjs';
import {normalizeBranding} from './branding';
import type {Branding} from './types';

const W=1080,H=1920,DURATION=5200;
const DISPLAY='"Bricolage Grotesque", Georgia, serif';
const UI='"Manrope", system-ui, sans-serif';

function loadImage(url:string):Promise<HTMLImageElement>{
 return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('No se pudo cargar el logo'));img.src=url;});
}
function piece(seed:number){const r=(n:number)=>{const x=Math.sin(seed*127.1+n*311.7)*43758.5453;return x-Math.floor(x)};return {x:r(1)*W,y:-60-r(2)*H,size:10+r(3)*18,speed:170+r(4)*220,drift:(r(5)-.5)*140,phase:r(6)*6.28,color:r(7),shape:r(8),spin:(r(9)-.5)*9};}
const PIECES=Array.from({length:110},(_,i)=>piece(i+1));

export function canRecordWinnerClip(){
 return typeof window!=='undefined'&&typeof MediaRecorder!=='undefined'&&typeof HTMLCanvasElement!=='undefined'&&typeof HTMLCanvasElement.prototype.captureStream==='function';
}

export async function renderWinnerClip({name,theme,prize='',round=1,logoUrl,branding,onProgress}:{name:string,theme:ThemeName,prize?:string,round?:number,logoUrl:string,branding?:Branding|null,onProgress?:(ratio:number)=>void}):Promise<{blob:Blob,filename:string}|null>{
 if(!canRecordWinnerClip())return null;
 const palette=themes[validTheme(theme)];
 const brand=normalizeBranding(branding);
 const cleanPrize=String(prize??'').trim();
 try{await Promise.all([document.fonts.load('800 150px "Bricolage Grotesque"'),document.fonts.load('700 44px "Manrope"'),document.fonts.load('600 34px "Manrope"'),document.fonts.load('700 22px "Manrope"')]);}catch{/* system fallback */}
 const [logo,sponsors]=await Promise.all([
  loadImage(brand.logo||logoUrl),
  Promise.all(brand.sponsors.map(async sponsor=>({...sponsor,image:sponsor.logo?await loadImage(sponsor.logo).catch(()=>null):null})))
 ]);
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 const accent=brand.accent||palette.bulbs[0];
 const title=brand.title||'CHIHUI';
 const subtitle=brand.subtitle?brand.subtitle.toUpperCase():'S O R T E O';
 const fitLine=(text:string,font:(size:number)=>string,maxWidth:number,maxSize:number,minSize:number)=>{
  for(let size=maxSize;size>=minSize;size--){ctx.font=font(size);if(ctx.measureText(text).width<=maxWidth)return {text,size};}
  ctx.font=font(minSize);let value=text;
  while(value.length>1&&ctx.measureText(value+'…').width>maxWidth)value=value.slice(0,-1);
  return {text:value+'…',size:minSize};
 };
 const truncate=(text:string,maxWidth:number)=>{
  if(ctx.measureText(text).width<=maxWidth)return text;
  let value=text;while(value.length>1&&ctx.measureText(value+'…').width>maxWidth)value=value.slice(0,-1);
  return value+'…';
 };
 const titleFit=fitLine(title,size=>'800 '+size+'px '+DISPLAY,880,64,26);
 const subtitleFit=fitLine(subtitle,size=>'800 '+size+'px '+UI,880,22,11);
 const measure=(font:string)=>(text:string,size:number)=>{ctx.font=font.replace('{s}',String(size));return ctx.measureText(text).width;};
 const nameFit=fitWinnerName(name,measure('800 {s}px '+DISPLAY),880,440);
 const prizeFit=cleanPrize?fitPrizeLabel('Premio: '+cleanPrize,measure('700 {s}px '+UI),840,46,26,2):null;
 // Sponsor row layout is measured once; all drawing happens in the capture loop.
 const sponsorLogo=34,sponsorGap=8,sponsorSep=28;
 let sponsorFont=22;
 const sponsorTexts=sponsors.map(sponsor=>sponsor.name);
 const sponsorWidths=(texts:string[],size:number)=>{
  ctx.font='700 '+size+'px '+UI;
  return texts.map((text,index)=>sponsors[index].image?(sponsorLogo+(text?sponsorGap:0))+(text?ctx.measureText(text).width:0):ctx.measureText(text).width);
 };
 let sponsorWidthList=sponsorWidths(sponsorTexts,sponsorFont);
 const sponsorTotal=()=>sponsorWidthList.reduce((sum,width)=>sum+width,0)+Math.max(0,sponsors.length-1)*sponsorSep;
 while(sponsorTotal()>880&&sponsorFont>12){sponsorFont--;sponsorWidthList=sponsorWidths(sponsorTexts,sponsorFont);}
 let sponsorLabels=sponsorTexts;
 if(sponsorTotal()>880){
  const named=sponsors.filter(sponsor=>sponsor.name).length;
  const logos=sponsors.reduce((sum,sponsor)=>sum+(sponsor.image?sponsorLogo:0),0);
  const gaps=sponsors.reduce((sum,sponsor)=>sum+((sponsor.image&&sponsor.name)?sponsorGap:0),0);
  const budget=Math.max(24,(880-logos-gaps-Math.max(0,sponsors.length-1)*sponsorSep)/Math.max(1,named));
  ctx.font='700 '+sponsorFont+'px '+UI;
  sponsorLabels=sponsorTexts.map(text=>text?truncate(text,budget):'');
  sponsorWidthList=sponsorWidths(sponsorLabels,sponsorFont);
 }
 const sponsorRowWidth=sponsorTotal();
 const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'].find(type=>MediaRecorder.isTypeSupported(type))??'';
 const stream=canvas.captureStream(30);
 const recorder=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:6_000_000}:undefined);
 const chunks:Blob[]=[];
 recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
 const stopped=new Promise<Blob>(resolve=>{recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType||'video/webm'}));});

 const draw=(p:number,seconds:number)=>{
  const ease=(x:number)=>1-Math.pow(1-Math.max(0,Math.min(1,x)),3);
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);
  const bg=ctx.createLinearGradient(0,0,W,H);bg.addColorStop(0,palette.stage);bg.addColorStop(1,palette.background);ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  const glow=ctx.createRadialGradient(W/2,720,60,W/2,720,760);glow.addColorStop(0,palette.accent+'66');glow.addColorStop(.55,palette.accent+'1c');glow.addColorStop(1,palette.accent+'00');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
  // Rays behind the name
  const reveal=ease((seconds-.25)/.8);
  ctx.save();ctx.translate(W/2,780);ctx.globalAlpha=.15*reveal;ctx.strokeStyle=accent;ctx.lineWidth=3;
  for(let i=0;i<20;i++){const a=i*Math.PI*2/20+seconds*.12;ctx.beginPath();ctx.moveTo(Math.cos(a)*250,Math.sin(a)*250);ctx.lineTo(Math.cos(a)*980,Math.sin(a)*980);ctx.stroke();}
  ctx.restore();
  // Confetti
  for(const item of PIECES){
   const raw=item.y+item.speed*seconds;
   const y=((raw%(H+140))+(H+140))%(H+140)-70;
   const x=item.x+Math.sin(seconds*1.3+item.phase)*item.drift*.4+item.drift*seconds*.12;
   const color=palette.confetti[Math.floor(item.color*palette.confetti.length)];
   ctx.save();ctx.translate(x,y);ctx.rotate(item.phase+seconds*item.spin);ctx.globalAlpha=.82;ctx.fillStyle=color;
   if(item.shape>.66){ctx.beginPath();ctx.arc(0,0,item.size*.42,0,Math.PI*2);ctx.fill();}
   else if(item.shape>.33){ctx.fillRect(-item.size*.36,-item.size,item.size*.72,item.size*2);}
   else{ctx.beginPath();for(let k=0;k<5;k++){const a=-Math.PI/2+k*Math.PI*2/5;ctx.lineTo(Math.cos(a)*item.size*.9,Math.sin(a)*item.size*.9);const b=a+Math.PI/5;ctx.lineTo(Math.cos(b)*item.size*.4,Math.sin(b)*item.size*.4);}ctx.closePath();ctx.fill();}
   ctx.restore();
  }
  // Logo + brand
  ctx.save();ctx.globalAlpha=reveal;ctx.beginPath();ctx.arc(W/2,228,128,0,Math.PI*2);ctx.clip();
  const logoScale=Math.min(228/logo.width,228/logo.height);
  const logoW=logo.width*logoScale,logoH=logo.height*logoScale;
  ctx.drawImage(logo,W/2-logoW/2,228-logoH/2,logoW,logoH);ctx.restore();
  ctx.save();ctx.globalAlpha=reveal;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#fff8ec';ctx.font='800 '+titleFit.size+'px '+DISPLAY;ctx.fillText(titleFit.text,W/2,410,900);
  ctx.fillStyle=accent;ctx.font='800 '+subtitleFit.size+'px '+UI;ctx.fillText(subtitleFit.text,W/2,450,900);ctx.restore();
  // Kicker
  ctx.save();ctx.globalAlpha=reveal;ctx.textAlign='center';ctx.fillStyle=accent;ctx.font='800 26px '+UI;ctx.fillText('GANADOR  ·  RONDA '+round,W/2,570);ctx.fillRect(W/2-270,598,540,2);ctx.restore();
  // Name
  const nameIn=ease((seconds-.45)/.9), lift=(1-nameIn)*70;
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.globalAlpha=nameIn;
  const total=(nameFit.lines.length-1)*nameFit.lineHeight;
  nameFit.lines.forEach((line,index)=>{
   const y=840+lift+(index-(nameFit.lines.length-1)/2)*nameFit.lineHeight;
   ctx.font='800 '+nameFit.size+'px '+DISPLAY;
   const grad=ctx.createLinearGradient(0,y-nameFit.size*.5,0,y+nameFit.size*.5);grad.addColorStop(0,'#fffdf7');grad.addColorStop(.55,'#fff2cc');grad.addColorStop(1,accent);
   ctx.shadowColor='#0009';ctx.shadowBlur=34;ctx.shadowOffsetY=12;ctx.fillStyle=grad;ctx.fillText(line,W/2,y);
  });
  ctx.restore();
  if(prizeFit){
   const prizeIn=ease((seconds-1.15)/.7);const base=840+220+total/2+lift;
   ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.globalAlpha=prizeIn;
   const boxW=760,boxH=88+ (prizeFit.lines.length-1)*prizeFit.lineHeight;
   const roundRect=(x:number,y:number,w:number,h:number,r:number)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);};
   roundRect(W/2-boxW/2,base-boxH/2,boxW,boxH,44);ctx.fillStyle=accent+'26';ctx.fill();ctx.strokeStyle=accent+'99';ctx.lineWidth=3;ctx.stroke();
   ctx.fillStyle='#fff3d8';ctx.font='700 '+prizeFit.size+'px '+UI;
   const pTotal=(prizeFit.lines.length-1)*prizeFit.lineHeight;
   prizeFit.lines.forEach((line,index)=>ctx.fillText(line,W/2,base+(index-(prizeFit.lines.length-1)/2)*prizeFit.lineHeight));
   ctx.restore();
  }
  // Sponsors: names and their logos small and quiet above the tagline.
  if(sponsors.length){
   ctx.save();ctx.globalAlpha=reveal;ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillStyle=accent;ctx.font='800 20px '+UI;ctx.fillText('CON EL APOYO DE',W/2,H-286);
   let cursor=W/2-sponsorRowWidth/2;
   const rowY=H-232;
   sponsors.forEach((sponsor,index)=>{
    if(sponsor.image){
     const scale=Math.min(sponsorLogo/sponsor.image.width,sponsorLogo/sponsor.image.height);
     const iw=sponsor.image.width*scale,ih=sponsor.image.height*scale;
     ctx.drawImage(sponsor.image,cursor+(sponsorLogo-iw)/2,rowY-(sponsorLogo-ih)/2,iw,ih);
     cursor+=sponsorLogo;
     if(sponsorLabels[index])cursor+=sponsorGap;
    }
    if(sponsorLabels[index]){
     ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle='#fff5e3';ctx.font='700 '+sponsorFont+'px '+UI;
     ctx.fillText(sponsorLabels[index],cursor,rowY+1);
     cursor+=sponsorWidthList[index]-(sponsor.image?sponsorLogo+(sponsorLabels[index]?sponsorGap:0):0);
    }
    if(index<sponsors.length-1){
     ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=accent;ctx.font='700 '+sponsorFont+'px '+UI;
     ctx.fillText('·',cursor+sponsorSep/2,rowY+1);
     cursor+=sponsorSep;
    }
   });
   ctx.restore();
  }
  // Footer + progress
  ctx.save();ctx.textAlign='center';ctx.globalAlpha=reveal;ctx.fillStyle='#f7ecd9';ctx.font='700 28px '+UI;ctx.fillText('LA SUERTE TIENE CUATRO PATITAS',W/2,H-150);ctx.restore();
  ctx.save();ctx.globalAlpha=.5;ctx.fillStyle=accent;ctx.fillRect(0,H-14,W*p,10);ctx.restore();
  onProgress?.(p);
 };

 recorder.start(120);
 const start=performance.now();
 await new Promise<void>(resolve=>{
  const loop=()=>{
   const elapsed=performance.now()-start;
   draw(Math.min(1,elapsed/DURATION),elapsed/1000);
   if(elapsed<DURATION)requestAnimationFrame(loop);else resolve();
  };
  requestAnimationFrame(loop);
 });
 recorder.stop();
 const blob=await stopped;
 stream.getTracks().forEach(track=>track.stop());
 const ext=blob.type.includes('mp4')?'mp4':'webm';
 return {blob,filename:'chihui-ganador.'+ext};
}
