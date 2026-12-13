// 漢検4級アプリ — オフライン利用のためのService Worker
const CACHE_PREFIX = `kanken-manabicho-${new URL(self.registration.scope).pathname}-`;
const CACHE_NAME = `${CACHE_PREFIX}v42`;
const APP_SHELL = [
  './',
  './index.html',
  './level-check.html',
  './css/level-check.css',
  './js/level-check.js',
  './js/level-check-ui.js',
  './manifest.json',
  './ATTRIBUTION.md',
  './css/style.css',
  './css/learn.css',
  './css/strokes.css',
  './css/drill.css',
  './css/mock-review.css',
  './css/stats-settings.css',
  './css/gamify.css',
  './css/diagnostic.css',
  './css/grades.css',
  './css/catalog.css',
  './css/actions.css',
  './css/plan.css',
  './css/hero.css',
  './js/hero.js',
  './assets/hero/kanken-v2-desktop-poster.webp',
  './assets/hero/kanken-v2-mobile-poster.webp',
  './js/focus-training.js',
  './js/drill-training.js',
  './js/drill-review.js',
  './js/views/drill-review.js',
  './js/recovery-lab.js',
  './js/weakness-analysis.js',
  './js/reading-lab.js',
  './js/word-lab.js',
  './js/adaptive-practice.js',
  './js/views/adaptive-practice.js',
  './js/views/word-lab.js',
  './js/views/reading-lab.js',
  './js/views/weakness-analysis.js',
  './js/views/related-review.js',
  './js/supplement.js',
  './js/stroke-reference.js',
  './js/stroke-drawing.js',
  './js/views/strokes.js',
  './data/strokes/grade10-01.json',
  './data/strokes/grade10-02.json',
  './data/strokes/grade10-03.json',
  './data/strokes/grade10-04.json',
  './data/strokes/grade10-05.json',
  './data/strokes/README.md',
  './data/strokes/manifest.json',
  './js/supplement-context.js',
  './data/source/supplemental-context-drafts.json',
  './js/views/supplement.js',
  './data/source/supplemental-vocab-drafts.json',
  './js/exam-plan.js',
  './js/views/plan.js',
  './js/worksheet.js',
  './js/family-pack.js',
  './js/views/family-pack.js',
  './js/views/worksheet.js',
  './js/action-cards.js',
  './js/catalog.js',
  './js/atlas.js',
  './js/atlas-context.js',
  './js/views/atlas-context.js',
  './data/source/upper-context-drafts.json',
  './data/source/upper-usage-drafts.json',
  './js/handwrite-grid.js',
  './js/views/catalog.js',
  './js/views/quality.js',
  './js/charts.js',
  './js/config-runtime.js',
  './js/grade-runtime.js',
  './js/learning-nav.js',
  './js/gamify.js',
  './js/gamify-runtime.js',
  './js/main.js',
  './js/mock-selection.js',
  './js/mock-audit.js',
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
  './js/backup.js',
  './js/step-plan.js',
  './js/sync.js',
  './js/views/home.js',
  './js/views/grades.js',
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
  './data/grades.json',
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

async function schoolAssets() {
  const registry = await fetch('./data/grades.json').then((response) => response.json());
  const assets = [];
  for (const profile of registry.grades.filter((item) => item.grade !== 4)) {
    const root = profile.dataRoot;
    assets.push(`${root}/${profile.masterFile}`, `${root}/base.json`, `${root}/steps.json`, `${root}/config.json`, `${root}/titles.json`, `${root}/coverage.json`, `${root}/exam_config.json`);
    const config = await fetch(`${root}/exam_config.json`).then((response) => response.json());
    [...config.fields, ...(config.supplementalFields || [])].forEach((field) => assets.push(`${root}/questions/q_${field.id}.json`));
    if (profile.diagnostic.enabled) assets.push(`${root}/questions/q_yomi_base.json`);
  }
  const strokeManifest = await fetch('./data/strokes/manifest.json').then(response => { if (!response.ok) throw new Error('筆順台帳を取得できません'); return response.json(); });
  if (strokeManifest.version !== 1 || strokeManifest.sourceRevision !== 'bd13ffbcc9d85cb86ae98bbbf001d9069220b901' || !Array.isArray(strokeManifest.grades)) throw new Error('筆順台帳の版が不正');
  for (const grade of strokeManifest.grades) {
    if (!Array.isArray(grade.paths) || !grade.paths.every(p => /^data\/strokes\/grade(?:10|[5-9])-\d{2}\.json$/.test(p))) throw new Error('筆順パックのパスが不正');
    assets.push(...grade.paths.map(p => './' + p));
  }
  return [...new Set(assets)];
}

self.addEventListener('install', (event) => {
  event.waitUntil(schoolAssets().then((assets) => caches.open(CACHE_NAME).then((cache) => cache.addAll([...new Set([...APP_SHELL, ...assets])]))));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => (
        (key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        || /^kanken4-shell-v\d+$/.test(key)
      )).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// 同一ドメインに置かれる別アプリや開発用資料の要求は横取りしない。
function isAppRequest(request) {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url), scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return false;
  const relative = url.pathname.slice(scope.pathname.length);
  if (request.mode === 'navigate') return relative === '' || relative === 'index.html' || relative === 'level-check.html';
  if (APP_SHELL.includes('./' + relative)) return true;
  return /^data\/grades\/(?:10|[2-9]|2\.5)\/(?:kanji|base|steps|config|titles|coverage|exam_config)\.json$/.test(relative)
    || /^data\/grades\/(?:10|[2-9]|2\.5)\/questions\/q_[A-Za-z0-9_]+\.json$/.test(relative)
    || /^data\/strokes\/grade(?:10|[5-9])-\d{2}\.json$/.test(relative);
}
self.addEventListener('fetch', (event) => {
  if (!isAppRequest(event.request)) return;
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) => cache.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
      if (!response || response.status !== 200 || response.type === 'opaque') return response;
      const copy = response.clone();
      cache.put(event.request, copy);
      return response;
    }).catch(() => event.request.mode === 'navigate' ? cache.match(new URL(event.request.url).pathname.endsWith('/level-check.html')?'./level-check.html':'./index.html') : Response.error())))
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const suppliedRoute = event.notification.data?.route;
  const route = typeof suppliedRoute === 'string' && /^(?:\?grade=(?:10|[2-9]|2\.5))?#\/review$/.test(suppliedRoute) ? suppliedRoute : '#/review';
  const targetUrl = new URL(`./${route}`, self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const scope = new URL(self.registration.scope);
      // 上位級の別画面を通常級の通知で置き換えない。
      const existing = clients.find((client) => {
        try {
          const url = new URL(client.url);
          return url.origin === scope.origin && (url.pathname === scope.pathname || url.pathname === scope.pathname + 'index.html');
        } catch (_error) { return false; }
      });
      if (existing) return existing.navigate(targetUrl).then(
        (navigated) => navigated ? navigated.focus() : self.clients.openWindow(targetUrl),
        () => self.clients.openWindow(targetUrl)
      );
      return self.clients.openWindow(targetUrl);
    })
  );
});
