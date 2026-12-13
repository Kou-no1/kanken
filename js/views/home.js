// 漢検まなび帖 — カウントダウンと継続の仕組みを集めたホーム画面
import { getFocusCandidates } from '../focus-training.js';
import { mountHero } from '../hero.js';
import { examDateStatus } from '../exam-plan.js';
import { renderHomeGuide } from '../action-cards.js';
import { loadCoverage, loadKanji, loadTitles } from '../data.js';
import { DRILL_FIELD_DEFINITIONS, getExamDefinition } from '../scoring.js';
import { getGradeProfile } from '../grade-runtime.js';
import { getDueItems } from '../srs.js';
import { getDueRetries, getRequireRelearnItems } from '../retry24.js';
import { loadState } from '../store.js';
import { chooseStepItems } from '../step-plan.js';
import { getGamifySummary, refreshGamification, takePendingCelebrations, useYesterdayRestTicket } from '../gamify-runtime.js';

const DATE_FORMAT = new Intl.DateTimeFormat('ja-JP', { month: 'long', day: 'numeric', weekday: 'short' });

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function bestMockScore(scores) {
  return Math.max(0, ...(scores || []).filter((score) => score.complete !== false).map((score) => Number(score.total) || 0));
}

function titleConditionProgress(title, state, summary, exam) {
  if (!title) return { ratio: 1, text: 'すべての称号を獲得しました' };
  const condition = title.condition || {};
  let current = 0;
  let target = Number(condition.value) || 1;
  let unit = '';
  switch (condition.type) {
    case 'firstLaunch': current = 1; break;
    case 'streak': current = summary.streak; unit = '日'; break;
    case 'masteredKanji': current = summary.masteredKanji; unit = '字'; break;
    case 'retryCount': current = Number(state.gamify?.retryCompleted) || 0; unit = '問'; break;
    case 'mockCompleted': current = state.mockScores.filter((score) => score.complete !== false).length; unit = '回'; break;
    case 'mockScore': current = bestMockScore(state.mockScores); unit = '点'; break;
    case 'mockTimeAndScore': {
      target = Number(condition.value?.minScore) || exam.passScore;
      current = bestMockScore(state.mockScores);
      const maxMinutes = Math.max(1, Math.round((Number(condition.value?.maxSeconds) || exam.durationMinutes * 60) / 60));
      unit = `点＋${maxMinutes}分以内`;
      break;
    }
    default: current = 0;
  }
  return { ratio: Math.min(1, current / Math.max(1, target)), text: `${Math.min(current, target)}${unit} / ${target}${unit}` };
}

function calendarHtml(gamify, now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const lastDay = new Date(year, month + 1, 0).getDate();
  const today = dateKey(now);
  const usedTickets = new Set(gamify.restTickets.usedDates || []);
  const weeklyDates = new Set((gamify.milestones.weekly || []).map((item) => item.date));
  const cells = [];
  for (let blank = 0; blank < firstWeekday; blank += 1) cells.push('<span class="calendar-day is-blank" aria-hidden="true"></span>');
  for (let day = 1; day <= lastDay; day += 1) {
    const key = dateKey(new Date(year, month, day, 12));
    const stamp = gamify.stamps[key];
    const classes = ['calendar-day'];
    if (key === today) classes.push('is-today');
    if (key < today && !stamp && !usedTickets.has(key)) classes.push('is-quiet');
    if (stamp) classes.push('has-stamp', `stamp-${stamp.tier || 'bronze'}`);
    if (usedTickets.has(key)) classes.push('has-ticket');
    const label = stamp ? `${day}日、${stamp.count > 1 ? '復帰ボーナス' : `${stamp.tier || 'bronze'}スタンプ`}` : usedTickets.has(key) ? `${day}日、お休み券` : `${day}日`;
    cells.push(`<span class="${classes.join(' ')}" aria-label="${label}"><small>${day}</small>${stamp ? `<b class="calendar-stamp">${stamp.count > 1 ? '復' : '学'}</b>` : usedTickets.has(key) ? '<b class="ticket-mark">休</b>' : ''}${weeklyDates.has(key) ? '<i>週</i>' : ''}</span>`);
  }
  return `<div class="calendar-weekdays" aria-hidden="true">${['日', '月', '火', '水', '木', '金', '土'].map((day) => `<span>${day}</span>`).join('')}</div><div class="calendar-grid">${cells.join('')}</div>`;
}

