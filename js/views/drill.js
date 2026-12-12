// 漢検4級アプリ — 10分野を10問ずつ練習するドリル
import { fieldPreview } from '../action-cards.js';
import { loadExamConfig, loadQuestions } from '../data.js';
import { createKanaPad } from '../kanapad.js';
import { mountWritingGrid } from '../handwrite-grid.js';
import { DRILL_FIELD_DEFINITIONS, fieldDefinition, isAnswerCorrect, scoreField } from '../scoring.js';
import { loadState, updateState } from '../store.js';
import { questionBuckets, selectDrillQuestions, summarizeDrillField, recommendDrillField, drillAnswerPolicy, badgeEligible } from '../drill-training.js';
import { recordSrsResult } from '../srs.js';
import { registerRetry } from '../retry24.js';
import { recordDrillAchievement } from '../gamify-runtime.js';
import { buildDrillReview } from '../drill-review.js';
import { mountDrillReview } from './drill-review.js';

const TRAINING_MODES = { mixed:['おすすめ','苦手・未練習・復習を組み合わせる'], fresh:['はじめて','まだ解いていない問題を練習'], weak:['苦手特訓','前に間違えた問題を練習'] };
const KOUSEI_RULES = [
  ['同義', '似た意味を重ねる', '道路・永久'],
  ['対義', '反対の意味を組み合わせる', '上下・増減'],
  ['修飾', '上の字が下の字を詳しくする', '清流・古城'],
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
      <span><strong>${escapeHtml(field.label)}</strong><span class="field-verb">${escapeHtml(preview.verb)}</span><small data-field-count>教材数確認中</small></span>
      <span class="field-arrow" aria-hidden="true">›</span>
    </button>`;
  }).join('');
}

export function renderDrill({ outlet, signal }) {
  let cleanupCurrent = null;
  let generation = 0;
  let mode = 'mixed', limit = 10;

  function cleanup() {
    if (typeof cleanupCurrent === 'function') cleanupCurrent();
    cleanupCurrent = null;
  }

  function renderFieldPicker() {
    cleanup();
    const current=++generation;
    const pools={};
    outlet.innerHTML = `
      <section aria-labelledby="drill-title">
        <div class="page-heading"><div><p class="page-eyebrow">目的に合わせて練習</p><h1 id="drill-title">分野別ドリル</h1></div><a class="secondary-button" href="#/review">今日の復習へ</a></div>
        <a class="card supplement-entry" href="#/adaptive"><strong>おすすめ総合練習</strong><span>苦手・未練習・復習を複数分野から選ぶ</span><small>参考練習・得点や復習予約は変更しません</small></a>
        <article class="card plan-controls drill-options">
          <h2>1. 練習のしかたを選ぶ</h2>
          <div class="plan-options" role="group" aria-label="練習コース">${Object.entries(TRAINING_MODES).map(([id,[title,detail]])=>`<button type="button" data-training-mode="${id}"><strong>${title}</strong><small>${detail}</small></button>`).join('')}</div>
          <h2>2. 問題数を選ぶ</h2>
          <div class="plan-options" role="group" aria-label="問題数">${[5,10,20].map(n=>`<button type="button" data-training-limit="${n}">${n}問</button>`).join('')}</div>
          <p class="source-note">24時間リトライ・要注意の問題は今日の復習で扱います。おすすめ10問を10問完了したセットがバッジ集計の対象です。少ないときは実数で練習します。</p>
        </article>
        <div data-drill-recommend aria-live="polite"><p>分野ごとの記録を確認しています。</p></div>
        <h2 class="drill-field-heading">3. 分野を選んでスタート</h2>
        <div class="field-grid">${fieldCards()}</div>
        <a class="card supplement-entry" href="#/supplement"><strong>もっと練習する</strong><span>読み・対語・熟語の構成・四字熟語・一字訂正</span><small>参考練習・学習記録には入りません</small></a>
      </section>`;
    function refresh(){
      if(current!==generation||signal?.aborted)return;
      const state=loadState();
      outlet.querySelectorAll('[data-training-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.trainingMode===mode)));
      outlet.querySelectorAll('[data-training-limit]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.trainingLimit)===limit)));
      outlet.querySelectorAll('[data-field]').forEach(button=>{
        const field=button.dataset.field, data=pools[field], count=button.querySelector('[data-field-count]');
        const history=summarizeDrillField(state.stats?.sessions,field);
        const progress=history.accuracy===null?'正答率：記録不足（'+history.answered+'問）':'直近の正答率：'+Math.round(history.accuracy*100)+'％（'+history.answered+'問）';
        if(!Array.isArray(data)){
          button.disabled=data===null;
          count.textContent=(data===null?'教材未取得':'教材数確認中')+' ・ '+progress;
        }else{
          const b=questionBuckets(data,state), available=mode==='weak'?b.weak.length:mode==='fresh'?b.fresh.length:b.total-b.blocked;
          button.disabled=!available;
          count.textContent=(available?Math.min(limit,available)+'問から開始・候補 '+available+'問':b.total?'このコースの対象問題なし':'教材準備中')+' ・ 未練習 '+b.fresh.length+'問 ・ 苦手 '+b.weak.length+'問 ・ '+progress;
        }
        button.classList.toggle('is-unavailable',button.disabled);
      });
      const rec=recommendDrillField(DRILL_FIELD_DEFINITIONS,pools,state,mode);
      const host=outlet.querySelector('[data-drill-recommend]');
      const pending=DRILL_FIELD_DEFINITIONS.some(f=>!Object.prototype.hasOwnProperty.call(pools,f.id));
      host.innerHTML=rec?`<article class="card drill-recommend"><div><p class="page-eyebrow">次のおすすめ</p><h2>${escapeHtml(rec.label)}</h2><p>${escapeHtml(rec.reason)}</p></div><button class="primary-button" type="button" data-recommended-field="${escapeHtml(rec.id)}">この分野を練習する</button></article>`:`<p class="source-note">${pending?'教材を確認しています。':mode==='weak'?'このコースの苦手問題はありません。今日の復習やおすすめコースへ。':'この条件で練習できる問題がありません。コースを変更してください。'}</p>`;
      host.querySelector('[data-recommended-field]')?.addEventListener('click',()=>startSession(rec.id));
    }
    outlet.querySelectorAll('[data-training-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.trainingMode;refresh();}));
    outlet.querySelectorAll('[data-training-limit]').forEach(b=>b.addEventListener('click',()=>{limit=Number(b.dataset.trainingLimit);refresh();}));
    outlet.querySelectorAll('[data-field]').forEach(b=>b.addEventListener('click',()=>startSession(b.dataset.field)));
    refresh();
    Promise.all(DRILL_FIELD_DEFINITIONS.map(async f=>{
      pools[f.id]=await loadQuestions(f.id).catch(()=>null);
    })).then(refresh).catch(()=>undefined);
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
    const questions = selectDrillQuestions(shuffled(pool),loadState(),mode,limit).map(question=>({ ...question, immediateAttempt:0 }));
    if (!questions.length) {
      const rules = rulesPanel(fieldId);
      outlet.innerHTML = `<section class="drill-layout ${rules ? 'has-rules' : ''}">${rules}<div class="empty-state"><div><h1>この条件で練習できる問題がありません</h1><p>コースを変えるか、今日の復習へ進みましょう。</p><a class="secondary-button" href="#/review">今日の復習へ</a><button class="secondary-button" data-back>分野選択へ</button></div></div></section>`;
      outlet.querySelector('[data-back]').addEventListener('click', renderFieldPicker);
      return;
    }
    const session = {
      fieldId,
      trainingMode:mode,
      requestedCount:limit,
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
          <div><span>${field.number}</span> ${field.label}<small class="drill-mode-label">${TRAINING_MODES[session.trainingMode][0]}・${session.baseCount}問</small></div>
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
      const id=`question:${question.id}`,policy=drillAnswerPolicy(loadState(),id,result.rating);
      if(policy==='record'){
        recordSrsResult(id,result.rating);
        if(hardWrong)registerRetry(id,session.fieldId);
      }
      if(hardWrong&&policy!=='blocked')session.questions.push({...question,immediateAttempt:1});
    }
    const feedback = outlet.querySelector('.feedback');
    feedback.hidden = false;
    feedback.className = `feedback ${result.correct ? 'is-correct' : 'is-wrong'}`;
    feedback.innerHTML = `
      <strong>${result.correct ? '正解です' : result.rating === 'again' ? 'あと少しです' : 'ここで覚えよう'}</strong>
      <p>答え：${escapeHtml(answerText(question))}</p>
      <p>${escapeHtml(question.explanation || '')}</p>`;
    if (isImmediateRetry && hardWrong && !question.choices?.length && question.mode!=='kana' && session.fieldId!=='yomi') {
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
    const target = answerText(question);
    let copies = 0;
    bottom.innerHTML = `
      <div class="copy-twice" aria-label="答えを2回書いて覚える">
        <strong>解説を読んで、答えを2回書こう</strong>
        <p>1回ずつ、形を確かめながら書きます。</p>
        <canvas class="handwrite-canvas copy-canvas" width="240" height="240" aria-label="${escapeHtml(target)}の書き直し欄"></canvas>
        <button type="button" class="primary-button" data-copy-next>1回目を書いた</button>
      </div>`;
    const copyCanvas = mountWritingGrid(bottom,target);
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
    if (session.completed || signal?.aborted) return;
    session.completed = true;
    cleanup();
    const field = fieldDefinition(session.fieldId);
    const firstAttempts = session.results.filter((result) => !result.isImmediateRetry).slice(0, session.baseCount);
    const summary = scoreField(session.fieldId, firstAttempts);
    const reviewRows = buildDrillReview(session);
    const endedAt = Date.now();
    updateState((state) => {
      state.stats.sessions = Array.isArray(state.stats.sessions) ? state.stats.sessions : [];
      state.stats.sessions.push({
        at: new Date(endedAt).toISOString(), type: 'drill', field: session.fieldId, trainingMode:session.trainingMode,
        count: summary.count, correct: summary.correct, wrong: summary.wrong,
        seconds: Math.max(1, Math.round((endedAt - session.startedAt) / 1000))
      });
      state.stats.totalStudySeconds = (Number(state.stats.totalStudySeconds) || 0) + Math.round((endedAt - session.startedAt) / 1000);
      return state;
    });
    if(badgeEligible(session.trainingMode,session.requestedCount,summary.count))recordDrillAchievement(session.fieldId,summary).catch(()=>undefined);
    const completedSession = {
      at: new Date(endedAt).toISOString(), type: 'drill', field: session.fieldId, trainingMode:session.trainingMode,
      count: summary.count, correct: summary.correct, wrong: summary.wrong,
      seconds: Math.max(1, Math.round((endedAt - session.startedAt) / 1000))
    };
    window.dispatchEvent(new CustomEvent('k4:session-complete', { detail: completedSession }));
    outlet.innerHTML = `
      <section class="card drill-result">
        <p class="page-eyebrow">${field.label}・${TRAINING_MODES[session.trainingMode][0]}</p>
        <h1>${summary.correct}<small> / ${summary.count}問</small></h1>
        <div class="result-meter"><span style="width:${Math.round(summary.accuracy * 100)}%"></span></div>
        <p>${summary.accuracy >= .8 ? '今回の練習はよくできました。' : '解説と今日の復習で、もう一度確かめましょう。'}</p><p class="source-note">初回回答の結果です。解き直しは点数に含めません。${badgeEligible(session.trainingMode,session.requestedCount,summary.count)?'バッジ集計対象です。':'このセットはバッジ集計対象外です。'}</p>
        <div class="button-row">${reviewRows.length ? `<button class="primary-button" type="button" data-show-drill-review>間違いを見直す（${reviewRows.length}問）</button>` : '<p class="drill-review-perfect">初回の間違いはありませんでした。</p>'}<button class="${reviewRows.length ? 'secondary-button' : 'primary-button'}" type="button" data-retry>もう1セット</button><button class="secondary-button" type="button" data-fields>分野を選ぶ</button></div>
        <div data-drill-review-host></div>
      </section>`;
    mountDrillReview({host:outlet.querySelector('[data-drill-review-host]'),toggle:outlet.querySelector('[data-show-drill-review]'),rows:reviewRows,signal});
    outlet.querySelector('[data-retry]').addEventListener('click', () => startSession(session.fieldId));
    outlet.querySelector('[data-fields]').addEventListener('click', renderFieldPicker);
  }

  renderFieldPicker();
  return ()=>{generation+=1;cleanup();};
}
