/* يخلي النظام يفتح بدون إنترنت. الشبكة أولاً حتى يوصل آخر تحديث، والنسخة المحفوظة إذا ماكو نت */
const C = 'sumer-9eb7528e0b';
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'manifest.webmanifest', 'icon-192.png'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('sumer-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request.mode === 'navigate' ? './' : e.request, k)); } return r; });
  const cached = () => caches.match(e.request.mode === 'navigate' ? './' : e.request);
  e.respondWith(Promise.race([net, new Promise((_, no) => setTimeout(no, 5000))]).catch(() => cached().then(r => r || net)));
});
