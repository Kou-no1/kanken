// フェーズ9・10で導入した実測漢字データと熟語読みを検証する。

const EXPECTED_READING_COUNTS = Object.freeze({
  high: 1263,
  check: 177,
  none: 13,
  exclude: 14,
  outOfRange: 95,
  usable: 1345
});

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function asArray(record, key) {
  if (!record) return [];
  if (Array.isArray(record.data)) return record.data;
  return Array.isArray(record.data?.[key]) ? record.data[key] : [];
}

function hiragana(value) {
  return String(value).replace(/[ァ-ヶ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60));
}

function plainKun(value) {
  return String(value).split("-").join("");
}

function readingKey(char, word, kanjiReading) {
  return `${char}\u0000${word}\u0000${kanjiReading}`;
}

function validateBase(record, context) {
  const { errors, report, kanjiChars } = context;
  const items = asArray(record, "kanji");
  if (!record) return new Set();
  if (!Array.isArray(record.data) && !Array.isArray(record.data?.kanji)) {
    report(errors, record.filePath, record.text, "1026字基準データは配列にしてください");
  }
  if (items.length !== 1026) report(errors, record.filePath, record.text, `基準漢字は1026字必要です（${items.length}字）`);
  const chars = new Set();
  for (const [index, char] of items.entries()) {
    if (typeof char !== "string" || [...char].length !== 1 || kanjiChars(char).length !== 1) {
      report(errors, record.filePath, record.text, `基準漢字[${index}]は漢字1字にしてください`, JSON.stringify(char));
      continue;
    }
    if (chars.has(char)) report(errors, record.filePath, record.text, `基準漢字「${char}」が重複しています`, JSON.stringify(char));
    chars.add(char);
  }
  return chars;
}

function validateJukujikun(record, context) {
  const { errors, report } = context;
  const entries = asArray(record, "entries");
  const words = new Set();
  if (!record) return words;
  if (entries.length !== 116) report(errors, record.filePath, record.text, `熟字訓・当て字は116行必要です（${entries.length}行）`);
  for (const [index, entry] of entries.entries()) {
    const readings = entry?.["読み"];
    const terms = entry?.["語"];
    if (!isObject(entry) || !Array.isArray(readings) || readings.length === 0 || !Array.isArray(terms) || terms.length === 0) {
      report(errors, record.filePath, record.text, `熟字訓[${index}]は「読み」「語」の配列が必要です`);
      continue;
    }
    if (readings.some((reading) => typeof reading !== "string" || !/^[ぁ-ゖー]+$/.test(reading))) {
      report(errors, record.filePath, record.text, `熟字訓[${index}]の読みはひらがなにしてください`, JSON.stringify(readings[0]));
    }
    for (const word of terms) {
      if (typeof word !== "string" || word.length === 0) report(errors, record.filePath, record.text, `熟字訓[${index}]の語が不正です`);
      else words.add(word);
    }
  }
  return words;
}

