// 漢検4級アプリ — SRSの項目IDを表示可能な教材へ解決する
import { loadBaseYomiQuestions, loadKanji, loadQuestions, loadTitles } from './data.js';
import { DRILL_FIELD_DEFINITIONS } from './scoring.js';

let materialPromise = null;

async function materials() {
  if (materialPromise) return materialPromise;
  let incomplete = false;
  const available = (request) => request.catch(() => { incomplete = true; return []; });
  const request = Promise.all([
    loadKanji(),
    available(loadTitles()),
    available(loadBaseYomiQuestions()),
    ...DRILL_FIELD_DEFINITIONS.map((field) => available(loadQuestions(field.id)))
  ]).then(([kanji, titles, baseYomi, ...pools]) => ({
    kanji: new Map(kanji.map((item) => [item.char, item])),
    titles: new Map(titles.map((item) => [item.word, item])),
    questions: new Map([...baseYomi, ...pools.flat()].map((item) => [item.id, item]))
  }));
  materialPromise = request;
  try {
    return await request;
  } catch (error) {
    incomplete = true;
    throw error;
  } finally {
    // 取得失敗を空教材として固定しない。通信復帰後の表示で再取得する。
    if (incomplete && materialPromise === request) materialPromise = null;
  }
}

function firstAnswer(value) {
  return Array.isArray(value) ? value[0] : value;
}

function trustedWordExample(words, char) {
  return (Array.isArray(words) ? words : []).find((word) => (
    typeof word?.w === 'string'
    && word.w.includes(char)
    && word.usableForQuestions === true
    && word.confidence === 'high'
    && typeof word.reading === 'string'
    && Boolean(word.reading)
  ));
}

export async function resolveLearningItem(itemId, fieldHint = '') {
  const data = await materials();
  if (itemId.startsWith('kanji:')) {
    const char = itemId.slice(6);
    const item = data.kanji.get(char);
    if (!item) return null;
    const example = trustedWordExample(item.words, char);
    const maskedWord = example ? example.w.split(char).join('□') : '□';
    const sourceReadings = [...(item.on || []), ...(item.kun || [])].filter(Boolean).join('・') || '—';
    const prompt = example
      ? `「${maskedWord}」の□に入る漢字を書きましょう${example.r ? `（この字の音訓：${example.r}）` : ''}`
      : `常用漢字表の音訓「${sourceReadings}」、部首「${item.bushuName || item.bushu || '—'}」、${item.strokes || '—'}画を手がかりに漢字を一字書きましょう`;
    return {
      itemId,
      field: fieldHint || 'kakitori',
      mode: 'writing',
      prompt,
      answer: char,
      answerChar: char,
      needsReview: item.bushuConfidence === 'check',
      explanation: `${example ? `「${example.w}」は「${example.reading}」と読みます。` : ''}${item.char}は${item.strokes}画、部首は${item.bushuName}です。`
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
