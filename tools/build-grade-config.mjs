// 漢検まなび帖 — 公式過去問の構成と共通称号を級別設定に展開。
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const read = async (file) => JSON.parse(await readFile(new URL(file, root), 'utf8'));
const registry = await read('data/grades.json');
const specs = await read('data/grade_exam_specs.json');
const titleData = await read('data/titles.json');
const baseTitles = Array.isArray(titleData) ? titleData : titleData.titles;
const generatedGas = {};
for (const profile of registry.grades.filter((item) => item.grade !== 4)) {
  const spec = specs.grades[profile.grade];
  const directory = `data/grades/${profile.grade}/`;
  if (profile.contentTrack === 'upper') {
    const exam = await read(directory + 'exam_config.json');
    generatedGas[profile.grade] = { label: profile.label, totalKanji: profile.newKanjiCount, totalPoints: exam.totalPoints, passScore: exam.passScore, fields: exam.fields.map(field => [field.id, field.name, field.maxPoints]) };
    continue;
  }
  await mkdir(new URL(directory, root), { recursive: true });
  const fields = spec.fields.map(([id, name, count, points, mode], index) => ({
    id, number: index + 1, name, questionCount: count, pointsPerQuestion: points,
    maxPoints: count * points, format: mode === 'choice' ? 'choice' : mode === 'kana' ? 'writtenKana' : 'written',
    answerUi: mode === 'choice' ? 'choice' : mode === 'kana' ? 'kanapad' : 'handwrite'
  }));
  const exam = { metadata: { title: `漢検${profile.label} 練習検定の基準構成`,
    source: `https://www.kanken.or.jp/kanken/grades/sample/data/outline_degree_example_${profile.grade}m_3.pdf`,
    note: '2026年度第1回過去問の実測。筆順・画数は別分野に分割。自作教材は本番の問題文を複製しない。' },
    grade: profile.grade, gradeReadingScopeVerified: false, durationMinutes: spec.durationMinutes, totalQuestions: spec.totalQuestions,
    totalPoints: spec.totalPoints, passScore: spec.passScore, fields };
  if (fields.reduce((sum, field) => sum + field.questionCount, 0) !== spec.totalQuestions
    || fields.reduce((sum, field) => sum + field.maxPoints, 0) !== spec.totalPoints) throw new Error(`${profile.label}の配点が一致しません`);
  const config = { _comment: `漢検${profile.label}の端末設定がない場合の既定値。GASは級別に設定する。`,
    examDate: '2026-10-24', gasUrl: '', syncToken: '', dailyNewCount: profile.defaultDailyNewCount,
    reviewLimit: profile.grade >= 8 ? 30 : 60, totalKanji: profile.newKanjiCount };
  // 既存の実在する称号の読み・意味は維持し、字数条件だけを当該級の新出字数に比例させる。
  const titles = baseTitles.map((title) => {
    const condition = structuredClone(title.condition);
    if (condition.type === 'masteredKanji') condition.value = Math.max(1, Math.floor(Number(condition.value) * profile.newKanjiCount / 313));
    if (condition.type === 'mockScore') condition.value = Math.round(Number(condition.value) * spec.totalPoints / 200);
    if (condition.type === 'mockTimeAndScore') condition.value = {
      maxSeconds: (spec.durationMinutes - 10) * 60, minScore: spec.passScore
    };
    return { ...title, condition };
  });
  for (const [name, data] of Object.entries({ 'exam_config.json': exam, 'config.json': config,
    'titles.json': { _comment: `漢検${profile.label}の称号。四字熟語は称号として表示し、範囲未確認のため復習へは追加しない。`, titles } })) {
    await writeFile(new URL(directory + name, root), `${JSON.stringify(data, null, 2)}\n`);
  }
  generatedGas[profile.grade] = { label: profile.label, totalKanji: profile.newKanjiCount,
    totalPoints: spec.totalPoints, passScore: spec.passScore, fields: fields.map((field) => [field.id, field.name, field.maxPoints]) };
  process.stdout.write(`${profile.label}: ${profile.newKanjiCount}字 / ${spec.durationMinutes}分 / ${spec.totalQuestions}問 / ${spec.totalPoints}点\n`);
}
const exam4 = await read('data/exam_config.json');
generatedGas[4] = { label: '4級', totalKanji: 313, totalPoints: 200, passScore: 140,
  fields: exam4.fields.map((field) => [field.id, field.name, field.maxPoints]) };
await writeFile(new URL('gas/Grades.gs', root), '// 漢検まなび帖 — 級別レポート仕様。tools/build-grade-config.mjsで生成。\n'
  + `const GRADE_INFO = Object.freeze(${JSON.stringify(generatedGas, null, 2)});\n`
  + 'function gradeInfo_() { const info = GRADE_INFO[CONFIG.GRADE]; if (!info) throw new Error("CONFIG.GRADEを対応級（準2級は2.5）に設定してください。"); return info; }\n');
