// フェーズ9で導入した実測漢字データのスキーマ・範囲・読みを検証する。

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
  return String(value).replaceAll("-", "");
}

function secondSoundVariants(reading, firstReading) {
  const result = new Set([reading]);
  const voiced = new Map([
    ["か", "が"], ["き", "ぎ"], ["く", "ぐ"], ["け", "げ"], ["こ", "ご"],
    ["さ", "ざ"], ["し", "じ"], ["す", "ず"], ["せ", "ぜ"], ["そ", "ぞ"],
    ["た", "だ"], ["ち", "ぢ"], ["つ", "づ"], ["て", "で"], ["と", "ど"],
    ["は", "ば"], ["ひ", "び"], ["ふ", "ぶ"], ["へ", "べ"], ["ほ", "ぼ"]
  ]);
  const semiVoiced = new Map([["は", "ぱ"], ["ひ", "ぴ"], ["ふ", "ぷ"], ["へ", "ぺ"], ["ほ", "ぽ"]]);
  const first = reading[0];
  if (voiced.has(first)) result.add(voiced.get(first) + reading.slice(1));
  if (/[っん]$/.test(firstReading) && semiVoiced.has(first)) result.add(semiVoiced.get(first) + reading.slice(1));
  return result;
}

function firstSoundVariants(reading, secondReading) {
  const result = new Set([reading]);
  if (/[くちつ]$/.test(reading) && /^[かきくけこさしすせそたちつてとはひふへほ]/.test(secondReading)) result.add(reading.slice(0, -1) + "っ");
  if (/[むぶぬ]$/.test(reading)) result.add(reading.slice(0, -1) + "ん");
  return result;
}

function canDecompose(reading, firstReadings, secondReadings) {
  for (const first of firstReadings) {
    for (const second of secondReadings) {
      for (const firstVariant of firstSoundVariants(first, second)) {
        for (const secondVariant of secondSoundVariants(second, firstVariant)) {
          if (firstVariant + secondVariant === reading) return true;
        }
      }
    }
  }
  return false;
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

function validateMaster(record, exceptionWords, context) {
  const { errors, report, kanjiChars } = context;
  const items = asArray(record, "kanji");
  const chars = new Set();
  const words = new Map();
  const readingsByChar = new Map();
  const checkChars = [];
  const readingStats = { labels: 0, compounds: 0, exceptions: 0, unavailable: 0 };
  if (!record) return { items, chars, words, checkChars, readingStats };
  if (items.length !== 313) report(errors, record.filePath, record.text, `kanji4.jsonは313字ちょうど必要です（${items.length}字）`);
  for (const item of items) {
    if (!isObject(item) || typeof item.char !== "string") continue;
    const on = Array.isArray(item.on) ? item.on : [];
    const kun = Array.isArray(item.kun) ? item.kun.map(plainKun) : [];
    readingsByChar.set(item.char, [...new Set([...on, ...kun])].map(hiragana));
  }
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
      const fullReading = word.fullReading ?? word.reading;
      if (fullReading === undefined) { readingStats.unavailable += 1; continue; }
      if (typeof fullReading !== "string" || !/^[ぁ-ゖー]+$/.test(fullReading)) {
        report(errors, record.filePath, record.text, `用例「${word.w}」の全体読みが不正です`, `"w": "${word.w}"`); continue;
      }
      if (!words.has(word.w)) words.set(word.w, new Set());
      words.get(word.w).add(fullReading);
      if (exceptionWords.has(word.w)) { readingStats.exceptions += 1; continue; }
      const compoundChars = kanjiChars(word.w);
      if (compoundChars.length !== 2 || compoundChars.join("") !== word.w || compoundChars.some((char) => !readingsByChar.has(char))) {
        readingStats.unavailable += 1; continue;
      }
      const valid = canDecompose(fullReading, readingsByChar.get(compoundChars[0]), readingsByChar.get(compoundChars[1]));
      if (!valid) report(errors, record.filePath, record.text, `二字熟語「${word.w}」の読み「${fullReading}」を音訓・連濁・促音便・半濁音化・撥音便で分解できません`, `"w": "${word.w}"`);
      readingStats.compounds += 1;
    }
  }
  return { items, chars, words, checkChars, readingStats };
}

export function validatePhase9Data({ kanjiRecord, seedRecord, baseRecord, jukujikunRecord, errors, warnings, report, kanjiChars }) {
  const context = { errors, warnings, report, kanjiChars };
  const baseChars = validateBase(baseRecord, context);
  const exceptionWords = validateJukujikun(jukujikunRecord, context);
  const master = validateMaster(kanjiRecord, exceptionWords, context);
  if (master.readingStats.unavailable > 0) {
    report(warnings, kanjiRecord.filePath, kanjiRecord.text, `用例${master.readingStats.unavailable}件に熟語全体の読みがないため、読み分解検証は未実施です（値は推測していません）`, '"words"');
  }
  const allowed = new Set([...baseChars, ...master.chars]);
  for (const char of master.chars) {
    if (baseChars.has(char)) report(errors, kanjiRecord.filePath, kanjiRecord.text, `4級新出字「${char}」が1026字基準と重複しています`, `"char": "${char}"`);
  }
  if (kanjiRecord && allowed.size !== 1339) report(errors, kanjiRecord.filePath, kanjiRecord.text, `学習範囲の和集合は1339字必要です（${allowed.size}字）`);
  const seedItems = asArray(seedRecord, "kanji");
  if (seedRecord && seedItems.length !== master.items.length) report(errors, seedRecord.filePath, seedRecord.text, "seedとkanji4.jsonの件数が一致しません");
  for (const seed of seedItems) {
    const actual = master.items.find((item) => item.char === seed.char);
    if (!actual) { report(errors, seedRecord.filePath, seedRecord.text, `seedの「${seed.char}」がkanji4.jsonにありません`); continue; }
    const { step: seedStep, ...seedValues } = seed;
    const { step: actualStep, ...actualValues } = actual;
    if (JSON.stringify(seedValues) !== JSON.stringify(actualValues)) report(errors, kanjiRecord.filePath, kanjiRecord.text, `「${seed.char}」はstep以外の値がseedから変更されています`, `"char": "${seed.char}"`);
  }
  const warned = new Set();
  for (const item of master.items) {
    for (const word of item.words || []) {
      for (const char of kanjiChars(word.w)) {
        const key = `${word.w}:${char}`;
        if (!allowed.has(char) && !warned.has(key)) {
          report(warnings, kanjiRecord.filePath, kanjiRecord.text, `用例「${word.w}」の「${char}」は1026字＋4級313字の範囲外です（削除していません）`, `"w": "${word.w}"`);
          warned.add(key);
        }
      }
    }
  }
  return { master, allowed, exceptionWords, baseCount: baseChars.size };
}
