import { useSyncExternalStore } from 'react';

// Browser jab install ki ijazat de to usay sambhal lo, taake apna button dikha sakein.
let prompt = null;
const listeners = new Set();
const set = (value) => { prompt = value; listeners.forEach((fn) => fn()); };
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); set(e); });
window.addEventListener('appinstalled', () => set(null));

export function useInstall() {
  const ready = useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => prompt);
  return ready && (async () => { await ready.prompt(); set(null); });
}
export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches;
