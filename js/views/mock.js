// 漢検まなび帖 — 級別構成に対応する模擬検定
import { loadExamConfig, loadQuestions } from '../data.js';
import { createKanaPad } from '../kanapad.js';
import { mountWritingGrid } from '../handwrite-grid.js';
import { FIELD_DEFINITIONS, fieldDefinition, getExamDefinition, isAnswerCorrect, scoreMock } from '../scoring.js';
import { getGradeProfile } from '../grade-runtime.js';
import { loadState, updateState } from '../store.js';
import { recordSrsResult } from '../srs.js';
import { registerRetry } from '../retry24.js';
import { drillAnswerPolicy } from '../drill-training.js';
import { inspectMockPools,checkSavedMock,buildMockReview,remainingAt } from '../mock-audit.js';
import {
  buildMockQuestionSet,
  questionIdsForHistory,
  questionRefsForSession,
  restoreQuestionsFromRefs
} from '../mock-selection.js';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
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
  const entries = await Promise.all(FIELD_DEFINITIONS.map(async (field) => [
    field.id,
    await loadQuestions(field.id).catch(() => null)
  ]));
  return Object.fromEntries(entries);
}

export function renderMock({ outlet, signal }) {
  const profile = getGradeProfile();
  const exam = getExamDefinition();
  const examSeconds = Math.max(60, Number(exam.durationMinutes || 60) * 60);
  let timer = 0;
  let answerCleanup = null;
  let activeSession = null;
  let completing = false;
  let generation = 0, disposed=false;
  const live = n=>!disposed&&!signal?.aborted&&n===generation;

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
        durationSeconds: activeSession.durationSeconds,
        index: activeSession.index,
        answered: activeSession.answered,
        questionRefs: questionRefsForSession(activeSession.questions),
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
    const current=++generation;
    const saved = loadState().mockInProgress;
    outlet.innerHTML = `
      <section class="mock-intro" aria-labelledby="mock-title">
        <div class="mock-hero card">
          <p class="page-eyebrow">漢検${profile.label}・本番と同じ${exam.durationMinutes}分</p>
          <h1 id="mock-title">${exam.gradeReadingScopeVerified===false?'練習検定':'模擬検定'}</h1>
          <p class="mock-lead">練習する分野は${exam.fields.length}分野。本番の基準は${exam.totalPoints}点満点です。静かな場所で、時間を計って取り組みましょう。</p>
          <dl class="mock-facts"><div><dt>制限時間</dt><dd>${exam.durationMinutes}分</dd></div><div><dt>合格ライン</dt><dd>${exam.passScore}点</dd></div><div><dt>出題</dt><dd>${exam.fields.length}分野</dd></div></dl>
          <p class="sample-notice">準備済みの問題プールから出題し、直近3回との重複を避けます。教材の確認中や未完答の分野がある場合は練習検定として記録し、合否判定は行いません。</p>
          <div data-mock-audit role="status"><p>教材の収録状況を確認しています。</p></div>
          <div class="button-row">
            ${saved ? '<button type="button" class="primary-button" data-resume>保存した続きから再開</button><button type="button" class="secondary-button" data-new>新しい検定練習を始める</button>' : '<button type="button" class="primary-button" data-new>時間を計って練習する</button>'}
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
    loadPools().then(pools=>{
      if(!live(current))return;
      const info=inspectMockPools(exam,pools),host=outlet.querySelector('[data-mock-audit]');
      host.innerHTML=`<section class="mock-audit"><h2>出題できる教材</h2><p><strong>${info.planned} / ${info.required}問</strong>・${info.plannedPoints} / ${exam.totalPoints}点分</p>${info.missing?'<p role="status">一部の教材を取得できていません。未取得の分野は0問と区別します。</p>':''}<details><summary>分野ごとの問題数を見る</summary><div class="mock-score-table">${info.fields.map(f=>`<div><span>${escapeHtml(f.label)}</span><strong>${f.available===null?'未取得':f.planned+' / '+f.required+'問'}</strong><small>${f.available===null?'通信状況を確認':('収録 '+f.available+'問・校閲前等 '+f.flags+'問')}</small></div>`).join('')}</div></details><p class="source-note">校閲前・要確認の教材を含む場合があります。フラグのない問題も全件校閲済みとは限りません。</p></section>`;
    }).catch(()=>{if(live(current))outlet.querySelector('[data-mock-audit]').textContent='教材の状況を確認できませんでした。';});
  }

  function showLoadError(message, retry) {
    outlet.innerHTML='<section class="empty-state" role="alert"><div><h1>検定練習を開けませんでした</h1><p>'+escapeHtml(message)+'</p><p>保存済みの中断記録は削除していません。</p><div class="button-row"><button class="primary-button" type="button" data-mock-retry>もう一度試す</button><button class="secondary-button" type="button" data-mock-intro>検定トップへ</button></div></div></section>';
    outlet.querySelector('[data-mock-retry]').addEventListener('click',retry);
    outlet.querySelector('[data-mock-intro]').addEventListener('click',renderIntro);
  }

  async function startNewSession() {
    const current=++generation;
    outlet.innerHTML = '<section class="loading-card" role="status">模擬検定を準備しています</section>';
    let config,pools;
    try{[config,pools]=await Promise.all([loadExamConfig(),loadPools()]);}catch(_error){if(live(current))showLoadError('教材の読み込みに失敗しました。',startNewSession);return;}
    if(!live(current))return;
    const questions = buildMockQuestionSet(config, pools, loadState().mockScores);
    if (!questions.length){showLoadError('出題できる教材がありません。',startNewSession);return;}
    activeSession = {
      id: `mock-${Date.now()}`,
      remainingSeconds: Number(config.durationMinutes || 60) * 60,
      durationSeconds: Number(config.durationMinutes || 60) * 60,
      index: 0,
      answered: false,
      questions,
      results: [],
      startedAt: new Date().toISOString()
    };
    persistSession();
    renderCurrent();
    startTimer();
  }

  async function resumeSession() {
    const current=++generation;
    outlet.innerHTML = '<section class="loading-card" role="status">続きの問題を準備しています</section>';
    const saved = loadState().mockInProgress;
    if (!saved) {
      renderIntro();
      return;
    }
    const refs = Array.isArray(saved.questionRefs) ? saved.questionRefs : [];
    if(!refs.length){showLoadError('この旧形式の中断記録には問題参照がありません。',resumeSession);return;}
    let pools;
    try{pools=await loadPools();}catch(_error){if(live(current))showLoadError('教材の読み込みに失敗しました。',resumeSession);return;}
    if(!live(current))return;
    const questions=restoreQuestionsFromRefs(refs,pools);
    const status=checkSavedMock(saved,questions);
    if(status!=='ready'){
      showLoadError(status==='unavailable'?'保存時の問題をすべて取得できません。通信状況や教材の版を確認してください。':'中断記録の構造を確認できません。設定から記録のバックアップを保存できます。',resumeSession);
      return;
    }
    // 読み込み中に他の操作で記録が変わった場合は古い内容で上書きしない。
    if(JSON.stringify(loadState().mockInProgress)!==JSON.stringify(saved)){showLoadError('読み込み中に中断記録が変更されました。',resumeSession);return;}
    activeSession={...saved,index:Number(saved.index),answered:Boolean(saved.answered)||saved.results?.length>Number(saved.index),questions,results:Array.isArray(saved.results)?saved.results:[],remainingSeconds:saved.remainingSeconds,durationSeconds:Math.max(60,Number(saved.durationSeconds)||examSeconds)};
    if(activeSession.remainingSeconds===0){finishExam();return;}
    renderCurrent();
    startTimer();
  }

  function startTimer() {
    clearTimer();
    updateTimerDisplay();
    const deadline=performance.now()+activeSession.remainingSeconds*1000;
    timer = window.setInterval(() => {
      if (!activeSession||disposed||signal?.aborted) return;
      const previous=activeSession.remainingSeconds;
      activeSession.remainingSeconds=remainingAt(deadline,performance.now());
      updateTimerDisplay();
      if (Math.floor(previous/15)!==Math.floor(activeSession.remainingSeconds/15)) persistSession();
      if (activeSession.remainingSeconds <= 0) finishExam();
    }, 1000);
  }

  function updateTimerDisplay() {
    const element = outlet.querySelector('[data-mock-timer]');
    if (!element || !activeSession) return;
    element.textContent = timeText(activeSession.remainingSeconds);
    element.classList.toggle('is-low', activeSession.remainingSeconds <= Math.min(600, Math.round(activeSession.durationSeconds * .2)));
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
          ${['original-draft', 'original-reading-draft'].includes(question.sourceEvidence) ? '<p class="reading-scope-note">独自練習問題・校閲前</p>' : ''}
            ${question.needsReview ? '<p class="reading-scope-note">辞書の部首分類を使っています。漢検での分類は確認中です。</p>' : ''}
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
    if (activeSession.answered) {
      outlet.querySelector('[data-mock-answer]').innerHTML = '<p class="feedback is-correct">解答済みです。次の問題へ進んでください。</p>';
      renderNextButton();
    } else {
      answerCleanup = renderAnswer(question);
    }
    updateTimerDisplay();
  }

  function nextWithResult(question, result) {
    if (!activeSession || activeSession.answered) return;
    const stored = { field: question.field, itemId: question.id, ...result };
    activeSession.results.push(stored);
    if (!result.correct) {
      const id=`question:${question.id}`,rating=result.rating||'wrong';
      if(drillAnswerPolicy(loadState(),id,rating)==='record'){
        recordSrsResult(id,rating);
        if(rating!=='again')registerRetry(id,question.field);
      }
    }
    activeSession.answered = true;
    persistSession();
    renderNextButton();
  }

  function renderNextButton() {
    const bottom = outlet.querySelector('[data-mock-bottom]');
    bottom.innerHTML = `<button type="button" class="primary-button" data-mock-next>${activeSession.index === activeSession.questions.length - 1 ? '採点する' : '次の問題へ'}</button>`;
    bottom.querySelector('[data-mock-next]').addEventListener('click', () => {
      if (activeSession.index >= activeSession.questions.length - 1) finishExam();
      else {
        activeSession.answered = false;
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
    });
    return () => pad.destroy();
  }

  function renderWritingAnswer(question, area) {
    const target = Array.isArray(question.answer) ? question.answer[0] : question.answer;
    area.innerHTML = `<div class="writing-stage"><canvas class="handwrite-canvas drill-canvas" width="320" height="320" aria-label="手書き回答欄"></canvas><div class="canvas-tools"><button type="button" class="tool-button" data-undo>一画もどす</button><button type="button" class="tool-button" data-clear>全部消す</button></div></div><button type="button" class="primary-button mock-confirm" data-reveal>答えを見る</button><div class="self-score" hidden><p>見本とくらべて採点しましょう</p><div class="score-buttons"><button type="button" data-score="good" class="score-good">○<span>完璧</span></button><button type="button" data-score="again" class="score-again">△<span>惜しい</span></button><button type="button" data-score="wrong" class="score-wrong">×<span>まだ</span></button></div></div>`;
    const canvas = mountWritingGrid(area, target);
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
    const elapsedSeconds = Math.max(0, activeSession.durationSeconds - Math.max(0, activeSession.remainingSeconds));
    updateState((state) => {
      delete state.mockInProgress;
      state.mockScores.push({
        date: localDateText(completedAt),
        total: score.total,
        possible: score.possible,
        availablePoints: score.availablePoints,
        complete: score.complete,
        byField: score.byField,
        seconds: elapsedSeconds,
        questionIds: questionIdsForHistory(activeSession.questions)
      });
      state.stats.sessions.push({ at: completedAt.toISOString(), type: 'mock', field: 'all', count: activeSession.results.length, correct: activeSession.results.filter((item) => item.correct).length, wrong: activeSession.results.filter((item) => !item.correct).length, seconds: elapsedSeconds });
      state.stats.totalStudySeconds = (Number(state.stats.totalStudySeconds) || 0) + elapsedSeconds;
      return state;
    });
    window.dispatchEvent(new CustomEvent('k4:mock-complete', { detail: { score, date: localDateText(completedAt) } }));
    renderResult(score, resultsByField,buildMockReview(activeSession.questions,activeSession.results));
    activeSession = null;
  }

  function renderResult(score, resultsByField,review) {
    const displayPossible = score.complete ? score.possible : score.availablePoints;
    const resultMessage = score.complete
      ? score.passed ? '合格圏です' : `合格まであと${Math.max(0, exam.passScore - score.total)}点`
      : '教材の確認中または未完答の分野があるため、今回は合否を判定しません';
    outlet.innerHTML = `
      <section class="mock-results" aria-labelledby="mock-result-title">
        <article class="card mock-score-card">
          ${score.complete ? '' : '<span class="practice-label">練習検定</span>'}
          <p class="page-eyebrow">${score.complete ? '模擬検定' : '準備済み分野'} 結果</p><h1 id="mock-result-title">${score.total}<small> / ${displayPossible}点</small></h1>
          <p class="pass-label ${score.complete && score.passed ? 'is-pass' : ''}">${resultMessage}</p>
          ${score.complete ? '' : `<p class="practice-exam-note">本番の基準は${exam.totalPoints}点満点です。全分野の教材と読みの範囲を確認し、最後まで解答できた模試では合格目安を表示します。</p>`}
        </article>
        <article class="card mock-table-card"><h2>分野別スコア</h2><div class="mock-score-table">
          ${FIELD_DEFINITIONS.map((field) => { const possible = field.count * field.pointsEach; const answered = resultsByField[field.id].length; return `<div class="${answered < field.count ? 'is-unavailable' : ''}"><span>${field.number} ${field.label}</span><strong>${score.byField[field.id]} / ${possible}</strong><small>${answered < field.count ? `${answered} / ${field.count}問を実施` : `${resultsByField[field.id].filter((item) => item.correct).length}問正解`}</small></div>`; }).join('')}
        </div><div class="button-row"><a class="primary-button" href="#/review">まちがいを復習</a><button type="button" class="secondary-button" data-back-mock>模試トップへ</button></div></article>
        <article class="card mock-table-card"><h2>今回の振り返り</h2><p>誤答 ${review.filter(x=>x.status==='wrong').length}問・未解答 ${review.filter(x=>x.status==='unanswered').length}問</p><p class="source-note">この一覧は結果画面を開いている間だけ確認できます。記録には従来の得点・問題IDを保存し、未解答は誤答キューに追加しません。</p>
          ${review.length?`<div class="mock-review-list">${review.map(q=>`<details><summary>第${q.number}問・${q.status==='unanswered'?'未解答':'誤答'}｜${escapeHtml(fieldDefinition(q.field)?.label||q.field)}</summary><p>${escapeHtml(q.prompt)}</p><p><strong>答え：${q.answer.map(escapeHtml).join('／')}</strong></p>${q.status==='wrong'&&q.given!=null?`<p>自分の解答：${escapeHtml(({good:'○',again:'△',wrong:'×'})[q.given]||q.given)}</p>`:''}<p>${escapeHtml(q.explanation)}</p>${q.draft?'<p class="reading-scope-note">独自問題・校閲前または要確認</p>':''}</details>`).join('')}</div>`:'<p>今回の問題はすべて正解しました。</p>'}
        </article>
      </section>`;
    outlet.querySelector('[data-back-mock]').addEventListener('click', () => { completing = false; renderIntro(); });
  }

  renderIntro();
  return () => {
    clearTimer();
    stopAnswerUi();
    persistSession('paused');
    disposed=true;generation+=1;activeSession=null;
  };
}
