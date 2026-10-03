// 漢検5〜10級データ生成 — 共通一次データから級別教材を一括生成する
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { csvObjects, readJson, writeJson } from './lib/school-common.mjs';
import { buildCoverage } from './lib/school-coverage.mjs';
import { buildGradeData, extractGradeCharacters } from './lib/school-grade-data.mjs';
import { buildQuestions, buildScopeRadicals } from './lib/school-questions.mjs';
import { validateGeneratedGrade } from './lib/school-validate.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = resolve(root, 'data');
const sourceDir = resolve(dataDir, 'source');

async function loadInputs() {
  const [registry, educationText, kankenText, radicalText, table, kanjidic, jmdict, schoolManifest] = await Promise.all([
    readJson(resolve(dataDir, 'grades.json')),
    readFile(resolve(sourceDir, '教育漢字.csv'), 'utf8'),
    readFile(resolve(sourceDir, '漢検漢字辞典漢字.csv'), 'utf8'),
    readFile(resolve(sourceDir, '部首一覧.csv'), 'utf8'),
    readJson(resolve(sourceDir, '常用漢字表本表.json')),
    readJson(resolve(sourceDir, 'school_kanjidic.json')),
    readJson(resolve(sourceDir, 'school_jmdict.json')),
    readJson(resolve(sourceDir, 'school_manifest.json'))
  ]);
  const educationRows = csvObjects(educationText);
  const kankenRows = csvObjects(kankenText);
  const radicalRows = csvObjects(radicalText);
  const tableMap = new Map(table.map((item) => [item?.['漢字']?.['通用字体'], item]));
  const kanjidicMap = new Map((kanjidic.items || []).map((item) => [item.char, item]));
  const jmdictMap = new Map((jmdict.items || []).map((item) => [item.word, item.readings]));
  if (educationRows.length !== 1026 || kanjidicMap.size !== 1026) throw new Error('教育漢字またはKANJIDIC2 subsetが1026字ではありません');
  return {
    profiles: registry.grades.filter((profile) => profile.grade >= 5 && profile.grade <= 10),
    educationRows, kankenRows, radicalRows, tableMap, kanjidicMap, jmdictMap, schoolManifest
  };
}

async function writeGrade(inputs, profile) {
  const characters = extractGradeCharacters(inputs.educationRows, inputs.kankenRows, profile);
  const built = buildGradeData(
    profile, characters, inputs.tableMap, inputs.radicalRows, inputs.kanjidicMap, inputs.jmdictMap
  );
  const scopeInfo = buildScopeRadicals(characters, inputs.kanjidicMap, inputs.radicalRows);
  const questions = buildQuestions(
    profile, built.internalItems, characters, inputs.tableMap, scopeInfo, inputs.jmdictMap
  );
  validateGeneratedGrade(profile, characters, built, questions);
  const coverage = buildCoverage(
    profile, characters, built.internalItems, questions, inputs.schoolManifest, built.omittedEmptyReadings
  );
  const gradeDir = resolve(dataDir, 'grades', String(profile.grade));
  await Promise.all([
    writeJson(resolve(gradeDir, 'kanji.json'), built.master),
    writeJson(resolve(gradeDir, 'steps.json'), built.steps),
    writeJson(resolve(gradeDir, 'base.json'), {
      metadata: {
        grade: profile.grade,
        count: characters.base.length,
        note: 'この級より前に学習済みとされる教育漢字。読みの習得学年は未確認です。'
      },
      items: characters.base
    }),
    writeJson(resolve(gradeDir, 'coverage.json'), coverage),
    ...Object.entries(questions).map(([name, data]) => (
      writeJson(resolve(gradeDir, 'questions', `${name}.json`), data)
    ))
  ]);
  const usable = built.internalItems.flatMap((item) => item.words).filter((word) => word.usableForQuestions).length;
  process.stdout.write(`${profile.grade}級: ${built.internalItems.length}字 / ${built.steps.steps.length}ステップ / 使用可用例${usable}件\n`);
}

async function main() {
  const inputs = await loadInputs();
  for (const profile of inputs.profiles.sort((left, right) => left.grade - right.grade)) {
    await writeGrade(inputs, profile);
  }
  process.stdout.write('5〜10級の級別教材生成に成功しました。\n');
}

main().catch((error) => {
  process.stderr.write(`学校級教材生成失敗: ${error.message}\n`);
  process.exitCode = 1;
});
