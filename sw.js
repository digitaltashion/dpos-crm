// =========================================================
// D POS Sales CRM — Service Worker
// =========================================================

importScripts('https://storage.googleapis.com/workbox-cdn/releases/7.1.0/workbox-sw.js');

const APP_VERSION = 'dpos-crm-v1';

if (workbox) {
  workbox.core.setCacheNameDetails({ prefix: APP_VERSION });

  const APP_SHELL = [
    './',
    './index.html',
    './manifest.json',
    './css/main.css',
    './css/components.css',
    './css/animations.css',
    './css/print.css',
    './js/app.js',
    './js/db/db.js',
    './js/utils/helpers.js',
    './js/utils/format.js',
    './js/utils/auth.js',
    './js/components/toast.js',
    './js/modules/router.js',
    './js/modules/dashboard.js',
    './js/modules/leads.js',
    './js/modules/activities.js',
    './js/modules/followups.js',
    './js/modules/pipeline.js',
    './js/modules/targets.js',
    './js/modules/reports.js',
    './js/modules/export.js',
    './js/modules/settings.js',
    './js/modules/profile.js',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png',
    './icons/favicon-32.png'
  ];

  workbox.precaching.precacheAndRoute(APP_SHELL.map(url => ({ url, revision: APP_VERSION })));

  workbox.routing.registerRoute(
    ({ url }) => (
      url.origin === 'https://cdnjs.cloudflare.com' ||
      url.origin === 'https://unpkg.com' ||
      url.origin === 'https://fonts.googleapis.com' ||
      url.origin === 'https://fonts.gstatic.com'
    ),
    new workbox.strategies.CacheFirst({
      cacheName: APP_VERSION + '-vendor',
      plugins: [new workbox.expiration.ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 180 })]
    })
  );

  workbox.routing.registerRoute(
    ({ request, url }) => url.origin === self.location.origin && (request.destination === 'script' || request.destination === 'style' || request.destination === 'image'),
    new workbox.strategies.StaleWhileRevalidate({ cacheName: APP_VERSION + '-static' })
  );

  workbox.routing.registerRoute(
    ({ request }) => request.mode === 'navigate',
    new workbox.strategies.NetworkFirst({
      cacheName: APP_VERSION + '-pages',
      networkTimeoutSeconds: 3,
      plugins: [new workbox.expiration.ExpirationPlugin({ maxEntries: 5 })]
    })
  );

  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches.keys().then(keys => Promise.all(
        keys.filter(k => !k.startsWith(APP_VERSION)).map(k => caches.delete(k))
      ))
    );
    self.clients.claim();
  });
} else {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('fetch', (e) => {
    e.respondWith(caches.match(e.request).then(cached => cached || fetch(e.request).catch(() => cached)));
  });
}
