// 漢検まなび帖 — 級別教材と表示の実行時設定。
const DEFAULT_PROFILE = Object.freeze({
  grade: 4, label: '4級', mark: '四', dataRoot: './data', masterFile: 'kanji4.json',
  newKanjiCount: 313, baseKanjiCount: 1026, scopeKanjiCount: 1339,
  dailyNewOptions: [4, 8, 12], defaultDailyNewCount: 8,
  diagnostic: { enabled: true, durationMinutes: 15 }, injectTitlesIntoSrs: true
});
let profile = DEFAULT_PROFILE;
let profiles = [DEFAULT_PROFILE];
let plannedProfiles = [];
export function getPlannedGradeProfiles() { return plannedProfiles; }

export function getGradeProfile() { return profile; }
export function getGradeProfiles() { return profiles; }
export function getDataRoot() { return profile.dataRoot; }

export async function initializeGrade() {
  const response = await fetch('./data/grades.json');
  if (!response.ok) throw new Error('級の一覧を取得できません');
  const registry = await response.json();
  profiles = registry.grades;
  plannedProfiles = registry.plannedGrades || [];
  let selected = 4;
  try { selected = Number(localStorage.getItem('kanken_selected_grade')) || 4; } catch (_error) { /* 保存不可でも起動する */ }
  const requested = Number(new URLSearchParams(window.location.search).get('grade'));
  if (profiles.some((item) => item.grade === requested)) selected = requested;
  profile = profiles.find((item) => item.grade === selected) || profiles[0] || DEFAULT_PROFILE;
  try { localStorage.setItem('kanken_selected_grade', String(profile.grade)); } catch (_error) { /* 保存不可でも続ける */ }
  return profile;
}

export function gradeUrl(grade) {
  const url = new URL(window.location.href);
  url.searchParams.set('grade', String(grade));
  url.hash = '#/home';
  return url.href;
}
