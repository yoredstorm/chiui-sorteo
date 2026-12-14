import {themes, type ThemeName} from './themes';

const W = 1080;
const H = 1350;

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('No se pudo cargar el logo'));
    image.src = url;
  });
}

function wrap(c: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (c.measureText(next).width <= maxWidth) line = next;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function balloon(c: CanvasRenderingContext2D, x: number, y: number, color: string, tilt: number) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(0, 0, 34, 44, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ffffff55';
  c.beginPath();
  c.ellipse(-10, -12, 9, 14, -0.6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ffffffcc';
  c.beginPath();
  c.moveTo(-6, 40);
  c.lineTo(6, 40);
  c.lineTo(0, 50);
  c.fill();
  c.restore();
  c.strokeStyle = '#ffffff88';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x, y + 50);
  c.quadraticCurveTo(x + 16, y + 90, x - 6, y + 130);
  c.stroke();
}

function bunting(c: CanvasRenderingContext2D) {
  c.strokeStyle = '#fff7';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(30, 78);
  c.quadraticCurveTo(540, 150, 1050, 78);
  c.stroke();
  const colors = ['#ff5fb0', '#ffd84a', '#4ae3ff', '#a77bff', '#5dff9a', '#ff8a4a'];
  for (let i = 0; i < 12; i++) {
    const t = (i + 0.5) / 12;
    const x = 30 + t * 1020;
    const y = 78 + Math.sin(t * Math.PI) * 72;
    c.fillStyle = colors[i % colors.length];
    c.beginPath();
    c.moveTo(x - 20, y);
    c.lineTo(x + 20, y);
    c.lineTo(x, y + 34);
    c.fill();
  }
}

function cake(c: CanvasRenderingContext2D, x: number, y: number) {
  c.fillStyle = '#ffffffcc';
  c.beginPath();
  c.ellipse(x, y + 78, 96, 16, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ff7ab0';
  roundRect(c, x - 74, y + 22, 148, 54, 12);
  c.fill();
  c.fillStyle = '#ffd84a';
  roundRect(c, x - 60, y - 8, 120, 38, 10);
  c.fill();
  c.fillStyle = '#fff8ef';
  c.fillRect(x - 60, y - 14, 120, 12);
  c.fillStyle = '#4ae3ff';
  c.fillRect(x - 4, y - 48, 8, 36);
  c.fillStyle = '#ff8a1f';
  c.beginPath();
  c.ellipse(x, y - 54, 7, 11, 0, 0, Math.PI * 2);
  c.fill();
}

function confetti(c: CanvasRenderingContext2D) {
  const bits = [
    [120, 430, '#ff5fb0', 0.4], [960, 390, '#ffd84a', -0.5], [70, 1040, '#4ae3ff', 0.8],
    [1010, 1000, '#a77bff', -0.2], [160, 1240, '#5dff9a', 0.6], [930, 1220, '#ff8a4a', -0.7]
  ] as const;
  for (const [x, y, color, tilt] of bits) {
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.fillStyle = color;
    c.fillRect(-8, -16, 16, 32);
    c.restore();
  }
}

function bat(c: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.fillStyle = '#140c18';
  c.beginPath();
  c.moveTo(0, 4);
  c.quadraticCurveTo(-28, -26, -52, 6);
  c.quadraticCurveTo(-30, 2, -8, 8);
  c.fill();
  c.beginPath();
  c.moveTo(0, 4);
  c.quadraticCurveTo(28, -26, 52, 6);
  c.quadraticCurveTo(30, 2, 8, 8);
  c.fill();
  c.beginPath();
  c.ellipse(0, 6, 9, 6, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function pumpkin(c: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.fillStyle = '#e36a12';
  c.beginPath();
  c.ellipse(0, 8, 34, 28, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#c4550c';
  c.fillRect(-3, -16, 6, 28);
  c.fillRect(-16, -8, 6, 28);
  c.fillRect(10, -8, 6, 28);
  c.fillStyle = '#3d8a32';
  c.beginPath();
  c.ellipse(2, -24, 8, 5, 0.4, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function tree(c: CanvasRenderingContext2D, x: number, y: number) {
  c.fillStyle = '#8d5a2b';
  c.fillRect(x - 8, y + 70, 16, 28);
  c.fillStyle = '#1e7a48';
  for (const [dy, half] of [[70, 58], [28, 44], [-10, 30]] as const) {
    c.beginPath();
    c.moveTo(x, y + dy - 52);
    c.lineTo(x + half, y + dy);
    c.lineTo(x - half, y + dy);
    c.fill();
  }
  c.fillStyle = '#ffd447';
  c.beginPath();
  c.arc(x, y - 68, 7, 0, Math.PI * 2);
  c.fill();
}

function lights(c: CanvasRenderingContext2D) {
  c.strokeStyle = '#16402a';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(20, 64);
  c.quadraticCurveTo(540, 120, 1060, 64);
  c.stroke();
  const bulbs = ['#e8323f', '#3dff8a', '#ffd447', '#5aa8ff', '#fff'];
  for (let i = 0; i < 14; i++) {
    const t = (i + 0.5) / 14;
    const x = 20 + t * 1040;
    const y = 64 + Math.sin(t * Math.PI) * 56;
    c.fillStyle = bulbs[i % bulbs.length];
    c.beginPath();
    c.ellipse(x, y + 10, 8, 12, 0, 0, Math.PI * 2);
    c.fill();
  }
}

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const radius = i % 2 ? r * 0.4 : r;
    const a = -Math.PI / 2 + i * Math.PI / 4;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
}

function paintScene(c: CanvasRenderingContext2D, theme: ThemeName) {
  const palette = themes[theme];
  c.fillStyle = palette.background;
  c.fillRect(0, 0, W, H);
  if (theme === 'birthday') {
    const left = c.createRadialGradient(160, 280, 20, 160, 280, 420);
    left.addColorStop(0, '#ff5fb055');
    left.addColorStop(1, 'transparent');
    c.fillStyle = left;
    c.fillRect(0, 0, W, H);
    const right = c.createRadialGradient(920, 760, 20, 920, 760, 380);
    right.addColorStop(0, '#4ae3ff44');
    right.addColorStop(1, 'transparent');
    c.fillStyle = right;
    c.fillRect(0, 0, W, H);
    bunting(c);
    confetti(c);
    balloon(c, 100, 420, '#ff5fb0', -0.15);
    balloon(c, 168, 560, '#ffd84a', 0.1);
    balloon(c, 990, 430, '#4ae3ff', 0.16);
    balloon(c, 920, 570, '#a77bff', -0.08);
    cake(c, 540, 1210);
    return;
  }
  if (theme === 'halloween') {
    const moon = c.createRadialGradient(860, 180, 10, 860, 180, 160);
    moon.addColorStop(0, '#ffe7a8');
    moon.addColorStop(1, 'transparent');
    c.fillStyle = moon;
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffe7a8';
    c.beginPath();
    c.arc(860, 180, 54, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = palette.background;
    c.beginPath();
    c.arc(884, 168, 42, 0, Math.PI * 2);
    c.fill();
    bat(c, 180, 210, 1);
    bat(c, 250, 150, 0.7);
    bat(c, 720, 360, 0.85);
    pumpkin(c, 110, 1260, 1);
    pumpkin(c, 970, 1270, 0.85);
    return;
  }
  if (theme === 'christmas') {
    lights(c);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = '#ffffffcc';
      c.beginPath();
      c.arc((i * 97) % W, 140 + (i * 53) % 1000, i % 4 === 0 ? 3.5 : 2, 0, Math.PI * 2);
      c.fill();
    }
    tree(c, 130, 1220);
    c.fillStyle = '#e8323f';
    c.beginPath();
    c.arc(180, 1120, 10, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffd447';
    c.beginPath();
    c.arc(120, 1160, 8, 0, Math.PI * 2);
    c.fill();
    return;
  }
  const glow = c.createRadialGradient(540, 460, 40, 540, 520, 560);
  glow.addColorStop(0, '#ad7cff55');
  glow.addColorStop(1, 'transparent');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, H);
  star(c, 140, 180, 16, '#ffd27a');
  star(c, 940, 240, 12, '#fff0c2');
  star(c, 120, 980, 10, '#ad7cff');
  star(c, 960, 1040, 14, '#ffd27a');
}

export async function renderWinnerCard(name: string, themeName: ThemeName, logoUrl: string) {
  const theme = themes[themeName];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  paintScene(c, themeName);
  const logo = await loadImage(logoUrl);
  c.save();
  c.beginPath();
  c.arc(540, 300, 112, 0, Math.PI * 2);
  c.clip();
  c.drawImage(logo, 428, 188, 224, 224);
  c.restore();
  c.strokeStyle = theme.metal;
  c.lineWidth = 10;
  c.beginPath();
  c.arc(540, 300, 112, 0, Math.PI * 2);
  c.stroke();
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#fff8ef';
  c.font = '900 88px system-ui, sans-serif';
  c.fillText('CHIHUI', 540, 500);
  c.fillStyle = themeName === 'birthday' ? '#ffd84a' : theme.accent;
  c.font = '800 26px system-ui, sans-serif';
  c.fillText('SORTEO', 540, 546);
  c.fillStyle = theme.light;
  c.font = '800 40px system-ui, sans-serif';
  c.fillText('¡Tenemos ganador!', 540, 640);
  let size = 84;
  c.font = `900 ${size}px system-ui, sans-serif`;
  let lines = wrap(c, name, 820);
  while (lines.some(line => c.measureText(line).width > 820) && size > 42) {
    size -= 6;
    c.font = `900 ${size}px system-ui, sans-serif`;
    lines = wrap(c, name, 820);
  }
  lines = lines.map(line => {
    if (c.measureText(line).width <= 820) return line;
    let cut = line;
    while (cut.length > 1 && c.measureText(`${cut}…`).width > 820) cut = cut.slice(0, -1);
    return `${cut}…`;
  });
  const lineHeight = size * 1.2;
  const padY = 42;
  const boxW = 880;
  const boxH = lines.length * lineHeight + padY * 2;
  const boxX = (W - boxW) / 2;
  const zoneTop = 700;
  const zoneBottom = 1100;
  const boxY = Math.max(zoneTop, zoneTop + (zoneBottom - zoneTop - boxH) / 2);
  c.fillStyle = theme.stage;
  roundRect(c, boxX, boxY, boxW, boxH, 40);
  c.fill();
  c.lineWidth = 6;
  c.strokeStyle = themeName === 'christmas' ? '#e8323f' : themeName === 'classic' ? '#ffd27a' : theme.accent;
  roundRect(c, boxX, boxY, boxW, boxH, 40);
  c.stroke();
  c.fillStyle = '#fff8ef';
  c.textBaseline = 'middle';
  const firstCenter = boxY + padY + lineHeight / 2;
  lines.forEach((line, index) => c.fillText(line, W / 2, firstCenter + index * lineHeight));
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('No se pudo crear la imagen')), 'image/png'));
  return blob;
}

function download(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'chihui-ganador.png';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareWinner(name: string, theme: ThemeName, logoUrl: string) {
  const blob = await renderWinnerCard(name, theme, logoUrl);
  const file = new File([blob], 'chihui-ganador.png', {type: 'image/png'});
  const data = {files: [file], title: 'CHIHUI Sorteo', text: `${name} ganó en CHIHUI`};
  if (typeof navigator.share === 'function' && navigator.canShare?.(data)) {
    try {
      await navigator.share(data);
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  download(blob);
}
