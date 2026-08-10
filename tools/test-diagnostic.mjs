// 漢検4級アプリ — 読み診断データと3秒判定の中核テスト
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyDiagnosticAnswer, summarizeDiagnosticRun } from '../js/views/diagnostic.js';
import { getDefaultState } from '../js/store.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [baseChars, table, generated] = await Promise.all([
  readFile(resolve(root, 'data', 'kanji_base1026.json'), 'utf8').then(JSON.parse),
  readFile(resolve(root, 'data', 'source', '常用漢字表本表.json'), 'utf8').then(JSON.parse),
  readFile(resolve(root, 'data', 'questions', 'q_yomi_base.json'), 'utf8').then(JSON.parse)
]);
const seed = JSON.parse(await readFile(resolve(root, 'data', 'kanji4.seed.json'), 'utf8'));
const allowedChars = new Set([...baseChars, ...seed.map((item) => item.char)]);

function toHiragana(value) {
  return Array.from(value).map((character) => {
    const code = character.codePointAt(0);
    return code >= 0x30a1 && code <= 0x30f6 ? String.fromCodePoint(code - 0x60) : character;
  }).join('');
}

assert.equal(baseChars.length, 1026, '教育漢字は1026字');
assert.equal(new Set(baseChars).size, 1026, '教育漢字に重複がない');
assert.equal(generated.questions.length, 2451, '空欄を除く音訓は2451件');
assert.equal(new Set(generated.questions.map((question) => question.id)).size, 2451, '問題IDに重複がない');
assert.deepEqual(generated.omittedEmptyReadings.map((item) => item.char), ['極', '真'], '空欄だけを明示して除外');

const tableByChar = new Map(table.map((row) => [row.漢字.通用字体, row]));
const expected = new Map();
baseChars.forEach((char) => {
  const row = tableByChar.get(char);
  assert.ok(row, `常用漢字表に${char}がある`);
  row.音訓.forEach((entry, index) => {
    if (!entry.読み) return;
    const id = `yomi-base-${char.codePointAt(0).toString(16).padStart(4, '0')}-${String(index + 1).padStart(2, '0')}`;
    expected.set(id, toHiragana(entry.読み));
  });
});
generated.questions.forEach((question) => {
  assert.equal(question.answer, expected.get(question.id), `${question.id}は公式表の音訓と一致`);
  assert.ok(!question.prompt.includes('で使われている'), `${question.id}は用例中の表層音を断定しない`);
  const exampleChars = (question.examples || []).join('').match(/[\u3400-\u9fff\uf900-\ufaff]/g) || [];
  assert.ok(exampleChars.every((char) => allowedChars.has(char)), `${question.id}の用例字は4級範囲内`);
});

assert.deepEqual(classifyDiagnosticAnswer('しん', 'シン', 3000), { correct: true, known: true });
assert.deepEqual(classifyDiagnosticAnswer('しん', 'シン', 3001), { correct: true, known: false });
assert.deepEqual(classifyDiagnosticAnswer('じん', 'シン', 1000), { correct: false, known: false });
assert.deepEqual(classifyDiagnosticAnswer('', 'シン', 500, true), { correct: false, known: false });
assert.deepEqual(summarizeDiagnosticRun({
  known: ['fast'], holes: ['slow', 'miss'], correctAnswers: ['fast', 'slow'], wrongAnswers: ['miss'],
  runStartKnownCount: 0, runStartHoleCount: 0, runStartCorrectCount: 0, runStartWrongCount: 0
}), { known: 1, holes: 2, correct: 2, wrong: 1 }, '遅い正解を穴として扱っても誤答数には含めない');
assert.deepEqual(getDefaultState().diagnostic.known, [], '初期状態に診断進捗がある');

process.stdout.write(`読み診断テスト成功: ${generated.questions.length}問・3秒境界・正誤集計確認済み\n`);
