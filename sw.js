// 漢検4級アプリ — オフライン利用のためのService Worker
const CACHE_NAME = 'kanken4-shell-v7';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './ATTRIBUTION.md',
  './css/style.css',
  './css/learn.css',
  './css/drill.css',
  './css/mock-review.css',
  './css/stats-settings.css',
  './css/gamify.css',
  './css/diagnostic.css',
  './js/charts.js',
  './js/config-runtime.js',
  './js/gamify.js',
  './js/gamify-runtime.js',
  './js/main.js',
  './js/mock-selection.js',
  './js/data.js',
  './js/handwrite.js',
  './js/kanapad.js',
  './js/item-resolver.js',
  './js/notifications.js',
  './js/retry24.js',
  './js/router.js',
  './js/scoring.js',
  './js/srs.js',
  './js/store.js',
  './js/step-plan.js',
  './js/sync.js',
  './js/views/home.js',
  './js/views/diagnostic.js',
  './js/views/step.js',
  './js/views/drill.js',
  './js/views/mock.js',
  './js/views/review.js',
  './js/views/stats.js',
  './js/views/settings.js',
  './data/kanji4.json',
  './data/steps.json',
  './data/exam_config.json',
  './data/exceptions.json',
  './data/config.json',
  './data/titles.json',
  './data/questions/q_yomi.json',
  './data/questions/q_yomi_base.json',
  './data/questions/q_doon.json',
  './data/questions/q_shikibetsu.json',
  './data/questions/q_kousei.json',
  './data/questions/q_bushu.json',
  './data/questions/q_taigi.json',
  './data/questions/q_okurigana.json',
  './data/questions/q_yoji.json',
  './data/questions/q_goji.json',
  './data/questions/q_kakitori.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
      if (!response || response.status !== 200 || response.type === 'opaque') return response;
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      return response;
    }).catch(() => caches.match('./index.html')))
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const route = event.notification.data?.route || '#/review';
  const targetUrl = new URL(`./${route}`, self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const existing = clients[0];
      if (existing) return existing.navigate(targetUrl).then(() => existing.focus());
      return self.clients.openWindow(targetUrl);
    })
  );
});
