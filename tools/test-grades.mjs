// 漢検まなび帖 — 級の切替・旧進捗保全・異級バックアップ拒否・採点を確認。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as store from '../js/store.js';
import * as scoring from '../js/scoring.js';
import * as gamify from '../js/gamify.js';
import { configureSrsLimit, getDueItems } from '../js/srs.js';
import { configureSyncForGrade, enqueuePayload, getPendingCount, clearSyncQueue } from '../js/sync.js';
const json = async (file) => JSON.parse(await readFile(new URL(`../${file}`, import.meta.url), 'utf8'));
const memory = new Map();
globalThis.localStorage = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, String(value)), removeItem: (key) => memory.delete(key) };
globalThis.window = new EventTarget();
globalThis.CustomEvent = class extends Event { constructor(type, options) { super(type); this.detail = options?.detail; } };
const { grades } = await json('data/grades.json');
// 既存の4級記録を事前に置き、切替後も同じ保存キー・内容を保つ。
const legacy = { version: 3, learning: { completedSteps: 7 }, stats: { totalStudySeconds: 900 }, srs: { 'kanji:震': { level: 5, due: '2026-10-03' } } };
memory.set('kanken4_progress_v2', JSON.stringify(legacy));
for (const profile of grades) {
  store.configureStoreForGrade(profile);
  configureSyncForGrade(profile.grade);
  assert.equal(store.loadState().grade, profile.grade);
  assert.equal(store.getStorageKey(), `kanken${profile.grade}_progress_v2`);
  if (profile.grade !== 4) assert.equal(store.loadState().learning.completedSteps, 0, `${profile.label}へ4級の進捗が混ざらない`);
  store.updateState((state) => { state.learning.completedSteps = Math.ceil(profile.grade); return state; });
  enqueuePayload({ grade: profile.grade, sessions: [] }, false);
  assert.equal(getPendingCount(), 1, `${profile.label}の送信キュー`);
  const exam = await json(profile.grade === 4 ? 'data/exam_config.json' : `data/grades/${profile.grade}/exam_config.json`);
  const config = await json(profile.grade === 4 ? 'data/config.json' : `data/grades/${profile.grade}/config.json`);
  configureSrsLimit(config.reviewLimit || 60);
  const manyDue = { srs: Object.fromEntries(Array.from({ length: 70 }, (_, index) => [`item:${index}`, { due: '2026-01-01' }])) };
  assert.equal(getDueItems(new Date('2026-10-03T12:00:00'), manyDue).length, profile.grade <= 7 ? 60 : 30, `${profile.label}の復習上限`);
  scoring.configureScoring(exam);
  gamify.configureGamify(profile, scoring.FIELD_DEFINITIONS.map((field) => field.id));
  const perfect = Object.fromEntries(scoring.FIELD_DEFINITIONS.map((field) => [field.id, Array.from({ length: field.count }, () => ({ correct: true }))]));
  const full = scoring.scoreMock(perfect);
  assert.equal(full.total, exam.totalPoints, `${profile.label}の満点`);
  if (profile.grade === 4) assert.ok(full.complete && full.passed, `${profile.label}の完全採点`);
  else assert.ok(!full.complete && !full.passed, `${profile.label}は読み範囲未確認なら合格扱いしない`);
  scoring.configureScoring({ ...exam, gradeReadingScopeVerified: true });
  assert.ok(scoring.scoreMock(perfect).passed, `${profile.label}の確認済み教材で満点を合格扱い`);
  const short = { ...perfect, [scoring.FIELD_DEFINITIONS[0].id]: [] };
  const partial = scoring.scoreMock(short);
  assert.equal(partial.complete, false);
  assert.equal(partial.passed, false, '欠けた分野があれば高得点でも合格扱いしない');
  const wrongBackupGrade = profile.grade === 4 ? 5 : 4;
  assert.equal(store.saveState({ ...store.getDefaultState(), grade: wrongBackupGrade }), false, '異なる級のバックアップを拒否');
  const titles = await json(profile.grade === 4 ? 'data/titles.json' : `data/grades/${profile.grade}/titles.json`);
  const items = Array.isArray(titles) ? titles : titles.titles;
  const onlyScoreTitles = items.filter((title) => ['mockCompleted', 'mockScore', 'mockTimeAndScore'].includes(title.condition.type));
  const achievements = gamify.evaluateTitleUnlocks({}, onlyScoreTitles, { mockScores: [{ total: exam.totalPoints, seconds: 1, complete: false }], mockCompleted: 0 });
  assert.equal(achievements.unlockedTitles.length, 0, '練習検定から模試称号を獲得しない');
}
for (const profile of grades) {
  store.configureStoreForGrade(profile);
  configureSyncForGrade(profile.grade);
  assert.equal(store.loadState().learning.completedSteps, Math.ceil(profile.grade), `${profile.label}の記録を再取得`);
  assert.equal(getPendingCount(), 1, `${profile.label}の保留を維持`);
  clearSyncQueue();
}
store.configureStoreForGrade(grades[0]);
assert.equal(store.loadState().stats.totalStudySeconds, 900, '4級の旧学習時間を維持');
assert.equal(store.loadState().srs['kanji:震'].level, 5, '4級の旧復習進捗を維持');
process.stdout.write('級別テスト成功: 7級種の保存・キュー隔離・旧進捗互換・200/150点採点・欠損分野の合否停止\n');
