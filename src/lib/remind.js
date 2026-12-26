import { useEffect, useState } from 'react';
import { fmtTime, span, upcoming } from './outage.js';

// Har aadhe minute par waqt, taake "kitna baqi hai" chalta rahe.
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
  return now;
}
export const canNotify = () => ('Notification' in window ? Notification.permission : 'unsupported');

const KEY = 'bijli-reminded';
const seen = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const mark = (v) => { try { localStorage.setItem(KEY, v); } catch { /* private window */ } };

async function notify(title, body) {
  if (canNotify() !== 'granted') return;
  const reg = await navigator.serviceWorker?.getRegistration();
  const options = { body, icon: `${import.meta.env.BASE_URL}icon-192.png`, tag: 'load-shedding' };
  if (reg) reg.showNotification(title, options);
  else new Notification(title, options);
}
// App khuli ho (peeche bhi) to waqt se pehle yaad dilata hai. Har bandish ke liye ek dafa.
export function useReminder(outages, minutes, show) {
  const now = useNow();
  useEffect(() => {
    if (!minutes) return;
    const next = upcoming(outages, now, 1).find((x) => x.start > now);
    if (!next || next.start - now > minutes * 60000 || seen() === String(+next.start)) return;
    mark(String(+next.start));
    const text = `${fmtTime(next.start)} se ${fmtTime(next.end)} tak. ${span(next.start - now)} baqi.`;
    show(`Load-shedding: ${text}`);
    notify('Load-shedding hone wali hai', text).catch(() => {});
  }, [now, outages, minutes, show]);
}
