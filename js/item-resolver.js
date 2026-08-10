// 漢検4級アプリ — SRSの項目IDを表示可能な教材へ解決する
import { loadBaseYomiQuestions, loadKanji, loadQuestions, loadTitles } from './data.js';
import { FIELD_DEFINITIONS } from './scoring.js';

let materialPromise = null;

async function materials() {
  if (!materialPromise) {
    materialPromise = Promise.all([
      loadKanji(),
      loadTitles().catch(() => []),
      loadBaseYomiQuestions().catch(() => []),
      ...FIELD_DEFINITIONS.map((field) => loadQuestions(field.id).catch(() => []))
    ]).then(([kanji, titles, baseYomi, ...pools]) => ({
      kanji: new Map(kanji.map((item) => [item.char, item])),
      titles: new Map(titles.map((item) => [item.word, item])),
      questions: new Map([...baseYomi, ...pools.flat()].map((item) => [item.id, item]))
    }));
  }
  return materialPromise;
}

function firstAnswer(value) {
  return Array.isArray(value) ? value[0] : value;
}

export async function resolveLearningItem(itemId, fieldHint = '') {
  const data = await materials();
  if (itemId.startsWith('kanji:')) {
    const char = itemId.slice(6);
    const item = data.kanji.get(char);
    if (!item) return null;
    const example = (item.words || []).find((word) => typeof word?.w === 'string' && word.w.includes(char));
    const maskedWord = example ? example.w.split(char).join('□') : '□';
    return {
      itemId,
      field: fieldHint || 'kakitori',
      mode: 'writing',
      prompt: `「${maskedWord}」の□に入る漢字を書きましょう${example?.r ? `（この字：${example.r}）` : ''}`,
      answer: char,
      answerChar: char,
      explanation: `${item.char}は${item.strokes}画、部首は${item.bushuName}です。`
    };
  }
  if (itemId.startsWith('title:')) {
    const word = itemId.slice(6);
    const item = data.titles.get(word);
    if (!item) return null;
    return {
      itemId,
      field: 'yoji',
      mode: 'kana',
      prompt: `四字熟語「${item.word}」の読みを答えましょう`,
      answer: item.reading,
      explanation: item.meaning
    };
  }
  const questionId = itemId.startsWith('question:') ? itemId.slice(9) : itemId;
  const question = data.questions.get(questionId);
  if (!question) return null;
  return {
    ...question,
    itemId: itemId.startsWith('question:') ? itemId : `question:${question.id}`,
    field: question.field || fieldHint,
    answerChar: question.answerChar || question.targetChar || firstAnswer(question.answer),
    answerDisplay: firstAnswer(question.answer)
  };
}

export async function resolveLearningItems(entries) {
  const resolved = await Promise.all(entries.map(async (entry) => {
    const item = await resolveLearningItem(entry.itemId, entry.field);
    return item ? { ...item, queueType: entry.queueType, queueMeta: entry } : null;
  }));
  return resolved.filter(Boolean);
}

export function clearResolverCache() {
  materialPromise = null;
}
