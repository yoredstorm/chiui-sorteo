import {useSyncExternalStore} from 'react';

const KEY = 'chiui-sound';
const listeners = new Set<() => void>();
let current = false;
try { current = globalThis.localStorage?.getItem(KEY) === '1'; } catch { current = false; }

export function getSoundPreference(): boolean {
  return current;
}

export function setSoundPreference(enabled: boolean) {
  if (current === enabled) return;
  current = enabled;
  try { globalThis.localStorage?.setItem(KEY, enabled ? '1' : '0'); } catch { /* storage may be unavailable */ }
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useSoundPreference(): boolean {
  return useSyncExternalStore(subscribe, getSoundPreference, () => false);
}
