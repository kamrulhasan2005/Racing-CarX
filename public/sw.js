const CACHE_NAME = 'racing-carx-v28-offlinefix';
const STATIC_PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/logo-banner.jpg',
];

function extractAssetUrls(htmlText) {
  const urls = new Set();
  const regex = /(?:src|href)=["'](\/assets\/[^"'?#]+)["']/gi;
  let match = regex.exec(htmlText);
  while (match !== null) {
    urls.add(match[1]);
    match = regex.exec(htmlText);
  }
  return Array.from(urls);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME);

        // Fetch index.html first so we discover & precache ALL hashed JS/CSS bundles!
        const htmlRes = await fetch('/index.html', { cache: 'no-cache' });
        let discoveredAssets = [];
        if (htmlRes && htmlRes.ok) {
          const htmlText = await htmlRes.clone().text();
          discoveredAssets = extractAssetUrls(htmlText);
          await cache.put('/index.html', htmlRes.clone());
          await cache.put('/', htmlRes);
        }

        const allUrls = Array.from(new Set([...STATIC_PRECACHE_URLS, ...discoveredAssets]));
        await Promise.all(
          allUrls.map((url) => {
            if (url === '/' || url === '/index.html') return null;
            return fetch(url, { cache: 'no-cache' })
              .then((res) => (res && res.ok ? cache.put(url, res) : null))
              .catch(() => null);
          })
        );
      } catch {
        // Ignore install errors if offline during update check
      }
    })()
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const oldKeys = keys.filter((k) => k !== CACHE_NAME);
      await Promise.all(oldKeys.map((k) => caches.delete(k)));
      await self.clients.claim();

      if (oldKeys.length > 0) {
        const windowClients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        for (const client of windowClients) {
          try {
            client.postMessage({ type: 'SW_UPDATED', version: CACHE_NAME });
            if ('navigate' in client) {
              await client.navigate(client.url);
            }
          } catch {
            // Ignore navigation refusal on restricted platforms
          }
        }
      }
    })()
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache sw.js or version.json; return clean offline response when disconnected
  if (url.pathname === '/sw.js' || url.pathname === '/version.json') {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' }).catch(
        () =>
          new Response(JSON.stringify({ offline: true }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          })
      )
    );
    return;
  }

  const isHtmlOrManifest =
    event.request.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname === '/index.html' ||
    url.pathname === '/manifest.webmanifest';

  // Network-first for HTML & manifest with full offline cache fallback (ignoreSearch)
  if (isHtmlOrManifest) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, clone.clone());
              if (event.request.mode === 'navigate' || url.pathname === '/') {
                cache.put('/index.html', clone);
              }
            });
          }
          return response;
        })
        .catch(async () => {
          const cached =
            (await caches.match(event.request, { ignoreSearch: true })) ||
            (await caches.match('/index.html')) ||
            (await caches.match('/'));
          return cached || new Response('Offline — please reconnect once to cache game assets.', { status: 503 });
        })
    );
    return;
  }

  // Cache-first for hashed JS/CSS bundles & static media (never return index.html for JS/CSS!)
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => new Response('', { status: 503, statusText: 'Offline' }));
    })
  );
});
