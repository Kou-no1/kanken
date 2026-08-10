// 漢検4級アプリ — 検証済みマスタから6分野の問題プールを自動生成する
import { writeFile, mkdir } from 'node:fs/promises';
import {
  readJson, writeJson, kanjiChars, toHiragana, uniqueBy, groupBy,
  roundRobin, evenlyTake, choicesWithAnswer, csvCell, sortByStep
} from './lib/question-utils.mjs';

const masterUrl = new URL('../data/kanji4.json', import.meta.url);
const baseUrl = new URL('../data/kanji_base1026.json', import.meta.url);
const baseYomiUrl = new URL('../data/questions/q_yomi_base.json', import.meta.url);
const questionUrl = (name) => new URL(`../data/questions/${name}`, import.meta.url);
const todoUrl = new URL('./out/kousei-todo.csv', import.meta.url);
const TARGETS = { yomi: 400, kakitori: 400, bushu: 313, okurigana: 80, shikibetsu: 60, doon: 150 };

function assertMaster(master, baseChars) {
  if (!Array.isArray(master) || master.length !== 313) {
    throw new Error(`kanji4.json は313字必要です（実測 ${Array.isArray(master) ? master.length : 0}字）`);
  }
  if (!Array.isArray(baseChars) || baseChars.length !== 1026) {
    throw new Error(`kanji_base1026.json は1026字必要です（実測 ${Array.isArray(baseChars) ? baseChars.length : 0}字）`);
  }
  const allowed = new Set([...baseChars, ...master.map((item) => item.char)]);
  const entries = [];
  const missing = [];
  for (const item of master) {
    for (const word of item.words || []) {
      const label = `${item.char}:${word.w}`;
      const complete = typeof word.reading === 'string'
        && ['high', 'check', 'none', 'exclude'].includes(word.confidence)
        && typeof word.usableForQuestions === 'boolean';
      if (!complete) missing.push(label);
      if (word.usableForQuestions === true) {
        if (!word.reading || !['high', 'check'].includes(word.confidence)) {
          throw new Error(`${label} は使用可ですが、読みまたは信頼度が不正です`);
        }
        const outside = kanjiChars(word.w).filter((char) => !allowed.has(char));
        if (outside.length) throw new Error(`${label} は使用可ですが、範囲外字「${outside.join('')}」を含みます`);
      }
      entries.push({
        ...word,
        word: word.w,
        char: item.char,
        on: item.on || [],
        kun: item.kun || [],
        bushu: item.bushu,
        bushuName: item.bushuName,
        bushuStrokes: item.bushuStrokes,
        bushuConfidence: item.bushuConfidence,
        strokes: item.strokes,
        step: item.step
      });
    }
  }
  if (entries.length !== 1467) throw new Error(`words[] は1467件必要です（実測 ${entries.length}件）`);
  if (missing.length) {
    throw new Error(`熟語メタデータが未反映です。jukugo_readings.jsonとの突合後に再実行してください（未反映 ${missing.length}件、先頭: ${missing.slice(0, 5).join(' / ')}）`);
  }
  return { allowed, entries };
}

function output(field, questions, note) {
  return {
    _comment: `検証済みの漢字・熟語データから自動生成した${note}。手作業で値を補っていません。`,
    metadata: { generatedBy: 'tools/gen-questions.mjs', field, count: questions.length },
    questions
  };
}

function preferredWords(usable, count, requireUniqueReading = false) {
  // 文脈を作らずに出題するため、複数読みの表記と同音別語を除いて採点を一意にする。
  const wordGroups = groupBy(usable, (entry) => entry.word);
  const oneReadingPerWord = usable.filter((entry) => new Set(wordGroups.get(entry.word).map((item) => item.reading)).size === 1);
  const readingGroups = groupBy(oneReadingPerWord, (entry) => entry.reading);
  const unambiguous = requireUniqueReading
    ? oneReadingPerWord.filter((entry) => new Set(readingGroups.get(entry.reading).map((item) => item.word)).size === 1)
    : oneReadingPerWord;
  const bestByWord = uniqueBy(
    [...unambiguous].sort((a, b) => (a.confidence === 'high' ? -1 : 1) - (b.confidence === 'high' ? -1 : 1) || sortByStep(a, b)),
    (entry) => entry.word
  );
  const high = roundRobin(bestByWord.filter((entry) => entry.confidence === 'high'), (entry) => entry.char);
  const check = roundRobin(bestByWord.filter((entry) => entry.confidence === 'check'), (entry) => entry.char);
  const selected = [...high.slice(0, count)];
  if (selected.length < count) selected.push(...check.slice(0, count - selected.length));
  if (selected.length < count) throw new Error(`熟語問題候補が不足しています（必要 ${count}件 / 実測 ${selected.length}件）`);
  return selected;
}

