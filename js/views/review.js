// 漢検4級アプリ — 24時間リトライを最優先する弱点復習
import { createHandwriteCanvas } from '../handwrite.js';
import { mountWritingGrid } from '../handwrite-grid.js';
import { createKanaPad } from '../kanapad.js';
import { loadExamConfig } from '../data.js';
import { resolveLearningItems } from '../item-resolver.js';
import { isAnswerCorrect } from '../scoring.js';
import { loadState, updateState } from '../store.js';
import { DAILY_REVIEW_LIMIT, getDueItems, recordSrsResult } from '../srs.js';
import { getDueRetries, getRequireRelearnItems, markRelearnIntroduced, recordRetryResult, registerRetry } from '../retry24.js';
import { recordRetryPractice, refreshGamification } from '../gamify-runtime.js';

const READING_SCOPE_FIELDS = new Set(['yomi', 'doon', 'okurigana', 'kakitori', 'sameReading', 'onkun', 'readChoice', 'addYomi']);

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

function answerText(question) {
  return Array.isArray(question.answer) ? question.answer[0] : question.answer;
}

export async function renderReview({ outlet }) {
  outlet.innerHTML = '<section class="loading-card" role="status">復習する問題を集めています</section>';
  const state = loadState();
  const attention = getRequireRelearnItems(state);
  const retryDue = getDueRetries(Date.now(), state);
  const blockedIds = new Set([...(state.retryQueue || []).map((item) => item.itemId), ...attention.map((item) => item.itemId)]);
  const regularDue = getDueItems(new Date(), state).filter((item) => !blockedIds.has(item.itemId));
  const entries = [
    ...attention.map((item) => ({ ...item, queueType: 'relearn' })),
    ...retryDue.map((item) => ({ ...item, queueType: 'retry24' })),
    ...regularDue.map((item) => ({ ...item, queueType: 'srs' }))
  ].slice(0, DAILY_REVIEW_LIMIT);
  const [questions, examConfig] = await Promise.all([resolveLearningItems(entries), loadExamConfig()]);
  const readingScopeUnverified = examConfig.gradeReadingScopeVerified === false;

  if (!questions.length) {
    outlet.innerHTML = `
      <section class="review-empty card">
        <p class="review-empty-mark" aria-hidden="true">済</p>
        <p class="page-eyebrow">今日の復習</p><h1>復習キューは空です</h1>
        <p>いま覚え直す問題はありません。新しい漢字のステップへ進めます。</p>
        <div class="button-row"><a class="primary-button" href="#/step">新出漢字へ</a><a class="secondary-button" href="#/home">ホームへ</a></div>
      </section>`;
    return undefined;
  }

  let index = 0;
  let answerCleanup = null;
  const results = [];
  const startedAt = Date.now();

  function cleanupAnswer() {
    if (typeof answerCleanup === 'function') answerCleanup();
    answerCleanup = null;
  }

  function renderQuestion() {
    cleanupAnswer();
    const question = questions[index];
    outlet.innerHTML = `
      <section class="review-session" aria-labelledby="review-question">
        <header class="review-header">
          <div><p class="page-eyebrow">${question.queueType === 'relearn' ? '要注意の再導入' : question.queueType === 'retry24' ? '24時間後の学び直し' : 'いつもの復習'}</p><h1>弱点復習</h1></div>
          <div class="question-progress"><span>${index + 1}</span> / ${questions.length}</div>
        </header>
        <div class="progress-track"><span style="width:${((index + 1) / questions.length) * 100}%"></span></div>
        <article class="card review-question-card">
          ${question.queueType === 'relearn' ? '<span class="retry-priority-label">3回むずかしかった要注意問題</span>' : question.queueType === 'retry24' ? '<span class="retry-priority-label">昨日までにまちがえた問題</span>' : ''}
          <h2 id="review-question">${escapeHtml(question.prompt)}</h2>
          ${question.context ? `<p class="question-context">${escapeHtml(question.context)}</p>` : ''}
          ${['original-draft', 'original-reading-draft'].includes(question.sourceEvidence) ? '<p class="reading-scope-note">独自練習問題・校閲前</p>' : ''}
            ${question.needsReview ? '<p class="reading-scope-note">辞書の部首分類を使っています。漢検での分類は確認中です。</p>' : ''}
          ${readingScopeUnverified && READING_SCOPE_FIELDS.has(question.field) ? '<p class="source-note">この級で扱う読みの範囲は確認中です。この問題は常用漢字表と辞書に基づく練習教材です。</p>' : ''}
          <div data-review-answer></div>
          <div class="feedback" hidden aria-live="polite"></div>
          <div class="question-bottom" data-review-bottom></div>
        </article>
      </section>`;
    answerCleanup = renderAnswer(question);
  }

  function renderAnswer(question) {
    const area = outlet.querySelector('[data-review-answer]');
    if (question.mode === 'kana' || question.field === 'yomi') return renderKana(question, area);
    if (Array.isArray(question.choices) && question.choices.length) return renderChoices(question, area);
    return renderWriting(question, area);
  }

  function renderKana(question, area) {
    area.innerHTML = `<label class="kana-answer"><span>よみを入力</span><input type="text" readonly inputmode="none" aria-label="かなで答える"></label><div class="kana-pad-host"></div><button type="button" class="primary-button answer-submit">答える</button>`;
    const input = area.querySelector('input');
    const pad = createKanaPad(area.querySelector('.kana-pad-host'), input);
    const submit = area.querySelector('.answer-submit');
    submit.addEventListener('click', () => {
      if (!input.value || submit.disabled) return;
      submit.disabled = true;
      pad.setDisabled(true);
      completeAnswer(question, { correct: isAnswerCorrect(input.value, question.answer), rating: isAnswerCorrect(input.value, question.answer) ? 'good' : 'wrong' });
    });
    return () => pad.destroy();
  }

  function renderChoices(question, area) {
    area.innerHTML = `<div class="choice-list">${question.choices.map((choice, choiceIndex) => `<button type="button" data-choice="${escapeHtml(choice)}"><span>${String.fromCharCode(65 + choiceIndex)}</span>${escapeHtml(choice)}</button>`).join('')}</div>`;
    area.querySelectorAll('[data-choice]').forEach((button) => button.addEventListener('click', () => {
      if (button.disabled) return;
      const correct = isAnswerCorrect(button.dataset.choice, question.answer);
      area.querySelectorAll('[data-choice]').forEach((candidate) => {
        candidate.disabled = true;
        if (isAnswerCorrect(candidate.dataset.choice, question.answer)) candidate.classList.add('is-correct');
      });
      button.classList.add(correct ? 'is-correct' : 'is-wrong');
      completeAnswer(question, { correct, rating: correct ? 'good' : 'wrong' });
    }));
    return undefined;
  }

  function renderWriting(question, area) {
    area.innerHTML = `<div class="writing-stage"><canvas class="handwrite-canvas drill-canvas" width="320" height="320" aria-label="手書き回答欄"></canvas><div class="canvas-tools"><button type="button" class="tool-button" data-undo>一画もどす</button><button type="button" class="tool-button" data-clear>全部消す</button></div></div><button type="button" class="primary-button answer-submit" data-reveal>答えを見る</button><div class="self-score" hidden><p>見本とくらべて採点しましょう</p><div class="score-buttons"><button type="button" data-score="good" class="score-good">○<span>完璧</span></button><button type="button" data-score="again" class="score-again">△<span>惜しい</span></button><button type="button" data-score="wrong" class="score-wrong">×<span>まだ</span></button></div></div>`;
    const canvas = mountWritingGrid(area, question.answerDisplay || answerText(question));
    area.querySelector('[data-undo]').addEventListener('click', () => canvas.undo());
    area.querySelector('[data-clear]').addEventListener('click', () => canvas.clear());
    area.querySelector('[data-reveal]').addEventListener('click', (event) => {
      canvas.showAnswer(question.answerDisplay || answerText(question));
      event.currentTarget.hidden = true;
      area.querySelector('.self-score').hidden = false;
    });
    area.querySelectorAll('[data-score]').forEach((button) => button.addEventListener('click', () => {
      if (button.disabled) return;
      const rating = button.dataset.score;
      area.querySelectorAll('[data-score]').forEach((candidate) => { candidate.disabled = true; });
      button.classList.add('is-selected');
      completeAnswer(question, { correct: rating === 'good', rating });
    }));
    return () => canvas.destroy();
  }

  function completeAnswer(question, result) {
    results.push({ itemId: question.itemId, ...result });
    let retryStatus = '';
    if (question.queueType === 'relearn') {
      markRelearnIntroduced(question.itemId);
      if (result.correct) recordSrsResult(question.itemId, 'good');
      else registerRetry(question.itemId, question.field);
      retryStatus = result.correct ? 'reintroduced' : 'retry';
    } else if (question.queueType === 'retry24') {
      retryStatus = recordRetryResult(question.itemId, result.correct).status;
    } else {
      recordSrsResult(question.itemId, result.rating);
      if (result.rating === 'wrong') registerRetry(question.itemId, question.field);
    }
    const feedback = outlet.querySelector('.feedback');
    feedback.hidden = false;
    feedback.className = `feedback ${result.correct ? 'is-correct' : 'is-wrong'}`;
    feedback.innerHTML = `<strong>${result.correct ? '思い出せました' : retryStatus === 'require-relearn' ? '要注意リストへ入れました' : 'もう一度つなぎ直そう'}</strong><p>答え：${escapeHtml(answerText(question))}</p><p>${escapeHtml(question.explanation || '')}</p>`;
    const bottom = outlet.querySelector('[data-review-bottom]');
    bottom.innerHTML = `<button type="button" class="primary-button" data-next-review>${index === questions.length - 1 ? '復習を完了' : '次の問題へ'}</button>`;
    bottom.querySelector('[data-next-review]').addEventListener('click', () => {
      if (index < questions.length - 1) {
        index += 1;
        renderQuestion();
      } else finishReview();
    }, { once: true });
  }

  function finishReview() {
    cleanupAnswer();
    const endedAt = Date.now();
    const session = { at: new Date(endedAt).toISOString(), type: retryDue.length ? 'retry24' : 'review', field: 'mixed', count: results.length, correct: results.filter((item) => item.correct).length, wrong: results.filter((item) => !item.correct).length, seconds: Math.max(1, Math.round((endedAt - startedAt) / 1000)) };
    updateState((current) => {
      current.stats.sessions.push(session);
      current.stats.totalStudySeconds = (Number(current.stats.totalStudySeconds) || 0) + session.seconds;
      return current;
    });
    window.dispatchEvent(new CustomEvent('k4:session-complete', { detail: session }));
    const retryPracticed = results.filter((_item, resultIndex) => questions[resultIndex]?.queueType === 'retry24').length;
    if (retryPracticed) recordRetryPractice(retryPracticed).catch(() => undefined);
    else refreshGamification({ checkMission: true }).catch(() => undefined);
    outlet.innerHTML = `<section class="review-empty card"><p class="review-empty-mark" aria-hidden="true">済</p><p class="page-eyebrow">復習完了</p><h1>${results.length}問、おつかれさまでした</h1><p>思い出せなかった問題は、またちょうどよい時に出てきます。</p><div class="button-row"><a class="primary-button" href="#/home">ホームへ</a></div></section>`;
  }

  renderQuestion();
  return cleanupAnswer;
}
