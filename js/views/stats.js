// 漢検4級アプリ — 模試推移と分野別到達度の記録画面
import { loadState } from '../store.js';
import { FIELD_DEFINITIONS } from '../scoring.js';
import { drawRadar, drawScoreLine, observeChart } from '../charts.js';
import { isMastered } from '../srs.js';

function studyTimeLabel(seconds) {
  const minutes = Math.round((Number(seconds) || 0) / 60);
  if (minutes < 60) return `${minutes}分`;
  return `${Math.floor(minutes / 60)}時間${minutes % 60 ? `${minutes % 60}分` : ''}`;
}

function fieldAccuracy(sessions, fieldId) {
  const matching = sessions.filter((session) => session.field === fieldId);
  const total = matching.reduce((sum, session) => sum + (Number(session.count) || 0), 0);
  const correct = matching.reduce((sum, session) => sum + (Number(session.correct) || 0), 0);
  return total ? correct / total : 0;
}

export function renderStats({ outlet }) {
  const state = loadState();
  const sessions = Array.isArray(state.stats.sessions) ? state.stats.sessions : [];
  const srsMastered = Object.values(state.srs).filter(isMastered).length;
  const mastered = Math.max(Number(state.stats.masteredKanji) || 0, srsMastered);
  const lastScore = state.mockScores.length ? state.mockScores[state.mockScores.length - 1].total : null;
  outlet.innerHTML = `
    <section aria-labelledby="stats-title">
      <div class="page-heading"><div><p class="page-eyebrow">積み重ね</p><h1 id="stats-title">学習記録</h1></div><p class="date-label">がんばりが形になっています</p></div>
      <div class="summary-grid">
        <article class="summary-card"><span>連続学習</span><strong>${Number(state.streak.days) || 0}<small>日</small></strong></article>
        <article class="summary-card"><span>総学習時間</span><strong>${studyTimeLabel(state.stats.totalStudySeconds)}</strong></article>
        <article class="summary-card"><span>習得済み</span><strong>${Math.min(313, mastered)}<small>字</small></strong></article>
        <article class="summary-card"><span>直近の模試</span><strong>${lastScore === null ? '—' : lastScore}<small>${lastScore === null ? '' : '点'}</small></strong></article>
      </div>
      <div class="stats-grid">
        <article class="card chart-card">
          <div class="chart-heading"><div><h2>模試スコアの推移</h2><p>赤い点線は合格ラインの140点</p></div><a href="#/mock" class="secondary-button">模試へ</a></div>
          <canvas class="stats-canvas" data-score-chart aria-label="模試スコア推移グラフ"></canvas>
        </article>
        <article class="card chart-card">
          <div class="chart-heading"><div><h2>分野別の到達度</h2><p>外側に近いほど正答率が高い分野</p></div></div>
          <canvas class="stats-canvas" data-radar-chart aria-label="分野別到達度レーダーチャート"></canvas>
        </article>
      </div>
    </section>`;

  const scoreCanvas = outlet.querySelector('[data-score-chart]');
  const radarCanvas = outlet.querySelector('[data-radar-chart]');
  const labels = FIELD_DEFINITIONS.map((field) => field.label.replace('漢字と', '').replace('・部首名', ''));
  const values = FIELD_DEFINITIONS.map((field) => fieldAccuracy(sessions, field.id));
  const stopScore = observeChart(scoreCanvas, () => drawScoreLine(scoreCanvas, state.mockScores.slice(-8)));
  const stopRadar = observeChart(radarCanvas, () => drawRadar(radarCanvas, labels, values));
  return () => {
    stopScore();
    stopRadar();
  };
}

