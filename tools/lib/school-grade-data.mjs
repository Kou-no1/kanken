// 漢検5〜10級データ生成 — 級別漢字マスタとステップを構築する
import {
  deriveKunReading, isOnReading, kanjiChars, toHiragana, unique
} from './school-common.mjs';

const LEVEL_BY_SCHOOL_YEAR = Object.freeze({ 1: 10, 2: 9, 3: 8, 4: 7, 5: 6, 6: 5 });

function sameSet(left, right) {
  return left.size === right.size && [...left].every((value) => right.has(value));
}

export function extractGradeCharacters(educationRows, kankenRows, profile) {
  const schoolYear = Number(profile.schoolYear);
  const target = educationRows.filter((row) => Number(row['学年']) === schoolYear).map((row) => row['漢字']);
  const base = educationRows.filter((row) => Number(row['学年']) < schoolYear).map((row) => row['漢字']);
  const scope = educationRows.filter((row) => Number(row['学年']) <= schoolYear).map((row) => row['漢字']);
  const kanken = kankenRows.filter((row) => row['字体'] === '親字' && row['漢検級'] === `${profile.grade}級`)
    .map((row) => row['漢字テキスト']);
  if (LEVEL_BY_SCHOOL_YEAR[schoolYear] !== profile.grade) throw new Error(`${profile.grade}級の学年設定が不正です`);
  if (!sameSet(new Set(target), new Set(kanken))) throw new Error(`${profile.grade}級の教育漢字と漢検親字が一致しません`);
  if (target.length !== profile.newKanjiCount || base.length !== profile.baseKanjiCount || scope.length !== profile.scopeKanjiCount) {
    throw new Error(`${profile.grade}級の字数がgrades.jsonと一致しません`);
  }
  return { target, base, scope, sourceSetsEqual: true };
}

export function radicalFor(source, radicalRows) {
  const original = source.classicalRadicals[0];
  const normalizedNumber = original === 35 ? 34 : original;
  const radicalCharacter = Number.isInteger(normalizedNumber)
    ? String.fromCodePoint(0x2f00 + normalizedNumber - 1) : '';
  const row = radicalRows.find((item) => item['部首'] === radicalCharacter);
  if (!row) throw new Error(`${source.char}: 康熙部首${original || 'なし'}を部首一覧に対応できません`);
  const alternate = source.nelsonRadicals.map((number) => number === 35 ? 34 : number);
  const conflicted = source.classicalRadicals.length !== 1
    || source.strokeCounts.length !== 1
    || alternate.some((number) => number !== normalizedNumber);
  return {
    bushu: row['部首'].normalize('NFKC'),
    bushuRadical: row['部首'],
    bushuName: row['名称'],
    bushuStrokes: Number(row['画数']),
    bushuConfidence: conflicted ? 'check' : 'high',
    strokes: source.strokeCounts[0]
  };
}

function exampleExcluded(word) {
  return /[〔〕]/.test(word) || word.includes('○');
}

function wordData(word, sourceReading, scopeSet, jmdictMap) {
  const candidates = jmdictMap.get(word) || [];
  const outside = unique(kanjiChars(word).filter((char) => !scopeSet.has(char)));
  const excluded = exampleExcluded(word);
  let confidence = 'none';
  let reading = '';
  if (excluded) confidence = 'exclude';
  else if (candidates.length === 1) {
    confidence = 'high';
    reading = toHiragana(candidates[0]);
  } else if (candidates.length > 1) confidence = 'check';
  return {
    w: word,
    r: sourceReading,
    reading,
    confidence,
    usableForQuestions: confidence === 'high' && outside.length === 0,
    outside
  };
}

function capacities(total, stepSize) {
  const stepCount = Math.max(1, Math.round(total / stepSize));
  const values = Array(stepCount).fill(stepSize);
  let delta = total - stepCount * stepSize;
  let index = stepCount - 1;
  while (delta !== 0) {
    values[index] += Math.sign(delta);
    delta -= Math.sign(delta);
    index = index > 0 ? index - 1 : stepCount - 1;
  }
  return values;
}

function assignSteps(items, profile) {
  const stepSize = Number(profile.defaultDailyNewCount);
  const sizes = capacities(items.length, stepSize);
  const sorted = [...items].sort((left, right) => (
    left.bushuStrokes - right.bushuStrokes
    || left.bushuRadical.codePointAt(0) - right.bushuRadical.codePointAt(0)
    || left.char.localeCompare(right.char, 'ja')
  ));
  const steps = [];
  let offset = 0;
  sizes.forEach((size, index) => {
    const members = sorted.slice(offset, offset + size);
    members.forEach((item) => { item.step = index + 1; });
    steps.push({ id: index + 1, label: `Step ${index + 1}`, capacity: size, chars: members.map((item) => item.char) });
    offset += size;
  });
  if (offset !== sorted.length) throw new Error(`${profile.grade}級のステップ割当が全字を消費していません`);
  return { items: sorted, steps, stepSize };
}

export function buildGradeData(profile, characters, tableMap, radicalRows, kanjidicMap, jmdictMap) {
  const scopeSet = new Set(characters.scope);
  const omittedEmptyReadings = [];
  const rawItems = characters.target.map((char) => {
    const tableItem = tableMap.get(char);
    const source = kanjidicMap.get(char);
    if (!tableItem || !source) throw new Error(`${profile.grade}級「${char}」の一次データがありません`);
    const on = [];
    const kun = [];
    const words = [];
    for (const entry of tableItem['音訓'] || []) {
      const sourceReading = String(entry['読み'] || '');
      const examples = (entry['例'] || []).map(String);
      if (!sourceReading) {
        omittedEmptyReadings.push({ char, examples });
        continue;
      }
      if (isOnReading(sourceReading)) on.push(sourceReading);
      else kun.push(deriveKunReading(char, sourceReading, examples));
      for (const word of examples) words.push(wordData(word, sourceReading, scopeSet, jmdictMap));
    }
    return { char, on: unique(on), kun: unique(kun), ...radicalFor(source, radicalRows), words, step: null };
  });
  const assigned = assignSteps(rawItems, profile);
  return {
    master: {
      metadata: {
        grade: profile.grade,
        schoolYear: profile.schoolYear,
        characterCount: assigned.items.length,
        readingGrade: null,
        gradeReadingScopeVerified: false,
        omittedEmptyReadings,
        note: '音訓は文化庁の常用漢字表をそのまま収録し、この級での出題範囲とは未照合です。'
      },
      items: assigned.items.map((item) => ({
        ...item,
        words: item.words.map(({ outside: _outside, ...word }) => word)
      }))
    },
    steps: {
      metadata: {
        grade: profile.grade,
        totalSteps: assigned.steps.length,
        totalKanji: assigned.items.length,
        stepSize: assigned.stepSize,
        note: 'stepSizeは設定上の1日目安です。学習時は生成済みの固定step割当を優先します。'
      },
      steps: assigned.steps
    },
    internalItems: assigned.items,
    omittedEmptyReadings
  };
}
