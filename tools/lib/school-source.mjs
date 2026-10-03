// 漢検5〜10級データ生成 — KANJIDIC2とJMdictの必要部分だけを抽出する
import { decodeXml, tagValues, unique } from './school-common.mjs';

export function collectSchoolCharacters(educationRows) {
  return new Set(educationRows.map((row) => row['漢字']).filter(Boolean));
}

export function collectExampleWords(table, schoolCharacters) {
  const words = new Set();
  for (const item of table) {
    const char = item?.['漢字']?.['通用字体'];
    if (!schoolCharacters.has(char)) continue;
    for (const reading of item['音訓'] || []) {
      for (const example of reading['例'] || []) words.add(String(example).normalize('NFC'));
    }
  }
  return words;
}

export function parseKanjidic(xml, schoolCharacters) {
  const items = [];
  for (const match of xml.matchAll(/<character>([\s\S]*?)<\/character>/g)) {
    const block = match[1];
    // 互換漢字をNFCで親字へ畳み込むと別字項が重複するため、字形をそのまま照合する。
    const char = decodeXml(block.match(/<literal>([\s\S]*?)<\/literal>/)?.[1] || '');
    if (!schoolCharacters.has(char)) continue;
    const classicalRadicals = [];
    const nelsonRadicals = [];
    for (const radical of block.matchAll(/<rad_value\s+rad_type="([^"]+)">(\d+)<\/rad_value>/g)) {
      const value = Number(radical[2]);
      if (radical[1] === 'classical') classicalRadicals.push(value);
      if (radical[1] === 'nelson_c') nelsonRadicals.push(value);
    }
    items.push({
      char,
      classicalRadicals: unique(classicalRadicals),
      nelsonRadicals: unique(nelsonRadicals),
      strokeCounts: unique(tagValues(block, 'stroke_count').map(Number).filter(Number.isInteger))
    });
  }
  return items;
}

function readingsForEntry(block, matchingWords) {
  const readingMap = new Map(matchingWords.map((word) => [word, new Set()]));
  for (const readingMatch of block.matchAll(/<r_ele>([\s\S]*?)<\/r_ele>/g)) {
    const readingBlock = readingMatch[1];
    if (/<re_nokanji\s*\/>/.test(readingBlock)) continue;
    const reading = decodeXml(readingBlock.match(/<reb>([\s\S]*?)<\/reb>/)?.[1] || '').normalize('NFC');
    if (!reading) continue;
    const restrictions = tagValues(readingBlock, 're_restr');
    const destinations = restrictions.length
      ? matchingWords.filter((word) => restrictions.includes(word))
      : matchingWords;
    for (const word of destinations) readingMap.get(word)?.add(reading);
  }
  return readingMap;
}

export function parseJmdict(xml, targetWords) {
  const byWord = new Map([...targetWords].map((word) => [word, new Set()]));
  for (const match of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const block = match[1];
    const matchingWords = tagValues(block, 'keb').filter((word) => targetWords.has(word));
    if (!matchingWords.length) continue;
    const entryReadings = readingsForEntry(block, matchingWords);
    for (const [word, readings] of entryReadings) {
      const destination = byWord.get(word);
      for (const reading of readings) destination.add(reading);
    }
  }
  return [...byWord].map(([word, readings]) => ({ word, readings: [...readings].sort() }));
}