function badgeHtml(gamify) {
  return DRILL_FIELD_DEFINITIONS.map((field) => {
    const badge = gamify.badges[field.id] || { level: 'none' };
    const level = badge.level || 'none';
    return `<div class="mini-badge badge-${level}"><span aria-hidden="true">${level === 'none' ? '・' : level === 'bronze' ? '銅' : level === 'silver' ? '銀' : '金'}</span><small>${field.label}</small></div>`;
  }).join('');
}

function masteryGrid(count, total) {
  return Array.from({ length: total }, (_unused, index) => `<span class="${index < count ? 'is-mastered' : ''}" aria-hidden="true"></span>`).join('');
}

function celebrationContent(event, profile) {
  if (event.type === 'title') {
    return `<p class="celebration-kicker">新しい称号</p><div class="title-seal">${escapeHtml(event.title.word.slice(0, 1))}</div><h2>${escapeHtml(event.title.word)}</h2><p class="celebration-reading">${escapeHtml(event.title.reading)}</p><p>${escapeHtml(event.title.meaning)}</p><blockquote>${escapeHtml(event.title.example)}</blockquote>${profile.injectTitlesIntoSrs ? '<small>この四字熟語は復習キューにも入りました。</small>' : '<small>称号として楽しく覚えましょう。</small>'}`;
  }
  if (event.type === 'stamp') {
    return `<p class="celebration-kicker">今日のミッション達成</p><div class="big-stamp stamp-${event.stamp.tier?.id || event.stamp.tier || 'bronze'} stamp-pop">${event.stamp.recovery ? '復帰' : '達成'}</div><h2>${event.stamp.recovery ? 'おかえりなさい！' : '今日も積み重ねました'}</h2><p>${event.stamp.count > 1 ? '復帰ボーナスでスタンプ2個です。' : 'カレンダーにスタンプを押しました。'}</p>`;
  }
  if (event.type === 'badge') {
    const field = DRILL_FIELD_DEFINITIONS.find((item) => item.id === event.data.field);
    return `<p class="celebration-kicker">分野別バッジ</p><div class="big-stamp stamp-${event.data.badge.id}">${event.data.badge.label}</div><h2>${escapeHtml(field?.label || event.data.field)}が昇格</h2><p>得意分野がまたひとつ育ちました。</p>`;
  }
  if (event.type === 'weekly') return '<p class="celebration-kicker">週間達成</p><div class="big-stamp stamp-gold">七日</div><h2>7日分の積み重ね</h2><p>大きな週間スタンプを獲得しました。</p>';
  return '<p class="celebration-kicker">月間皆勤</p><div class="big-stamp stamp-rainbow">皆勤</div><h2>ひと月、よく続けました</h2><p>特別な月間スタンプを獲得しました。</p>';
}

function playStampSound(enabled) {
  if (!enabled) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const audio = new AudioContext();
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, audio.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.28);
    gain.connect(audio.destination);
    [523.25, 659.25].forEach((frequency, index) => {
      const oscillator = audio.createOscillator();
      oscillator.frequency.value = frequency;
      oscillator.connect(gain);
      oscillator.start(audio.currentTime + index * 0.08);
      oscillator.stop(audio.currentTime + 0.3);
    });
    setTimeout(() => audio.close(), 400);
  } catch (_error) { /* 音が許可されなくても押印は続ける */ }
}