function validateJukugoSource(record, context) {
  const { errors, report, kanjiChars } = context;
  const entries = asArray(record, "readings").length
    ? asArray(record, "readings")
    : asArray(record, "items");
  const byKey = new Map();
  const counts = { high: 0, check: 0, none: 0, exclude: 0, outOfRange: 0, usable: 0 };
  if (!record) return { byKey, counts };
  if (entries.length !== 1467) report(errors, record.filePath, record.text, `熟語読みは1467件必要です（${entries.length}件）`);
  for (const [index, entry] of entries.entries()) {
    const marker = typeof entry?.w === "string" ? `"w": "${entry.w}"` : '"char"';
    if (!isObject(entry)) { report(errors, record.filePath, record.text, `熟語読み[${index}]はオブジェクトではありません`, marker); continue; }
    if (typeof entry.char !== "string" || [...entry.char].length !== 1) report(errors, record.filePath, record.text, `熟語読み[${index}]のcharが不正です`, marker);
    if (typeof entry.w !== "string" || !entry.w || typeof entry.kanjiReading !== "string" || !entry.kanjiReading) report(errors, record.filePath, record.text, `熟語読み[${index}]のw/kanjiReadingが不正です`, marker);
    if (typeof entry.reading !== "string") report(errors, record.filePath, record.text, `熟語読み[${index}]のreadingは文字列にしてください`, marker);
    if (!["high", "check", "none", "exclude"].includes(entry.confidence)) report(errors, record.filePath, record.text, `熟語読み[${index}]のconfidenceが不正です`, marker);
    if (["high", "check"].includes(entry.confidence) && !/^[ぁ-ゖー]+$/.test(entry.reading || "")) report(errors, record.filePath, record.text, `熟語「${entry.w}」の確定読みが不正です`, marker);
    if (typeof entry.outOfRange !== "string") report(errors, record.filePath, record.text, `熟語「${entry.w}」のoutOfRangeは文字列にしてください`, marker);
    const outsideChars = kanjiChars(entry.outOfRange || "");
    if (entry.outOfRange && (outsideChars.join("") !== entry.outOfRange || new Set(outsideChars).size !== outsideChars.length)) {
      report(errors, record.filePath, record.text, `熟語「${entry.w}」のoutOfRangeは重複のない範囲外漢字だけにしてください`, marker);
    }
    const key = readingKey(entry.char, entry.w, entry.kanjiReading);
    if (byKey.has(key)) report(errors, record.filePath, record.text, `熟語読み「${entry.char}/${entry.w}/${entry.kanjiReading}」が重複しています`, marker);
    byKey.set(key, entry);
    if (Object.prototype.hasOwnProperty.call(counts, entry.confidence)) counts[entry.confidence] += 1;
    if (entry.outOfRange) counts.outOfRange += 1;
    if (!entry.outOfRange && ["high", "check"].includes(entry.confidence)) counts.usable += 1;
  }
  for (const [key, expected] of Object.entries(EXPECTED_READING_COUNTS)) {
    if (counts[key] !== expected) report(errors, record.filePath, record.text, `熟語読みの${key}は${expected}件必要です（${counts[key]}件）`);
  }
  return { byKey, counts };
}

function seedComparable(item) {
  const { step: _step, ...values } = item;
  return {
    ...values,
    words: (values.words || []).map(({ reading: _reading, confidence: _confidence, usableForQuestions: _usable, ...word }) => word)
  };
}

