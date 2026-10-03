// 漢検5〜10級データ生成 — 一次データだけから自動問題を構築する
import {
  deriveKunReading, isOnReading, kanjiChars, toHiragana, unique
} from './school-common.mjs';
import { radicalFor } from './school-grade-data.mjs';

function questionSet(profile, field, questions, note) {
  return {
    metadata: {
      grade: profile.grade,
      field,
      count: questions.length,
      generatedFromPrimaryData: true,
      gradeReadingScopeVerified: false,
      note
    },
    questions
  };
}

const MANUAL_TEMPLATE_DEFINITIONS = Object.freeze({
  kousei: {
    mode: 'choice',
    schema: { word: 'string: 確認済みの二字熟語', choices: 'string[]: 構成分類の選択肢' },
    example: { word: '〈確認済み二字熟語〉', choices: ['〈確認済み正解〉', '〈誤答選択肢1〉', '〈誤答選択肢2〉'] }
  },
  taigi: {
    mode: 'handwrite',
    schema: { relation: 'string: 対義語・類義語など', sourceWord: 'string: 問題として提示する確認済みの語' },
    example: { relation: '〈確認済みの関係〉', sourceWord: '〈確認済み提示語〉' }
  },
  yoji: {
    mode: 'handwrite',
    schema: { term: 'string: 確認済みの四字熟語', reading: 'string: 熟語全体の確認済み読み' },
    example: { term: '〈確認済み四字熟語〉', reading: '〈確認済み読み〉' }
  },
  goji: {
    mode: 'handwrite',
    schema: { wrongChar: 'string: 自作文中の誤字一字', correctedWord: 'string: 確認済みの訂正後の語' },
    example: { wrongChar: '〈自作した誤字〉', correctedWord: '〈確認済み訂正語〉' }
  },
  sanji: {
    mode: 'handwrite',
    schema: { term: 'string: 確認済みの三字熟語', reading: 'string: 熟語全体の確認済み読み' },
    example: { term: '〈確認済み三字熟語〉', reading: '〈確認済み読み〉' }
  },
  hitsujun: {
    mode: 'handwrite',
    schema: { targetChar: 'string: 筆順を確認済みの対象漢字', focus: 'string: 問う画や位置の説明' },
    example: { targetChar: '〈確認済み対象漢字〉', focus: '〈確認済みの出題箇所〉' }
  },
  addYomi: {
    mode: 'kana',
    schema: { word: 'string: 確認済みの提示語', shownReading: 'string: 問題文で先に示す読み部分' },
    example: { word: '〈確認済み提示語〉', shownReading: '〈提示する読み部分〉' }
  },
  meaning: {
    mode: 'handwrite',
    schema: { clue: 'string: 自作した意味・用法の手がかり', word: 'string: 確認済みの正解語' },
    example: { clue: '〈自作した意味の手がかり〉', word: '〈確認済み正解語〉' }
  },
  shikibetsu: {
    mode: 'choice',
    schema: { targetChar: 'string: 見分ける対象漢字', choices: 'string[]: 正解を含む確認済み選択肢' },
    example: { targetChar: '〈確認済み対象漢字〉', choices: ['〈確認済み正解〉', '〈誤答選択肢1〉', '〈誤答選択肢2〉'] }
  }
});

function idFactory(profile, field) {
  let index = 0;
  return () => `g${profile.grade}-${field}-${String(++index).padStart(4, '0')}`;
}

