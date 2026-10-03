// 漢検まなび帖 — 学習する級を選び、級別の記録へ切り替える。
import { getGradeProfile, getGradeProfiles, gradeUrl } from '../grade-runtime.js';

export function renderGrades({ outlet }) {
  const current = getGradeProfile();
  outlet.innerHTML = `<section class="grade-page" aria-labelledby="grade-title">
    <div class="page-heading"><div><p class="page-eyebrow">学ぶ級を選ぶ</p><h1 id="grade-title">自分のペースで、ひとつずつ。</h1></div></div>
    <p>学習記録・復習・スタンプは、それぞれの級に保存されます。</p>
    <div class="grade-grid">${getGradeProfiles().map((profile) => `<a class="card grade-card ${current.grade === profile.grade ? 'is-current' : ''}" href="${gradeUrl(profile.grade)}">
      <span class="grade-seal">${profile.mark}</span><div><h2>漢検${profile.label}</h2><p>${profile.schoolYear ? `小学${profile.schoolYear}年生修了程度` : '中学校在学程度'}</p>
      <small>新しく学ぶ ${profile.newKanjiCount}字 / 対象 ${profile.scopeKanjiCount}字</small></div><strong>${current.grade === profile.grade ? '学習中' : 'この級へ'}</strong></a>`).join('')}</div>
    <a class="secondary-button" href="#/home">ホームへ戻る</a>
  </section>`;
}
