function toGraphemes() {
  if (typeof Intl.Segmenter !== 'function') return s => Array.from(s);
  const segmenter = new Intl.Segmenter(undefined, {granularity: 'grapheme'});
  return s => Array.from(segmenter.segment(s), part => part.segment);
}

function wrapWords(clean, glyphs, measure, width, size) {
  const lines = [];
  let line = '';
  for (const word of clean.split(' ')) {
    const candidate = line ? line + ' ' + word : word;
    if (measure(candidate, size) <= width) { line = candidate; continue; }
    if (line) { lines.push(line); line = ''; }
    if (measure(word, size) <= width) { line = word; continue; }
    for (const glyph of glyphs(word)) {
      if (line && measure(line + glyph, size) > width) { lines.push(line); line = ''; }
      line += glyph;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Fit the entire winner name inside a fixed safe rectangle; never truncate.
export function fitWinnerName(name, measure, width=848, height=224) {
  const clean=String(name).trim().replace(/\s+/gu,' ') || '—';
  const glyphs=toGraphemes();
  function wrap(size) {
    return wrapWords(clean, glyphs, measure, width, size);
  }
  for(let size=108;size>=1;size--){
    const lines=wrap(size),lineHeight=size*1.16;
    if(lines.length<=4&&lines.length*lineHeight<=height&&lines.every(l=>measure(l,size)<=width)) return {lines,size,lineHeight};
  }
  throw new Error('El nombre no cabe en el área de la plantilla');
}

// Small secondary line (for example the round prize) inside a share card.
// Shrinks first; only truncates with an ellipsis if even the minimum size cannot fit.
export function fitPrizeLabel(text, measure, width=800, maxSize=26, minSize=15, maxLines=2) {
  const clean=String(text??'').trim().replace(/\s+/gu,' ');
  if(!clean) return null;
  const glyphs=toGraphemes();
  const wrap=size=>wrapWords(clean,glyphs,measure,width,size);
  for(let size=maxSize;size>=minSize;size--){
    const lines=wrap(size),lineHeight=Math.round(size*1.16);
    if(lines.length<=maxLines&&lines.length*lineHeight<=maxLines*Math.round(maxSize*1.16)&&lines.every(l=>measure(l,size)<=width)) return {lines,size,lineHeight};
  }
  const size=minSize,lineHeight=Math.round(size*1.16);
  let lines=wrap(size);
  if(lines.length>maxLines) lines=lines.slice(0,maxLines);
  lines=lines.map(line=>{
    let value=line;
    while(value&&measure(value,size)>width) value=Array.from(value).slice(0,-1).join('');
    return value;
  });
  const lastIndex=lines.length-1;
  if(lastIndex>=0){
    let last=lines[lastIndex];
    while(last&&measure(last+'…',size)>width) last=Array.from(last).slice(0,-1).join('');
    lines[lastIndex]=last+'…';
  }
  return {lines,size,lineHeight};
}
