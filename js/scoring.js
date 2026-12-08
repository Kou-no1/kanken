// 漢検4級アプリ — 10分野の採点と200点換算
export let FIELD_DEFINITIONS = Object.freeze([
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
export let DRILL_FIELD_DEFINITIONS = FIELD_DEFINITIONS;
let examDefinition = { grade: 4, durationMinutes: 60, passScore: 140, totalPoints: 200 };

export function configureScoring(config) {
  examDefinition = config;
  const numerals = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
  const toDefinition = (field, index) => ({
    id: field.id, number: numerals[index] || String(index + 1), label: field.name,
    count: field.questionCount, pointsEach: field.pointsPerQuestion,
    mode: field.answerUi === 'kanapad' ? 'kana' : field.format === 'choice' ? 'choice' : 'writing'
  });
  FIELD_DEFINITIONS = Object.freeze(config.fields.map(toDefinition));
  DRILL_FIELD_DEFINITIONS = Object.freeze([...FIELD_DEFINITIONS, ...(config.supplementalFields || []).map((field, index) => toDefinition(field, config.fields.length + index))]);
}

export function getExamDefinition() { return examDefinition; }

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
  return DRILL_FIELD_DEFINITIONS.find((field) => field.id === fieldId);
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
  let availablePoints = 0;
  let complete = examDefinition.gradeReadingScopeVerified !== false;
  FIELD_DEFINITIONS.forEach((field) => {
    const results = resultsByField[field.id] || [];
    const summary = scoreField(field.id, results.slice(0, field.count));
    availablePoints += summary.possible;
    if (results.length < field.count) complete = false;
    byField[field.id] = summary.points;
    total += summary.points;
  });
  return { total, possible: examDefinition.totalPoints, passed: complete && total >= examDefinition.passScore, byField, complete, availablePoints };
}

export function scaleSampleScore(fieldId, correct, answeredCount) {
  const field = fieldDefinition(fieldId);
  if (!field || !answeredCount) return 0;
  return Math.round((correct / answeredCount) * field.count * field.pointsEach);
}