function makeYomi(entries) {
  return entries.map((entry, index) => ({
    id: `yomi-auto-${String(index + 1).padStart(3, '0')}`,
    field: 'yomi',
    mode: 'kana',
    targetChar: entry.char,
    word: entry.word,
    prompt: `【${entry.word}】の読みをひらがなで答えなさい。`,
    answer: entry.reading,
    reading: entry.reading,
    sourceConfidence: entry.confidence,
    explanation: `「${entry.word}」は「${entry.reading}」と読みます。`
  }));
}

function makeKakitori(entries) {
  return entries.map((entry, index) => ({
    id: `kakitori-auto-${String(index + 1).padStart(3, '0')}`,
    field: 'kakitori',
    mode: 'handwrite',
    targetChar: entry.char,
    word: entry.word,
    prompt: `「${entry.reading}」と読む語を漢字と送りがなで書きなさい。`,
    answer: entry.word,
    reading: entry.reading,
    sourceConfidence: entry.confidence,
    explanation: `「${entry.reading}」は「${entry.word}」と書きます。`
  }));
}

function radicalCatalog(master) {
  const grouped = groupBy(master, (item) => item.bushu);
  return [...grouped.values()].map((items) => {
    const names = [...groupBy(items, (item) => item.bushuName).entries()]
      .sort((left, right) => right[1].length - left[1].length || left[0].localeCompare(right[0], 'ja'));
    return { bushu: items[0].bushu, name: names[0][0], strokes: items[0].bushuStrokes };
  });
}

function makeBushu(master) {
  const catalog = radicalCatalog(master);
  return [...master].sort(sortByStep).map((item, index) => {
    const answer = `${item.bushu}（${item.bushuName}）`;
    const distractors = catalog
      .filter((radical) => radical.bushu !== item.bushu)
      .sort((left, right) => Math.abs(left.strokes - item.bushuStrokes) - Math.abs(right.strokes - item.bushuStrokes)
        || left.bushu.localeCompare(right.bushu, 'ja'))
      .map((radical) => `${radical.bushu}（${radical.name}）`);
    return {
      id: `bushu-auto-${String(index + 1).padStart(3, '0')}`,
      field: 'bushu',
      mode: 'choice',
      targetChar: item.char,
      prompt: `漢字「${item.char}」の部首と部首名を選びなさい。`,
      choices: choicesWithAnswer(answer, distractors, index),
      answer,
      bushuConfidence: item.bushuConfidence,
      needsReview: item.bushuConfidence === 'check',
      explanation: `「${item.char}」の部首は「${item.bushu}」、部首名は「${item.bushuName}」です。`
    };
  });
}

function makeOkurigana(master) {
  const candidates = master.flatMap((item) => (item.kun || [])
    .filter((reading) => reading.includes('-'))
    .map((reading) => ({ item, reading })))
    .sort((left, right) => sortByStep(left.item, right.item) || left.reading.localeCompare(right.reading, 'ja'));
  return evenlyTake(candidates, TARGETS.okurigana).map(({ item, reading }, index) => {
    const [stem, suffix] = reading.split('-');
    const answer = `${item.char}${suffix}`;
    const fullReading = `${stem}${suffix}`;
    return {
      id: `okurigana-auto-${String(index + 1).padStart(3, '0')}`,
      field: 'okurigana',
      mode: 'handwrite',
      targetChar: item.char,
      prompt: `「${fullReading}」を漢字と送りがなで書きなさい。`,
      answer,
      reading: fullReading,
      explanation: `「${fullReading}」は「${answer}」と書き、送りがなは「${suffix}」です。`
    };
  });
}

