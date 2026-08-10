// 漢検4級アプリ — 問題自動生成で共有する依存なしの補助関数
import { readFile, writeFile, mkdir } from 'node:fs/promises';

export async function readJson(filePath) {
  const text = await readFile(filePath, 'utf8');
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${filePath} のJSONを読めません: ${error.message}`);
  }
}

export async function writeJson(filePath, value) {
  await mkdir(new URL('.', filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export function kanjiChars(value) {
  return String(value ?? '').match(/[\u3400-\u9fff\uf900-\ufaff]/g) || [];
}

export function toHiragana(value) {
  return Array.from(String(value ?? '')).map((character) => {
    const code = character.codePointAt(0);
    return code >= 0x30a1 && code <= 0x30f6 ? String.fromCodePoint(code - 0x60) : character;
  }).join('');
}

export function uniqueBy(values, keyOf) {
  const seen = new Set();
  return values.filter((value) => {
    const key = keyOf(value);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function groupBy(values, keyOf) {
  const groups = new Map();
  for (const value of values) {
    const key = keyOf(value);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(value);
  }
  return groups;
}

// 最初の1周で各漢字を1件ずつ採り、特定の字への偏りを避ける。
export function roundRobin(values, keyOf) {
  const groups = [...groupBy(values, keyOf).entries()]
    .sort(([left], [right]) => String(left).localeCompare(String(right), 'ja'))
    .map(([, entries]) => [...entries]);
  const result = [];
  while (groups.some((entries) => entries.length)) {
    for (const entries of groups) {
      if (entries.length) result.push(entries.shift());
    }
  }
  return result;
}

// 母集団全体から等間隔に採り、ステップや読みの前半だけに偏らせない。
export function evenlyTake(values, count) {
  if (values.length <= count) return [...values];
  return Array.from({ length: count }, (_, index) => values[Math.floor(index * values.length / count)]);
}

export function choicesWithAnswer(answer, distractors, answerIndex, size = 5) {
  const alternatives = uniqueBy(distractors.filter((value) => value !== answer), String).slice(0, size - 1);
  if (alternatives.length !== size - 1) {
    throw new Error(`「${answer}」の誤答選択肢が${size - 1}件そろいません`);
  }
  const choices = [...alternatives];
  choices.splice(answerIndex % size, 0, answer);
  return choices;
}

export function csvCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.split('"').join('""')}"` : text;
}

export function sortByStep(left, right) {
  return (left.step - right.step)
    || left.char.localeCompare(right.char, 'ja')
    || String(left.word || '').localeCompare(String(right.word || ''), 'ja');
}
