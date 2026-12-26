// App ki files computer par rakhta hai, taake install ki hui app foran khule.
// Users ka data (Supabase) yahan kabhi cache nahi hota.
const CACHE = 'bijli-buddy-__VERSION__';
const BASE = '__BASE__';
const FILES = __FILES__;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((all) => (all[0] ? all[0].focus() : self.clients.openWindow(`${BASE}load-shedding`))));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match(`${BASE}index.html`, { ignoreVary: true })));
  else if (FILES.includes(url.pathname)) e.respondWith(caches.match(url.pathname, { ignoreVary: true }).then((hit) => hit || fetch(e.request)));
});
