// 漢検4級アプリ — 検証済みseedを部首ごとの39ステップへ割り当てる
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const seedPath = path.join(rootDir, 'data', 'kanji4.seed.json');
const jukugoPath = path.join(rootDir, 'data', 'jukugo_readings.json');
const masterPath = path.join(rootDir, 'data', 'kanji4.json');
const stepsPath = path.join(rootDir, 'data', 'steps.json');
const STEP_SIZE = 8;
const FINAL_STEP_SIZE = 9;
const TOTAL_KANJI = 313;
const TOTAL_STEPS = 39;
const TOTAL_WORDS = 1467;
const CONFIDENCE_VALUES = new Set(['high', 'check', 'none', 'exclude']);
const EXPECTED_READING_COUNTS = Object.freeze({
  high: 1263,
  check: 177,
  none: 13,
  exclude: 14,
  outOfRange: 95,
  usable: 1345
});

function fail(message) {
  throw new Error(`漢字マスタを生成できません: ${message}`);
}

function compareGroups(left, right) {
  return left.bushuStrokes - right.bushuStrokes
    || left.bushuRadical.codePointAt(0) - right.bushuRadical.codePointAt(0)
    || left.bushu.localeCompare(right.bushu, 'ja');
}

function groupByBushu(seed) {
  const byBushu = new Map();

  seed.forEach((item, seedIndex) => {
    if (typeof item.bushu !== 'string' || !item.bushu) fail(`${item.char || seedIndex} のbushuが空です`);
    if (typeof item.bushuRadical !== 'string' || !item.bushuRadical) fail(`${item.char || seedIndex} のbushuRadicalが空です`);
    if (!Number.isInteger(item.bushuStrokes)) fail(`${item.char || seedIndex} のbushuStrokesが不正です`);

    const existing = byBushu.get(item.bushu);
    if (existing) {
      if (existing.bushuRadical !== item.bushuRadical
        || existing.bushuName !== item.bushuName
        || existing.bushuStrokes !== item.bushuStrokes) {
        fail(`部首「${item.bushu}」の情報が字によって一致しません`);
      }
      existing.items.push({ item, seedIndex });
      return;
    }

    byBushu.set(item.bushu, {
      bushu: item.bushu,
      bushuRadical: item.bushuRadical,
      bushuName: item.bushuName,
      bushuStrokes: item.bushuStrokes,
      items: [{ item, seedIndex }]
    });
  });

  return [...byBushu.values()].sort(compareGroups).map((group, groupIndex) => ({
    ...group,
    groupIndex,
    originalSize: group.items.length
  }));
}

function chooseFinalGroup(groups) {
  const exact = groups.find((group) => group.items.length === FINAL_STEP_SIZE);
  if (exact) return exact;
  const splittable = groups.find((group) => group.items.length > FINAL_STEP_SIZE);
  if (splittable) return splittable;
  fail('Step 39へ同じ部首の9字を割り当てられません');
}

function makeEightCharacterBins(groups, finalGroup) {
  const fixedBins = [];
  const remainderUnits = [];

  for (const group of groups) {
    const available = group === finalGroup
      ? group.items.slice(FINAL_STEP_SIZE)
      : group.items.slice();
    let offset = 0;
    let chunkIndex = 0;

    while (available.length - offset >= STEP_SIZE) {
      fixedBins.push({
        anchorIndex: group.groupIndex,
        kind: 'fixed',
        chunkIndex,
        units: [{ group, items: available.slice(offset, offset + STEP_SIZE) }]
      });
      offset += STEP_SIZE;
      chunkIndex += 1;
    }

    const remainder = available.slice(offset);
    if (remainder.length) remainderUnits.push({ group, items: remainder });
  }

  // 大きい単位からFirst Fitで詰める。現在の実測データでは全ビンが8字ちょうどになる。
  remainderUnits.sort((left, right) => (
    right.items.length - left.items.length
    || left.group.groupIndex - right.group.groupIndex
  ));
  const packedBins = [];

  for (const unit of remainderUnits) {
    let bin = packedBins.find((candidate) => (
      candidate.size + unit.items.length <= STEP_SIZE
    ));
    if (!bin) {
      bin = { size: 0, units: [] };
      packedBins.push(bin);
    }
    bin.units.push(unit);
    bin.size += unit.items.length;
  }

  for (const bin of packedBins) {
    if (bin.size !== STEP_SIZE) fail(`部首グループを分割せず8字に詰められません（${bin.size}字）`);
    bin.units.sort((left, right) => left.group.groupIndex - right.group.groupIndex);
    const largeRemainders = bin.units.filter((unit) => unit.group.originalSize > STEP_SIZE);
    bin.anchorIndex = largeRemainders.length
      ? Math.min(...largeRemainders.map((unit) => unit.group.groupIndex))
      : Math.min(...bin.units.map((unit) => unit.group.groupIndex));
    bin.kind = 'packed';
    bin.chunkIndex = Number.MAX_SAFE_INTEGER;
  }

  return [...fixedBins, ...packedBins].sort((left, right) => (
    left.anchorIndex - right.anchorIndex
    || (left.kind === 'fixed' ? 0 : 1) - (right.kind === 'fixed' ? 0 : 1)
    || left.chunkIndex - right.chunkIndex
  ));
}

