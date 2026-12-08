// 漢検まなび帖 — 5〜10級の字集合・一次資料・問題・試験設定を検証。
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { toHiragana } from './lib/school-common.mjs';
const root = new URL('../', import.meta.url);
const json = async (file) => JSON.parse(await readFile(new URL(file, root), 'utf8'));
const chars = (value) => String(value || '').match(/[\u3400-\u9fff\uf900-\ufaff]/g) || [];
const itemsOf = (data) => Array.isArray(data) ? data : data.kanji || data.items || [];
const questionsOf = (data) => Array.isArray(data) ? data : data.questions || [];
const equalSet = (actual, expected, label) => assert.deepEqual([...new Set(actual)].sort(), [...new Set(expected)].sort(), label);

export async function validateSchoolData() {
  const registry = await json('data/grades.json');
  const table = await json('data/source/常用漢字表本表.json');
  const kd = new Map((await json('data/source/school_kanjidic.json')).items.map((item) => [item.char, item]));
  const jmdict = new Map((await json('data/source/school_jmdict.json')).items.map((item) => [item.word, item.readings]));
  const byChar = new Map(table.map((row) => [row.漢字.通用字体, row]));
  const education = (await readFile(new URL('data/source/教育漢字.csv', root), 'utf8')).trim().split(/\r?\n/).slice(1)
    .map((line) => { const [char, year] = line.split(','); return { char, year: Number(year) }; });
  let questionCount = 0;
  const summary = [];
  for (const profile of registry.grades.filter((item) => item.grade >= 5 && item.grade <= 10)) {
    const directory = `data/grades/${profile.grade}/`;
    const [masterData, baseData, stepsData, exam, config, titlesData, coverage] = await Promise.all(
      ['kanji.json', 'base.json', 'steps.json', 'exam_config.json', 'config.json', 'titles.json', 'coverage.json'].map((file) => json(directory + file)));
    const master = itemsOf(masterData);
    const base = Array.isArray(baseData) ? baseData : baseData.chars || baseData.items || [];
    const steps = stepsData.steps || stepsData;
    const expected = education.filter((item) => item.year === profile.schoolYear).map((item) => item.char);
    const expectedBase = education.filter((item) => item.year < profile.schoolYear).map((item) => item.char);
    assert.equal(master.length, profile.newKanjiCount, `${profile.label}の新出字数`);
    assert.equal(new Set(master.map((item) => item.char)).size, master.length, `${profile.label}の重複字`);
    equalSet(master.map((item) => item.char), expected, `${profile.label}の配当字一致`);
    equalSet(base, expectedBase, `${profile.label}の既習字一致`);
    const allowed = new Set([...base, ...master.map((item) => item.char)]);
    assert.equal(allowed.size, profile.scopeKanjiCount, `${profile.label}の累積字数`);
    const stepChars = steps.flatMap((step) => step.chars);
    assert.equal(stepChars.length, master.length, `${profile.label}のステップ字数`);
    equalSet(stepChars, expected, `${profile.label}の全ステップ網羅`);
    const allowedRadicals = new Set(master.map((item) => item.bushu));
    for (const item of master) {
      assert.ok(Number.isInteger(item.strokes) && item.strokes > 0, `${item.char}の画数`);
      assert.ok(item.bushu && item.bushuName && item.bushuRadical, `${item.char}の部首`);
      assert.ok(['high', 'check'].includes(item.bushuConfidence), `${item.char}の部首信頼度`);
      const sourceRadical = kd.get(item.char).classicalRadicals[0];
      assert.equal(item.bushuRadical.codePointAt(0) - 0x2f00 + 1, sourceRadical === 35 ? 34 : sourceRadical, `${item.char}の部首出典`);
      assert.equal(item.strokes, kd.get(item.char).strokeCounts[0], `${item.char}の画数出典`);
      assert.equal(steps.find((step) => step.id === item.step)?.chars.includes(item.char), true, `${item.char}のstep参照`);
      const sourceReadings = byChar.get(item.char).音訓.map((entry) => entry.読み).filter(Boolean);
      for (const reading of [...item.on, ...item.kun]) assert.ok(sourceReadings.includes(reading.replace(/-/g, '')), `${item.char}の読みを一次資料と照合`);
      for (const word of item.words || []) {
        assert.ok(byChar.get(item.char).音訓.some((entry) => entry.読み === word.r && entry.例.includes(word.w)), `${item.char}/${word.w}の用例出典`);
        if (!word.usableForQuestions) continue;
        assert.equal(word.confidence, 'high', `${word.w}は未確定読みを使用しない`);
        assert.match(word.reading, /^[ぁ-ゖー]+$/, `${word.w}の全体読み`);
        assert.deepEqual((jmdict.get(word.w) || []).map(toHiragana), [word.reading], `${word.w}の辞書読みは一意で完全一致`);
        assert.ok(chars(word.w).every((char) => allowed.has(char)), `${word.w}の級範囲`);
      }
    }
    assert.equal(exam.fields.reduce((sum, field) => sum + field.maxPoints, 0), exam.totalPoints, `${profile.label}の満点`);
    assert.equal(exam.fields.reduce((sum, field) => sum + field.questionCount, 0), exam.totalQuestions, `${profile.label}の総問数`);
    assert.equal(exam.passScore, profile.grade <= 7 ? 140 : 120, `${profile.label}の合格目安`);
    assert.equal(exam.durationMinutes, profile.grade <= 7 ? 60 : 40, `${profile.label}の試験時間`);
    assert.equal(config.totalKanji, profile.newKanjiCount);
    const titles = titlesData.titles || titlesData;
    const ranks = titles.map((title) => title.rank);
    assert.equal(new Set(ranks).size, ranks.length, `${profile.label}の称号段位重複`);
    for (const title of titles) if (title.condition.type === 'masteredKanji') assert.ok(title.condition.value <= master.length, `${title.word}は獲得可能`);
    const ids = new Set();
    const counts = {};
    for (const field of exam.fields) {
      const data = await json(`${directory}questions/q_${field.id}.json`);
      const questions = questionsOf(data);
      counts[field.id] = questions.length;
      for (const question of questions) {
        assert.ok(question.id && !ids.has(question.id), `${profile.label}/${question.id}のID重複`);
        ids.add(question.id);
        assert.equal(question.field, field.id, `${question.id}の分野`);
        assert.ok(question.prompt && question.answer != null, `${question.id}の問題形式`);
        const answers = Array.isArray(question.answer) ? question.answer : [question.answer];
        if (!['bushu', 'onkun'].includes(field.id)) assert.ok(answers.every((answer) => chars(answer).every((char) => allowed.has(char) || allowedRadicals.has(char))), `${question.id}の答えの級範囲`);
        if (question.targetChar) assert.ok(allowed.has(question.targetChar), `${question.id}の対象字`);
        if (question.choices) {
          assert.equal(new Set(question.choices).size, question.choices.length, `${question.id}の選択肢重複`);
          assert.equal(question.choices.filter((choice) => answers.includes(choice)).length, 1, `${question.id}の正解一意性`);
        }
      }
      questionCount += questions.length;
    }
    summary.push(`${profile.label} ${master.length}字 / ${steps.length}ステップ / ${Object.values(counts).reduce((sum, count) => sum + count, 0)}問`);
    assert.ok(coverage, `${profile.label}の教材整備状況`);
    assert.equal(coverage.metadata.gradeReadingScopeVerified, false, `${profile.label}の未確認読み範囲を保持`);
    const diagnostic = questionsOf(await json(`${directory}questions/q_yomi_base.json`));
    if (!profile.diagnostic.enabled) assert.equal(diagnostic.length, 0, '10級に既習読み診断を出さない');
    else for (const question of diagnostic) assert.ok(base.includes(question.targetChar), `${question.id}は既習字の診断`);
  }
  return { questionCount, summary };
}

if (process.argv[1] && new URL(`file:///${process.argv[1].replace(/\\/g, '/')}`).href === import.meta.url) {
  try { const result = await validateSchoolData(); process.stdout.write(`学校級検証成功: ${result.summary.join(' / ')}\n`); }
  catch (error) { process.stderr.write(`学校級検証失敗: ${error.message}\n`); process.exitCode = 1; }
}
