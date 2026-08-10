// 漢検4級アプリ — ホーム画面
import { loadState } from '../store.js';

const DATE_FORMAT = new Intl.DateTimeFormat('ja-JP', {
  month: 'long', day: 'numeric', weekday: 'short'
});

function localMidnight(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function parseLocalDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function daysUntil(dateText, now = new Date()) {
  const difference = parseLocalDate(dateText).getTime() - localMidnight(now).getTime();
  return Math.max(0, Math.ceil(difference / 86400000));
}

function latestMock(scores) {
  return scores.length ? scores[scores.length - 1] : null;
}

export function renderHome({ outlet }) {
  const state = loadState();
  const remaining = daysUntil(state.examDate);
  const mastered = Math.min(313, Math.max(0, Number(state.stats.masteredKanji) || 0));
  const percentage = Math.round((mastered / 313) * 100);
  const mock = latestMock(state.mockScores);
  const dueReviews = Object.values(state.srs).filter((item) => {
    if (!item || !item.due) return false;
    return parseLocalDate(item.due) <= localMidnight();
  }).length;

  outlet.innerHTML = `
    <section aria-labelledby="home-title">
      <div class="page-heading">
        <div>
          <p class="page-eyebrow">きょうの学び</p>
          <h1 id="home-title">一歩ずつ、合格へ。</h1>
        </div>
        <p class="date-label">${DATE_FORMAT.format(new Date())}</p>
      </div>

      <div class="home-grid">
        <div class="stack">
          <article class="card countdown-card" aria-label="受検日まであと${remaining}日">
            <div>
              <p class="countdown-kicker">受検日まで</p>
              <p class="countdown-number">${remaining}<small>日</small></p>
              <p class="countdown-date">${state.examDate.split('-').join('.')}</p>
            </div>
            <p class="countdown-message">焦らなくて大丈夫。今日の8字が、合格への確かな一歩になります。</p>
          </article>

          <article class="card">
            <div class="card-body">
              <h2 class="card-title">今日のミッション</h2>
              <p class="card-note">ひとつずつ終わらせれば、今日の学習は完了です。</p>
              <div class="mission-list">
                <div class="mission-item">
                  <span class="mission-check" aria-hidden="true">✓</span>
                  <span><strong>新出漢字</strong><small>今日の1ステップ</small></span>
                  <span class="mission-count">${state.dailyNewCount}字</span>
                </div>
                <div class="mission-item ${dueReviews === 0 ? 'is-done' : ''}">
                  <span class="mission-check" aria-hidden="true">✓</span>
                  <span><strong>復習</strong><small>${dueReviews === 0 ? 'きょうの分は完了' : '覚え直す問題'}</small></span>
                  <span class="mission-count">${dueReviews}問</span>
                </div>
              </div>
              <div class="button-row">
                <a class="primary-button" href="#/step">今日の学習をはじめる</a>
                <a class="secondary-button" href="#/review">復習を見る</a>
              </div>
            </div>
          </article>
        </div>

        <aside class="stack" aria-label="学習状況">
          <article class="card">
            <div class="card-body progress-card">
              <div class="progress-ring" style="--progress: ${percentage}%" role="img" aria-label="習得率${percentage}パーセント">
                <span class="progress-value">${percentage}%<small>習得率</small></span>
              </div>
              <div class="progress-copy">
                <h2 class="card-title">313字の到達度</h2>
                <strong>${mastered}<small> / 313字</small></strong>
                <span>覚えた字がここに積み上がります</span>
              </div>
            </div>
          </article>

          <article class="card">
            <div class="card-body">
              <h2 class="card-title">直近の模擬検定</h2>
              ${mock ? `
                <p class="score-value">${Number(mock.total) || 0}<small> / 200点</small></p>
                <p class="card-note">${mock.date || ''} ・ ${Number(mock.total) >= 140 ? '合格圏です' : 'あと少しずつ伸ばそう'}</p>
              ` : `
                <p class="score-empty">まだ受けていません。学習が進んだら、今の力を確かめてみましょう。</p>
              `}
              <div class="button-row"><a class="secondary-button" href="#/mock">模擬検定を見る</a></div>
            </div>
          </article>
        </aside>
      </div>
    </section>`;
}
