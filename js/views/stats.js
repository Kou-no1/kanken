// 学習記録と家庭向けの集計を表示する。
import {summarizeFamilyReport} from '../recovery-lab.js';
import {mountWeaknessAnalysis} from './weakness-analysis.js';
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

export function renderStats({ outlet, signal }) {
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
      <article class="card chart-card recovery-family" aria-labelledby="family-title"><h2 id="family-title">家庭でふり返る学習レポート</h2><p>この端末の記録のみを集計します。名前の登録・新たな外部送信はありません。</p><div class="plan-options" role="group" aria-label="集計期間">${[7,14,30].map(n=>`<button type="button" data-family-days="${n}">${n}日間</button>`).join('')}</div><div data-family-report aria-live="polite"></div><div class="button-row"><a class="secondary-button" href="#/focus">苦手特訓へ</a><a class="secondary-button" href="#/worksheet?mode=review">家庭用プリントへ</a><a class="secondary-button" href="#/family-pack">7日・30日間の家庭学習パック</a><a class="secondary-button" href="#/plan">学習計画へ</a><a class="secondary-button" data-family-guide href="./family-guide.html" referrerpolicy="no-referrer">ご家庭の方への案内（オンライン）</a></div></article>
      <section class="weakness-dashboard" data-weakness-dashboard aria-label="誤答と苦手漢字の分析"></section>
      <div class="stats-grid">
        <article class="card chart-card">
          <div class="chart-heading"><div><h2>模試スコアの推移</h2><p>赤い点線は合格ラインの${exam.passScore}点</p></div><a href="#/mock" class="secondary-button">模試へ</a></div>
          <canvas class="stats-canvas" data-score-chart aria-label="模試スコア推移グラフ"></canvas>
        </article>
        <article class="card chart-card">
          <div class="chart-heading"><div><h2>従来の分野別集計</h2><p>全期間の記録です。未練習はグラフ上0として描画されるため、評価には上の誤答傾向をご利用ください。</p></div><a href="#/drill" class="secondary-button">おすすめの特訓へ</a></div>
          <canvas class="stats-canvas" data-radar-chart aria-label="分野別到達度レーダーチャート"></canvas>
        </article>
      </div>
    </section>`;

  function drawFamily(days){
    const r=summarizeFamilyReport(sessions,days),root=outlet.querySelector('[data-family-report]');
    outlet.querySelectorAll('[data-family-days]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.familyDays)===days)));
    const title=document.createElement('p');title.textContent=r.start+' ～ '+r.end;
    const metrics=document.createElement('div');metrics.className='recovery-family-metrics';
    for(const [label,value] of [['記録のある日',r.activeDays+'日'],['記録された練習',r.sets+'回'],['記録された時間',r.minutes+'分'],['ドリルの初回結果',r.drillCount?r.drillCorrect+' / '+r.drillCount+'問':'記録なし']]){
      const box=document.createElement('div'),a=document.createElement('span'),b=document.createElement('strong');a.textContent=label;b.textContent=value;box.append(a,b);metrics.append(box);
    }
    const list=document.createElement('div');list.className='recovery-week';
    for(const f of r.fields){const def=DRILL_FIELD_DEFINITIONS.find(x=>x.id===f.id);if(!def)continue;const p=document.createElement('div'),a=document.createElement('strong'),b=document.createElement('span');a.textContent=def.label;b.textContent=f.correct+' / '+f.count+'問';p.append(a,b);list.append(p);}
    const note=document.createElement('p');note.className='source-note';note.textContent='ドリルは初回回答を集計（手書きは自己評価）。記録のない日や分野を0点とはみなしません。合格・習得の判定ではありません。';
    root.replaceChildren(title,metrics,list,note);
  }
  outlet.querySelectorAll('[data-family-days]').forEach(b=>b.addEventListener('click',()=>drawFamily(Number(b.dataset.familyDays))));
  drawFamily(7);
  const stopWeakness=mountWeaknessAnalysis(outlet.querySelector('[data-weakness-dashboard]'),{state,sessions,definitions:DRILL_FIELD_DEFINITIONS,signal});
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
    stopWeakness();
    stopScore();
    stopRadar();
  };
}
