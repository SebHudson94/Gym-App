const CACHE_NAME = 'gym-engine-v4';
const APP_ROOT = self.registration.scope;
const APP_SHELL = [
  new URL('./index.html', APP_ROOT).toString(),
  new URL('./manifest.json', APP_ROOT).toString(),
  new URL('./icon.svg', APP_ROOT).toString(),
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const indexUrl = APP_SHELL[0];
    const indexResponse = await fetch(indexUrl, { cache: 'no-store' });
    if (!indexResponse.ok) throw new Error('Unable to cache application shell');
    await cache.put(indexUrl, indexResponse.clone());

    // Vite injects fingerprinted JS/CSS asset URLs into the built index.html.
    // Pre-cache those too, so a fresh install can start offline after first load.
    const html = await indexResponse.text();
    const references = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)]
      .map((match) => new URL(match[1], indexUrl))
      .filter((url) => url.origin === new URL(APP_ROOT).origin && url.href.startsWith(APP_ROOT))
      .map((url) => url.toString());

    await Promise.allSettled([
      ...APP_SHELL.slice(1).map((url) => cache.add(url)),
      ...references.map(async (url) => {
        const response = await fetch(url);
        if (response.ok && response.type === 'basic') await cache.put(url, response);
      }),
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('gym-engine-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const root = new URL(APP_ROOT);
  // Gemini, exercise videos and all other third-party requests remain online-only.
  if (url.origin !== root.origin || !url.href.startsWith(APP_ROOT)) return;

  if (request.mode === 'navigate' || url.pathname.endsWith('.html')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          await cache.put(new URL('./index.html', APP_ROOT), response.clone());
        }
        return response;
      } catch {
        return (await cache.match(new URL('./index.html', APP_ROOT))) ||
          new Response('The app is unavailable offline. Reconnect once to load it.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
      }
    })());
    return;
  }

  // Serve fingerprinted same-origin assets from cache; cache any new ones on first fetch.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok && response.type === 'basic') {
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      return new Response('', { status: 504, statusText: 'Offline asset unavailable' });
    }
  })());
});
