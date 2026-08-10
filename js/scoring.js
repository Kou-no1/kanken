// 漢検4級アプリ — 10分野の採点と200点換算
export const FIELD_DEFINITIONS = Object.freeze([
  { id: 'yomi', number: '一', label: '漢字の読み', count: 30, pointsEach: 1, mode: 'kana' },
  { id: 'doon', number: '二', label: '同音・同訓異字', count: 15, pointsEach: 2, mode: 'choice' },
  { id: 'shikibetsu', number: '三', label: '漢字識別', count: 5, pointsEach: 2, mode: 'choice' },
  { id: 'kousei', number: '四', label: '熟語の構成', count: 10, pointsEach: 2, mode: 'choice' },
  { id: 'bushu', number: '五', label: '部首・部首名', count: 10, pointsEach: 1, mode: 'choice' },
  { id: 'taigi', number: '六', label: '対義語・類義語', count: 10, pointsEach: 2, mode: 'writing' },
  { id: 'okurigana', number: '七', label: '漢字と送りがな', count: 5, pointsEach: 2, mode: 'writing' },
  { id: 'yoji', number: '八', label: '四字熟語', count: 10, pointsEach: 2, mode: 'writing' },
  { id: 'goji', number: '九', label: '誤字訂正', count: 5, pointsEach: 2, mode: 'correction' },
  { id: 'kakitori', number: '十', label: '書き取り', count: 20, pointsEach: 2, mode: 'writing' }
]);

function toHiragana(value) {
  return Array.from(String(value || '')).map((char) => {
    const code = char.charCodeAt(0);
    return code >= 0x30a1 && code <= 0x30f6 ? String.fromCharCode(code - 0x60) : char;
  }).join('');
}

export function normalizeAnswer(value) {
  return toHiragana(value)
    .normalize('NFKC')
    .replace(/[\s・,，。．]/g, '')
    .trim();
}

export function isAnswerCorrect(given, expected) {
  const candidates = Array.isArray(expected) ? expected : [expected];
  const normalizedGiven = normalizeAnswer(given);
  return candidates.some((answer) => normalizeAnswer(answer) === normalizedGiven);
}

export function fieldDefinition(fieldId) {
  return FIELD_DEFINITIONS.find((field) => field.id === fieldId);
}

export function scoreField(fieldId, results) {
  const field = fieldDefinition(fieldId);
  const correct = results.filter((result) => result.correct).length;
  const pointsEach = field ? field.pointsEach : 1;
  return {
    field: fieldId,
    count: results.length,
    correct,
    wrong: results.length - correct,
    points: correct * pointsEach,
    possible: results.length * pointsEach,
    accuracy: results.length ? correct / results.length : 0
  };
}

export function scoreMock(resultsByField) {
  const byField = {};
  let total = 0;
  FIELD_DEFINITIONS.forEach((field) => {
    const summary = scoreField(field.id, resultsByField[field.id] || []);
    byField[field.id] = summary.points;
    total += summary.points;
  });
  return { total, possible: 200, passed: total >= 140, byField };
}

export function scaleSampleScore(fieldId, correct, answeredCount) {
  const field = fieldDefinition(fieldId);
  if (!field || !answeredCount) return 0;
  return Math.round((correct / answeredCount) * field.count * field.pointsEach);
}