function shikibetsuCandidates(master, usable) {
  const itemByChar = new Map(master.map((item) => [item.char, item]));
  const compounds = usable.filter((entry) => Array.from(entry.word).length === 2 && kanjiChars(entry.word).length === 2);
  const byChar = groupBy(uniqueBy(compounds, (entry) => `${entry.char}:${entry.word}`), (entry) => entry.char);
  const candidates = [];
  for (const [char, words] of byChar) {
    if (words.length < 3) continue;
    const item = itemByChar.get(char);
    const source = words.find((entry) => item.on.includes(entry.r)) || words[0];
    const correct = words.find((entry) => entry.word !== source.word);
    if (!correct) continue;
    const related = compounds.filter((entry) => entry.char !== char && !entry.word.includes(char)
      && (entry.r === source.r || entry.bushu === item.bushu))
      .sort((left, right) => Number(left.r !== source.r) - Number(right.r !== source.r)
        || Math.abs(left.strokes - item.strokes) - Math.abs(right.strokes - item.strokes)
        || sortByStep(left, right));
    const distractors = uniqueBy(related, (entry) => entry.word)
      .filter((entry) => entry.word !== source.word && entry.word !== correct.word)
      .map((entry) => entry.word);
    if (distractors.length >= 4) candidates.push({ item, source, correct, distractors });
  }
  return candidates.sort((left, right) => sortByStep(left.item, right.item));
}

function makeShikibetsu(master, usable) {
  const candidates = shikibetsuCandidates(master, usable);
  const high = candidates.filter(({ source }) => source.confidence === 'high');
  const check = candidates.filter(({ source }) => source.confidence === 'check');
  const selected = evenlyTake(high, Math.min(TARGETS.shikibetsu, high.length));
  if (selected.length < TARGETS.shikibetsu) selected.push(...evenlyTake(check, TARGETS.shikibetsu - selected.length));
  if (selected.length < TARGETS.shikibetsu) throw new Error(`漢字識別の候補が不足しています（実測 ${selected.length}件）`);
  return selected.map(({ item, source, correct, distractors }, index) => ({
    id: `shikibetsu-auto-${String(index + 1).padStart(3, '0')}`,
    field: 'shikibetsu',
    mode: 'choice',
    targetChar: item.char,
    word: source.word,
    reading: source.r,
    prompt: `「${source.word.split(item.char).join('□')}」（${source.reading}）の□と同じ漢字を使う語を選びなさい。`,
    choices: choicesWithAnswer(correct.word, distractors, index),
    answer: correct.word,
    sourceConfidence: source.confidence,
    explanation: `「${source.word}」と「${correct.word}」は、どちらも「${item.char}」を使います。`
  }));
}

function officialOnGroups(master, baseYomi) {
  const groups = new Map();
  const add = (reading, char) => {
    if (!groups.has(reading)) groups.set(reading, new Set());
    groups.get(reading).add(char);
  };
  for (const question of baseYomi.questions || []) {
    if (/^[ァ-ヶー]+$/.test(question.sourceReading || '')) add(question.sourceReading, question.targetChar);
  }
  for (const item of master) for (const reading of item.on || []) add(reading, item.char);
  return groups;
}

function doonCandidates(master, usable, onGroups) {
  const itemByChar = new Map(master.map((item) => [item.char, item]));
  return uniqueBy(usable.filter((entry) => entry.on.includes(entry.r) && (onGroups.get(entry.r)?.size || 0) >= 5),
    (entry) => `${entry.char}:${entry.word}:${entry.r}`)
    .map((entry) => ({ entry, item: itemByChar.get(entry.char) }))
    .sort((left, right) => sortByStep(left.entry, right.entry));
}