function uniqueBy(values, selector) {
  const seen = new Set();
  return values.filter((value) => {
    const key = selector(value);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function placeAnswer(answer, distractors, index, count = 5) {
  const alternatives = unique(distractors).filter((value) => value !== answer).slice(0, count - 1);
  if (alternatives.length < Math.min(2, count - 1)) return [];
  const result = alternatives.slice();
  result.splice(index % (result.length + 1), 0, answer);
  return result;
}

function wordEntries(items) {
  return items.flatMap((item) => item.words.map((word) => ({ ...word, item })))
    .filter((entry) => entry.usableForQuestions && entry.reading);
}

function makeYomi(profile, entries) {
  const nextId = idFactory(profile, 'yomi');
  return uniqueBy(entries, (entry) => `${entry.w}\0${entry.reading}`).map((entry) => ({
    id: nextId(), field: 'yomi', mode: 'kana', targetChar: entry.item.char, word: entry.w,
    prompt: `【${entry.w}】の読みをひらがなで答えなさい。`, answer: toHiragana(entry.reading),
    reading: toHiragana(entry.reading), sourceConfidence: entry.confidence,
    explanation: `「${entry.w}」は「${toHiragana(entry.reading)}」と読みます。`
  }));
}

function makeKakitori(profile, entries) {
  const nextId = idFactory(profile, 'kakitori');
  const selected = uniqueBy(entries, (entry) => `${entry.w}\0${entry.reading}`);
  return selected.map((entry) => ({
      id: nextId(), field: 'kakitori', mode: 'handwrite', targetChar: entry.item.char, word: entry.w,
      prompt: `「${entry.w.replace(entry.item.char, '□')}」（${toHiragana(entry.reading)}）の□に入る漢字を書きなさい。部首：${entry.item.bushu}、画数：${entry.item.strokes}画`,
      answer: entry.item.char,
      reading: toHiragana(entry.reading), answerType: 'targetChar',
      explanation: `「${toHiragana(entry.reading)}」は「${entry.w}」と書きます。`
    }));
}

function makeBushu(profile, items, scopeInfo) {
  const nextId = idFactory(profile, 'bushu');
  const catalog = uniqueBy(scopeInfo, (item) => item.bushu).sort((a, b) => a.bushuStrokes - b.bushuStrokes);
  return items.map((item, index) => {
    const answer = `${item.bushu}（${item.bushuName}）`;
    const distractors = catalog.filter((entry) => entry.bushu !== item.bushu)
      .sort((a, b) => Math.abs(a.bushuStrokes - item.bushuStrokes) - Math.abs(b.bushuStrokes - item.bushuStrokes))
      .map((entry) => `${entry.bushu}（${entry.bushuName}）`);
    return {
      id: nextId(), field: 'bushu', mode: 'choice', targetChar: item.char,
      prompt: `漢字「${item.char}」の部首と部首名を選びなさい。`,
      choices: placeAnswer(answer, distractors, index), answer,
      bushuConfidence: item.bushuConfidence, needsReview: item.bushuConfidence === 'check',
      explanation: `「${item.char}」の部首は「${item.bushu}」、部首名は「${item.bushuName}」です。`
    };
  });
}

function makeStrokes(profile, items) {
  const nextId = idFactory(profile, 'strokes');
  return items.map((item, index) => {
    const answer = String(item.strokes);
    const near = [item.strokes - 2, item.strokes - 1, item.strokes + 1, item.strokes + 2, item.strokes + 3]
      .filter((value) => value > 0).map(String);
    return {
      id: nextId(), field: 'strokes', mode: 'choice', targetChar: item.char,
      prompt: `漢字「${item.char}」の画数を選びなさい。`,
      choices: placeAnswer(answer, near, index), answer,
      explanation: `「${item.char}」は${item.strokes}画です。`
    };
  });
}

function makeOkurigana(profile, items) {
  const nextId = idFactory(profile, 'okurigana');
  const rows = items.flatMap((item) => item.kun.filter((reading) => reading.includes('-'))
    .map((reading) => ({ item, reading })));
  return uniqueBy(rows, (row) => `${row.item.char}:${row.reading}`).map(({ item, reading }) => {
    const [stem, suffix] = reading.split('-');
    const fullReading = `${stem}${suffix}`;
    const answer = `${item.char}${suffix}`;
    return {
      id: nextId(), field: 'okurigana', mode: 'handwrite', targetChar: item.char,
      prompt: `「${fullReading}」を漢字と送りがなで書きなさい。`, answer, reading: fullReading,
      explanation: `「${fullReading}」は「${answer}」と書きます。`
    };
  });
}

function readingGroups(scopeCharacters, tableMap) {
  const groups = new Map();
  for (const char of scopeCharacters) {
    for (const entry of tableMap.get(char)?.['音訓'] || []) {
      const reading = String(entry['読み'] || '');
      if (!groups.has(reading)) groups.set(reading, new Set());
      groups.get(reading).add(char);
    }
  }
  return groups;
}

function makeDoon(profile, entries, groups, jmdictMap) {
  const nextId = idFactory(profile, 'doon');
  const rows = entries.filter((entry) => isOnReading(entry.r) && (groups.get(entry.r)?.size || 0) >= 3);
  return uniqueBy(rows, (entry) => `${entry.item.char}:${entry.w}:${entry.r}`).map((entry, index) => {
    const distractors = [...groups.get(entry.r)].filter((char) => {
      if (char === entry.item.char) return false;
      const alternateWord = entry.w.replace(entry.item.char, char);
      const alternateReadings = (jmdictMap.get(alternateWord) || []).map(toHiragana);
      return !alternateReadings.includes(toHiragana(entry.reading));
    });
    const choices = placeAnswer(entry.item.char, distractors, index);
    return {
      id: nextId(), field: 'doon', mode: 'choice', targetChar: entry.item.char, word: entry.w,
      prompt: `「${entry.w.replace(entry.item.char, '□')}」（${toHiragana(entry.reading)}）の□に入る漢字を選びなさい。`,
      choices, answer: entry.item.char, reading: toHiragana(entry.r), wordReading: toHiragana(entry.reading),
      explanation: `「${entry.w}」では「${entry.item.char}」を使います。`
    };
  }).filter((question) => question.choices.length >= 3);
}

function makeSameReading(profile, items) {
  const nextId = idFactory(profile, 'same-reading');
  const rows = items.flatMap((item) => item.words.filter((word) => word.usableForQuestions)
    .map((word) => ({ item, word })))
    .sort((a, b) => (b.item.on.length + b.item.kun.length) - (a.item.on.length + a.item.kun.length));
  return uniqueBy(rows, (row) => `${row.item.char}:${row.word.w}:${row.word.r}`).map(({ item, word }) => ({
    id: nextId(), field: 'sameReading', mode: 'kana', targetChar: item.char, word: word.w,
    prompt: `用例「${word.w}」を手がかりに、「${item.char}」の常用漢字表の音訓を答えなさい。`,
    answer: toHiragana(word.r), reading: toHiragana(word.r),
    explanation: `この用例に対応する「${item.char}」の音訓は「${toHiragana(word.r)}」です。語中の表層音とは異なる場合があります。`
  }));
}

function makeOnkun(profile, items) {
  const nextId = idFactory(profile, 'onkun');
  const rows = items.flatMap((item) => item.words.filter((word) => word.usableForQuestions)
    .map((word) => ({ item, word })));
  return uniqueBy(rows, (row) => `${row.item.char}:${row.word.r}`).map(({ item, word }) => {
    const answer = isOnReading(word.r) ? '音読み' : '訓読み';
    return {
      id: nextId(), field: 'onkun', mode: 'choice', targetChar: item.char, word: word.w,
      prompt: `用例「${word.w}」に対応する「${item.char}」の常用漢字表の音訓「${toHiragana(word.r)}」は、どちらですか。`,
      choices: ['音読み', '訓読み'], answer,
      explanation: `常用漢字表の音訓「${word.r}」は${answer}です。語中の表層音とは異なる場合があります。`
    };
  });
}

function makeSameBushu(profile, items, scopeInfo) {
  const nextId = idFactory(profile, 'same-bushu');
  return items.map((item, index) => {
    const same = scopeInfo.filter((entry) => entry.char !== item.char && entry.bushu === item.bushu);
    if (!same.length) return null;
    const correct = same[index % same.length];
    const distractors = scopeInfo.filter((entry) => entry.bushu !== item.bushu).map((entry) => entry.char);
    return {
      id: nextId(), field: 'sameBushu', mode: 'choice', targetChar: item.char,
      prompt: `「${item.char}」と同じ部首の漢字を選びなさい。`,
      choices: placeAnswer(correct.char, distractors, index), answer: correct.char,
      needsReview: item.bushuConfidence === 'check' || correct.bushuConfidence === 'check',
      explanation: `「${item.char}」と「${correct.char}」の部首は「${item.bushu}」です。`
    };
  }).filter((question) => question && question.choices.length >= 3);
}

function readingDistance(left, right) {
  let common = 0;
  while (left[common] && left[common] === right[common]) common += 1;
  return Math.abs(left.length - right.length) * 3 - common;
}

function makeReadChoice(profile, entries) {
  const nextId = idFactory(profile, 'read-choice');
  const pool = unique(entries.map((entry) => toHiragana(entry.reading)));
  return uniqueBy(entries, (entry) => `${entry.w}:${entry.reading}`).map((entry, index) => {
    const answer = toHiragana(entry.reading);
    const distractors = pool.filter((reading) => reading !== answer)
      .sort((a, b) => readingDistance(answer, a) - readingDistance(answer, b));
    return {
      id: nextId(), field: 'readChoice', mode: 'choice', targetChar: entry.item.char, word: entry.w,
      prompt: `「${entry.w}」の読みを選びなさい。`,
      choices: placeAnswer(answer, distractors, index), answer,
      explanation: `「${entry.w}」は「${answer}」と読みます。`
    };
  }).filter((question) => question.choices.length >= 3);
}

function makeBaseYomi(profile, baseCharacters, scopeSet, tableMap) {
  const nextId = idFactory(profile, 'yomi-base');
  const questions = [];
  for (const char of baseCharacters) {
    (tableMap.get(char)?.['音訓'] || []).forEach((entry) => {
      const sourceReading = String(entry['読み'] || '');
      if (!sourceReading) return;
      const examples = (entry['例'] || []).filter((word) => kanjiChars(word).every((value) => scopeSet.has(value)));
      questions.push({
        id: nextId(), field: 'yomi', mode: 'kana', targetChar: char, word: char,
        prompt: `用例「${examples.join('・') || char}」を手がかりに、「${char}」の常用漢字表の音訓を答えなさい。`,
        answer: toHiragana(sourceReading), reading: toHiragana(sourceReading), sourceReading, examples,
        explanation: `常用漢字表に載る「${char}」の音訓は「${toHiragana(sourceReading)}」です。用例中の表層音とは異なる場合があります。`
      });
    });
  }
  return questionSet(profile, 'yomiBase', questions, '既習字の補充読み診断。用例は手がかりで、答えは常用漢字表の音訓です。級別の読み範囲は未確認です。');
}

function emptySet(profile, field) {
  const definition = MANUAL_TEMPLATE_DEFINITIONS[field];
  const answer = '〈確認済み正解〉';
  return {
    metadata: {
      grade: profile.grade,
      field,
      count: 0,
      status: 'manual-entry-template',
      generatedFromPrimaryData: false,
      gradeReadingScopeVerified: false,
      exampleIsQuestion: false,
      note: 'schemaとexampleは編集用見本です。exampleはquestionsに含まれず出題されません。人が確認した問題だけをquestionsへ追加します。'
    },
    schema: {
      id: `string: g${profile.grade}-${field}-manual-0001形式の重複しないID`,
      field: `string: ${field}固定`,
      mode: `string: ${definition.mode}固定`,
      prompt: 'string: 出典確認済みの内容から作る自作問題文',
      answer: 'string|string[]: 確認済みの正解',
      explanation: 'string: 出典と確認内容を含む解説',
      ...definition.schema
    },
    example: {
      id: `g${profile.grade}-${field}-manual-0001`,
      field,
      mode: definition.mode,
      prompt: '〈自作問題文〉',
      answer,
      explanation: '〈出典と確認内容〉',
      ...definition.example
    },
    questions: []
  };
}

export function buildQuestions(profile, items, characters, tableMap, scopeInfo, jmdictMap) {
  const entries = wordEntries(items);
  const groups = readingGroups(characters.scope, tableMap);
  const files = {
    q_yomi: questionSet(profile, 'yomi', makeYomi(profile, entries), '新出字を含むJMdict一意読みの問題です。'),
    q_kakitori: questionSet(profile, 'kakitori', makeKakitori(profile, entries), '同音語は対象字1字の穴埋めにします。'),
    q_bushu: questionSet(profile, 'bushu', makeBushu(profile, items, scopeInfo), '部首分類が割れる字はneedsReviewです。'),
    q_strokes: questionSet(profile, 'strokes', makeStrokes(profile, items), 'KANJIDIC2の第1画数を使用します。'),
    q_okurigana: questionSet(profile, 'okurigana', makeOkurigana(profile, items), '送り仮名を一意に導出できた読みだけです。'),
    q_doon: questionSet(profile, 'doon', makeDoon(profile, entries, groups, jmdictMap), '同じ全体読みの実在語になる候補を除外します。'),
    q_sameReading: questionSet(profile, 'sameReading', makeSameReading(profile, items), '用例を手がかりに常用漢字表の音訓を答えます。語中の表層音とは異なる場合があります。'),
    q_onkun: questionSet(profile, 'onkun', makeOnkun(profile, items), '用例に対応する常用漢字表の音訓から、音読み・訓読みを判定します。'),
    q_sameBushu: questionSet(profile, 'sameBushu', makeSameBushu(profile, items, scopeInfo), '累計範囲から同部首字を選びます。'),
    q_readChoice: questionSet(profile, 'readChoice', makeReadChoice(profile, entries), 'JMdictで一意の語読みだけを正解に使います。'),
    q_yomi_base: makeBaseYomi(profile, characters.base, new Set(characters.scope), tableMap)
  };
  for (const field of ['kousei', 'taigi', 'yoji', 'goji', 'sanji', 'hitsujun', 'addYomi', 'meaning', 'shikibetsu']) {
    files[`q_${field}`] = emptySet(profile, field);
  }
  return files;
}

export function buildScopeRadicals(characters, kanjidicMap, radicalRows) {
  return characters.scope.map((char) => ({ char, ...radicalFor(kanjidicMap.get(char), radicalRows) }));
}
