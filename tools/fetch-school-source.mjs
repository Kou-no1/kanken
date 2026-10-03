// 漢検5〜10級データ生成 — EDRDG一次データから必要な部分だけを保存する
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { csvObjects, readJson, sha256, writeJson } from './lib/school-common.mjs';
import {
  collectExampleWords, collectSchoolCharacters, parseJmdict, parseKanjidic
} from './lib/school-source.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = resolve(root, 'data', 'source');
const urls = Object.freeze({
  kanjidic2: 'https://www.edrdg.org/kanjidic/kanjidic2.xml.gz',
  jmdict: 'https://www.edrdg.org/pub/Nihongo/JMdict_e.gz'
});

async function downloadGzip(name, url, extractor) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'kanken-school-data/1.0 (offline educational application)' }
  });
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  const compressed = new Uint8Array(await response.arrayBuffer());
  if (!compressed.length) throw new Error(`${name}: 空の応答です`);
  const xml = gunzipSync(compressed).toString('utf8');
  const value = extractor(xml);
  return {
    value,
    manifest: {
      url,
      lastModified: response.headers.get('last-modified') || null,
      etag: response.headers.get('etag') || null,
      compressedBytes: compressed.length,
      compressedSha256: sha256(compressed)
    }
  };
}

async function main() {
  const [educationText, table, baseManifestText] = await Promise.all([
    readFile(resolve(sourceDir, '教育漢字.csv'), 'utf8'),
    readJson(resolve(sourceDir, '常用漢字表本表.json')),
    readFile(resolve(sourceDir, 'manifest.json'), 'utf8')
  ]);
  const educationRows = csvObjects(educationText);
  const schoolCharacters = collectSchoolCharacters(educationRows);
  const exampleWords = collectExampleWords(table, schoolCharacters);
  if (schoolCharacters.size !== 1026) throw new Error(`教育漢字が1026字ではありません（${schoolCharacters.size}字）`);

  const kanjidic = await downloadGzip('KANJIDIC2', urls.kanjidic2, (xml) => (
    parseKanjidic(xml, schoolCharacters)
  ));
  if (kanjidic.value.length !== 1026) {
    throw new Error(`KANJIDIC2の教育漢字が1026字ではありません（${kanjidic.value.length}字）`);
  }
  await writeJson(resolve(sourceDir, 'school_kanjidic.json'), {
    metadata: {
      source: urls.kanjidic2,
      license: 'CC BY-SA 4.0',
      characterCount: kanjidic.value.length
    },
    items: kanjidic.value
  });

  const jmdict = await downloadGzip('JMdict', urls.jmdict, (xml) => parseJmdict(xml, exampleWords));
  if (jmdict.value.length !== exampleWords.size) {
    throw new Error(`JMdict抽出結果が用例語数と一致しません（${jmdict.value.length}/${exampleWords.size}）`);
  }
  await writeJson(resolve(sourceDir, 'school_jmdict.json'), {
    metadata: {
      source: urls.jmdict,
      license: 'CC BY-SA 4.0',
      requestedWordCount: exampleWords.size,
      matchedWordCount: jmdict.value.filter((item) => item.readings.length).length
    },
    items: jmdict.value
  });

  const fetchedAt = new Date().toISOString();
  await writeJson(resolve(sourceDir, 'school_manifest.json'), {
    _comment: '教育漢字1026字に必要なEDRDGデータだけを抽出し、巨大な生XMLは保存しません。',
    fetchedAt,
    baseData: {
      manifest: 'data/source/manifest.json',
      manifestSha256: sha256(Buffer.from(baseManifestText, 'utf8')),
      revision: JSON.parse(baseManifestText)?.source?.revision || null
    },
    sources: {
      kanjidic2: { ...kanjidic.manifest, extractedCharacters: kanjidic.value.length },
      jmdict: {
        ...jmdict.manifest,
        requestedWords: jmdict.value.length,
        matchedWords: jmdict.value.filter((item) => item.readings.length).length
      }
    }
  });
  process.stdout.write(`取得成功: KANJIDIC2 ${kanjidic.value.length}字 / JMdict ${jmdict.value.length}語候補\n`);
}

main().catch((error) => {
  process.stderr.write(`学校級一次データ取得失敗: ${error.message}\n`);
  process.stderr.write('証明書エラーの場合は node --use-system-ca tools/fetch-school-source.mjs を実行してください。\n');
  process.exitCode = 1;
});
