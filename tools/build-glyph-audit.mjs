// 固定済み元資料から照合台帳を再現する。元の候補字・問題・辞書は変更しない。
import {readFile,writeFile} from 'node:fs/promises';
import {parseGradeCsv} from './lib/extended-index.mjs';
import {buildGlyphAudit,verifyGlyphAudit} from './extended-preview/glyph-audit-model.js';
const root=new URL('../',import.meta.url),read=p=>readFile(new URL(p,root),'utf8'),json=async p=>JSON.parse(await read(p)),dir='tools/extended-preview/data/';
const input={csvRows:parseGradeCsv(await read('data/source/漢検漢字辞典漢字.csv')),joyo:await json('data/source/常用漢字表本表.json'),pre1:await json(dir+'pre1.json'),one:await json(dir+'one.json'),variants:await json(dir+'variants.json'),dictionarySummary:await json(dir+'dictionary-summary.json'),summary:await json(dir+'summary.json'),officialNotes:await json(dir+'glyph-official-notes.json')};
const data=verifyGlyphAudit(buildGlyphAudit(input)),path=new URL(dir+'glyph-audit.json',root),bytes=JSON.stringify(data)+'\n';
if(process.argv.includes('--check')){if(await readFile(path,'utf8')!==bytes)throw Error('照合台帳の再生成不一致');}
else if(process.argv.includes('--build'))await writeFile(path,bytes);
else throw Error('--check または --build を指定してください');
console.log('GLYPH AUDIT '+JSON.stringify(data.metrics));
