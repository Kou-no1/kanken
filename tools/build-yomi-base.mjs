// 漢検4級アプリ — 文化庁の常用漢字表から教育漢字の読み診断問題を生成する
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const toolDirectory = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(toolDirectory, '..');
const sourcePath = resolve(projectRoot, 'data', 'source', '常用漢字表本表.json');
const basePath = resolve(projectRoot, 'data', 'kanji_base1026.json');
const seedPath = resolve(projectRoot, 'data', 'kanji4.seed.json');
const outputPath = resolve(projectRoot, 'data', 'questions', 'q_yomi_base.json');

function kanjiChars(value) {
  return String(value ?? '').match(/[\u3400-\u9fff\uf900-\ufaff]/g) || [];
}

function toHiragana(value) {
  return Array.from(value).map((character) => {
    const code = character.codePointAt(0);
    return code >= 0x30a1 && code <= 0x30f6 ? String.fromCodePoint(code - 0x60) : character;
  }).join('');
}

function questionId(char, readingIndex) {
  const code = char.codePointAt(0).toString(16).padStart(4, '0');
  return `yomi-base-${code}-${String(readingIndex + 1).padStart(2, '0')}`;
}

async function main() {
  const [table, baseChars, seed] = await Promise.all([
    readFile(sourcePath, 'utf8').then(JSON.parse),
    readFile(basePath, 'utf8').then(JSON.parse),
    readFile(seedPath, 'utf8').then(JSON.parse)
  ]);
  if (!Array.isArray(table) || !Array.isArray(baseChars) || !Array.isArray(seed)) throw new Error('入力JSONの形式が正しくありません');
  if (baseChars.length !== 1026 || new Set(baseChars).size !== 1026) {
    throw new Error(`教育漢字は重複なし1026字が必要です（実測 ${baseChars.length}字）`);
  }
  if (seed.length !== 313) throw new Error(`4級新出漢字は313字が必要です（実測 ${seed.length}字）`);
  const allowedChars = new Set([...baseChars, ...seed.map((item) => item?.char)]);

  const byChar = new Map(table.map((row) => [row?.漢字?.通用字体, row]));
  const missingChars = baseChars.filter((char) => !byChar.has(char));
  if (missingChars.length) throw new Error(`常用漢字表にない教育漢字: ${missingChars.join(' ')}`);

  const questions = [];
  const emptyReadings = [];
  const omittedOutOfRangeExamples = [];
  baseChars.forEach((char) => {
    const row = byChar.get(char);
    (row.音訓 || []).forEach((readingEntry, readingIndex) => {
      const sourceReading = typeof readingEntry.読み === 'string' ? readingEntry.読み.trim() : '';
      const sourceExamples = Array.isArray(readingEntry.例) ? readingEntry.例.filter((item) => typeof item === 'string' && item) : [];
      const examples = sourceExamples.filter((example) => kanjiChars(example).every((exampleChar) => allowedChars.has(exampleChar)));
      const omittedExamples = sourceExamples.filter((example) => !examples.includes(example));
      if (omittedExamples.length) omittedOutOfRangeExamples.push({ char, reading: sourceReading, examples: omittedExamples });
      if (!sourceReading) {
        emptyReadings.push({ char, examples });
        return;
      }
      const answer = toHiragana(sourceReading);
      questions.push({
        id: questionId(char, readingIndex),
        field: 'yomi',
        mode: 'kana',
        targetChar: char,
        word: char,
        prompt: `「${char}」の読み（用例：${examples.join('・') || char}）`,
        answer,
        reading: answer,
        sourceReading,
        examples,
        explanation: `常用漢字表に載る「${char}」の基底の音訓は「${answer}」です。`
      });
    });
  });

  const output = {
    _comment: '教育漢字1026字の全音訓から生成した速射診断用問題。値は常用漢字表本表にあるものだけを使用します。',
    source: {
      repository: 'https://github.com/mimneko/kanji-data',
      revision: '0be3577f7939ec85d2b4e373a7a94262e7449e13',
      file: '常用漢字表本表.json'
    },
    omittedEmptyReadings: emptyReadings,
    omittedOutOfRangeExamples,
    questions
  };
  await writeFile(outputPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  process.stdout.write(`読み診断問題生成成功: ${questions.length}問 / 1026字\n`);
  if (emptyReadings.length) {
    process.stdout.write(`読みが空のため未生成: ${emptyReadings.map((item) => item.char).join(' ')} (${emptyReadings.length}件)\n`);
  }
  process.stdout.write(`範囲外字を含むため用例のみ除外: ${omittedOutOfRangeExamples.reduce((total, item) => total + item.examples.length, 0)}件\n`);
}

main().catch((error) => {
  process.stderr.write(`読み診断問題生成失敗: ${error.message}\n`);
  process.exitCode = 1;
});
