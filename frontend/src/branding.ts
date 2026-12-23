import type {Branding, Sponsor} from './types';

export const EMPTY_BRANDING: Branding = {title:'', subtitle:'', accent:'', logo:null, sponsors:[]};
export const MAX_BRAND_IMAGE_BYTES = 5 * 1024 * 1024;
// The browser optimises large uploads before saving so the live event keeps a
// lightweight branding payload for WebSocket, screens and share cards.
const OPTIMIZED_IMAGE_CHARS = 320_000;
const MAX_IMAGE_EDGE = 1024;
const IMAGE_URI = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function cleanText(value: unknown, max: number){
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}
function cleanImage(value: unknown){
  return typeof value === 'string' && IMAGE_URI.test(value) ? value : null;
}

// Defensive normalisation for WebSocket payloads and installations saved by
// older versions that did not have branding at all.
export function normalizeBranding(raw: unknown): Branding {
  if (!raw || typeof raw !== 'object') return {...EMPTY_BRANDING, sponsors:[]};
  const source = raw as Record<string, unknown>;
  const rawSponsors = Array.isArray(source.sponsors) ? source.sponsors : [];
  const sponsors: Sponsor[] = [];
  for (const item of rawSponsors.slice(0, 3)) {
    if (!item || typeof item !== 'object') continue;
    const sponsor = item as Record<string, unknown>;
    const name = cleanText(sponsor.name, 40);
    const logo = cleanImage(sponsor.logo);
    if (name || logo) sponsors.push({name, logo});
  }
  const rawAccent = typeof source.accent === 'string' ? source.accent.trim() : '';
  return {
    title: cleanText(source.title, 60),
    subtitle: cleanText(source.subtitle, 90),
    accent: HEX_COLOR.test(rawAccent) ? rawAccent.toLowerCase() : '',
    logo: cleanImage(source.logo),
    sponsors
  };
}

export function brandingKey(value: Branding){
  const clean = normalizeBranding(value);
  return JSON.stringify(clean);
}

export function hasCustomBranding(branding: Branding){
  return !!(branding.title || branding.subtitle || branding.accent || branding.logo || branding.sponsors.length);
}

export function sponsorNames(branding: Branding){
  return branding.sponsors.map(sponsor => sponsor.name).filter(Boolean);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.readAsDataURL(file);
  });
}

function loadFileImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo procesar la imagen.')); };
    image.src = url;
  });
}

function canvasSupportsWebp(){
  try{
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    return canvas.toDataURL('image/webp').startsWith('data:image/webp');
  }catch{return false;}
}

function optimizeImage(image: HTMLImageElement, fileType: string, maxEdge = MAX_IMAGE_EDGE): string | null {
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  if (!sourceWidth || !sourceHeight) return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const webp = canvasSupportsWebp();
  const edges = [maxEdge, 768, 512, 384, 256, 192, 128].filter((edge, index, all) => edge <= maxEdge && all.indexOf(edge) === index);
  for (const edge of edges) {
    const scale = Math.min(1, edge / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    if (!webp && fileType !== 'image/png') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, width, height);
    if (webp) {
      for (const quality of [0.9, 0.82, 0.74, 0.66, 0.58, 0.5]) {
        const result = canvas.toDataURL('image/webp', quality);
        if (result.length <= OPTIMIZED_IMAGE_CHARS && IMAGE_URI.test(result)) return result;
      }
    } else {
      const result = canvas.toDataURL(fileType === 'image/png' ? 'image/png' : 'image/jpeg', 0.85);
      if (result.length <= OPTIMIZED_IMAGE_CHARS && IMAGE_URI.test(result)) return result;
    }
  }
  return null;
}

export async function readBrandImage(file: File): Promise<string> {
  const supported = ['image/png', 'image/jpeg', 'image/webp'];
  const extensionOk = /\.(png|jpe?g|webp)$/i.test(file.name);
  if (!supported.includes(file.type) && !(file.type === '' && extensionOk)) {
    throw new Error('Formato no compatible. Usa PNG, JPEG o WebP.');
  }
  if (file.size > MAX_BRAND_IMAGE_BYTES) {
    throw new Error('La imagen supera 5 MB. Reduce su tamaño antes de subirla.');
  }
  const raw = await readFileAsDataUrl(file);
  if (!IMAGE_URI.test(raw)) {
    throw new Error('La imagen debe ser PNG, JPEG o WebP válida.');
  }
  if (raw.length <= OPTIMIZED_IMAGE_CHARS) return raw;
  let image: HTMLImageElement;
  try {
    image = await loadFileImage(file);
  } catch {
    throw new Error('No se pudo procesar la imagen. Prueba con otro archivo.');
  }
  let optimized: string | null = null;
  try {
    optimized = optimizeImage(image, file.type || 'image/png');
  } catch {
    optimized = null;
  }
  if (!optimized) throw new Error('No se pudo optimizar la imagen. Prueba con una imagen más ligera.');
  return optimized;
}
