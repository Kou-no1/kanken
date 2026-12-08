// 漢検まなび帖 — 学年帯ごとに級を選択する。
import { getGradeProfile, getGradeProfiles, getPlannedGradeProfiles, gradeUrl } from '../grade-runtime.js';
export function renderGrades({ outlet }) {
  const current = getGradeProfile();
  const all = [...getGradeProfiles()].sort((a,b)=>b.grade-a.grade);
  const groups = [['小学校の漢字',all.filter(p=>p.grade>=5)],['中学校の漢字',all.filter(p=>p.grade===4 || p.grade===3)],['高校・大学・一般',all.filter(p=>p.grade<=2.5)]];
  const card = p => `<a class="card grade-card ${current.grade===p.grade?'is-current':''}" href="${gradeUrl(p.grade)}" ${current.grade===p.grade?'aria-current="page"':''}>
      <span class="grade-seal">${p.mark}</span><div><h2>漢検${p.label}</h2><p>${p.levelLabel || (p.schoolYear ? '小学'+p.schoolYear+'年生修了程度' : '中学校在学程度')}</p><small>新しく学ぶ ${p.newKanjiCount}字 / 対象 ${p.scopeKanjiCount}字</small></div><strong>${current.grade===p.grade?'学習中':'この級で学ぶ ›'}</strong></a>`;
  const planned = getPlannedGradeProfiles();
  outlet.innerHTML = `<section class="grade-page" aria-labelledby="grade-title">
    <div class="page-heading"><div><p class="page-eyebrow">学ぶ級を選ぶ</p><h1 id="grade-title">受検する級を選ぼう</h1></div></div>
    <p>学習記録・復習・スタンプは級ごとに保存されます。</p>
    ${groups.filter(([,items])=>items.length).map(([title,items])=>`<h2>${title}</h2><div class="grade-grid">${items.map(card).join('')}</div>`).join('')}
    ${planned.length?`<h2>今後追加予定</h2><div class="grade-grid">${planned.map(p=>`<article class="card grade-card is-planned" aria-label="準備中の級"><span class="grade-seal">${p.mark}</span><div><h2>漢検${p.label}</h2><p>対象 ${p.scopeLabel}</p><small>教材を整備予定</small></div><strong>準備中</strong></article>`).join('')}</div>`:''}
    <a class="secondary-button" href="#/home">ホームへ戻る</a></section>`;
}
