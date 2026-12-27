const prefix = `animals-vs-humans:${self.registration.scope}:`;
const version = `${prefix}1`;
const assets = ['./', './index.html', './style.css', './game.mjs', './rules.mjs',
  './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    await cache.addAll(assets.map(path => new Request(path, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== version).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const root = new URL('./', self.registration.scope).href;
  const isGamePage = request.mode === 'navigate' && [root, `${root}index.html`].includes(request.url.split('?')[0]);
  event.respondWith((async () => {
    const cache = await caches.open(version);
    return (await cache.match(isGamePage ? root : request)) ?? fetch(request);
  })());
});