function validateMaster(record, context) {
  const { errors, report, kanjiChars } = context;
  const items = asArray(record, "kanji");
  const chars = new Set();
  const words = new Map();
  const checkChars = [];
  const readingStats = { labels: 0, fullReadings: 0, usable: 0, high: 0, check: 0, none: 0, exclude: 0, outOfRange: 0 };
  if (!record) return { items, chars, words, checkChars, readingStats };
  if (items.length !== 313) report(errors, record.filePath, record.text, `kanji4.jsonは313字ちょうど必要です（${items.length}字）`);
  for (const [index, item] of items.entries()) {
    const marker = typeof item?.char === "string" ? `"char": "${item.char}"` : "\"kanji\"";
    if (!isObject(item)) { report(errors, record.filePath, record.text, `kanji[${index}]はオブジェクトではありません`, marker); continue; }
    if (typeof item.char !== "string" || [...item.char].length !== 1 || kanjiChars(item.char).length !== 1) {
      report(errors, record.filePath, record.text, `kanji[${index}]のcharは漢字1字にしてください`, marker);
    }
    if (chars.has(item.char)) report(errors, record.filePath, record.text, `char「${item.char}」が重複しています`, marker);
    chars.add(item.char);
    for (const key of ["bushu", "bushuRadical", "bushuName"]) {
      if (typeof item[key] !== "string" || item[key].length === 0) report(errors, record.filePath, record.text, `「${item.char}」の${key}が空です`, marker);
    }
    if (!/^[\u2f00-\u2fd5]$/.test(item.bushuRadical || "")) report(errors, record.filePath, record.text, `「${item.char}」のbushuRadicalが康熙部首ではありません`, marker);
    if (!Number.isInteger(item.bushuStrokes) || item.bushuStrokes < 1 || item.bushuStrokes > 17) report(errors, record.filePath, record.text, `「${item.char}」のbushuStrokesが不正です`, marker);
    if (!Number.isInteger(item.strokes) || item.strokes < 1 || item.strokes > 64) report(errors, record.filePath, record.text, `「${item.char}」のstrokesが不正です`, marker);
    if (!Number.isInteger(item.step) || item.step < 1 || item.step > 39) report(errors, record.filePath, record.text, `「${item.char}」のstepは1〜39にしてください`, marker);
    const onReadings = Array.isArray(item.on) ? item.on : [];
    const kunReadings = Array.isArray(item.kun) ? item.kun : [];
    if (!Array.isArray(item.on) || onReadings.some((reading) => typeof reading !== "string" || !/^[ァ-ヶー]+$/.test(reading))) report(errors, record.filePath, record.text, `「${item.char}」のonが不正です`, marker);
    if (!Array.isArray(item.kun) || kunReadings.some((reading) => typeof reading !== "string" || !/^[ぁ-ゖー]+(?:-[ぁ-ゖー]+)?$/.test(reading))) report(errors, record.filePath, record.text, `「${item.char}」のkunが不正です`, marker);
    if ((item.on?.length || 0) + (item.kun?.length || 0) === 0) report(errors, record.filePath, record.text, `「${item.char}」に音訓がありません`, marker);
    if (!["high", "check"].includes(item.bushuConfidence)) report(errors, record.filePath, record.text, `「${item.char}」のbushuConfidenceが不正です`, marker);
    if (item.bushuConfidence === "check") checkChars.push(item.char);
    const readings = new Set([...onReadings, ...kunReadings.map(plainKun)]);
    if (!Array.isArray(item.words) || item.words.length === 0) { report(errors, record.filePath, record.text, `「${item.char}」に用例がありません`, marker); continue; }
    for (const word of item.words) {
      if (!isObject(word) || typeof word.w !== "string" || typeof word.r !== "string") {
        report(errors, record.filePath, record.text, `「${item.char}」の用例は{w, r}形式にしてください`, marker); continue;
      }
      if (!word.w.includes(item.char)) report(errors, record.filePath, record.text, `用例「${word.w}」に対象字「${item.char}」がありません`, `"w": "${word.w}"`);
      if (!readings.has(word.r)) report(errors, record.filePath, record.text, `用例「${word.w}」のr「${word.r}」は対象字「${item.char}」の音訓にありません`, `"w": "${word.w}"`);
      readingStats.labels += 1;
      if (typeof word.reading !== "string") report(errors, record.filePath, record.text, `用例「${word.w}」のreadingは文字列にしてください`, `"w": "${word.w}"`);
      if (!["high", "check", "none", "exclude"].includes(word.confidence)) report(errors, record.filePath, record.text, `用例「${word.w}」のconfidenceが不正です`, `"w": "${word.w}"`);
      if (typeof word.usableForQuestions !== "boolean") report(errors, record.filePath, record.text, `用例「${word.w}」のusableForQuestionsは真偽値にしてください`, `"w": "${word.w}"`);
      if (["high", "check"].includes(word.confidence) && !/^[ぁ-ゖー]+$/.test(word.reading || "")) report(errors, record.filePath, record.text, `用例「${word.w}」の確定読みが不正です`, `"w": "${word.w}"`);
      if (word.reading && !/^[ぁ-ゖー]+$/.test(word.reading)) report(errors, record.filePath, record.text, `用例「${word.w}」のreadingがひらがなではありません`, `"w": "${word.w}"`);
      if (Object.prototype.hasOwnProperty.call(readingStats, word.confidence)) readingStats[word.confidence] += 1;
      if (word.reading) {
        readingStats.fullReadings += 1;
        if (!words.has(word.w)) words.set(word.w, new Set());
        words.get(word.w).add(word.reading);
      }
      if (word.usableForQuestions) readingStats.usable += 1;
    }
  }
  return { items, chars, words, checkChars, readingStats };
}

