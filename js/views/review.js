// 復習と分野別の苦手集中特訓を表示する。
import {focusFieldCounts} from '../recovery-lab.js';
import {mapTarget} from '../weakness-analysis.js';
import {DRILL_FIELD_DEFINITIONS} from '../scoring.js';
// 漢検4級アプリ — 24時間リトライを最優先する弱点復習
import { createHandwriteCanvas } from '../handwrite.js';
import { mountWritingGrid } from '../handwrite-grid.js';
import { createKanaPad } from '../kanapad.js';
import { getFocusCandidates, chooseFocusSet, focusAnswerPolicy, markFocusPractice } from '../focus-training.js';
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

export async function renderFocus({outlet,signal}) {
  outlet.innerHTML='<section class="loading-card" role="status">苦手な問題を探しています</section>';
  const state=loadState(),entries=getFocusCandidates(state),allQuestions=await resolveLearningItems(entries);
  const params=new URLSearchParams(location.hash.split('?')[1]||''),rawChar=params.get('char')||'',char=/^\p{Script=Han}$/u.test(rawChar)?rawChar:'';
  const questions=char?allQuestions.filter(q=>mapTarget(q)===char):allQuestions;
  if(signal?.aborted)return;
  let sessionCleanup=null,starting=false;
  const fieldCounts=focusFieldCounts(questions),labels=new Map(DRILL_FIELD_DEFINITIONS.map(f=>[f.id,f.label]));
  const requested=new URLSearchParams(location.hash.split('?')[1]||'').get('field');
  if(labels.has(requested)&&!fieldCounts.has(requested))fieldCounts.set(requested,0);
  let selected=fieldCounts.has(requested)?requested:'all';
  const blocked=(state.retryQueue||[]).length+(state.requireRelearn||[]).length;
  outlet.innerHTML=`<section class="plan-page" aria-labelledby="focus-title">
    <div class="page-heading"><div><p class="page-eyebrow">間違いから学ぶ</p><h1 id="focus-title">苦手集中特訓</h1></div><a class="secondary-button" href="#/home">ホームへ</a></div>
    <article class="card plan-overview"><div class="focus-preview" aria-hidden="true"><span>△</span><b>思い出す</b><span>○</span></div>
    <h2>${char?escapeHtml(char)+' の特訓：':''}特訓できる問題 ${questions.length}問</h2>
    ${char?'<a class="secondary-button" href="#/focus">すべての漢字から選び直す</a>':''}
    <p>過去の誤答や「惜しい」の記録から、未習得の問題を優先します。今日まだ特訓していない問題が先に出ます。</p>
    <p>24時間リトライ・要注意の学び直しは通常の復習で扱い、期限を守ります。${blocked?' 現在'+blocked+'件のリトライ・学び直しが登録されています。':''}</p>
    <h3>どの分野を特訓する？</h3><div class="plan-options" data-focus-fields role="group" aria-label="特訓する分野"></div><div data-focus-sets aria-live="polite"></div>
    ${entries.length!==allQuestions.length?`<p class="source-note">教材から解決できた${allQuestions.length}問だけが対象です。未取得・削除済みの問題は出題しません。</p>`:''}
    <div class="button-row"><a class="secondary-button" href="#/review">今日の復習へ</a><a class="secondary-button" href="#/worksheet?mode=review">苦手プリントを作る</a><a class="secondary-button" href="#/drill">分野別ドリルへ</a></div></article></section>`;
  function drawFocus(){
    const fieldHost=outlet.querySelector('[data-focus-fields]'),setHost=outlet.querySelector('[data-focus-sets]');
    fieldHost.innerHTML=[['all',questions.length],...fieldCounts].map(([id,count])=>'<button type="button" data-focus-field="'+escapeHtml(id)+'" aria-pressed="'+(id===selected)+'">'+escapeHtml(id==='all'?'すべて':labels.get(id)||'その他の分野')+'<br>'+count+'問</button>').join('');
    const count=selected==='all'?questions.length:fieldCounts.get(selected)||0;
    setHost.innerHTML=count?'<h3>何問に取り組む？</h3><div class="focus-options">'+[5,10,20].filter((n,i,a)=>i===0||count>a[i-1]).map(n=>'<button type="button" class="focus-size" data-focus-size="'+n+'"><strong>'+Math.min(n,count)+'問</strong><span>苦手問題を解く ›</span></button>').join('')+'</div>':'<p class="plan-status">この条件で特訓できる問題はありません。</p>';
    fieldHost.querySelectorAll('[data-focus-field]').forEach(button=>button.addEventListener('click',()=>{if(starting)return;selected=button.dataset.focusField;drawFocus();fieldHost.querySelector('[aria-pressed=true]')?.focus();}));
    setHost.querySelectorAll('[data-focus-size]').forEach(button=>button.addEventListener('click',async()=>{
    if(starting||signal?.aborted)return;starting=true;
    outlet.querySelectorAll('[data-focus-size]').forEach(b=>b.disabled=true);
    try {
      const latest=loadState(),allowed=new Set(getFocusCandidates(latest).map(x=>x.itemId));
      const set=chooseFocusSet(questions.filter(q=>allowed.has(q.itemId)&&(selected==='all'||q.field===selected)),Number(button.dataset.focusSize));
      sessionCleanup=await renderReview({outlet,signal,focusQuestions:set});
      if(signal?.aborted&&typeof sessionCleanup==='function')sessionCleanup();
    }catch(_error){
      if(signal?.aborted)return;
      outlet.innerHTML='<section class="empty-state" role="alert"><div><h1>特訓を開けませんでした</h1><p>記録と教材の読み込みを確認してください。</p><a class="primary-button" href="#/home">ホームへ戻る</a></div></section>';
    }
    }));
  }
  drawFocus();
  return ()=>{if(typeof sessionCleanup==='function')sessionCleanup();};
}

