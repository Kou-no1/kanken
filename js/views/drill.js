// 漢検4級アプリ — 10分野を10問ずつ練習するドリル
import { fieldPreview, fieldAvailability } from '../action-cards.js';
import { loadCoverage, loadExamConfig, loadQuestions } from '../data.js';
import { createKanaPad } from '../kanapad.js';
import { createHandwriteCanvas } from '../handwrite.js';
import { mountWritingGrid } from '../handwrite-grid.js';
import { DRILL_FIELD_DEFINITIONS, fieldDefinition, isAnswerCorrect, scoreField } from '../scoring.js';
import { updateState } from '../store.js';
import { recordSrsResult } from '../srs.js';
import { registerRetry } from '../retry24.js';
import { recordDrillAchievement } from '../gamify-runtime.js';

const KOUSEI_RULES = [
  ['同義', '似た意味を重ねる', '道路・永久'],
  ['対義', '反対の意味を組み合わせる', '上下・増減'],
  ['修飾', '上の字が下の字を詳しくする', '清流・再会'],
  ['目的語・補語', '下→上に「を・に」を入れる', '登山・着席'],
  ['打消し', '上の字が下の意味を打ち消す', '不明・未定']
];
const READING_SCOPE_FIELDS = new Set(['yomi', 'doon', 'okurigana', 'kakitori', 'sameReading', 'onkun', 'readChoice', 'addYomi']);

function shuffled(values) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

function answerText(question) {
  return Array.isArray(question.answer) ? question.answer[0] : question.answer;
}

function fieldCards() {
  return DRILL_FIELD_DEFINITIONS.map(field=>{
    const preview=fieldPreview(field);
    return `<button type="button" class="field-card study-field" data-field="${escapeHtml(field.id)}">
      <span class="field-preview" aria-hidden="true"><small>例</small><b>${escapeHtml(preview.example)}</b></span>
      <span><strong>${escapeHtml(field.label)}</strong><span class="field-verb">${escapeHtml(preview.verb)}</span><small data-field-count>最大10問・教材数確認中</small></span>
      <span class="field-arrow" aria-hidden="true">›</span>
    </button>`;
  }).join('');
}

