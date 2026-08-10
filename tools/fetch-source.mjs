// 漢検4級アプリ — 固定リビジョンから一次データ5件を取得する
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REVISION = '0be3577f7939ec85d2b4e373a7a94262e7449e13';
const REPOSITORY = 'https://github.com/mimneko/kanji-data';
const REQUIRED_FILES = Object.freeze([
  '漢検漢字辞典漢字.csv',
  '部首一覧.csv',
  '常用漢字表本表.json',
  '常用漢字表付表.json',
  '教育漢字.csv'
]);

const toolDirectory = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(toolDirectory, '..');
const outputDirectory = resolve(projectRoot, 'data', 'source');
const manifestPath = resolve(outputDirectory, 'manifest.json');

function rawUrl(fileName) {
  return `https://raw.githubusercontent.com/mimneko/kanji-data/${REVISION}/${encodeURIComponent(fileName)}`;
}

async function download(fileName) {
  const response = await fetch(rawUrl(fileName), {
    headers: { 'User-Agent': 'kanken4-source-fetcher' }
  });
  if (!response.ok) throw new Error(`${fileName}: HTTP ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!bytes.length) throw new Error(`${fileName}: 空の応答です`);
  return bytes;
}

async function main() {
  await mkdir(outputDirectory, { recursive: true });
  const files = {};
  for (const fileName of REQUIRED_FILES) {
    const bytes = await download(fileName);
    await writeFile(resolve(outputDirectory, fileName), bytes);
    files[fileName] = {
      bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex')
    };
  }

  const manifest = {
    _comment: '漢字マスタ構築に使う一次データの出典と取得結果を記録します。',
    source: {
      repository: REPOSITORY,
      license: 'CC0-1.0',
      revision: REVISION
    },
    requiredFiles: REQUIRED_FILES,
    files
  };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  process.stdout.write(`一次データ取得成功: ${REQUIRED_FILES.length}件 (${REVISION.slice(0, 12)})\n`);
}

main().catch((error) => {
  process.stderr.write(`一次データ取得失敗: ${error.message}\n`);
  if (error.cause?.code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE') {
    process.stderr.write('証明書エラーの場合は node --use-system-ca tools/fetch-source.mjs を実行してください。\n');
  }
  process.exitCode = 1;
});
