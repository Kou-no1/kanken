// 漢検まなび帖 — 模試推移と分野別到達度の記録画面
import { loadState } from '../store.js';
import { DRILL_FIELD_DEFINITIONS, getExamDefinition } from '../scoring.js';
import { getGradeProfile } from '../grade-runtime.js';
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

function scoreDenominator(score, exam) {
  if (!score) return null;
  if (score.complete === false) {
    const available = Number(score.availablePoints);
    return Number.isFinite(available) ? Math.max(0, available) : Math.max(0, Number(score.possible) || 0);
  }
  return Math.max(1, Number(score.possible) || Number(exam.totalPoints) || 200);
}

export function renderStats({ outlet }) {
  const profile = getGradeProfile();
  const exam = getExamDefinition();
  const state = loadState();
  const sessions = Array.isArray(state.stats.sessions) ? state.stats.sessions : [];
  const srsMastered = Object.entries(state.srs)
    .filter(([itemId, item]) => itemId.startsWith('kanji:') && isMastered(item)).length;
  const mastered = Math.max(Number(state.stats.masteredKanji) || 0, srsMastered);
  const latestMock = state.mockScores.length ? state.mockScores[state.mockScores.length - 1] : null;
  const lastScore = latestMock?.total ?? null;
  const latestPossible = scoreDenominator(latestMock, exam);
  const formalScores = state.mockScores.filter((score) => score.complete !== false);
  const practiceScores = state.mockScores.filter((score) => score.complete === false).slice(-4).reverse();
  outlet.innerHTML = `
    <section aria-labelledby="stats-title">
      <div class="page-heading"><div><p class="page-eyebrow">漢検${profile.label}の積み重ね</p><h1 id="stats-title">学習記録</h1></div><div class="grade-heading-actions"><p class="date-label">がんばりが形になっています</p><a class="grade-switch-link" href="#/grades">級を選ぶ</a></div></div>
      <div class="summary-grid">
        <article class="summary-card"><span>連続学習</span><strong>${Number(state.streak.days) || 0}<small>日</small></strong></article>
        <article class="summary-card"><span>総学習時間</span><strong>${studyTimeLabel(state.stats.totalStudySeconds)}</strong></article>
        <article class="summary-card"><span>習得済み</span><strong>${Math.min(profile.newKanjiCount, mastered)}<small> / ${profile.newKanjiCount}字</small></strong></article>
        <article class="summary-card"><span>直近の${latestMock?.complete === false ? '練習検定' : '模試'}</span><strong>${lastScore === null ? '—' : lastScore}<small>${lastScore === null ? '' : ` / ${latestPossible}点`}</small></strong></article>
      </div>
      ${practiceScores.length ? `<article class="card chart-card" aria-labelledby="practice-history-title">
        <div class="chart-heading"><div><h2 id="practice-history-title">練習検定の記録</h2><p>教材確認中または未完答の結果です。合否判定には使いません。</p></div></div>
        <div class="mock-score-table">${practiceScores.map((score) => `<div><span>${score.date || '日付なし'}</span><strong>${Number(score.total) || 0} / ${scoreDenominator(score, exam)}点</strong><small>練習検定・合否判定なし</small></div>`).join('')}</div>
      </article>` : ''}
      <div class="stats-grid">
        <article class="card chart-card">
          <div class="chart-heading"><div><h2>模試スコアの推移</h2><p>赤い点線は合格ラインの${exam.passScore}点</p></div><a href="#/mock" class="secondary-button">模試へ</a></div>
          <canvas class="stats-canvas" data-score-chart aria-label="模試スコア推移グラフ"></canvas>
        </article>
        <article class="card chart-card">
          <div class="chart-heading"><div><h2>分野別の到達度</h2><p>外側に近いほど正答率が高い分野。未練習の分野も0として表示します。</p></div><a href="#/drill" class="secondary-button">おすすめの特訓へ</a></div>
          <canvas class="stats-canvas" data-radar-chart aria-label="分野別到達度レーダーチャート"></canvas>
        </article>
      </div>
    </section>`;

  const scoreCanvas = outlet.querySelector('[data-score-chart]');
  const radarCanvas = outlet.querySelector('[data-radar-chart]');
  const labels = DRILL_FIELD_DEFINITIONS.map((field) => field.label.replace('漢字と', '').replace('・部首名', ''));
  const values = DRILL_FIELD_DEFINITIONS.map((field) => fieldAccuracy(sessions, field.id));
  const stopScore = observeChart(scoreCanvas, () => drawScoreLine(scoreCanvas, formalScores.slice(-8), {
    maxScore: exam.totalPoints,
    passScore: exam.passScore
  }));
  const stopRadar = observeChart(radarCanvas, () => drawRadar(radarCanvas, labels, values));
  return () => {
    stopScore();
    stopRadar();
  };
}
