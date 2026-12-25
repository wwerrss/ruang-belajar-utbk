const SHELL_CACHE = 'ruang-belajar-mvp-v15';
const PACK_CACHE = 'ruang-belajar-packs-v2';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './static/img/icon.svg',
  './static/fonts/instrument-serif-400-normal.woff2',
  './static/fonts/instrument-serif-400-italic.woff2',
  './static/fonts/newsreader-normal.woff2',
  './static/fonts/newsreader-400-italic.woff2',
  './static/css/tokens.css',
  './static/css/styles.css',
  './static/js/app/main.js',
  './static/js/app/views.js',
  './static/js/components/math-render.js',
  './static/js/components/scratchpad.js',
  './static/js/components/question-ui.js',
  './static/js/components/interactive-labs.js',
  './static/js/components/ptn-planner.js',
  './static/js/learning/engine.js',
  './static/js/learning/tryout-engine.js',
  './static/js/storage/db.js',
  './static/js/storage/cloud-sync.js',
  './static/js/offline/register-sw.js',
  './static/js/offline/pack-manager.js',
  './static/data/catalog-bundle.json',
  './static/data/question-index.json',
  './static/data/packs/manifest.json',
  './static/data/drills/manifest.json',
  './static/data/tryout-catalog.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL_CACHE, PACK_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => !keep.has(key)).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

async function networkFirst(request, fallbackUrl = null) {
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === 'basic') {
      const cache = await caches.open(SHELL_CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = (await caches.match(request)) || (fallbackUrl ? await caches.match(fallbackUrl) : null);
    if (cached) return cached;
    return new Response('Konten belum tersedia saat offline.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request);
  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok && response.type === 'basic') {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(networkPromise);
    return cached;
  }
  const fresh = await networkPromise;
  if (fresh) return fresh;
  return new Response('Konten belum tersedia saat offline.', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Jangan pernah cache endpoint API atau data akun privat
  if (url.pathname.startsWith('/api/')) return;

  // Paket offline & shard bank drill di-cache di PACK_CACHE saat diminta pengguna
  if (url.pathname.includes('/static/data/packs/pack-') || url.pathname.includes('/static/data/drills/drill-')) {
    event.respondWith(
      caches.open(PACK_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request)
            .then((response) => {
              if (response && response.ok && response.type === 'basic' && url.pathname.includes('/static/data/drills/drill-')) {
                cache.put(request, response.clone());
              }
              return response;
            })
            .catch(() =>
              new Response(JSON.stringify({ error: 'Paket belum diunduh untuk mode offline.' }), {
                status: 503,
                headers: { 'Content-Type': 'application/json; charset=utf-8' }
              })
            );
        })
      )
    );
    return;
  }

  // Navigasi HTML memakai network-first agar rilis baru selalu segera dimuat
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, './index.html'));
    return;
  }

  // Gambar soal, font, dan ikon bersifat statis -> cache-first
  if (url.pathname.includes('/static/assets/') || url.pathname.includes('/static/img/') || url.pathname.includes('/static/fonts/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              const copy = response.clone();
              caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => new Response('', { status: 503 }));
      })
    );
    return;
  }

  // JS, CSS, dan bundel JSON -> stale-while-revalidate (cepat offline, selalu segar saat online)
  event.respondWith(staleWhileRevalidate(request, event));
});
