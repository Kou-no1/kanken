// 漢検4級アプリ — 60分・200点満点の模擬検定
import { loadExamConfig, loadQuestions } from '../data.js';
import { createKanaPad } from '../kanapad.js';
import { createHandwriteCanvas } from '../handwrite.js';
import { FIELD_DEFINITIONS, fieldDefinition, isAnswerCorrect, scoreMock } from '../scoring.js';
import { loadState, updateState } from '../store.js';
import { recordSrsResult } from '../srs.js';
import { registerRetry } from '../retry24.js';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

function shuffled(values) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function timeText(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

function localDateText(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function loadPools() {
  const entries = await Promise.all(FIELD_DEFINITIONS.map(async (field) => [field.id, await loadQuestions(field.id)]));
  return Object.fromEntries(entries);
}

function buildQuestionSet(config, pools) {
  const questions = [];
  config.fields.forEach((configuredField) => {
    const pool = shuffled(pools[configuredField.id] || []);
    if (!pool.length) return;
    for (let index = 0; index < configuredField.questionCount; index += 1) {
      const cycle = Math.floor(index / pool.length);
      if (index && index % pool.length === 0) pool.splice(0, pool.length, ...shuffled(pool));
      const source = pool[index % pool.length];
      questions.push({ ...source, field: configuredField.id, instanceId: `${source.id}:${cycle}:${index}` });
    }
  });
  return questions;
}

function refsFromQuestions(questions) {
  return questions.map((question) => ({ field: question.field, id: question.id, instanceId: question.instanceId }));
}

function questionsFromRefs(refs, pools) {
  return refs.map((reference) => {
    const source = (pools[reference.field] || []).find((question) => question.id === reference.id);
    return source ? { ...source, field: reference.field, instanceId: reference.instanceId } : null;
  }).filter(Boolean);
}

export function renderMock({ outlet }) {
  let timer = 0;
  let answerCleanup = null;
  let activeSession = null;
  let completing = false;

  function stopAnswerUi() {
    if (typeof answerCleanup === 'function') answerCleanup();
    answerCleanup = null;
  }

  function persistSession(status = 'active') {
    if (!activeSession || completing) return;
    updateState((state) => {
      state.mockInProgress = {
        id: activeSession.id,
        status,
        remainingSeconds: activeSession.remainingSeconds,
        index: activeSession.index,
        questionRefs: refsFromQuestions(activeSession.questions),
        results: activeSession.results,
        startedAt: activeSession.startedAt
      };
      return state;
    });
  }

  function clearTimer() {
    window.clearInterval(timer);
    timer = 0;
  }

  function renderIntro() {
    clearTimer();
    stopAnswerUi();
    const saved = loadState().mockInProgress;
    outlet.innerHTML = `
      <section class="mock-intro" aria-labelledby="mock-title">
        <div class="mock-hero card">
          <p class="page-eyebrow">本番と同じ60分</p>
          <h1 id="mock-title">模擬検定</h1>
          <p class="mock-lead">10分野・200点満点。静かな場所で、時間を計って取り組みましょう。</p>
          <dl class="mock-facts"><div><dt>制限時間</dt><dd>60分</dd></div><div><dt>合格ライン</dt><dd>140点</dd></div><div><dt>出題</dt><dd>10分野</dd></div></dl>
          <p class="sample-notice">現在は各分野10問のサンプル教材を組み替えて出題します。教材を追加すると、重複が少なくなります。</p>
          <div class="button-row">
            ${saved ? '<button type="button" class="primary-button" data-resume>途中から再開</button><button type="button" class="secondary-button" data-new>新しく始める</button>' : '<button type="button" class="primary-button" data-new>模擬検定を始める</button>'}
          </div>
        </div>
      </section>`;
    const newButton = outlet.querySelector('[data-new]');
    if (newButton) newButton.addEventListener('click', async () => {
      if (saved && !window.confirm('途中の模試を消して、新しく始めますか？')) return;
      await startNewSession();
    });
    const resumeButton = outlet.querySelector('[data-resume]');
    if (resumeButton) resumeButton.addEventListener('click', resumeSession);
  }

  async function startNewSession() {
    outlet.innerHTML = '<section class="loading-card" role="status">模擬検定を準備しています</section>';
    const [config, pools] = await Promise.all([loadExamConfig(), loadPools()]);
    const questions = buildQuestionSet(config, pools);
    if (!questions.length) throw new Error('模試問題がありません');
    activeSession = {
      id: `mock-${Date.now()}`,
      remainingSeconds: Number(config.durationMinutes || 60) * 60,
      index: 0,
      questions,
      results: [],
      startedAt: new Date().toISOString()
    };
    persistSession();
    renderCurrent();
    startTimer();
  }

  async function resumeSession() {
    outlet.innerHTML = '<section class="loading-card" role="status">続きの問題を準備しています</section>';
    const saved = loadState().mockInProgress;
    if (!saved) {
      renderIntro();
      return;
    }
    const pools = await loadPools();
    const questions = questionsFromRefs(saved.questionRefs || [], pools);
    if (questions.length !== (saved.questionRefs || []).length) {
      updateState((state) => { delete state.mockInProgress; return state; });
      renderIntro();
      return;
    }
    activeSession = { ...saved, questions, results: saved.results || [], remainingSeconds: Number(saved.remainingSeconds) || 3600 };
    renderCurrent();
    startTimer();
  }

  function startTimer() {
    clearTimer();
    updateTimerDisplay();
    timer = window.setInterval(() => {
      if (!activeSession) return;
      activeSession.remainingSeconds -= 1;
      updateTimerDisplay();
      if (activeSession.remainingSeconds % 15 === 0) persistSession();
      if (activeSession.remainingSeconds <= 0) finishExam();
    }, 1000);
  }

  function updateTimerDisplay() {
    const element = outlet.querySelector('[data-mock-timer]');
    if (!element || !activeSession) return;
    element.textContent = timeText(activeSession.remainingSeconds);
    element.classList.toggle('is-low', activeSession.remainingSeconds <= 600);
  }

  function renderCurrent() {
    stopAnswerUi();
    const question = activeSession.questions[activeSession.index];
    const field = fieldDefinition(question.field);
    outlet.innerHTML = `
      <section class="mock-session">
        <header class="mock-toolbar">
          <button type="button" class="tool-button" data-pause>中断して保存</button>
          <div class="mock-field"><span>${field.number}</span>${field.label}</div>
          <time class="mock-timer" data-mock-timer>${timeText(activeSession.remainingSeconds)}</time>
        </header>
        <div class="mock-progress"><span style="width:${((activeSession.index + 1) / activeSession.questions.length) * 100}%"></span></div>
        <p class="mock-question-count">${activeSession.index + 1} / ${activeSession.questions.length}問</p>
        <article class="card mock-question">
          <p class="question-instruction">${escapeHtml(question.instruction || '答えを選ぶか、書いて答えましょう')}</p>
          <h1>${escapeHtml(question.prompt)}</h1>
          ${question.context ? `<p class="question-context">${escapeHtml(question.context)}</p>` : ''}
          <div data-mock-answer></div>
          <div class="question-bottom" data-mock-bottom></div>
        </article>
      </section>`;
    outlet.querySelector('[data-pause]').addEventListener('click', () => {
      persistSession('paused');
      activeSession = null;
      renderIntro();
    });
    answerCleanup = renderAnswer(question);
    updateTimerDisplay();
  }

  function nextWithResult(question, result) {
    const stored = { field: question.field, itemId: question.id, ...result };
    activeSession.results.push(stored);
    if (!result.correct) {
      recordSrsResult(`question:${question.id}`, result.rating || 'wrong');
      if (result.rating !== 'again') registerRetry(`question:${question.id}`, question.field);
    }
    const bottom = outlet.querySelector('[data-mock-bottom]');
    bottom.innerHTML = `<button type="button" class="primary-button" data-mock-next>${activeSession.index === activeSession.questions.length - 1 ? '採点する' : '次の問題へ'}</button>`;
    bottom.querySelector('[data-mock-next]').addEventListener('click', () => {
      if (activeSession.index >= activeSession.questions.length - 1) finishExam();
      else {
        activeSession.index += 1;
        persistSession();
        renderCurrent();
      }
    }, { once: true });
  }

  function renderAnswer(question) {
    const area = outlet.querySelector('[data-mock-answer]');
    if (question.field === 'yomi' || question.mode === 'kana') return renderKanaAnswer(question, area);
    if (Array.isArray(question.choices) && question.choices.length) return renderChoiceAnswer(question, area);
    return renderWritingAnswer(question, area);
  }

  function renderChoiceAnswer(question, area) {
    let selected = '';
    area.innerHTML = `<div class="choice-list">${question.choices.map((choice, index) => `<button type="button" data-choice="${escapeHtml(choice)}"><span>${String.fromCharCode(65 + index)}</span>${escapeHtml(choice)}</button>`).join('')}</div><button type="button" class="primary-button mock-confirm" disabled>解答を決定</button>`;
    const confirm = area.querySelector('.mock-confirm');
    area.querySelectorAll('[data-choice]').forEach((button) => button.addEventListener('click', () => {
      selected = button.dataset.choice;
      area.querySelectorAll('[data-choice]').forEach((candidate) => candidate.classList.toggle('is-selected', candidate === button));
      confirm.disabled = false;
    }));
    confirm.addEventListener('click', () => {
      area.querySelectorAll('button').forEach((button) => { button.disabled = true; });
      nextWithResult(question, { given: selected, correct: isAnswerCorrect(selected, question.answer) });
    }, { once: true });
    return undefined;
  }

  function renderKanaAnswer(question, area) {
    area.innerHTML = `<label class="kana-answer"><span>よみを入力</span><input type="text" readonly inputmode="none" aria-label="かなで答える"></label><div class="kana-pad-host"></div><button type="button" class="primary-button mock-confirm">解答を決定</button>`;
    const input = area.querySelector('input');
    const pad = createKanaPad(area.querySelector('.kana-pad-host'), input);
    const confirm = area.querySelector('.mock-confirm');
    confirm.addEventListener('click', () => {
      if (!input.value) return;
      pad.setDisabled(true);
      confirm.disabled = true;
      nextWithResult(question, { given: input.value, correct: isAnswerCorrect(input.value, question.answer) });
    }, { once: true });
    return () => pad.destroy();
  }

  function renderWritingAnswer(question, area) {
    const target = Array.isArray(question.answer) ? question.answer[0] : question.answer;
    area.innerHTML = `<div class="writing-stage"><canvas class="handwrite-canvas drill-canvas" width="320" height="320" aria-label="手書き回答欄"></canvas><div class="canvas-tools"><button type="button" class="tool-button" data-undo>一画もどす</button><button type="button" class="tool-button" data-clear>全部消す</button></div></div><button type="button" class="primary-button mock-confirm" data-reveal>答えを見る</button><div class="self-score" hidden><p>見本とくらべて採点しましょう</p><div class="score-buttons"><button type="button" data-score="good" class="score-good">○<span>完璧</span></button><button type="button" data-score="again" class="score-again">△<span>惜しい</span></button><button type="button" data-score="wrong" class="score-wrong">×<span>まだ</span></button></div></div>`;
    const canvas = createHandwriteCanvas(area.querySelector('canvas'));
    area.querySelector('[data-undo]').addEventListener('click', () => canvas.undo());
    area.querySelector('[data-clear]').addEventListener('click', () => canvas.clear());
    area.querySelector('[data-reveal]').addEventListener('click', (event) => {
      canvas.showAnswer(target);
      event.currentTarget.hidden = true;
      area.querySelector('.self-score').hidden = false;
    });
    area.querySelectorAll('[data-score]').forEach((button) => button.addEventListener('click', () => {
      const rating = button.dataset.score;
      area.querySelectorAll('[data-score]').forEach((candidate) => { candidate.disabled = true; });
      button.classList.add('is-selected');
      nextWithResult(question, { given: rating, rating, correct: rating === 'good' });
    }, { once: true }));
    return () => canvas.destroy();
  }

  function finishExam() {
    if (!activeSession || completing) return;
    completing = true;
    clearTimer();
    stopAnswerUi();
    const resultsByField = Object.fromEntries(FIELD_DEFINITIONS.map((field) => [field.id, activeSession.results.filter((result) => result.field === field.id)]));
    const score = scoreMock(resultsByField);
    const completedAt = new Date();
    const elapsedSeconds = 3600 - Math.max(0, activeSession.remainingSeconds);
    updateState((state) => {
      delete state.mockInProgress;
      state.mockScores.push({ date: localDateText(completedAt), total: score.total, byField: score.byField, seconds: elapsedSeconds });
      state.stats.sessions.push({ at: completedAt.toISOString(), type: 'mock', field: 'all', count: activeSession.results.length, correct: activeSession.results.filter((item) => item.correct).length, wrong: activeSession.results.filter((item) => !item.correct).length, seconds: elapsedSeconds });
      state.stats.totalStudySeconds = (Number(state.stats.totalStudySeconds) || 0) + elapsedSeconds;
      return state;
    });
    window.dispatchEvent(new CustomEvent('k4:mock-complete', { detail: { score, date: localDateText(completedAt) } }));
    renderResult(score, resultsByField);
    activeSession = null;
  }

  function renderResult(score, resultsByField) {
    outlet.innerHTML = `
      <section class="mock-results" aria-labelledby="mock-result-title">
        <article class="card mock-score-card">
          <p class="page-eyebrow">模擬検定 結果</p><h1 id="mock-result-title">${score.total}<small> / 200点</small></h1>
          <p class="pass-label ${score.passed ? 'is-pass' : ''}">${score.passed ? '合格圏です' : `合格まであと${Math.max(0, 140 - score.total)}点`}</p>
        </article>
        <article class="card mock-table-card"><h2>分野別スコア</h2><div class="mock-score-table">
          ${FIELD_DEFINITIONS.map((field) => { const possible = field.count * field.pointsEach; return `<div><span>${field.number} ${field.label}</span><strong>${score.byField[field.id]} / ${possible}</strong><small>${resultsByField[field.id].filter((item) => item.correct).length}問正解</small></div>`; }).join('')}
        </div><div class="button-row"><a class="primary-button" href="#/review">まちがいを復習</a><button type="button" class="secondary-button" data-back-mock>模試トップへ</button></div></article>
      </section>`;
    outlet.querySelector('[data-back-mock]').addEventListener('click', () => { completing = false; renderIntro(); });
  }

  renderIntro();
  return () => {
    clearTimer();
    stopAnswerUi();
    persistSession('paused');
  };
}