export async function renderReview({ outlet, signal, focusQuestions=null }) {
  outlet.innerHTML = '<section class="loading-card" role="status">復習する問題を集めています</section>';
  const focusMode=Array.isArray(focusQuestions);
  const state = loadState();
  const attention = getRequireRelearnItems(state);
  const retryDue = getDueRetries(Date.now(), state);
  const blockedIds = new Set([...(state.retryQueue || []).map((item) => item.itemId), ...attention.map((item) => item.itemId)]);
  const regularDue = getDueItems(new Date(), state, { excludeIds: blockedIds });
  const entries = [
    ...attention.map((item) => ({ ...item, queueType: 'relearn' })),
    ...retryDue.map((item) => ({ ...item, queueType: 'retry24' })),
    ...regularDue.map((item) => ({ ...item, queueType: 'srs' }))
  ].slice(0, DAILY_REVIEW_LIMIT);
  const [questions, examConfig] = await Promise.all([focusMode?Promise.resolve(focusQuestions):resolveLearningItems(entries), loadExamConfig()]);
  if(signal?.aborted)return;
  const readingScopeUnverified = examConfig.gradeReadingScopeVerified === false;

  if (!questions.length) {
    outlet.innerHTML = `
      <section class="review-empty card">
        <p class="review-empty-mark" aria-hidden="true">済</p>
        <p class="page-eyebrow">${focusMode?'苦手集中特訓':'今日の復習'}</p><h1>${focusMode?'特訓する問題がありません':'復習キューは空です'}</h1>
        <p>いま覚え直す問題はありません。新しい漢字のステップへ進めます。</p>
        <div class="button-row"><a class="primary-button" href="#/${focusMode?'drill':'step'}">${focusMode?'分野別ドリルへ':'新出漢字へ'}</a>${focusMode?'':'<a class="secondary-button" href="#/focus">苦手集中特訓へ</a>'}<a class="secondary-button" href="#/home">ホームへ</a></div>
      </section>`;
    return undefined;
  }

  let index = 0;
  let answered=false;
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
    answered=false;
    outlet.innerHTML = `
      <section class="review-session" aria-labelledby="review-question">
        <header class="review-header">
          <div><p class="page-eyebrow">${question.queueType === 'relearn' ? '要注意の再導入' : question.queueType === 'retry24' ? '24時間後の学び直し' : focusMode?'過去の誤答を集中練習':'いつもの復習'}</p><h1>${focusMode?'苦手集中特訓':'弱点復習'}</h1></div>
          <div class="question-progress"><span>${index + 1}</span> / ${questions.length}</div>
        </header>
        <div class="progress-track"><span style="width:${((index + 1) / questions.length) * 100}%"></span></div>
        <article class="card review-question-card">
          ${question.queueType === 'relearn' ? '<span class="retry-priority-label">3回むずかしかった要注意問題</span>' : question.queueType === 'retry24' ? '<span class="retry-priority-label">昨日までにまちがえた問題</span>' : ''}
          ${focusMode?`<p class="source-note">選ばれた理由：${escapeHtml(question.queueMeta?.reason||'苦手な問題')}</p>`:''}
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
    if(answered||signal?.aborted)return;
    answered=true;
    results.push({ itemId: question.itemId, ...result });
    let retryStatus = '';
    if (focusMode) {
      const now=new Date(),policy=focusAnswerPolicy(loadState(),question.itemId,result.rating,now);
      if(policy==='record'){
        recordSrsResult(question.itemId,result.rating,now);
        if(result.rating==='wrong')registerRetry(question.itemId,question.field,now.getTime());
      }
      if(policy!=='blocked')updateState(current=>markFocusPractice(current,question.itemId,result.rating,now));
    } else if (question.queueType === 'relearn') {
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
    const session = { at: new Date(endedAt).toISOString(), type: focusMode?'focus':retryDue.length ? 'retry24' : 'review', field: 'mixed', count: results.length, correct: results.filter((item) => item.correct).length, wrong: results.filter((item) => !item.correct).length, seconds: Math.max(1, Math.round((endedAt - startedAt) / 1000)) };
    updateState((current) => {
      current.stats.sessions.push(session);
      current.stats.totalStudySeconds = (Number(current.stats.totalStudySeconds) || 0) + session.seconds;
      return current;
    });
    window.dispatchEvent(new CustomEvent('k4:session-complete', { detail: session }));
    const retryPracticed = results.filter((_item, resultIndex) => questions[resultIndex]?.queueType === 'retry24').length;
    if (retryPracticed) recordRetryPractice(retryPracticed).catch(() => undefined);
    else refreshGamification({ checkMission: true }).catch(() => undefined);
    outlet.innerHTML = `<section class="review-empty card"><p class="review-empty-mark" aria-hidden="true">済</p><p class="page-eyebrow">${focusMode?'特訓完了':'復習完了'}</p><h1>${results.length}問、おつかれさまでした</h1><p>${results.filter(r=>r.correct).length}問 思い出せました。誤答した問題は、必要に応じて学び直しに登録されます。</p><div class="button-row"><a class="primary-button" href="#/home">ホームへ</a><a class="secondary-button" href="#/${focusMode?'review':'focus'}">${focusMode?'今日の復習へ':'苦手集中特訓へ'}</a></div></section>`;
  }

  renderQuestion();
  return cleanupAnswer;
}
