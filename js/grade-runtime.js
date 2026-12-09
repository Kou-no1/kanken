// 漢検まなび帖 — 級別教材と表示の実行時設定。
import {resolveGradeSelection} from './learning-nav.js';
const DEFAULT_PROFILE = Object.freeze({
  grade: 4, label: '4級', mark: '四', dataRoot: './data', masterFile: 'kanji4.json',
  newKanjiCount: 313, baseKanjiCount: 1026, scopeKanjiCount: 1339,
  dailyNewOptions: [4, 8, 12], defaultDailyNewCount: 8,
  diagnostic: { enabled: true, durationMinutes: 15 }, injectTitlesIntoSrs: true
});
let profile = DEFAULT_PROFILE;
let profiles = [DEFAULT_PROFILE];
let plannedProfiles = [];
let recordedGrades = [];
export function getRecordedGrades(){return recordedGrades.slice();}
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
  let saved = null;
  recordedGrades = [];
  try {
    saved = localStorage.getItem('kanken_selected_grade');
    recordedGrades = profiles.filter(p=>localStorage.getItem('kanken'+p.grade+'_progress_v2')!==null).map(p=>p.grade);
  } catch (_error) { /* 保存不可でも明示的な級選択で起動できる */ }
  const requested = new URLSearchParams(window.location.search).get('grade');
  const selected = resolveGradeSelection(profiles,requested,saved,recordedGrades);
  if(selected.grade===null)return null; // 選択前には記録・設定・同期を初期化しない。
  profile = profiles.find(p=>p.grade===selected.grade);
  try { localStorage.setItem('kanken_selected_grade', String(profile.grade)); } catch (_error) { /* URLの級指定は維持される */ }
  return profile;
}

export function gradeUrl(grade) {
  const url = new URL(window.location.href);
  url.searchParams.set('grade', String(grade));
  url.hash = '#/home';
  return url.href;
}
