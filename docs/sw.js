// zanyWord service worker: keeps a copy of the game so solo and two-player work without signal.
// Internet first, saved copy second, so pushing to GitHub updates everyone. No version number to change.
// Cache names start with "zanyword-" and only those are ever deleted: the bus map shares this web address.
const CACHE = 'zanyword-files-1', VOICE = 'zanyword-voice-1';   // recordings are kept once they've been played
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'core.js', 'filter.js', 'config.js', 'store.js', 'sound.js', 'art.js', 'cast.js', 'demo.js', 'ui.js', 'race.js', 'speak.js', 'class.js', 'classdata.js', 'qr.js',
  'words.json', 'privacy.html', 'manifest.webmanifest', 'fonts/grandstander.woff2', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('zanyword-') && k !== CACHE && k !== VOICE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' && !url.pathname.endsWith('.html') ? './' : e.request;
  e.respondWith((async () => {
    const clip = url.pathname.endsWith('.mp3'), cache = await caches.open(clip ? VOICE : CACHE);
    const saved = await cache.match(key, { ignoreSearch: true });
    const net = fetch(e.request, { cache: 'no-cache' }).then(res => { if (res.ok) cache.put(key, res.clone()); return res; });
    if (!saved) return net;
    net.catch(() => {}); if (clip) return saved;                       // play it now, and pick up any new version for next time
    const slow = new Promise(r => setTimeout(r, 3000, saved));      // weak signal: don't keep the player waiting
    return Promise.race([net.catch(() => saved), slow]);
  })());
});
