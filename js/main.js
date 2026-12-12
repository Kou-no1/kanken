// 漢検4級アプリ — 起動と画面ルーティング
import { renderCatalog } from './views/catalog.js';
import { renderReadingLab } from './views/reading-lab.js';
import { renderQuality } from './views/quality.js';
import { createRouter } from './router.js';
import { renderHome } from './views/home.js';
import { renderStep } from './views/step.js';
import { renderDrill } from './views/drill.js';
import { renderAdaptivePractice } from './views/adaptive-practice.js';
import { renderSupplement } from './views/supplement.js';
import { renderStrokes } from './views/strokes.js';
import { renderMock } from './views/mock.js';
import { renderStats } from './views/stats.js';
import { renderSettings } from './views/settings.js';
import { renderReview, renderFocus } from './views/review.js';
import { renderPlan } from './views/plan.js';
import { renderWorksheet } from './views/worksheet.js';
import { renderFamilyPack } from './views/family-pack.js';
import { renderDiagnostic } from './views/diagnostic.js';
import { initializeGamification } from './gamify-runtime.js';
import { startNotificationWatcher } from './notifications.js';
import { initializeConfiguration } from './config-runtime.js';
import { initSync } from './sync.js';
import { configureSyncForGrade } from './sync.js';
import { configureStoreForGrade } from './store.js';
import { initializeGrade } from './grade-runtime.js';
import { loadExamConfig } from './data.js';
import { configureScoring, DRILL_FIELD_DEFINITIONS } from './scoring.js';
import { configureGamify } from './gamify.js';
import { renderGrades } from './views/grades.js';
import { configureSrsLimit } from './srs.js';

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

function buildRouter(){return createRouter({
  outlet,
  routes: {
    home: renderHome,
    catalog: renderCatalog,
    'reading-lab': renderReadingLab,
    quality: renderQuality,
    grades: renderGrades,
    diagnostic: renderDiagnostic,
    step: renderStep,
    drill: renderDrill,
    adaptive: renderAdaptivePractice,
    supplement: renderSupplement,
    strokes: renderStrokes,
    review: renderReview,
    focus: renderFocus,
    plan: renderPlan,
    worksheet: renderWorksheet,
    'family-pack': renderFamilyPack,
    mock: renderMock,
    stats: renderStats,
    settings: renderSettings
  },
  fallback: renderHome
});}

async function startApp() {
  try {
    const profile = await initializeGrade();
    if(!profile){
      // 初回の選択が終わるまで、級別の学習状態や同期を起動しない。
      document.title='学年・受検級を選ぶ｜漢検まなび帖';
      document.body.classList.add('grade-first-visit');
      document.querySelector('.bottom-nav').hidden=true;
      document.querySelector('.app-header').hidden=true;
      renderGrades({outlet,initial:true});
      return;
    }
    configureStoreForGrade(profile);
    configureSyncForGrade(profile.grade);
    configureScoring(await loadExamConfig());
    configureGamify(profile, DRILL_FIELD_DEFINITIONS.map((field) => field.id));
    document.title = `漢検${profile.label} まなび帖`;
    document.querySelectorAll('[data-grade-label]').forEach((element) => { element.textContent = `漢検${profile.label}`; });
    document.querySelectorAll('[data-grade-mark]').forEach((element) => { element.textContent = profile.mark; });
    const config = await initializeConfiguration();
    configureSrsLimit(config.reviewLimit);
  } catch (_error) {
    outlet.innerHTML = '<section class="empty-state" role="alert"><div><h1>教材を開けませんでした</h1><p>オンラインで一度開いてから、もう一度お試しください。</p><a class="primary-button" href="?grade=4#/home">4級へ戻る</a></div></section>';
    return;
  }
  try { await initializeGamification(); } catch (_error) { /* 継続機能が使えなくても学習は開始する */ }
  buildRouter().start();
  startNotificationWatcher();
  initSync().catch(() => undefined);
}

startApp();

if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