export function renderDrill({ outlet, signal }) {
  let cleanupCurrent = null;
  let generation = 0;

  function cleanup() {
    if (typeof cleanupCurrent === 'function') cleanupCurrent();
    cleanupCurrent = null;
  }

  function renderFieldPicker() {
    cleanup();
    const current=++generation;
    outlet.innerHTML = `
      <section aria-labelledby="drill-title">
        <div class="page-heading">
          <div><p class="page-eyebrow">分野を選ぶ</p><h1 id="drill-title">10問ドリル</h1></div>
          <p class="date-label">1セット最大10問</p>
        </div>
        <div class="field-grid">${fieldCards()}</div>
      </section>`;
    outlet.querySelectorAll('[data-field]').forEach((button) => {
      button.addEventListener('click', () => startSession(button.dataset.field));
    });
    // 収録数が確定した分野のみ表示を更新。空の分野は理由付きで選択不可にする。
    loadCoverage().catch(()=>null).then(async coverage=>{
      if(current!==generation||signal?.aborted)return;
      const counts=coverage?.questionCounts||Object.fromEntries(await Promise.all(DRILL_FIELD_DEFINITIONS.map(async f=>{
        const list=await loadQuestions(f.id).catch(()=>null);
        return ['q_'+f.id,list===null?undefined:list.length];
      })));
      if(current!==generation||signal?.aborted)return;
      outlet.querySelectorAll('[data-field]').forEach(button=>{
        const state=fieldAvailability(counts['q_'+button.dataset.field]);
        button.disabled=state.disabled;
        button.querySelector('[data-field-count]').textContent=state.label;
        if(state.disabled)button.classList.add('is-unavailable');
      });
    }).catch(()=>undefined);
  }

  async function startSession(fieldId) {
    cleanup();
    const current=++generation;
    outlet.innerHTML = '<section class="loading-card" role="status">問題を選んでいます</section>';
    let pool,examConfig;
    try { [pool,examConfig]=await Promise.all([loadQuestions(fieldId),loadExamConfig()]); }
    catch (_error) {
      if(current!==generation||signal?.aborted)return;
      outlet.innerHTML='<section class="empty-state" role="alert"><div><h1>教材を開けませんでした</h1><p>通信状況を確認して、もう一度お試しください。</p><button class="primary-button" type="button" data-back>分野を選び直す</button></div></section>';
      outlet.querySelector('[data-back]').addEventListener('click',renderFieldPicker);
      return;
    }
    if(current!==generation||signal?.aborted)return;
    const questions = shuffled(pool).slice(0, 10).map((question) => ({ ...question, immediateAttempt: 0 }));
    if (!questions.length) {
      const rules = rulesPanel(fieldId);
      outlet.innerHTML = `<section class="drill-layout ${rules ? 'has-rules' : ''}">${rules}<div class="empty-state"><div><h1>この分野の問題は準備中です</h1><button class="secondary-button" data-back>分野選択へ</button></div></div></section>`;
      outlet.querySelector('[data-back]').addEventListener('click', renderFieldPicker);
      return;
    }
    const session = {
      fieldId,
      questions,
      baseCount: questions.length,
      index: 0,
      results: [],
      startedAt: Date.now(),
      answered: false,
      readingScopeUnverified: examConfig.gradeReadingScopeVerified === false
    };
    renderQuestion(session);
  }

  function rulesPanel(fieldId) {
    if (fieldId !== 'kousei') return '';
    return `
      <aside class="rule-panel" aria-label="熟語の構成 5つの見分け方">
        <h2>5つの見分け方</h2>
        <div>${KOUSEI_RULES.map(([name, rule, example]) => `<p><strong>${name}</strong><span>${rule}</span><small>${example}</small></p>`).join('')}</div>
      </aside>`;
  }

  function renderQuestion(session) {
    cleanup();
    const field = fieldDefinition(session.fieldId);
    const question = session.questions[session.index];
    session.answered = false;
    outlet.innerHTML = `
      <section class="drill-session" aria-labelledby="question-title">
        <header class="drill-header">
          <button type="button" class="tool-button" data-exit>分野選択</button>
          <div><span>${field.number}</span> ${field.label}</div>
          <div class="question-progress"><span>${session.index + 1}</span> / ${session.questions.length}</div>
        </header>
        <div class="progress-track"><span style="width:${((session.index + 1) / session.questions.length) * 100}%"></span></div>
        <div class="drill-layout ${session.fieldId === 'kousei' ? 'has-rules' : ''}">
          ${rulesPanel(session.fieldId)}
          <article class="card question-card">
            <p class="question-instruction">${escapeHtml(question.instruction || '問題に答えましょう')}</p>
            ${['original-draft', 'original-reading-draft'].includes(question.sourceEvidence) ? '<p class="reading-scope-note">独自練習問題・校閲前</p>' : ''}
            ${question.needsReview ? '<p class="reading-scope-note">辞書の部首分類を使っています。漢検での分類は確認中です。</p>' : ''}
            <h1 id="question-title">${escapeHtml(question.prompt)}</h1>
            ${question.context ? `<p class="question-context">${escapeHtml(question.context)}</p>` : ''}
            ${session.readingScopeUnverified && READING_SCOPE_FIELDS.has(session.fieldId) ? '<p class="source-note">この級で扱う読みの範囲は確認中です。この問題は常用漢字表と辞書に基づく練習教材です。</p>' : ''}
            <div class="answer-area"></div>
            <div class="feedback" hidden aria-live="polite"></div>
            <div class="question-bottom"></div>
          </article>
        </div>
      </section>`;
    outlet.querySelector('[data-exit]').addEventListener('click', renderFieldPicker);
    cleanupCurrent = renderAnswerUi(session, question, outlet.querySelector('.answer-area'));
  }

  function renderAnswerUi(session, question, area) {
    if (Array.isArray(question.choices) && question.choices.length) return renderChoices(session, question, area);
    if (session.fieldId === 'yomi' || question.mode === 'kana') return renderKana(session, question, area);
    return renderWriting(session, question, area);
  }

  function renderChoices(session, question, area) {
    area.innerHTML = `<div class="choice-list">${question.choices.map((choice, index) => `
      <button type="button" data-choice="${escapeHtml(choice)}"><span>${String.fromCharCode(65 + index)}</span>${escapeHtml(choice)}</button>`).join('')}</div>`;
    const clickHandlers = [];
    area.querySelectorAll('[data-choice]').forEach((button) => {
      const handler = () => {
        if (session.answered) return;
        const given = button.dataset.choice;
        const correct = isAnswerCorrect(given, question.answer);
        area.querySelectorAll('[data-choice]').forEach((candidate) => {
          candidate.disabled = true;
          if (isAnswerCorrect(candidate.dataset.choice, question.answer)) candidate.classList.add('is-correct');
        });
        button.classList.add(correct ? 'is-correct' : 'is-wrong');
        finishAnswer(session, question, { given, correct, rating: correct ? 'good' : 'wrong' });
      };
      button.addEventListener('click', handler);
      clickHandlers.push([button, handler]);
    });
    return () => clickHandlers.forEach(([button, handler]) => button.removeEventListener('click', handler));
  }

  function renderKana(session, question, area) {
    area.innerHTML = `
      <label class="kana-answer"><span>よみを入力</span><input type="text" readonly aria-label="かなで答える" maxlength="20" placeholder="ここに表示されます"></label>
      <div class="kana-pad-host"></div>
      <button type="button" class="primary-button answer-submit">答える</button>`;
    const input = area.querySelector('input');
    const pad = createKanaPad(area.querySelector('.kana-pad-host'), input);
    const submit = area.querySelector('.answer-submit');
    const handler = () => {
      if (!input.value || session.answered) return;
      const correct = isAnswerCorrect(input.value, question.answer);
      pad.setDisabled(true);
      submit.disabled = true;
      finishAnswer(session, question, { given: input.value, correct, rating: correct ? 'good' : 'wrong' });
    };
    submit.addEventListener('click', handler);
    return () => {
      pad.destroy();
      submit.removeEventListener('click', handler);
    };
  }

  function renderWriting(session, question, area) {
    area.innerHTML = `
      ${session.fieldId === 'goji' ? `<p class="tap-hint">誤っている字を確認してから、正しい字を書きましょう。</p>` : ''}
      <div class="writing-stage">
        <canvas class="handwrite-canvas drill-canvas" width="320" height="320" aria-label="手書き回答欄"></canvas>
        <div class="canvas-tools"><button type="button" class="tool-button" data-undo>一画もどす</button><button type="button" class="tool-button" data-clear>全部消す</button></div>
      </div>
      <button type="button" class="primary-button answer-submit">答えを見る</button>
      <div class="self-score" hidden>
        <p>見本とくらべて採点しましょう</p>
        <div class="score-buttons" role="group" aria-label="自己採点">
          <button type="button" data-writing-score="good" class="score-good">○<span>完璧</span></button>
          <button type="button" data-writing-score="again" class="score-again">△<span>惜しい</span></button>
          <button type="button" data-writing-score="wrong" class="score-wrong">×<span>まだ</span></button>
        </div>
      </div>`;
    const canvasApi = mountWritingGrid(area, answerText(question));
    const undo = area.querySelector('[data-undo]');
    const clear = area.querySelector('[data-clear]');
    const submit = area.querySelector('.answer-submit');
    undo.addEventListener('click', () => canvasApi.undo());
    clear.addEventListener('click', () => canvasApi.clear());
    submit.addEventListener('click', () => {
      if (session.answered) return;
      canvasApi.showAnswer(answerText(question));
      submit.hidden = true;
      area.querySelector('.self-score').hidden = false;
    });
    area.querySelectorAll('[data-writing-score]').forEach((button) => button.addEventListener('click', () => {
      if (session.answered) return;
      const rating = button.dataset.writingScore;
      area.querySelectorAll('[data-writing-score]').forEach((candidate) => { candidate.disabled = true; });
      button.classList.add('is-selected');
      finishAnswer(session, question, { given: rating, correct: rating === 'good', rating });
    }));
    return () => canvasApi.destroy();
  }

  function finishAnswer(session, question, result) {
    if (session.answered) return;
    session.answered = true;
    const isImmediateRetry = Number(question.immediateAttempt) > 0;
    const hardWrong = result.rating === 'wrong';
    session.results.push({ itemId: question.id, isImmediateRetry, ...result });
    if (!isImmediateRetry) {
      recordSrsResult(`question:${question.id}`, result.rating);
      if (hardWrong) {
        registerRetry(`question:${question.id}`, session.fieldId);
        session.questions.push({ ...question, immediateAttempt: 1 });
      }
    }
    const feedback = outlet.querySelector('.feedback');
    feedback.hidden = false;
    feedback.className = `feedback ${result.correct ? 'is-correct' : 'is-wrong'}`;
    feedback.innerHTML = `
      <strong>${result.correct ? '正解です' : result.rating === 'again' ? 'あと少しです' : 'ここで覚えよう'}</strong>
      <p>答え：${escapeHtml(answerText(question))}</p>
      <p>${escapeHtml(question.explanation || '')}</p>`;
    if (isImmediateRetry && hardWrong) {
      renderCopyTwice(session, question);
      return;
    }
    renderNextButton(session);
  }

  function renderNextButton(session) {
    const bottom = outlet.querySelector('.question-bottom');
    bottom.innerHTML = `<button type="button" class="primary-button" data-next>${session.index === session.questions.length - 1 ? '結果を見る' : '次の問題へ'}</button>`;
    bottom.querySelector('[data-next]').addEventListener('click', () => {
      if (session.index < session.questions.length - 1) {
        session.index += 1;
        renderQuestion(session);
      } else {
        renderResult(session);
      }
    }, { once: true });
  }

  function renderCopyTwice(session, question) {
    const bottom = outlet.querySelector('.question-bottom');
    const target = question.targetChar || question.answerChar || answerText(question);
    let copies = 0;
    bottom.innerHTML = `
      <div class="copy-twice" aria-label="答えを2回書いて覚える">
        <strong>解説を読んで、答えを2回書こう</strong>
        <p>1回ずつ、形を確かめながら書きます。</p>
        <canvas class="handwrite-canvas copy-canvas" width="240" height="240" aria-label="${escapeHtml(target)}の書き直し欄"></canvas>
        <button type="button" class="primary-button" data-copy-next>1回目を書いた</button>
      </div>`;
    const copyCanvas = createHandwriteCanvas(bottom.querySelector('canvas'));
    copyCanvas.showAnswer(target);
    const previousCleanup = cleanupCurrent;
    cleanupCurrent = () => {
      if (typeof previousCleanup === 'function') previousCleanup();
      copyCanvas.destroy();
    };
    const button = bottom.querySelector('[data-copy-next]');
    button.addEventListener('click', () => {
      if (!copyCanvas.hasInk()) return;
      copies += 1;
      if (copies === 1) {
        copyCanvas.clear();
        copyCanvas.showAnswer(target);
        button.textContent = '2回目を書いた';
        return;
      }
      copyCanvas.destroy();
      cleanupCurrent = previousCleanup;
      renderNextButton(session);
    });
  }

  function renderResult(session) {
    cleanup();
    const field = fieldDefinition(session.fieldId);
    const firstAttempts = session.results.filter((result) => !result.isImmediateRetry).slice(0, session.baseCount);
    const summary = scoreField(session.fieldId, firstAttempts);
    const endedAt = Date.now();
    updateState((state) => {
      state.stats.sessions = Array.isArray(state.stats.sessions) ? state.stats.sessions : [];
      state.stats.sessions.push({
        at: new Date(endedAt).toISOString(), type: 'drill', field: session.fieldId,
        count: summary.count, correct: summary.correct, wrong: summary.wrong,
        seconds: Math.max(1, Math.round((endedAt - session.startedAt) / 1000))
      });
      state.stats.totalStudySeconds = (Number(state.stats.totalStudySeconds) || 0) + Math.round((endedAt - session.startedAt) / 1000);
      return state;
    });
    recordDrillAchievement(session.fieldId, summary).catch(() => undefined);
    const completedSession = {
      at: new Date(endedAt).toISOString(), type: 'drill', field: session.fieldId,
      count: summary.count, correct: summary.correct, wrong: summary.wrong,
      seconds: Math.max(1, Math.round((endedAt - session.startedAt) / 1000))
    };
    window.dispatchEvent(new CustomEvent('k4:session-complete', { detail: completedSession }));
    outlet.innerHTML = `
      <section class="card drill-result">
        <p class="page-eyebrow">${field.label}・10問ドリル</p>
        <h1>${summary.correct}<small> / ${summary.count}問</small></h1>
        <div class="result-meter"><span style="width:${Math.round(summary.accuracy * 100)}%"></span></div>
        <p>${summary.accuracy >= .8 ? 'よく身についています。' : 'まちがえた問題は復習に入りました。'}</p>
        <div class="button-row"><button class="primary-button" type="button" data-retry>もう1セット</button><button class="secondary-button" type="button" data-fields>分野を選ぶ</button></div>
      </section>`;
    outlet.querySelector('[data-retry]').addEventListener('click', () => startSession(session.fieldId));
    outlet.querySelector('[data-fields]').addEventListener('click', renderFieldPicker);
  }

  renderFieldPicker();
  return ()=>{generation+=1;cleanup();};
}