function contentWithoutStep(item) {
  const { step: _step, ...content } = item;
  return {
    ...content,
    words: (content.words || []).map(({ reading: _reading, confidence: _confidence, usableForQuestions: _usable, ...word }) => word)
  };
}

function readingEntries(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.readings)) return data.readings;
  if (Array.isArray(data?.items)) return data.items;
  fail('jukugo_readings.jsonは配列、またはreadings/items配列を持つ必要があります');
}

function readingKey(char, word, kanjiReading) {
  return `${char}\u0000${word}\u0000${kanjiReading}`;
}

function prepareReadings(data) {
  const entries = readingEntries(data);
  if (entries.length !== TOTAL_WORDS) fail(`熟語読みは${TOTAL_WORDS}件必要です（現在${entries.length}件）`);
  const byKey = new Map();
  const counts = { high: 0, check: 0, none: 0, exclude: 0, outOfRange: 0, usable: 0 };
  for (const [index, entry] of entries.entries()) {
    if (!entry || typeof entry !== 'object') fail(`熟語読み[${index}]がオブジェクトではありません`);
    const { char, w, kanjiReading, reading, confidence } = entry;
    if (typeof char !== 'string' || [...char].length !== 1) fail(`熟語読み[${index}]のcharが不正です`);
    if (typeof w !== 'string' || !w || typeof kanjiReading !== 'string' || !kanjiReading) fail(`熟語読み[${index}]のw/kanjiReadingが不正です`);
    if (typeof reading !== 'string') fail(`熟語読み[${index}]のreadingは文字列にしてください`);
    if (!CONFIDENCE_VALUES.has(confidence)) fail(`熟語読み[${index}]のconfidenceが不正です`);
    if (['high', 'check'].includes(confidence) && !/^[ぁ-ゖー]+$/.test(reading)) fail(`熟語「${w}」の確定読みが不正です`);
    if (typeof entry.outOfRange !== 'string') fail(`熟語読み[${index}]のoutOfRangeは文字列にしてください`);
    const key = readingKey(char, w, kanjiReading);
    if (byKey.has(key)) fail(`熟語読み「${char}/${w}/${kanjiReading}」が重複しています`);
    const outOfRange = entry.outOfRange;
    if (outOfRange && (!/^[\u3400-\u9fff\uf900-\ufaff]+$/.test(outOfRange) || new Set([...outOfRange]).size !== [...outOfRange].length)) {
      fail(`熟語読み[${index}]のoutOfRangeは重複のない範囲外漢字だけにしてください`);
    }
    const usable = !outOfRange && ['high', 'check'].includes(confidence);
    byKey.set(key, { entry, usable });
    counts[confidence] += 1;
    if (outOfRange) counts.outOfRange += 1;
    if (usable) counts.usable += 1;
  }
  for (const [key, expected] of Object.entries(EXPECTED_READING_COUNTS)) {
    if (counts[key] !== expected) fail(`熟語読みの${key}は${expected}件必要です（現在${counts[key]}件）`);
  }
  return { byKey, counts };
}

