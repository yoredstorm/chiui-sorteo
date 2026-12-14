// Fit the entire winner name inside a fixed safe rectangle; never truncate.
export function fitWinnerName(name, measure, width=848, height=224) {
  const clean=String(name).trim().replace(/\s+/gu,' ') || '—';
  const glyphs=s=>typeof Intl.Segmenter==='function' ? Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(s),p=>p.segment) : Array.from(s);
  function wrap(size) {
    const lines=[];let line='';
    for(const word of clean.split(' ')){
      const candidate=line?line+' '+word:word;
      if(measure(candidate,size)<=width){line=candidate;continue;}
      if(line){lines.push(line);line='';}
      if(measure(word,size)<=width){line=word;continue;}
      for(const glyph of glyphs(word)){
        if(line&&measure(line+glyph,size)>width){lines.push(line);line='';}
        line+=glyph;
      }
    }
    if(line)lines.push(line);
    return lines;
  }
  for(let size=108;size>=1;size--){
    const lines=wrap(size),lineHeight=size*1.16;
    if(lines.length<=4&&lines.length*lineHeight<=height&&lines.every(l=>measure(l,size)<=width)) return {lines,size,lineHeight};
  }
  throw new Error('El nombre no cabe en el área de la plantilla');
}
