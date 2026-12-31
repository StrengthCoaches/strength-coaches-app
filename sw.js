// Guarda la app en el celular para que abra sin señal. Los datos de Supabase no pasan por acá.
const CACHE = 'sc-app-v1';
const CORE = ['/', '/manifest.webmanifest', '/Logo.jpg', '/LeoyCeli.jpg', '/icon-192.png'];
const CDN = ['https://cdn.tailwindcss.com/3.4.17', 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js'];
const CDN_HOSTS = [...CDN.map((u) => new URL(u).host), 'fonts.googleapis.com', 'fonts.gstatic.com']; // y la letra

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.allSettled([
      ...CORE.map((url) => cache.add(new Request(url, { cache: 'reload' }))),
      ...CDN.map(async (url) => cache.put(url, await fetch(url, { mode: 'no-cors' }))),
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const own = url.origin === self.location.origin;
  const cdn = CDN_HOSTS.includes(url.host);
  if ((!own && !cdn) || (own && /^\/(auth|rest|functions)\//.test(url.pathname))) return;
  const key = own && request.mode === 'navigate' ? '/' : request;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(key, { ignoreVary: true });
    const fresh = fetch(request).then(async (response) => {
      if (response.ok || (cdn && response.type === 'opaque')) await cache.put(key, response.clone());
      return response;
    });
    event.waitUntil(fresh.catch(() => {}));
    if (!saved) return fresh;
    if (cdn) return saved; // librerías: la copia guardada, y se renueva por detrás
    // La app: primero la versión nueva; si no hay señal (o tarda mucho), la guardada.
    const slow = new Promise((resolve) => setTimeout(() => resolve(saved), 4000));
    return Promise.race([fresh.then((r) => (r.ok ? r : saved)), slow]).catch(() => saved);
  })());
});