function makeDoon(master, usable, baseYomi) {
  const groups = officialOnGroups(master, baseYomi);
  const candidates = doonCandidates(master, usable, groups);
  const high = candidates.filter(({ entry }) => entry.confidence === 'high');
  const check = candidates.filter(({ entry }) => entry.confidence === 'check');
  const selected = evenlyTake(high, Math.min(TARGETS.doon, high.length));
  if (selected.length < TARGETS.doon) selected.push(...evenlyTake(check, TARGETS.doon - selected.length));
  if (selected.length < TARGETS.doon) throw new Error(`同音・同訓異字の候補が不足しています（実測 ${selected.length}件）`);
  const itemByChar = new Map(master.map((item) => [item.char, item]));
  return selected.map(({ entry, item }, index) => {
    const distractors = [...groups.get(entry.r)].filter((char) => char !== entry.char)
      .sort((left, right) => {
        const leftItem = itemByChar.get(left);
        const rightItem = itemByChar.get(right);
        const leftScore = leftItem ? Number(leftItem.bushu !== item.bushu) * 50 + Math.abs(leftItem.strokes - item.strokes) : 100;
        const rightScore = rightItem ? Number(rightItem.bushu !== item.bushu) * 50 + Math.abs(rightItem.strokes - item.strokes) : 100;
        return leftScore - rightScore || left.localeCompare(right, 'ja');
      });
    return {
      id: `doon-auto-${String(index + 1).padStart(3, '0')}`,
      field: 'doon',
      mode: 'choice',
      targetChar: entry.char,
      word: entry.word,
      reading: toHiragana(entry.r),
      prompt: `「${entry.word.split(entry.char).join('□')}」（${entry.reading}）の□に入る漢字を、同じ音読み「${entry.r}」から選びなさい。`,
      choices: choicesWithAnswer(entry.char, distractors, index),
      answer: entry.char,
      sourceConfidence: entry.confidence,
      explanation: `「${entry.word}」は「${entry.reading}」と読み、□には「${entry.char}」が入ります。`
    };
  });
}

function makeKouseiCsv(usable) {
  const rows = uniqueBy(usable.filter((entry) => Array.from(entry.word).length === 2 && kanjiChars(entry.word).length === 2),
    (entry) => entry.word)
    .sort((left, right) => left.word.localeCompare(right.word, 'ja'));
  return [`熟語,読み,構成する漢字の意味メモ,分類記入欄`,
    ...rows.map((entry) => [entry.word, entry.reading, '', ''].map(csvCell).join(','))].join('\n') + '\n';
}

async function main() {
  const [master, baseChars, baseYomi] = await Promise.all([
    readJson(masterUrl), readJson(baseUrl), readJson(baseYomiUrl)
  ]);
  const { entries } = assertMaster(master, baseChars);
  const usable = entries.filter((entry) => entry.usableForQuestions === true);
  const yomiSelection = preferredWords(usable, TARGETS.yomi);
  const kakitoriSelection = preferredWords(usable, TARGETS.kakitori, true);
  const generated = {
    'q_yomi.json': output('yomi', makeYomi(yomiSelection), '読み問題'),
    'q_kakitori.json': output('kakitori', makeKakitori(kakitoriSelection), '書き取り問題'),
    'q_bushu.json': output('bushu', makeBushu(master), '部首問題'),
    'q_okurigana.json': output('okurigana', makeOkurigana(master), '送りがな問題'),
    'q_shikibetsu.json': output('shikibetsu', makeShikibetsu(master, usable), '漢字識別問題'),
    'q_doon.json': output('doon', makeDoon(master, usable, baseYomi), '同音・同訓異字問題')
  };
  for (const [fileName, data] of Object.entries(generated)) {
    const target = TARGETS[data.metadata.field];
    if (data.questions.length !== target) throw new Error(`${fileName} は${target}問必要です（実測 ${data.questions.length}問）`);
  }
  await Promise.all(Object.entries(generated).map(([name, data]) => writeJson(questionUrl(name), data)));
  await mkdir(new URL('.', todoUrl), { recursive: true });
  const csv = makeKouseiCsv(usable);
  await writeFile(todoUrl, csv, 'utf8');
  const counts = Object.values(generated).map((data) => `${data.metadata.field}:${data.questions.length}`).join(' / ');
  process.stdout.write(`問題生成成功: ${counts}\n`);
  process.stdout.write(`熟語の構成候補: ${csv.trimEnd().split('\n').length - 1}件\n`);
}

main().catch((error) => {
  process.stderr.write(`問題生成失敗: ${error.message}\n`);
  process.exitCode = 1;
});
