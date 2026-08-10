// 漢検4級アプリ — オフライン利用のためのService Worker
const CACHE_NAME = 'kanken4-shell-v3';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './css/learn.css',
  './css/drill.css',
  './css/mock-review.css',
  './css/stats-settings.css',
  './js/charts.js',
  './js/main.js',
  './js/data.js',
  './js/handwrite.js',
  './js/kanapad.js',
  './js/router.js',
  './js/scoring.js',
  './js/srs.js',
  './js/store.js',
  './js/views/home.js',
  './js/views/step.js',
  './js/views/drill.js',
  './js/views/mock.js',
  './js/views/stats.js',
  './js/views/settings.js',
  './data/kanji4.json',
  './data/steps.json',
  './data/exam_config.json',
  './data/exceptions.json',
  './data/questions/q_yomi.json',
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