export function validatePhase9Data({ kanjiRecord, seedRecord, baseRecord, jukujikunRecord, jukugoRecord, errors, warnings, report, kanjiChars }) {
  const context = { errors, warnings, report, kanjiChars };
  const baseChars = validateBase(baseRecord, context);
  const exceptionWords = validateJukujikun(jukujikunRecord, context);
  const jukugo = validateJukugoSource(jukugoRecord, context);
  const master = validateMaster(kanjiRecord, context);
  const allowed = new Set([...baseChars, ...master.chars]);
  for (const char of master.chars) {
    if (baseChars.has(char)) report(errors, kanjiRecord.filePath, kanjiRecord.text, `4級新出字「${char}」が1026字基準と重複しています`, `"char": "${char}"`);
  }
  if (kanjiRecord && allowed.size !== 1339) report(errors, kanjiRecord.filePath, kanjiRecord.text, `学習範囲の和集合は1339字必要です（${allowed.size}字）`);
  const seedItems = asArray(seedRecord, "kanji");
  if (seedRecord && seedItems.length !== master.items.length) report(errors, seedRecord.filePath, seedRecord.text, "seedとkanji4.jsonの件数が一致しません");
  for (const [index, seed] of seedItems.entries()) {
    if (master.items[index]?.char !== seed.char) report(errors, kanjiRecord.filePath, kanjiRecord.text, `kanji4.jsonの${index + 1}字目はseedと同じ「${seed.char}」にしてください`, `"char": "${master.items[index]?.char || ""}"`);
    const actual = master.items.find((item) => item.char === seed.char);
    if (!actual) { report(errors, seedRecord.filePath, seedRecord.text, `seedの「${seed.char}」がkanji4.jsonにありません`); continue; }
    if (JSON.stringify(seedComparable(seed)) !== JSON.stringify(seedComparable(actual))) report(errors, kanjiRecord.filePath, kanjiRecord.text, `「${seed.char}」はstep・熟語読みフラグ以外の値がseedから変更されています`, `"char": "${seed.char}"`);
  }
  const usedReadingKeys = new Set();
  for (const item of master.items) {
    for (const word of item.words || []) {
      const key = readingKey(item.char, word.w, word.r);
      const source = jukugo.byKey.get(key);
      if (!source) { report(errors, kanjiRecord.filePath, kanjiRecord.text, `用例「${item.char}/${word.w}/${word.r}」に熟語読み原本がありません`, `"w": "${word.w}"`); continue; }
      usedReadingKeys.add(key);
      if (word.reading !== source.reading || word.confidence !== source.confidence) report(errors, kanjiRecord.filePath, kanjiRecord.text, `用例「${word.w}」の読み・confidenceがjukugo_readings.jsonと一致しません`, `"w": "${word.w}"`);
      const outside = [...new Set(kanjiChars(word.w).filter((char) => !allowed.has(char)))];
      const sourceOutside = [...new Set(kanjiChars(source.outOfRange || ""))];
      if (outside.length !== sourceOutside.length || outside.some((char) => !sourceOutside.includes(char))) report(errors, jukugoRecord.filePath, jukugoRecord.text, `熟語「${word.w}」のoutOfRangeが実範囲と一致しません`, `"w": "${word.w}"`);
      const expectedUsable = source.outOfRange === "" && ["high", "check"].includes(source.confidence);
      if (word.usableForQuestions !== expectedUsable) report(errors, kanjiRecord.filePath, kanjiRecord.text, `用例「${word.w}」のusableForQuestionsが不正です`, `"w": "${word.w}"`);
      if (outside.length) master.readingStats.outOfRange += 1;
    }
  }
  for (const [key, entry] of jukugo.byKey) {
    if (!usedReadingKeys.has(key)) report(errors, jukugoRecord.filePath, jukugoRecord.text, `熟語読み「${entry.char}/${entry.w}/${entry.kanjiReading}」がkanji4.jsonで使われていません`, `"w": "${entry.w}"`);
  }
  return { master, allowed, exceptionWords, baseCount: baseChars.size, jukugoCounts: jukugo.counts };
}
