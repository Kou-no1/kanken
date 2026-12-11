// 固定辞書のID付き全ペアを監査し、未校閲の状態を保つ。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {auditRelations} from './extended-preview/relation-audit-model.js';
import {relationCards} from './extended-preview/relations-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),packs=Object.fromEntries(await Promise.all(['pre1','one'].map(async g=>[g,JSON.parse(await readFile(new URL('relations-'+g+'.json',dir),'utf8'))])));
const before=JSON.stringify(packs),r=auditRelations(packs);
assert.equal(JSON.stringify(packs),before);assert.equal(r.counts.pairs,80);assert.equal(r.counts.cards,344);assert.deepEqual(r.counts.grades,{pre1:{pairs:40,cards:172},one:{pairs:40,cards:172}});
assert.ok(r.counts.flagged>0&&r.counts.flagged<=80);assert.equal(r.releaseAllowed,false);assert.equal(r.meaningVerified,false);assert.equal(r.answerEquivalenceVerified,false);assert.equal(r.gradeScopeVerified,false);
const ids=new Set();
for(const row of r.rows){
 assert.equal(row.reviewStatus,'unreviewed');assert.equal(row.terms.length,2);assert.equal(row.cards.length,row.kind==='hom'?3:5);for(const id of row.cards){assert.ok(!ids.has(id));ids.add(id);}
 for(const [i,t] of row.terms.entries()){assert.equal(t.exampleAnswer,t.example.replace('□',t.word));assert.equal(t.alternative,row.kind==='hom'?t.example.replace('□',row.terms[1-i].word):null);}
 assert.ok(row.related.every(k=>k!==row.key&&r.rows.some(x=>x.key===k)));
}
for(const g of ['pre1','one'])assert.deepEqual([...ids].filter(id=>id.startsWith('extended-'+(g==='pre1'?'1.5':'1')+'-')).sort(),relationCards(packs[g],g).cards.map(c=>c.id).sort());
assert.ok(r.rows.find(x=>x.key==='pre1:badge-weather').flags.includes('reused'));
assert.ok(r.rows.find(x=>x.key==='pre1:badge-weather').details.some(d=>d.word==='徽章'&&d.otherHomophones.includes('稀少')));
assert.throws(()=>auditRelations({...packs,one:{...packs.one,metadata:{...packs.one.metadata,reviewStatus:'reviewed'}}}));
console.log('RELATION AUDIT PASS '+JSON.stringify(r.counts));
