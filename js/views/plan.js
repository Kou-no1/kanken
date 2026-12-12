// 受検日から学習計画と週間予定を表示する。
import {studyWeek} from '../recovery-lab.js';
// 受検日と残りの固定STEPから学習計画を表示する。
import {loadKanji} from '../data.js';
import {loadState,updateState} from '../store.js';
import {getGradeProfile} from '../grade-runtime.js';
import {buildExamPlan,STUDY_PATTERNS,RESERVE_OPTIONS} from '../exam-plan.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function renderPlan({outlet,signal}){
  outlet.innerHTML='<section class="loading-card" role="status">学習計画を計算しています</section>';
  const items=await loadKanji();
  if(signal?.aborted)return;
  const profile=getGradeProfile(),initial=loadState(),saved=initial.settings?.studyPlan||{};
  let pattern=Object.keys(STUDY_PATTERNS).includes(saved.pattern)?saved.pattern:'daily';
  let reserve=RESERVE_OPTIONS.includes(saved.reserve)?saved.reserve:7;
  outlet.innerHTML=`<section class="plan-page" aria-labelledby="plan-title">
    <div class="page-heading"><div><p class="page-eyebrow">漢検${esc(profile.label)}</p><h1 id="plan-title">受検日までの学習計画</h1></div><a class="secondary-button" href="#/home">ホームへ</a></div>
    <p>残っている新出STEPを学習できる日で割り、直前に復習する日を確保します。計画は目安で、合格や習得を保証するものではありません。</p>
    <article class="card plan-controls"><h2>学習する曜日</h2><div class="plan-options" role="group" aria-label="学習する曜日">${Object.entries(STUDY_PATTERNS).map(([id,label])=>`<button type="button" data-pattern="${id}" aria-pressed="false">${esc(label)}</button>`).join('')}</div>
    <h2>最後に復習する期間</h2><div class="plan-options" role="group" aria-label="仕上げ期間">${RESERVE_OPTIONS.map(n=>`<button type="button" data-reserve="${n}" aria-pressed="false">${n===0?'なし':n+'日前から'}</button>`).join('')}</div><p>日曜・休日の設定は計画上の目安です。実際の学習はいつでもできます。</p></article>
    <div data-plan-output aria-live="polite"></div>
    <p class="source-note">新出字は既存の固定STEPに従います。1日の字数設定でSTEPを変更しません。復習・診断・練習検定に必要な時間は別途確保してください。</p>
  </section>`;
  function draw(){
    const state=loadState(),p=buildExamPlan(items,state,{pattern,reserve});
    outlet.querySelectorAll('[data-pattern]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pattern===pattern)));
    outlet.querySelectorAll('[data-reserve]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.reserve)===reserve)));
    const dateLabel=p.examDate?esc(p.examDate):'未設定';
    const dateNote=!p.examDate?'受検日が決まったら設定してください。':p.examDateCustomized?'設定した受検日':'初期設定の日付・実際の受検日を確認してください';
    const status={unset:'受検日を設定すると、学習計画を計算できます。',past:'設定した受検日が過ぎています。次の受検日を設定してください。',today:'今日は設定した受検日です。無理な詰め込みはせず、必要な確認をしましょう。',unassigned:'STEPの割り当てが未整備のため、正確な学習ペースは計算できません。', 'review-only':'新出STEPはすべて学習済みです。読み・書き取り・苦手復習で定着を確認しましょう。','no-study-days':'新出学習に使える日がありません。仕上げ期間や曜日、受検日を調整してください。',ready:p.paceSteps>1?'1日1STEPでは間に合わない計算です。余裕を見て予定を調整してください。':'1学習日あたり1STEPを目安に進められます。'}[p.status];
    const canStudy=p.remainingSteps>0&&!p.unassigned;
    const week=studyWeek(p,state);
    outlet.querySelector('[data-plan-output]').innerHTML=`<article class="card plan-overview"><div class="section-heading"><div><p class="page-eyebrow">受検日</p><h2>${dateLabel}</h2><p>${dateNote}</p></div><a class="secondary-button" href="#/settings">受検日を変更する</a></div>
      <div class="plan-metrics"><div><span>受検日まで</span><strong>${p.daysUntil===null||p.daysUntil<0?'—':p.daysUntil}<small>日</small></strong></div><div><span>残りの新出漢字</span><strong>${p.remainingChars}<small>字</small></strong></div><div><span>残りSTEP</span><strong>${p.remainingSteps}<small>本</small></strong></div></div>
      <p>学習済みSTEP ${p.completedSteps} / ${p.totalSteps}（習得判定とは別です）</p>
      <div class="plan-progress" role="progressbar" aria-label="新出STEPの進捗" aria-valuemin="0" aria-valuemax="${Math.max(1,p.totalSteps)}" aria-valuenow="${p.completedSteps}"><span style="width:${p.totalSteps?p.completedSteps/p.totalSteps*100:0}%"></span></div>
      <p class="plan-status">${esc(status||'')}</p>
      ${p.status==='ready'?`<div class="plan-phases"><div><h3>新出漢字の学習</h3><p>${esc(p.firstPhaseEnd)}まで・${p.newStudyDays}学習日</p><strong>1学習日 ${p.paceSteps} STEP</strong><p>平均で約${p.paceChars}字。実際はSTEPの字数に従います。</p></div><div><h3>直前の仕上げ</h3><p>${p.reserve}暦日・うち${p.reviewDays}学習日</p><strong>苦手特訓・練習検定</strong></div></div>`:''}
      <div class="button-row"><a class="primary-button" href="#/${canStudy?'step':'review'}">${canStudy?'新出漢字の学習へ':'今日の復習へ'}</a><a class="secondary-button" href="#/focus">苦手特訓へ</a><a class="secondary-button" href="#/mock">練習検定へ</a></div>
    </article>${week.length?`<article class="card plan-overview"><h2>今日から7日間の目安</h2><p class="source-note">予定表です。実際の完了記録ではありません。設定した曜日と受検日を反映します。</p><div class="recovery-week">${week.map(d=>`<div><strong>${esc(d.day.slice(5).replace('-','/'))}（${'日月火水木金土'[d.weekday]}）</strong><span>${d.action==='step'?'新出STEP '+d.steps.map(x=>x.id).join('・'):d.action==='review'?'復習・確認':d.action==='rest'?'予定なし':'自由に練習'}</span></div>`).join('')}</div></article>`:''}`;
  }
  function save(){
    updateState(state=>{state.settings=state.settings||{};state.settings.studyPlan={pattern,reserve};return state;});
    draw();
  }
  outlet.querySelectorAll('[data-pattern]').forEach(b=>b.addEventListener('click',()=>{pattern=b.dataset.pattern;save();}));
  outlet.querySelectorAll('[data-reserve]').forEach(b=>b.addEventListener('click',()=>{reserve=Number(b.dataset.reserve);save();}));draw();
}
