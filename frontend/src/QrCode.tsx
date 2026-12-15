import React,{useMemo} from 'react';
import qrcode from 'qrcode-generator';

export function QrCode({value,size=132,label='Código QR'}:{value:string,size?:number,label?:string}) {
  const {path,total}=useMemo(()=>{
    const qr=qrcode(0,'M');
    qr.addData(value);
    qr.make();
    const count=qr.getModuleCount();
    const quiet=4;
    let d='';
    for(let row=0;row<count;row++)for(let col=0;col<count;col++){
      if(qr.isDark(row,col))d+=`M${col+quiet} ${row+quiet}h1v1h-1z`;
    }
    return {path:d,total:count+quiet*2};
  },[value]);
  return <svg className="qr-code" viewBox={`0 0 ${total} ${total}`} width={size} height={size} role="img" aria-label={label} shapeRendering="crispEdges">
    <rect width={total} height={total} rx="1.2" fill="#fffaf1"/>
    <path d={path} fill="#1b1226"/>
  </svg>;
}
