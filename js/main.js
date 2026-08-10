// 漢検4級アプリ — 起動と画面ルーティング
import { createRouter } from './router.js';
import { renderHome } from './views/home.js';
import { renderStep } from './views/step.js';
import { renderDrill } from './views/drill.js';
import { renderMock } from './views/mock.js';
import { renderStats } from './views/stats.js';
import { renderSettings } from './views/settings.js';
import { renderReview } from './views/review.js';
import { renderDiagnostic } from './views/diagnostic.js';
import { initializeGamification } from './gamify-runtime.js';
import { startNotificationWatcher } from './notifications.js';
import { initializeConfiguration } from './config-runtime.js';
import { initSync } from './sync.js';

const outlet = document.querySelector('#app-main');

function renderPreparing({ outlet: target, routeName }) {
  const labels = {
    step: 'ステップ学習',
    drill: '分野別ドリル',
    review: '弱点復習',
    mock: '模擬検定',
    stats: '学習記録',
    settings: '設定'
  };
  target.innerHTML = `
    <section class="empty-state">
      <div>
        <p class="page-eyebrow">準備中</p>
        <h1>${labels[routeName] || 'この画面'}をつくっています</h1>
        <p>次のフェーズで使えるようになります。</p>
        <a class="primary-button" href="#/home">ホームへ戻る</a>
      </div>
    </section>`;
}

const router = createRouter({
  outlet,
  routes: {
    home: renderHome,
    diagnostic: renderDiagnostic,
    step: renderStep,
    drill: renderDrill,
    review: renderReview,
    mock: renderMock,
    stats: renderStats,
    settings: renderSettings
  },
  fallback: renderHome
});

async function startApp() {
  try {
    await initializeConfiguration();
    await initializeGamification();
  } catch (_error) {
    // 継続機能の初期化に失敗しても、学習画面は開く。
  }
  router.start();
  startNotificationWatcher();
  initSync().catch(() => undefined);
}

startApp();

if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
