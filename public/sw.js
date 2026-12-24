// GTD App Service Worker
const CACHE_NAME = 'gtd-app-v3';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './favicon.png',
  './apple-touch-icon.png'
];

// Install Event - Precache App Shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('Pre-caching partial assets failed (safe to ignore in dev):', err);
      });
    }).then(() => self.skipWaiting())
  );
});

// Activate Event - Clean Up Old Caches (including any stale dev module caches)
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Never intercept or cache Vite dev server modules, source files, API routes, or versioned dep chunks
function shouldBypassCache(url) {
  const path = url.pathname;
  if (
    path.includes('/node_modules/') ||
    path.startsWith('/src/') ||
    path.includes('/src/') ||
    path.includes('/@vite/') ||
    path.includes('/@react-refresh') ||
    path.includes('/@fs/') ||
    path.includes('/@id/') ||
    path.startsWith('/api/') ||
    path.endsWith('.ts') ||
    path.endsWith('.tsx') ||
    path.endsWith('.jsx')
  ) {
    return true;
  }
  if (url.searchParams.has('v') || url.searchParams.has('t') || url.searchParams.has('import')) {
    return true;
  }
  return false;
}

// Fetch Event - Network First with Cache Fallback for navigation, Stale-While-Revalidate for static assets
self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Ignore non-GET or non-http requests
  if (request.method !== 'GET' || !request.url.startsWith('http')) {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Only handle same-origin requests so third-party APIs/analytics are never cached
  if (url.origin !== self.location.origin) {
    return;
  }

  // Bypass dev modules, source files, and API requests to prevent stale chunk/React mismatches
  if (shouldBypassCache(url)) {
    return;
  }

  // Handle navigation requests (HTML pages)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cachedResponse = await caches.match(request);
          if (cachedResponse) return cachedResponse;
          return (await caches.match('./index.html')) || (await caches.match('./'));
        })
    );
    return;
  }

  // Static assets: cache-first with background refresh
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});

// In-memory only OAuth token cache (never persisted to CacheStorage, IndexedDB, or localStorage)
let memoryAuthSession = null;

// Listen for skip waiting and in-memory auth session relay messages
self.addEventListener('message', (event) => {
  if (event.origin && event.origin !== self.location.origin) {
    return;
  }

  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'CACHE_AUTH_TOKEN') {
    if (data.accessToken && data.expiresAt && data.email) {
      memoryAuthSession = {
        email: String(data.email),
        accessToken: String(data.accessToken),
        expiresAt: Number(data.expiresAt) || 0,
      };
    }
    return;
  }

  if (data.type === 'CLEAR_AUTH_TOKEN') {
    memoryAuthSession = null;
    return;
  }

  if (data.type === 'GET_AUTH_TOKEN') {
    const replyPort = event.ports && event.ports[0];
    const matchesEmail =
      !data.email ||
      (memoryAuthSession && memoryAuthSession.email === data.email);
    const isValid =
      Boolean(memoryAuthSession) &&
      matchesEmail &&
      Date.now() < memoryAuthSession.expiresAt - 60000;

    const payload = isValid
      ? {
          type: 'AUTH_TOKEN_RESULT',
          email: memoryAuthSession.email,
          accessToken: memoryAuthSession.accessToken,
          expiresAt: memoryAuthSession.expiresAt,
        }
      : {
          type: 'AUTH_TOKEN_RESULT',
          email: null,
          accessToken: null,
          expiresAt: 0,
        };

    if (replyPort) {
      replyPort.postMessage(payload);
    } else if (event.source && typeof event.source.postMessage === 'function') {
      event.source.postMessage(payload);
    }
  }
});
