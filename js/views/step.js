// 漢検4級アプリ — 8字ずつ進める新出漢字ステップ学習
import { loadExamConfig, loadKanji } from '../data.js';
import { loadState, updateState } from '../store.js';
import { createHandwriteCanvas } from '../handwrite.js';
import { recordSrsResult } from '../srs.js';
import { getRequireRelearnItems, registerRetry } from '../retry24.js';
import { refreshGamification } from '../gamify-runtime.js';
import { chooseStepItems } from '../step-plan.js';

function todayText(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function readingList(values) {
  return Array.isArray(values) && values.length ? values.join('・') : '—';
}

function hasConfirmedWordReading(word) {
  return word?.confidence === 'high' && typeof word.reading === 'string' && Boolean(word.reading);
}

function stepWordExamples(words) {
  return (Array.isArray(words) ? words : [])
    .map((word, index) => ({
      word,
      index,
      priority: word?.usableForQuestions === true && hasConfirmedWordReading(word)
        ? 0
        : hasConfirmedWordReading(word) ? 1 : word?.sourceEvidence === 'original-reading-draft' && word?.reading ? 2 : 3
    }))
    .sort((left, right) => left.priority - right.priority || left.index - right.index)
    .slice(0, 3)
    .map(({ word }) => word);
}

function wordReadingLabel(word) {
  if (hasConfirmedWordReading(word)) return `読み：${word.reading}`;
  if (word?.sourceEvidence === 'original-reading-draft' && word?.reading) return `読み：${word.reading}（校閲前）`;
  if (word?.r) return `この字の音訓：${word.r}（語全体の読みは未確認）`;
  return '語全体の読みは未確認';
}

function scoreLabel(score) {
  return { good: '○ 完璧', again: '△ 惜しい', wrong: '× 書けなかった' }[score] || '';
}

export async function renderStep({ outlet, signal }) {
  if (signal?.aborted) return;
  outlet.innerHTML = '<section class="loading-card" role="status">教材を準備しています</section>';
  const [allKanji, examConfig] = await Promise.all([loadKanji(), loadExamConfig()]);
  if (signal?.aborted) return;
  const readingScopeUnverified = examConfig.gradeReadingScopeVerified === false;
  const initialState = loadState();
  const attentionItems = getRequireRelearnItems(initialState);
  if (attentionItems.length) {
    outlet.innerHTML = `
      <section class="attention-before-step card">
        <p class="page-eyebrow">要注意の学び直し</p>
        <h1>新しい漢字の前に、${attentionItems.length}問をつなぎ直そう</h1>
        <p>24時間後の学び直しで3回むずかしかった問題です。解説を見ながら、もう一度ゆっくり取り組めます。</p>
        <div class="button-row"><a class="primary-button" href="#/review">要注意問題を学ぶ</a><a class="secondary-button" href="#/home">ホームへ</a></div>
      </section>`;
    return undefined;
  }
  const completedSteps = Number(initialState.learning?.completedSteps) || 0;
  const selection = chooseStepItems(allKanji, initialState.dailyNewCount, completedSteps);

  if (!selection.items.length) {
    outlet.innerHTML = `
      <section class="empty-state"><div><p class="page-eyebrow">新出漢字</p><h1>追加分はすべて学びました</h1><p>復習で記憶を確かめましょう。</p><a class="primary-button" href="#/review">復習へ</a></div></section>`;
    return undefined;
  }

  let index = 0;
  let canvasApi = null;
  let copyCanvasApi = null;
  let selectedScore = '';
  let disposed = false;
  const inactive = () => disposed || signal?.aborted;
  const sessionStartedAt = Date.now();
  const results = [];
  const studyQueue = selection.items.map((item) => ({ ...item, immediateAttempt: 0 }));
  const baseCount = selection.items.length;

  function renderCurrent() {
    if (inactive()) return;
    const item = studyQueue[index];
    selectedScore = '';
    if (canvasApi) canvasApi.destroy();
    if (copyCanvasApi) {
      copyCanvasApi.destroy();
      copyCanvasApi = null;
    }
    outlet.innerHTML = `
      <section class="learn-page" aria-labelledby="step-title">
        <div class="learn-topline">
          <div>
            <p class="page-eyebrow">STEP ${selection.step}</p>
            <h1 id="step-title">新しい漢字</h1>
          </div>
          <div class="question-progress" aria-label="${studyQueue.length}字中${index + 1}字目">
            <span>${index + 1}</span> / ${studyQueue.length}
          </div>
        </div>
        <div class="progress-track" aria-hidden="true"><span style="width:${((index + 1) / studyQueue.length) * 100}%"></span></div>

        <div class="learn-layout">
          <article class="card kanji-profile">
            <div class="kanji-glyph" aria-label="漢字 ${item.char}">${item.char}</div>
            <div class="kanji-facts">
              <dl>
                <div><dt>音読み</dt><dd>${readingList(item.on)}</dd></div>
                <div><dt>訓読み</dt><dd>${readingList(item.kun)}</dd></div>
                <div><dt>部首</dt><dd>${item.bushu || '—'} <small>${item.bushuName || ''}${item.bushuConfidence === 'check' ? '（漢検の分類は確認中）' : ''}</small></dd></div>
                <div><dt>画数</dt><dd>${Number(item.strokes) || '—'}画</dd></div>
              </dl>
              ${readingScopeUnverified ? '<p class="source-note">音訓と用例は文化庁「常用漢字表」に基づく参考教材です。この級で扱う読みの範囲は確認中のため、読みは練習として学びます。</p>' : ''}
              <h2>ことばで覚える</h2>
              <ul class="word-list">
                ${stepWordExamples(item.words).map((word) => `<li><strong>${word.w}</strong><span>${wordReadingLabel(word)}</span></li>`).join('')}
              </ul>
            </div>
          </article>

          <article class="card practice-card">
            <div class="practice-heading">
              <div><h2>書いてみよう</h2><p>見本を見ながら、ていねいに書きます。</p></div>
              <div class="canvas-tools">
                <button type="button" class="tool-button" data-action="undo">一画もどす</button>
                <button type="button" class="tool-button" data-action="clear">全部消す</button>
              </div>
            </div>
            <canvas class="handwrite-canvas" width="360" height="360" aria-label="${item.char}の手書き練習欄"></canvas>
            <div class="practice-actions">
              <button type="button" class="primary-button submit-writing" data-action="submit">答えを重ねる</button>
              <div class="self-score" hidden>
                <p>見本とくらべて、自分で採点しよう</p>
                <div class="score-buttons" role="group" aria-label="自己採点">
                  <button type="button" data-score="good" class="score-good">○<span>完璧</span></button>
                  <button type="button" data-score="again" class="score-again">△<span>惜しい</span></button>
                  <button type="button" data-score="wrong" class="score-wrong">×<span>まだ</span></button>
                </div>
              </div>
              <button type="button" class="primary-button next-button" data-action="next" hidden>次へ</button>
            </div>
          </article>
        </div>
      </section>`;

    const canvas = outlet.querySelector('.handwrite-canvas');
    canvasApi = createHandwriteCanvas(canvas);
    outlet.querySelector('[data-action="undo"]').addEventListener('click', () => { if (!inactive()) canvasApi.undo(); });
    outlet.querySelector('[data-action="clear"]').addEventListener('click', () => { if (!inactive()) canvasApi.clear(); });
    outlet.querySelector('[data-action="submit"]').addEventListener('click', (event) => {
      if (inactive()) return;
      canvasApi.showAnswer(item.char);
      event.currentTarget.hidden = true;
      outlet.querySelector('.self-score').hidden = false;
    });
    outlet.querySelectorAll('[data-score]').forEach((button) => button.addEventListener('click', () => {
      if (selectedScore || inactive()) return;
      selectedScore = button.dataset.score;
      outlet.querySelectorAll('[data-score]').forEach((candidate) => {
        candidate.classList.toggle('is-selected', candidate === button);
        candidate.disabled = true;
      });
      const isImmediateRetry = Number(item.immediateAttempt) > 0;
      results.push({ itemId: `kanji:${item.char}`, char: item.char, rating: selectedScore, isImmediateRetry });
      if (!isImmediateRetry) {
        recordSrsResult(`kanji:${item.char}`, selectedScore);
        if (selectedScore === 'wrong') {
          registerRetry(`kanji:${item.char}`, 'kakitori');
          studyQueue.push({ ...item, immediateAttempt: 1 });
        }
      }
      const nextButton = outlet.querySelector('[data-action="next"]');
      if (isImmediateRetry && selectedScore === 'wrong') {
        renderCopyTwice(item, nextButton);
      } else {
        nextButton.hidden = false;
        nextButton.textContent = index === studyQueue.length - 1 ? 'ステップを完了' : '次へ';
      }
      button.setAttribute('aria-label', `${scoreLabel(selectedScore)}を選択済み`);
    }));
    outlet.querySelector('[data-action="next"]').addEventListener('click', finishOrContinue);
  }

  function finishOrContinue() {
    if (!selectedScore || inactive()) return;
    if (index < studyQueue.length - 1) {
      index += 1;
      renderCurrent();
      return;
    }

    const finishedAt = Date.now();
    const firstAttempts = results.filter((item) => !item.isImmediateRetry).slice(0, baseCount);
    const correct = firstAttempts.filter((item) => item.rating === 'good').length;
    updateState((state) => {
      state.learning = state.learning || { completedSteps: 0, completedStepIds: [], today: {} };
      state.learning.completedSteps = Math.max(Number(state.learning.completedSteps) || 0, selection.step);
      state.learning.completedStepIds = Array.from(new Set([...(state.learning.completedStepIds || []), selection.step]));
      state.learning.today = { date: todayText(), newStepDone: true, newKanji: baseCount };
      state.stats.sessions = Array.isArray(state.stats.sessions) ? state.stats.sessions : [];
      state.stats.sessions.push({
        at: new Date(finishedAt).toISOString(),
        type: 'step',
        field: 'kanji',
        count: baseCount,
        correct,
        wrong: baseCount - correct,
        seconds: Math.max(1, Math.round((finishedAt - sessionStartedAt) / 1000))
      });
      state.stats.totalStudySeconds = (Number(state.stats.totalStudySeconds) || 0) + Math.round((finishedAt - sessionStartedAt) / 1000);
      return state;
    });
    const completedSession = {
      at: new Date(finishedAt).toISOString(), type: 'step', field: 'kanji', count: baseCount,
      correct, wrong: baseCount - correct,
      seconds: Math.max(1, Math.round((finishedAt - sessionStartedAt) / 1000))
    };
    window.dispatchEvent(new CustomEvent('k4:session-complete', { detail: completedSession }));
    refreshGamification({ checkMission: true }).catch(() => undefined);
    if (canvasApi) canvasApi.destroy();
    outlet.innerHTML = `
      <section class="completion-card card">
        <p class="completion-mark" aria-hidden="true">花</p>
        <p class="page-eyebrow">STEP ${selection.step} 完了</p>
        <h1>${baseCount}字、よく取り組みました</h1>
        <p>○は${correct}字。△と×は復習に入り、明日また会えます。</p>
        <div class="button-row"><a class="primary-button" href="#/review">復習を見る</a><a class="secondary-button" href="#/home">ホームへ</a></div>
      </section>`;
  }

  function renderCopyTwice(item, nextButton) {
    if (inactive()) return;
    const actions = outlet.querySelector('.practice-actions');
    let copies = 0;
    const gate = document.createElement('div');
    gate.className = 'copy-twice step-copy-twice';
    gate.innerHTML = `<strong>解説を見て、もう2回書こう</strong><p>「${item.char}」の形をゆっくり確かめます。</p><canvas class="handwrite-canvas copy-canvas" width="240" height="240" aria-label="${item.char}の書き直し欄"></canvas><button type="button" class="primary-button">1回目を書いた</button>`;
    actions.appendChild(gate);
    copyCanvasApi = createHandwriteCanvas(gate.querySelector('canvas'));
    copyCanvasApi.showAnswer(item.char);
    const button = gate.querySelector('button');
    button.addEventListener('click', () => {
      if (inactive() || !copyCanvasApi?.hasInk()) return;
      copies += 1;
      if (copies === 1) {
        copyCanvasApi.clear();
        copyCanvasApi.showAnswer(item.char);
        button.textContent = '2回目を書いた';
        return;
      }
      copyCanvasApi.destroy();
      copyCanvasApi = null;
      gate.remove();
      nextButton.hidden = false;
      nextButton.textContent = index === studyQueue.length - 1 ? 'ステップを完了' : '次へ';
    });
  }

  renderCurrent();
  return () => {
    disposed = true;
    if (canvasApi) canvasApi.destroy();
    if (copyCanvasApi) copyCanvasApi.destroy();
    canvasApi = null;
    copyCanvasApi = null;
  };
}
