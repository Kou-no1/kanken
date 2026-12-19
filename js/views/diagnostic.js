// 漢検まなび帖 — 既習漢字の読みの穴を短時間で見つける診断
import { createKanaPad } from '../kanapad.js';
import { loadBaseYomiQuestions } from '../data.js';
import { getGradeProfile } from '../grade-runtime.js';
import { isAnswerCorrect } from '../scoring.js';
import { addToSrs } from '../srs.js';
import { loadState, updateState } from '../store.js';

const KNOWN_LIMIT_MS = 3000;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

function formatClock(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function ensureDiagnostic(state) {
  if (!state.diagnostic || typeof state.diagnostic !== 'object') state.diagnostic = {};
  const data = state.diagnostic;
  if (!Array.isArray(data.known)) data.known = [];
  if (!Array.isArray(data.holes)) data.holes = [];
  if (!Array.isArray(data.correctAnswers)) data.correctAnswers = [...data.known];
  if (!Array.isArray(data.wrongAnswers)) data.wrongAnswers = [...data.holes];
  data.cursor = Math.max(0, Number(data.cursor) || 0);
  data.runElapsedMs = Math.max(0, Number(data.runElapsedMs) || 0);
  data.runStartKnownCount = Math.max(0, Number(data.runStartKnownCount) || 0);
  data.runStartHoleCount = Math.max(0, Number(data.runStartHoleCount) || 0);
  data.runStartCorrectCount = Math.max(0, Number(data.runStartCorrectCount) || 0);
  data.runStartWrongCount = Math.max(0, Number(data.runStartWrongCount) || 0);
  data.runs = Math.max(0, Number(data.runs) || 0);
  return data;
}

function answerCount(data) {
  return new Set([...data.known, ...data.holes]).size;
}

export function summarizeDiagnosticRun(data) {
  return {
    known: Math.max(0, data.known.length - data.runStartKnownCount),
    holes: Math.max(0, data.holes.length - data.runStartHoleCount),
    correct: Math.max(0, data.correctAnswers.length - data.runStartCorrectCount),
    wrong: Math.max(0, data.wrongAnswers.length - data.runStartWrongCount)
  };
}

export function classifyDiagnosticAnswer(given, expected, responseMs, forcedWrong = false) {
  const correct = !forcedWrong && isAnswerCorrect(given, expected);
  return { correct, known: correct && responseMs <= KNOWN_LIMIT_MS };
}

export async function renderDiagnostic({ outlet, signal }) {
  const profile = getGradeProfile();
  if (!profile.diagnostic.enabled || profile.baseKanjiCount === 0) {
    outlet.innerHTML = `
      <section class="empty-state"><div><p class="page-eyebrow">漢検${profile.label}</p><h1>よみの診断はありません</h1><p>この級では、新しい漢字の学習から始められます。</p><div class="button-row"><a class="primary-button" href="#/step">学習を始める</a><a class="secondary-button" href="#/grades">級を選ぶ</a></div></div></section>`;
    return undefined;
  }
  const durationMinutes = Math.max(1, Number(profile.diagnostic.durationMinutes) || 15);
  const runLimitMs = durationMinutes * 60 * 1000;
  outlet.innerHTML = '<section class="loading-card" role="status">読みの診断を準備しています</section>';
  const questions = await loadBaseYomiQuestions();
  if (signal?.aborted) return undefined;
  let pad = null;
  let keyboard = false;
  const modePicker = `
    <div class="diagnostic-mode" role="group" aria-label="入力方法">
      <button type="button" data-mode="tap">タップ</button>
      <button type="button" data-mode="keyboard">キーボード</button>
    </div>`;

  function bindMode(input) {
    const buttons = outlet.querySelectorAll('.diagnostic-mode button');
    function apply() {
      buttons.forEach(button => button.setAttribute('aria-pressed', String(keyboard === (button.dataset.mode === 'keyboard'))));
      if (!input) return;
      outlet.querySelector('.kana-pad-host').hidden = keyboard;
      input.readOnly = !keyboard;
      input.inputMode = keyboard ? 'text' : 'none';
      input.placeholder = keyboard ? 'かなで入力・Enterで回答' : 'よみをタップ';
      if (keyboard) input.focus({ preventScroll: true });
    }
    buttons.forEach(button => button.addEventListener('click', () => {
      keyboard = button.dataset.mode === 'keyboard';
      apply();
    }));
    apply();
  }
  let ticker = null;
  let active = false;
  let answered = false;
  let questionStartedAt = 0;
  let baseElapsedMs = 0;
  let segmentStartedAt = 0;

  function destroyPad() {
    if (pad) pad.destroy();
    pad = null;
  }

  function currentElapsed() {
    return Math.min(runLimitMs, baseElapsedMs + (active ? Date.now() - segmentStartedAt : 0));
  }

  function persistElapsed() {
    if (!active) return;
    baseElapsedMs = currentElapsed();
    segmentStartedAt = Date.now();
    updateState((state) => {
      ensureDiagnostic(state).runElapsedMs = baseElapsedMs;
      return state;
    });
  }

  function stopSession(saveElapsed = true) {
    if (saveElapsed) persistElapsed();
    active = false;
    if (ticker) clearInterval(ticker);
    ticker = null;
    destroyPad();
  }

  function findNextCursor(data) {
    const finishedIds = new Set([...data.known, ...data.holes]);
    let cursor = Math.min(data.cursor, questions.length);
    while (cursor < questions.length && finishedIds.has(questions[cursor].id)) cursor += 1;
    return cursor;
  }

  function renderLanding() {
    stopSession(true);
    const state = loadState();
    const data = ensureDiagnostic(state);
    const diagnosed = answerCount(data);
    const remaining = Math.max(0, questions.length - diagnosed);
    const continued = diagnosed > 0 || data.runElapsedMs > 0;
    outlet.innerHTML = `
      <section class="diagnostic-landing" aria-labelledby="diagnostic-title">
        <div class="page-heading"><div><p class="page-eyebrow">漢検${profile.label}・最初にやること</p><h1 id="diagnostic-title">よみの診断</h1></div><p class="date-label">1回${durationMinutes}分</p></div>
        <article class="card diagnostic-intro-card">
          <div class="diagnostic-seal" aria-hidden="true">診</div>
          <div><h2>知っている読みは、すばやく卒業。</h2><p>既習${profile.baseKanjiCount}字の確認問題を、一問ずつ進めます。3秒以内の正解は既知として外し、3秒を超えた読みや誤答だけを復習へ送ります。</p>
          <dl class="diagnostic-summary"><div><dt>診断済み</dt><dd>${diagnosed}問</dd></div><div><dt>見つかった穴</dt><dd>${data.holes.length}問</dd></div><div><dt>残り</dt><dd>${remaining}問</dd></div></dl>
          <p class="source-note">問題の音訓と用例は、文化庁「常用漢字表」由来です。熟語全体の表層音ではなく、親字の基底の音訓を答えます。</p>
          ${modePicker}
          <div class="button-row"><button type="button" class="primary-button" data-start-diagnostic>${continued ? '続きから始める' : `${durationMinutes}分診断を始める`}</button><a class="secondary-button" href="#/home">ホームへ</a></div></div>
        </article>
      </section>`;
    bindMode();
    outlet.querySelector('[data-start-diagnostic]').addEventListener('click', startSession, { once: true });
  }

  function startSession() {
    const state = loadState();
    const data = ensureDiagnostic(state);
    if (data.completed) {
      renderResult(true, 0, 0);
      return;
    }
    if (findNextCursor(data) >= questions.length) {
      baseElapsedMs = data.runElapsedMs;
      finishRun(true);
      return;
    }
    if (data.runElapsedMs >= runLimitMs) data.runElapsedMs = 0;
    if (data.runElapsedMs === 0) {
      data.runStartKnownCount = data.known.length;
      data.runStartHoleCount = data.holes.length;
      data.runStartCorrectCount = data.correctAnswers.length;
      data.runStartWrongCount = data.wrongAnswers.length;
      updateState((current) => {
        const next = ensureDiagnostic(current);
        next.runStartKnownCount = data.runStartKnownCount;
        next.runStartHoleCount = data.runStartHoleCount;
        next.runStartCorrectCount = data.runStartCorrectCount;
        next.runStartWrongCount = data.runStartWrongCount;
        next.runElapsedMs = 0;
        return current;
      });
    }
    baseElapsedMs = data.runElapsedMs;
    segmentStartedAt = Date.now();
    active = true;
    renderQuestion();
    ticker = setInterval(updateTimers, 100);
  }

  function renderQuestion() {
    destroyPad();
    const state = loadState();
    const data = ensureDiagnostic(state);
    const cursor = findNextCursor(data);
    if (cursor >= questions.length) {
      finishRun(true);
      return;
    }
    if (cursor !== data.cursor) updateState((current) => { ensureDiagnostic(current).cursor = cursor; return current; });
    const question = questions[cursor];
    answered = false;
    questionStartedAt = Date.now();
    outlet.innerHTML = `
      <section class="diagnostic-session" aria-labelledby="diagnostic-question">
        <header class="diagnostic-header"><button type="button" class="tool-button" data-exit-diagnostic>中断</button><div><p class="page-eyebrow">よみの診断</p><strong data-run-clock>${formatClock(runLimitMs - currentElapsed())}</strong></div><div class="question-progress"><span>${cursor + 1}</span> / ${questions.length}</div></header>
        <div class="progress-track"><span style="width:${(cursor / questions.length) * 100}%"></span></div>
        <article class="card diagnostic-question-card">
          <div class="speed-meter" data-speed-meter><span data-speed-fill></span><strong data-speed-label>3.0秒</strong></div>
          <div class="diagnostic-prompt">
          <h1 id="diagnostic-question">${escapeHtml(question.targetChar)}</h1>
          <p class="diagnostic-examples">この字のよみは？<br>用例：${escapeHtml((question.examples || []).join('・') || question.targetChar)}</p>
          </div>
          ${modePicker}
          <label class="kana-answer"><input type="text" readonly inputmode="none" maxlength="20" aria-label="かなで答える"></label>
          <div class="kana-pad-host"></div>
          <div class="diagnostic-actions"><button type="button" class="secondary-button" data-unknown>わからない</button><button type="button" class="primary-button" data-submit-diagnostic>答える</button></div>
          <div class="feedback" hidden aria-live="polite"></div><div class="question-bottom"></div>
        </article>
      </section>`;
    const input = outlet.querySelector('input');
    pad = createKanaPad(outlet.querySelector('.kana-pad-host'), input, { vertical: true });
    bindMode(input);
    input.addEventListener('keydown', event => {
      if (!keyboard || event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      if (!event.repeat) outlet.querySelector('[data-submit-diagnostic]').click();
    });
    outlet.querySelector('[data-exit-diagnostic]').addEventListener('click', renderLanding, { once: true });
    outlet.querySelector('[data-submit-diagnostic]').addEventListener('click', () => {
      if (input.value.trim()) completeQuestion(question, input.value.trim(), false);
    });
    outlet.querySelector('[data-unknown]').addEventListener('click', () => completeQuestion(question, '', true), { once: true });
    updateTimers();
  }

  function updateTimers() {
    if (!active) return;
    const remaining = runLimitMs - currentElapsed();
    const runClock = outlet.querySelector('[data-run-clock]');
    if (runClock) runClock.textContent = formatClock(remaining);
    if (remaining <= 0) {
      finishRun(false);
      return;
    }
    if (answered) return;
    const responseMs = Date.now() - questionStartedAt;
    const speed = outlet.querySelector('[data-speed-meter]');
    const fill = outlet.querySelector('[data-speed-fill]');
    const label = outlet.querySelector('[data-speed-label]');
    if (fill) fill.style.width = `${Math.min(100, responseMs / KNOWN_LIMIT_MS * 100)}%`;
    if (label) label.textContent = responseMs <= KNOWN_LIMIT_MS ? `${((KNOWN_LIMIT_MS - responseMs) / 1000).toFixed(1)}秒` : '学び直しへ';
    if (speed) speed.classList.toggle('is-over', responseMs > KNOWN_LIMIT_MS);
  }

  function completeQuestion(question, given, forcedWrong) {
    if (answered) return;
    answered = true;
    const responseMs = Date.now() - questionStartedAt;
    const { correct, known } = classifyDiagnosticAnswer(given, question.answer, responseMs, forcedWrong);
    baseElapsedMs = currentElapsed();
    segmentStartedAt = Date.now();
    updateState((state) => {
      const data = ensureDiagnostic(state);
      const target = known ? data.known : data.holes;
      if (!target.includes(question.id)) target.push(question.id);
      const resultTarget = correct ? data.correctAnswers : data.wrongAnswers;
      if (!resultTarget.includes(question.id)) resultTarget.push(question.id);
      data.cursor = Math.min(questions.length, data.cursor + 1);
      data.runElapsedMs = baseElapsedMs;
      return state;
    });
    if (!known) addToSrs(`question:${question.id}`, { source: 'diagnostic' });
    pad.setDisabled(true);
    outlet.querySelector('.kana-answer input').readOnly = true;
    outlet.querySelectorAll('.diagnostic-mode, .kana-pad-host, .diagnostic-actions').forEach(el => { el.hidden = true; });
    outlet.querySelectorAll('[data-submit-diagnostic], [data-unknown]').forEach((button) => { button.disabled = true; });
    const feedback = outlet.querySelector('.feedback');
    feedback.hidden = false;
    feedback.className = `feedback ${known ? 'is-correct' : 'is-wrong'}`;
    feedback.innerHTML = known
      ? `<strong>知っている読みです</strong><p>${(responseMs / 1000).toFixed(1)}秒で正解。この問題は診断プールから外れます。</p>`
      : `<strong>${correct ? '正解ですが、学び直しへ' : '読みの穴を見つけました'}</strong><p>答え：${escapeHtml(question.answer)}（${(responseMs / 1000).toFixed(1)}秒）</p><p>通常のSRSキューに追加しました。</p>`;
    const bottom = outlet.querySelector('.question-bottom');
    bottom.innerHTML = '<button type="button" class="primary-button" data-next-diagnostic>次の問題へ</button>';
    if (keyboard) bottom.querySelector('button').focus({ preventScroll: true });
    bottom.querySelector('[data-next-diagnostic]').addEventListener('click', renderQuestion, { once: true });
  }

  function finishRun(completed) {
    const elapsed = currentElapsed();
    stopSession(false);
    let runKnown = 0;
    let runHoles = 0;
    let runCorrect = 0;
    let runWrong = 0;
    let session = null;
    updateState((state) => {
      const data = ensureDiagnostic(state);
      const summary = summarizeDiagnosticRun(data);
      runKnown = summary.known;
      runHoles = summary.holes;
      runCorrect = summary.correct;
      runWrong = summary.wrong;
      data.runElapsedMs = 0;
      data.runs += 1;
      data.firstRunCompleted = true;
      data.completed = completed;
      data.lastRunAt = new Date().toISOString();
      const count = runCorrect + runWrong;
      if (count) {
        session = { at: data.lastRunAt, type: 'diagnostic', field: 'yomi', count, correct: runCorrect, wrong: runWrong, seconds: Math.max(1, Math.round(elapsed / 1000)) };
        if (!Array.isArray(state.stats.sessions)) state.stats.sessions = [];
        state.stats.sessions.push(session);
        state.stats.totalStudySeconds = (Number(state.stats.totalStudySeconds) || 0) + session.seconds;
      }
      return state;
    });
    if (session) window.dispatchEvent(new CustomEvent('k4:session-complete', { detail: session }));
    renderResult(completed, runKnown, runHoles);
  }

  function renderResult(completed, runKnown, runHoles) {
    stopSession(false);
    const data = ensureDiagnostic(loadState());
    const displayedHoles = completed && runKnown === 0 && runHoles === 0 ? data.holes.length : runHoles;
    outlet.innerHTML = `
      <section class="card diagnostic-result">
        <p class="diagnostic-result-mark" aria-hidden="true">${completed ? '完' : '診'}</p><p class="page-eyebrow">${completed ? '全問診断完了' : `${durationMinutes}分の診断完了`}</p>
        <h1>${completed && runKnown === 0 && runHoles === 0 ? 'これまでに見つかった穴' : '見つかった穴'} <strong>${displayedHoles}</strong>問</h1><p>${runKnown ? `すばやく答えられた読みは${runKnown}問でした。` : ''}穴は通常の復習キューに入っています。</p>
        <dl class="diagnostic-summary"><div><dt>診断済み合計</dt><dd>${answerCount(data)}問</dd></div><div><dt>穴の合計</dt><dd>${data.holes.length}問</dd></div><div><dt>実施回数</dt><dd>${data.runs}回</dd></div></dl>
        <div class="button-row">${completed ? '' : `<button type="button" class="primary-button" data-continue-diagnostic>次の${durationMinutes}分へ</button>`}<a class="secondary-button" href="#/review">復習を見る</a><a class="secondary-button" href="#/home">ホームへ</a></div>
      </section>`;
    const continueButton = outlet.querySelector('[data-continue-diagnostic]');
    if (continueButton) continueButton.addEventListener('click', startSession, { once: true });
  }

  renderLanding();
  return () => stopSession(true);
}
