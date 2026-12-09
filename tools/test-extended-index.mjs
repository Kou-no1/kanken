// 拡張級の候補資料と再生成の検査。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildExtendedIndex,parseGradeCsv} from './lib/extended-index.mjs';
const root=new URL('../',import.meta.url),read=p=>readFile(new URL(p,root),'utf8'),json=async p=>JSON.parse(await read(p));
const csv=await read('data/source/漢検漢字辞典漢字.csv'), appendix=await json('data/source/常用漢字表付表.json'), drafts=await json('data/source/extended-practice-drafts.json'), manifest=await json('data/source/manifest.json');
const out=buildExtendedIndex(csv,appendix,drafts,manifest.source);
assert.equal(parseGradeCsv(csv).length,6787);
assert.equal(out.summary.grades[1.5].parentRows,849);
assert.equal(out.summary.grades[1].parentRows,2652);
assert.equal(out.summary.grades[1.5].unresolvedGlyphs,5);
assert.equal(out.summary.grades[1].unresolvedGlyphs,117);
assert.equal(out.variants.length,676);
assert.equal(out.summary.variants.unresolvedGlyphs,249);
assert.ok(out.variants.every(x=>x.answerEquivalence==='unverified'&&x.parentId));
for(const grade of [1.5,1]){
 const data=out.byGrade[grade],qs=out.pools[grade].questions;
 assert.equal(new Set(data.items.map(x=>x.id)).size,data.items.length);
 assert.ok(data.items.every(x=>x.char!==null||x.status==='glyph-unresolved'));
 assert.equal(new Set(qs.map(x=>x.id)).size,qs.length);
 assert.ok(qs.every(q=>q.gradeScopeVerified===false&&q.prompt&&q.answer&&q.explanation));
 assert.ok(qs.some(q=>q.field==='yomi')&&qs.some(q=>q.field==='kakitori'));
}
const generated={'summary.json':out.summary,'pre1.json':out.byGrade[1.5],'one.json':out.byGrade[1],'variants.json':out.variants,'pre1-practice.json':out.pools[1.5],'one-practice.json':out.pools[1]};
for(const [file,data] of Object.entries(generated))assert.deepEqual(await json('tools/extended-preview/data/'+file),data,file);
const registry=await json('data/grades.json');
assert.ok(!registry.grades.some(g=>g.grade===1||g.grade===1.5));
assert.ok(registry.plannedGrades.some(g=>g.grade===1)&&registry.plannedGrades.some(g=>g.grade===1.5));
const sw=await read('sw.js'),preview=await read('tools/extended-preview/preview.js');
assert.ok(!sw.includes('extended-preview'));
assert.ok(!/localStorage|sessionStorage|indexedDB|sendBeacon/.test(preview));
assert.ok(!preview.includes('registerRetry')&&!preview.includes('recordSrsResult'));
process.stdout.write('extended index checks passed\\n');
