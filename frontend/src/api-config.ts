import {resolveApiUrl, resolveSocketUrl} from './api-config-core.mjs';

const BASE = (import.meta.env.VITE_API_URL ?? '').trim();

export function apiUrl(path: string): string {
  return resolveApiUrl(BASE, path);
}

export function liveSocketUrl(mode: string, visitor: string): string {
  return resolveSocketUrl(BASE, mode, visitor, location.protocol, location.host);
}