async function main() {
  const [seed, jukugoData] = await Promise.all([
    readFile(seedPath, 'utf8').then(JSON.parse),
    readFile(jukugoPath, 'utf8').then(JSON.parse)
  ]);
  if (!Array.isArray(seed) || seed.length !== TOTAL_KANJI) {
    fail(`kanji4.seed.jsonは${TOTAL_KANJI}字必要です（現在${Array.isArray(seed) ? seed.length : '配列ではありません'}）`);
  }

  const chars = new Set();
  for (const item of seed) {
    if (typeof item.char !== 'string' || [...item.char].length !== 1) fail('charが1文字ではありません');
    if (chars.has(item.char)) fail(`「${item.char}」が重複しています`);
    chars.add(item.char);
  }

  const groups = groupByBushu(seed);
  const finalGroup = chooseFinalGroup(groups);
  const eightCharacterBins = makeEightCharacterBins(groups, finalGroup);
  if (eightCharacterBins.length !== TOTAL_STEPS - 1) {
    fail(`8字ステップが${TOTAL_STEPS - 1}件ではありません（現在${eightCharacterBins.length}件）`);
  }

  const stepItems = eightCharacterBins.map((bin) => bin.units.flatMap((unit) => unit.items));
  stepItems.push(finalGroup.items.slice(0, FINAL_STEP_SIZE));
  const assignment = new Map();
  stepItems.forEach((items, index) => {
    const expected = index === TOTAL_STEPS - 1 ? FINAL_STEP_SIZE : STEP_SIZE;
    if (items.length !== expected) fail(`Step ${index + 1} が${expected}字ではありません`);
    items.forEach(({ item }) => {
      if (assignment.has(item.char)) fail(`「${item.char}」が複数ステップに割り当てられました`);
      assignment.set(item.char, index + 1);
    });
  });
  if (assignment.size !== TOTAL_KANJI) fail(`割り当て済み漢字が${TOTAL_KANJI}字ではありません`);

  const { byKey: readings, counts: readingCounts } = prepareReadings(jukugoData);
  const usedReadingKeys = new Set();
  const master = seed.map((item) => ({
    ...item,
    words: (item.words || []).map((word) => {
      const key = readingKey(item.char, word.w, word.r);
      const matched = readings.get(key);
      if (!matched) fail(`熟語読み「${item.char}/${word.w}/${word.r}」がありません`);
      usedReadingKeys.add(key);
      return {
        ...word,
        reading: matched.entry.reading,
        confidence: matched.entry.confidence,
        usableForQuestions: matched.usable
      };
    }),
    step: assignment.get(item.char)
  }));
  if (usedReadingKeys.size !== readings.size) {
    const extras = [...readings.keys()].filter((key) => !usedReadingKeys.has(key));
    fail(`マスタに対応しない熟語読みがあります: ${extras.slice(0, 3).map((key) => key.split('\u0000').join('/')).join(', ')}`);
  }
  for (let index = 0; index < seed.length; index += 1) {
    if (JSON.stringify(contentWithoutStep(seed[index])) !== JSON.stringify(contentWithoutStep(master[index]))) {
      fail(`「${seed[index].char}」のstep・熟語読みフラグ以外の値が変化しました`);
    }
  }

  const steps = {
    metadata: {
      title: '新出313字のステップ割り当て',
      version: 2,
      totalSteps: TOTAL_STEPS,
      expectedTotalKanji: TOTAL_KANJI,
      populatedCount: TOTAL_KANJI,
      note: '同じ部首の字を近くにまとめ、Step 1〜38は各8字、Step 39は9字。tools/build-kanji.mjsで決定論的に生成。'
    },
    steps: stepItems.map((items, index) => ({
      id: index + 1,
      label: `Step ${index + 1}`,
      capacity: index === TOTAL_STEPS - 1 ? FINAL_STEP_SIZE : STEP_SIZE,
      chars: items.map(({ item }) => item.char)
    }))
  };

  await writeFile(masterPath, `${JSON.stringify(master, null, 2)}\n`, 'utf8');
  await writeFile(stepsPath, `${JSON.stringify(steps, null, 2)}\n`, 'utf8');
  process.stdout.write(`生成成功: ${master.length}字 / ${steps.steps.length}ステップ / 熟語${usedReadingKeys.size}件（利用可${readingCounts.usable}件）\n`);
  process.stdout.write(`熟語読み: high ${readingCounts.high} / check ${readingCounts.check} / none ${readingCounts.none} / exclude ${readingCounts.exclude}\n`);
}

await main();
