// 漢検4級アプリ — 直近の模試と重なりにくい問題抽出
const RECENT_MOCK_COUNT = 3;

function shuffled(values, random) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function uniqueQuestions(pool) {
  const seen = new Set();
  return (Array.isArray(pool) ? pool : []).filter((question) => {
    if (!question || typeof question.id !== 'string' || !question.id || seen.has(question.id)) return false;
    seen.add(question.id);
    return true;
  });
}

export function recentMockQuestionIds(mockScores, limit = RECENT_MOCK_COUNT) {
  const safeLimit = Math.max(0, Number(limit) || 0);
  if (!safeLimit) return [];
  return (Array.isArray(mockScores) ? mockScores : []).slice(-safeLimit).map((score) => (
    Array.isArray(score?.questionIds)
      ? [...new Set(score.questionIds.filter((id) => typeof id === 'string' && id))]
      : []
  ));
}

function prioritizedPool(pool, recentHistory, random) {
  const lastUsed = new Map();
  recentHistory.forEach((ids, historyIndex) => {
    ids.forEach((id) => lastUsed.set(id, historyIndex));
  });

  const unseen = [];
  const usedByAge = Array.from({ length: recentHistory.length }, () => []);
  uniqueQuestions(pool).forEach((question) => {
    const historyIndex = lastUsed.get(question.id);
    if (historyIndex === undefined) unseen.push(question);
    else usedByAge[historyIndex].push(question);
  });

  return [
    ...shuffled(unseen, random),
    ...usedByAge.flatMap((questions) => shuffled(questions, random))
  ];
}

function selectForField(pool, count, recentHistory, random) {
  const targetCount = Math.max(0, Number(count) || 0);
  const priority = prioritizedPool(pool, recentHistory, random);
  if (!targetCount || !priority.length) return [];

  const selected = [];
  let round = 0;
  while (selected.length < targetCount) {
    let candidates = round === 0 ? priority : shuffled(priority, random);
    const previous = selected[selected.length - 1];
    if (candidates.length > 1 && previous?.source.id === candidates[0].id) {
      candidates = [...candidates.slice(1), candidates[0]];
    }
    for (const source of candidates) {
      if (selected.length >= targetCount) break;
      selected.push({ source, round });
    }
    round += 1;
  }
  return selected;
}

export function buildMockQuestionSet(config, pools, mockScores = [], random = Math.random) {
  const questions = [];
  const recentHistory = recentMockQuestionIds(mockScores);
  const fields = Array.isArray(config?.fields) ? config.fields : [];
  fields.forEach((configuredField) => {
    const fieldId = configuredField?.id;
    if (typeof fieldId !== 'string' || !fieldId) return;
    const selected = selectForField(pools?.[fieldId], configuredField.questionCount, recentHistory, random);
    selected.forEach(({ source, round }, index) => {
      questions.push({ ...source, field: fieldId, instanceId: `${source.id}:${round}:${index}` });
    });
  });
  return questions;
}

export function questionIdsForHistory(questions) {
  return [...new Set((Array.isArray(questions) ? questions : [])
    .map((question) => question?.id)
    .filter((id) => typeof id === 'string' && id))];
}

export function questionRefsForSession(questions) {
  return (Array.isArray(questions) ? questions : []).map((question) => ({
    field: question.field,
    id: question.id,
    instanceId: question.instanceId
  }));
}

export function restoreQuestionsFromRefs(refs, pools) {
  return (Array.isArray(refs) ? refs : []).map((reference, index) => {
    if (!reference || typeof reference.field !== 'string' || typeof reference.id !== 'string') return null;
    const source = (Array.isArray(pools?.[reference.field]) ? pools[reference.field] : [])
      .find((question) => question.id === reference.id);
    if (!source) return null;
    return {
      ...source,
      field: reference.field,
      instanceId: reference.instanceId || `${source.id}:resume:${index}`
    };
  }).filter(Boolean);
}
