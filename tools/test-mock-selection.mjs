// 模試問題抽出 — 直近3回の回避と同一模試内の重複防止を確認。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  buildMockQuestionSet,
  questionIdsForHistory,
  questionRefsForSession,
  recentMockQuestionIds,
  restoreQuestionsFromRefs
} from '../js/mock-selection.js';

const noShuffle = () => 0.999999;
const config = { fields: [{ id: 'yomi', questionCount: 5 }] };
const pool = {
  yomi: ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, prompt: id }))
};
const scores = [
  { questionIds: ['outside-window'] },
  { questionIds: ['a', 'b'] },
  { questionIds: ['b', 'c'] },
  { questionIds: ['c', 'd'] }
];

assert.deepEqual(recentMockQuestionIds(scores), [['a', 'b'], ['b', 'c'], ['c', 'd']], '直近3回だけを履歴に使う');

const selected = buildMockQuestionSet(config, pool, scores, noShuffle);
assert.deepEqual(selected.map((question) => question.id), ['e', 'f', 'a', 'b', 'c'], '未出題を優先し、足りない分は最終出題が古い順に戻す');
assert.equal(new Set(selected.map((question) => question.id)).size, 5, '十分なプールでは同一模試内に重複を作らない');
assert.equal(new Set(selected.map((question) => question.instanceId)).size, 5, '出題インスタンスIDは重複しない');

const shortPool = buildMockQuestionSet(
  { fields: [{ id: 'yomi', questionCount: 5 }] },
  { yomi: [{ id: 'a' }, { id: 'b' }] },
  scores,
  noShuffle
);
assert.deepEqual(shortPool.map((question) => question.id), ['a', 'b'], 'プール不足時は問題を重複させず不足のまま返す');
assert.equal(new Set(shortPool.map((question) => question.instanceId)).size, 2, '不足時もインスタンスIDは重複しない');

assert.deepEqual(buildMockQuestionSet(config, { yomi: [] }, scores, noShuffle), [], '空のプールでもクラッシュしない');
assert.deepEqual(
  buildMockQuestionSet(config, pool, [{ date: 'legacy' }], noShuffle).map((question) => question.id),
  ['a', 'b', 'c', 'd', 'e'],
  '問題IDを持たない旧形式の模試記録とも互換性を保つ'
);
assert.deepEqual(questionIdsForHistory([{ id: 'a' }, { id: 'a' }, { id: 'b' }]), ['a', 'b'], '履歴用IDは重複を除く');

const questionFiles = {
  yomi: 'q_yomi.json',
  doon: 'q_doon.json',
  shikibetsu: 'q_shikibetsu.json',
  kousei: 'q_kousei.json',
  bushu: 'q_bushu.json',
  taigi: 'q_taigi.json',
  okurigana: 'q_okurigana.json',
  yoji: 'q_yoji.json',
  goji: 'q_goji.json',
  kakitori: 'q_kakitori.json'
};
const readJson = async (relativePath) => JSON.parse(await readFile(new URL(`../${relativePath}`, import.meta.url), 'utf8'));
const actualConfig = await readJson('data/exam_config.json');
const actualPools = Object.fromEntries(await Promise.all(Object.entries(questionFiles).map(async ([field, file]) => {
  const data = await readJson(`data/questions/${file}`);
  return [field, Array.isArray(data) ? data : (data.questions || data.items || [])];
})));
const actualQuestions = buildMockQuestionSet(actualConfig, actualPools, [], noShuffle);

assert.equal(actualConfig.fields.length, 10, '模試設定は10分野');
actualConfig.fields.forEach((field) => {
  const selectedForField = actualQuestions.filter((question) => question.field === field.id);
  const uniquePoolSize = new Set(actualPools[field.id].map((question) => question?.id).filter(Boolean)).size;
  const expectedCount = Math.min(uniquePoolSize, field.questionCount);
  assert.equal(selectedForField.length, expectedCount, `${field.id}は重複なしで利用可能な問数だけ抽出する`);
  assert.equal(new Set(selectedForField.map((question) => question.id)).size, selectedForField.length, `${field.id}は同一模試内で問題IDを重複させない`);
  assert.ok(selectedForField.every((question) => actualPools[field.id].some((source) => source.id === question.id)), `${field.id}は実データのIDを保つ`);
});

const fieldIds = actualConfig.fields.map((field) => field.id);
const syntheticConfig = { fields: fieldIds.map((id) => ({ id, questionCount: 2 })) };
const syntheticPools = Object.fromEntries(fieldIds.map((field) => [field,
  Array.from({ length: 6 }, (_value, index) => ({ id: `${field}-${index}`, prompt: `${field}-${index}` }))
]));
const syntheticHistory = [0, 1, 2].map((index) => ({
  questionIds: fieldIds.map((field) => `${field}-${index}`)
}));
const selectedAllFields = buildMockQuestionSet(syntheticConfig, syntheticPools, syntheticHistory, noShuffle);
fieldIds.forEach((field) => {
  assert.deepEqual(
    selectedAllFields.filter((question) => question.field === field).map((question) => question.id),
    [`${field}-3`, `${field}-4`],
    `${field}でも直近3回のIDを避ける`
  );
});

const refs = questionRefsForSession(actualQuestions.slice(0, 12));
const restored = restoreQuestionsFromRefs(refs, actualPools);
assert.deepEqual(
  restored.map(({ field, id, instanceId }) => ({ field, id, instanceId })),
  refs,
  '中断時の分野・問題ID・インスタンスIDをそのまま復元する'
);
assert.equal(restoreQuestionsFromRefs([{ field: 'yomi', id: 'missing' }], actualPools).length, 0, '削除済み問題の参照は安全に検出する');
assert.deepEqual(restoreQuestionsFromRefs(undefined, actualPools), [], '古い保存にquestionRefsが無くてもクラッシュしない');

const memory = new Map();
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: (key) => memory.delete(key)
};
const store = await import('../js/store.js');
localStorage.setItem(store.getStorageKey(), JSON.stringify({
  version: 2,
  mockScores: [{ date: '2026-08-01', total: 100, byField: {} }],
  mockInProgress: { id: 'old-mock', index: 0 }
}));
const legacyState = store.loadState();
assert.equal(legacyState.mockScores.length, 1, '旧localStorageの模試得点を保持する');
assert.deepEqual(recentMockQuestionIds(legacyState.mockScores), [[]], '旧模試得点に問題IDが無くても回避処理を続行する');
assert.deepEqual(restoreQuestionsFromRefs(legacyState.mockInProgress.questionRefs, actualPools), [], '旧中断データに参照が無くても安全に扱う');
legacyState.mockScores.push({ date: '2026-08-02', total: 120, byField: {}, questionIds: ['yomi-auto-001'] });
store.saveState(legacyState);
assert.deepEqual(store.loadState().mockScores[1].questionIds, ['yomi-auto-001'], '新しい問題ID履歴をlocalStorageで保持する');

process.stdout.write('模試抽出テスト成功: 10分野・直近3回回避・履歴復元・不足時partial・旧形式互換を確認\n');
