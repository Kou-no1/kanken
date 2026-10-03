// 漢検5〜10級データ生成 — 級別の充足状況と未確認事項を記録する
import { isOnReading } from './school-common.mjs';

export function buildCoverage(profile, characters, items, questions, sourceManifest, omittedEmptyReadings = []) {
  const words = items.flatMap((item) => item.words);
  const confidence = { high: 0, check: 0, none: 0, exclude: 0 };
  words.forEach((word) => { confidence[word.confidence] += 1; });
  const onReadings = items.reduce((total, item) => total + item.on.length, 0);
  const kunReadings = items.reduce((total, item) => total + item.kun.length, 0);
  const checkRadicals = items.filter((item) => item.bushuConfidence === 'check').map((item) => item.char);
  const questionCounts = Object.fromEntries(Object.entries(questions).map(([name, data]) => (
    [name, data.questions.length]
  )));
  return {
    metadata: {
      grade: profile.grade,
      schoolYear: profile.schoolYear,
      generatedAt: sourceManifest.fetchedAt,
      gradeReadingScopeVerified: false,
      readingGrade: null
    },
    characterCoverage: {
      expectedNew: profile.newKanjiCount,
      generatedNew: items.length,
      base: characters.base.length,
      cumulative: characters.scope.length,
      educationAndKankenSetsEqual: characters.sourceSetsEqual
    },
    readingCoverage: {
      total: onReadings + kunReadings,
      on: onReadings,
      kun: kunReadings,
      gradeScopedReadings: null,
      omittedEmptyReadings,
      omittedEmptyReadingCount: omittedEmptyReadings.length,
      source: '文化庁「常用漢字表」由来データ'
    },
    exampleCoverage: {
      total: words.length,
      ...confidence,
      usableForQuestions: words.filter((word) => word.usableForQuestions).length
    },
    radicalCoverage: {
      high: items.length - checkRadicals.length,
      check: checkRadicals.length,
      needsReviewCharacters: checkRadicals
    },
    strokeCoverage: {
      populated: items.filter((item) => Number.isInteger(item.strokes)).length,
      missing: items.filter((item) => !Number.isInteger(item.strokes)).map((item) => item.char)
    },
    questionCounts,
    sourceManifest: 'data/source/school_manifest.json',
    warnings: [
      '漢字の配当級は確認済みですが、個々の音訓が当該級の出題範囲かは一次データで確認できません。',
      'gradeReadingScopeVerified=false の間は、読み問題を公式級別読み範囲として表示しないでください。',
      'confidence=check/none/exclude の用例は自動問題から除外しています。',
      checkRadicals.length ? '部首分類が辞書内で割れる字はneedsReview=trueです。' : '部首分類の辞書内不一致はありません。'
    ],
    integrity: {
      everyReadingClassified: items.every((item) => item.on.every(isOnReading)
        && item.kun.every((reading) => !isOnReading(reading.replace('-', '')))),
      everyCharacterInStep: items.every((item) => Number.isInteger(item.step) && item.step > 0)
    }
  };
}