function showCelebrations(events, soundEnabled, profile) {
  const root = document.querySelector('#modal-root');
  if (!root || !events.length) return () => undefined;
  let index = 0;
  document.body.classList.add('modal-open');
  function show() {
    const event = events[index];
    root.innerHTML = `<div class="modal-backdrop" role="presentation"><section class="celebration-modal" role="dialog" aria-modal="true" aria-label="獲得のお知らせ">${celebrationContent(event, profile)}<button type="button" class="primary-button" data-close-celebration>${index < events.length - 1 ? '次のお知らせ' : '閉じる'}</button></section></div>`;
    if (event.type === 'stamp') playStampSound(soundEnabled);
    const button = root.querySelector('[data-close-celebration]');
    button.focus();
    button.addEventListener('click', () => {
      index += 1;
      if (index < events.length) show();
      else close();
    }, { once: true });
  }
  function close() {
    root.innerHTML = '';
    document.body.classList.remove('modal-open');
  }
  show();
  return close;
}

export async function renderHome({ outlet, signal }) {
  await refreshGamification({ checkMission: true });
  if(signal?.aborted)return;
  const profile = getGradeProfile();
  const [titles, coverage, kanji] = await Promise.all([
    loadTitles(),
    profile.grade === 4 ? Promise.resolve(null) : loadCoverage().catch(() => null),
    loadKanji()
  ]);
  if(signal?.aborted)return;
  const exam = getExamDefinition();
  const state = loadState();
  const diagnostic = state.diagnostic || {};
  const diagnosedCount = new Set([...(diagnostic.known || []), ...(diagnostic.holes || [])]).size;
  const diagnosticDone = diagnostic.completed === true;
  const examDate = state.examDate || '';
  const summary = getGamifySummary(state);
  const gamify = summary.gamify;
  const examTiming = examDateStatus(examDate);
  const countdownLabel = examTiming.status==='future'?'受検日まであと'+examTiming.days+'日':examTiming.status==='today'?'今日は設定した受検日':examTiming.status==='past'?'設定した受検日が過ぎています':'受検日は未設定';
  const dueRetries = getDueRetries(Date.now(), state);
  const attention = getRequireRelearnItems(state);
  const blockedIds = new Set([...(state.retryQueue || []).map((item) => item.itemId), ...attention.map((item) => item.itemId)]);
  const dueRegular = getDueItems(new Date(), state, { excludeIds: blockedIds });
  const relearnCount = attention.length;
  const dueCount = dueRetries.length + dueRegular.length + relearnCount;
  const focusCount=getFocusCandidates(state).length;
  const today = dateKey();
  const stepDone = state.learning?.today?.date === today && state.learning.today.newStepDone === true;
  const nextStep = chooseStepItems(kanji, state.dailyNewCount, Number(state.learning?.completedSteps) || 0);
  const nextStepCount = nextStep.items.length;
  const nextStepText = nextStepCount
    ? `次のSTEP ${nextStep.step}・新出漢字 ${nextStepCount}字${relearnCount ? `（先に要注意${relearnCount}問）` : ''}`
    : '新出漢字はすべて学習済みです';
  const stamped = Boolean(gamify.stamps[today]);
  const currentTitle = titles.find((title) => Number(title.rank) === Number(gamify.titles.currentRank)) || titles[0];
  const nextTitle = titles.find((title) => Number(title.rank) > Number(gamify.titles.currentRank));
  const titleProgress = titleConditionProgress(nextTitle, state, summary, exam);
  const dailyWord = titles[Math.floor(Date.now() / 86400000) % titles.length];
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = dateKey(yesterday);
  const canUseTicket = gamify.restTickets.available > 0 && !gamify.stamps[yesterdayKey] && !gamify.restTickets.usedDates.includes(yesterdayKey);
  const latestMock = state.mockScores.length ? state.mockScores[state.mockScores.length - 1] : null;

  outlet.innerHTML = `
    <section class="home-page" aria-labelledby="home-title">
      <div class="page-heading"><div><p class="page-eyebrow">${profile.schoolYear?'小学'+profile.schoolYear+'年生・':''}漢検${profile.label}・きょうの学び</p><h1 id="home-title">一歩ずつ、合格へ。</h1></div><div class="grade-heading-actions"><p class="date-label">${DATE_FORMAT.format(new Date())}</p><a class="grade-switch-link" href="#/grades">学年・級を選ぶ</a></div></div>

      <a class="level-check-entry" data-level-check-link href="./level-check.html?from=${profile.grade}"><span class="lc-entry-mark" aria-hidden="true">5分</span><span><strong>どの級を学べばいい？</strong><small>レベルチェックで おすすめの級を見つけよう（10級〜2級）</small></span><span class="lc-entry-arrow" aria-hidden="true">›</span></a>

      <section class="study-launcher" aria-label="学習を選ぶ">
        ${renderHomeGuide(profile,{nextStepCount,stepNumber:nextStep.step,stepDone,dueCount,urgentCount:dueRetries.length+relearnCount,diagnosticDone,diagnosedCount,mockInProgress:Boolean(state.mockInProgress),durationMinutes:exam.durationMinutes,totalPoints:exam.totalPoints})}
      </section>

      <section class="study-tools" aria-label="苦手克服と学習計画">
        <a class="study-tool" href="#/strokes"><span class="study-tool-mark" aria-hidden="true">一→二</span><span><strong>書きじゅん・なぞり書き</strong><small>小学校1〜6年生の漢字1,026字</small></span><b aria-hidden="true">›</b></a>
        <a class="study-tool" href="#/reading-lab"><span class="study-tool-mark" aria-hidden="true">音・訓</span><span><strong>読み方・ことばを比べる</strong><small>音読み・訓読み、同じ読みの語</small></span><b aria-hidden="true">›</b></a>
        <a class="study-tool" href="#/focus"><span class="study-tool-mark" aria-hidden="true">△→○</span><span><strong>苦手だけを特訓する</strong><small>${focusCount?focusCount+'問の特訓候補':'誤答が集まる復習帳'}</small></span><b aria-hidden="true">›</b></a>
        <a class="study-tool" href="#/adaptive"><span class="study-tool-mark" aria-hidden="true">総合</span><span><strong>おすすめ総合練習</strong><small>学習記録に合わせて複数分野を確認</small></span><b aria-hidden="true">›</b></a>
        <a class="study-tool" href="#/worksheet"><span class="study-tool-mark" aria-hidden="true">紙・✎</span><span><strong>復習プリントを作る</strong><small>間違えた問題を紙で練習</small></span><b aria-hidden="true">›</b></a>
        <a class="study-tool" href="#/family-pack"><span class="study-tool-mark" aria-hidden="true">7・30</span><span><strong>家庭学習パック</strong><small>7日・30日間の問題と解答を作る</small></span><b aria-hidden="true">›</b></a>
        <a class="study-tool" href="#/plan"><span class="study-tool-mark" aria-hidden="true">計画</span><span><strong>受検までの計画を見る</strong><small>残りSTEPから学習ペースを計算</small></span><b aria-hidden="true">›</b></a>
      </section>
      ${coverage?.metadata?.gradeReadingScopeVerified === false ? '<p class="reading-scope-note">級ごとの読みの出題範囲は確認中です。独自練習問題は校閲状況を表示します。</p>' : ''}

      <article class="card countdown-card final-countdown" aria-label="${escapeHtml(countdownLabel)}">
        <div><p class="countdown-kicker">${examTiming.status==='future'?'受検日まで':escapeHtml(countdownLabel)}</p>
        ${examTiming.status==='future'?`<p class="countdown-number">${examTiming.days}<small>日</small></p>`:''}
        ${examTiming.date?`<p class="countdown-date">${escapeHtml(examTiming.date.split('-').join('.'))}</p>`:''}
        ${examTiming.status!=='future'?'<a class="secondary-button" href="#/settings">受検日を設定する</a>':''}</div>
        <div class="daily-word"><span>今日のひとこと</span><strong>${escapeHtml(dailyWord.word)}</strong><small>${escapeHtml(dailyWord.reading)}</small><p>${escapeHtml(dailyWord.meaning)}</p></div>
      </article>

      <article class="card home-section mission-card-final">
        <div class="section-heading"><div><p class="page-eyebrow">今日のミッション</p><h2>${stamped ? '今日のスタンプを獲得済み' : 'あと少しでスタンプ'}</h2></div><span class="streak-pill">連続 ${summary.streak}日</span></div>
        <div class="mission-list horizontal-missions">
          <div class="mission-item ${stepDone ? 'is-done' : ''}"><span class="mission-check">✓</span><span><strong>新出ステップ1本</strong><small>${stepDone ? '完了しました' : nextStepText}</small></span></div>
          <div class="mission-item ${dueCount === 0 ? 'is-done' : ''}"><span class="mission-check">✓</span><span><strong>復習キューを空に</strong><small>${dueCount === 0 ? '完了しました' : `あと${dueCount}問`}</small></span></div>
        </div>
      </article>

      <div class="home-two-column">
        <article class="card home-section stamp-calendar-card">
          <div class="section-heading"><div><p class="page-eyebrow">スタンプカレンダー</p><h2>${new Date().getMonth() + 1}月</h2></div><span class="ticket-count">お休み券 ${gamify.restTickets.available}枚</span></div>
          ${calendarHtml(gamify)}
          ${canUseTicket ? '<button type="button" class="quiet-ticket-button" data-use-ticket>昨日にお休み券を使う</button>' : ''}
        </article>

        <article class="card home-section title-card">
          <p class="page-eyebrow">現在の称号</p><div class="current-title"><span>${currentTitle.rank}</span><div><h2>${escapeHtml(currentTitle.word)}</h2><p>${escapeHtml(currentTitle.reading)}</p></div></div>
          <p class="title-meaning">${escapeHtml(currentTitle.meaning)}</p>
          ${nextTitle ? `<div class="next-title"><div><span>次の称号</span><strong>${escapeHtml(nextTitle.word)}</strong></div><small>${titleProgress.text}</small><div class="title-progress"><span style="width:${titleProgress.ratio * 100}%"></span></div></div>` : '<p class="title-complete">十四段すべてを獲得しました。</p>'}
        </article>
      </div>

      <article class="card home-section mastery-card">
        <div class="section-heading"><div><p class="page-eyebrow">新出${profile.newKanjiCount}字の習得メーター</p><h2>${summary.masteredKanji}<small> / ${profile.newKanjiCount}字</small></h2></div><strong>${Math.round(summary.masteredKanji / Math.max(1, profile.newKanjiCount) * 100)}%</strong></div>
        <div class="mastery-grid" role="img" aria-label="${profile.newKanjiCount}字中${summary.masteredKanji}字を習得">${masteryGrid(summary.masteredKanji, profile.newKanjiCount)}</div>
      </article>

      <article class="card home-section badge-card">
        <div class="section-heading"><div><p class="page-eyebrow">分野別バッジ</p><h2>金バッジ ${summary.goldBadges}<small> / ${DRILL_FIELD_DEFINITIONS.length}</small></h2></div>${latestMock ? `<span class="last-mock">直近の${latestMock.complete === false ? '練習検定' : '模試'} ${latestMock.total}点</span>` : ''}</div>
        <div class="badge-grid">${badgeHtml(gamify)}</div>
        <div class="button-row"><a class="secondary-button" href="#/stats">学習記録を見る</a><a class="secondary-button" href="#/quality">教材の整備状況を見る</a></div>
      </article>
      ${gamify.pendingCelebrations?.length?'<div class="study-notice"><button class="secondary-button" type="button" data-open-celebrations>獲得した称号・スタンプのお知らせを見る</button></div>':''}
    </section>`;

  const disposeHero = mountHero(outlet.querySelector('.home-page'),'home');
  const ticketButton = outlet.querySelector('[data-use-ticket]');
  if (ticketButton) ticketButton.addEventListener('click', () => {
    useYesterdayRestTicket();
    disposeHero();
    renderHome({ outlet, signal });
  });
  // 初回の学習入口をダイアログで遮らない。獲得記録は従来通り保持。
  let closeCelebration = null;
  const notice = outlet.querySelector('[data-open-celebrations]');
  if(notice) notice.addEventListener('click',()=>{
    const events=takePendingCelebrations();
    closeCelebration=showCelebrations(events,state.settings?.soundEnabled!==false,profile);
    notice.hidden=true;
  },{once:true});
  return ()=>{disposeHero();if(closeCelebration)closeCelebration();};
}
