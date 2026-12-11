// 実教材の差分・資料に基づく字体索引・保存領域分離の回帰。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {correctionDifference,glyphIndex,searchGlyphIndex,codepoint} from './extended-preview/character-compare-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))]))),{pools}=assembleReview(data);
for(const grade of ['pre1','one']){
 const p=pools[grade],corrections=p.drafts.filter(q=>q.field==='correction'),rows=glyphIndex(p,grade),first=rows.find(r=>r.old==='亞'&&r.parent==='亜');
 assert.equal(corrections.length,16);assert.equal(rows.length,grade==='pre1'?360:363);assert.ok(first);
 for(const c of corrections){const d=correctionDifference(c);assert.equal(d.wrong.join(''),c.passage.focus);assert.equal(d.expected.join(''),c.answer);assert.equal(d.wrong.filter((v,i)=>v!==d.expected[i]).length,1);assert.equal(d.acceptedAnswerVerified,false);}
 assert.ok(searchGlyphIndex(rows,'亞').includes(first));assert.ok(searchGlyphIndex(rows,'亜').includes(first));assert.ok(searchGlyphIndex(rows,'u+4e9e').includes(first));
 assert.deepEqual(searchGlyphIndex(rows,'亜亞'),[]);assert.deepEqual(searchGlyphIndex(rows,'U+FFFFFF'),[]);assert.equal(searchGlyphIndex(rows,'').length,rows.length);
 assert.ok(rows.every(r=>!p.byId.has(r.id)&&p.drafts.includes(r.card)));
 const c=corrections[0];assert.throws(()=>correctionDifference({...c,answer:c.passage.focus}));assert.throws(()=>correctionDifference({...c,field:'glyph-compare'}));
 assert.throws(()=>glyphIndex({...p,byId:new Map([...p.byId,[first.id,first.card]])},grade));
 assert.throws(()=>glyphIndex({...p,drafts:[...p.drafts,first.card]},grade));
}
assert.equal(codepoint('亞'),'U+4E9E');assert.equal(codepoint('亜'),'U+4E9C');
console.log('CHARACTER COMPARE PASS: 32 corrections, 723 grade glyph relations, exact search and draft isolation');
