// שומר את קבצי המערכת בטלפון, כדי שהיא תיפתח מהר גם עם קליטה חלשה.
// הנתונים עצמם תמיד מגיעים מהענן.
const CACHE = 'hakesafim-v74';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'blueprint.js', 'config.js', 'custom.js', 'ask.js', 'green.js', 'tools.js', 'tools.css', 'green.css', 'noir.css', 'glass.css', 'icon.svg', 'icon-192.png', 'icon-180.png', 'manifest.webmanifest'];

self.addEventListener('install', e => {
  // כל קובץ בנפרד: אם קובץ אחד חסר, השאר עדיין נשמרים והגרסה החדשה נכנסת
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(f => c.add(f).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // קודם הרשת, ואם אין קליטה, מהזיכרון
  // cache: 'no-cache' = תמיד בודקים מול האתר אם יש גרסה חדשה, גם בתוך האפליקציה בטלפון
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(res => {
    const copy = res.clone();
    if (res.ok) caches.open(CACHE).then(c => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request)));
});
