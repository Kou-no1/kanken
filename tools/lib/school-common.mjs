// 漢検5〜10級データ生成 — 入出力と文字列処理の共通関数
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

export async function writeJson(path, value) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') quoted = false;
      else field += character;
    } else if (character === '"') quoted = true;
    else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n') {
      row.push(field.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      field = '';
    } else field += character;
  }
  if (field || row.length) {
    row.push(field.replace(/\r$/, ''));
    rows.push(row);
  }
  return rows;
}

export function csvObjects(text) {
  const rows = parseCsv(text);
  const headers = (rows.shift() || []).map((header) => header.replace(/^\uFEFF/, ''));
  return rows.filter((row) => row.some(Boolean)).map((row) => Object.fromEntries(
    headers.map((header, index) => [header, row[index] ?? ''])
  ));
}

export function decodeXml(value) {
  return String(value ?? '')
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_match, decimal) => String.fromCodePoint(Number(decimal)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

export function tagValues(xml, tagName) {
  const values = [];
  const expression = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'g');
  for (const match of xml.matchAll(expression)) values.push(decodeXml(match[1]).normalize('NFC'));
  return values;
}

export function toHiragana(value) {
  return Array.from(String(value ?? '')).map((character) => {
    const code = character.codePointAt(0);
    return code >= 0x30a1 && code <= 0x30f6 ? String.fromCodePoint(code - 0x60) : character;
  }).join('');
}

export function isOnReading(value) {
  return /^[ァ-ヶー]+$/.test(String(value ?? ''));
}

export function kanjiChars(value) {
  return String(value ?? '').match(/[\u3400-\u9fff\uf900-\ufaff]/g) || [];
}

export function unique(values) {
  return [...new Set(values)];
}

export function deriveKunReading(char, reading, examples) {
  const candidates = new Set();
  for (const example of examples) {
    let offset = 0;
    while ((offset = example.indexOf(char, offset)) >= 0) {
      const suffix = example.slice(offset + char.length).match(/^[ぁ-ゖー]+/)?.[0] || '';
      if (suffix && reading.endsWith(suffix) && reading.length > suffix.length) {
        candidates.add(`${reading.slice(0, -suffix.length)}-${suffix}`);
      }
      offset += char.length;
    }
  }
  return candidates.size === 1 ? [...candidates][0] : reading;
}

export function stableSortJapanese(values, selector = (value) => value) {
  return [...values].sort((left, right) => selector(left).localeCompare(selector(right), 'ja'));
}
