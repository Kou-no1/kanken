// 既存の故事カードを利用し、意味・典拠・用例と比較教材の境界を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {makeStoryAtlas} from './extended-preview/story-atlas-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))]))),{pools}=assembleReview(data);
const classics=data['classics-drafts'],deep=data['yoji-deep-drafts'],context=data['yoji-context-drafts'];
for(const g of ['pre1','one']){
 const p=pools[g],a=makeStoryAtlas(classics,deep,context,data['yoji-'+g],g,p);
 assert.deepEqual(a.counts,{proverbs:12,idioms:g==='pre1'?3:2,cards:g==='pre1'?39:38});
 assert.equal(a.primaryTextVerified,false);assert.equal(a.meaningVerified,false);assert.equal(a.releaseAllowed,false);
 for(const r of a.rows){assert.equal(r.reviewStatus,'unreviewed');assert.ok(r.example.includes(r.word));assert.ok(r.cards.every(id=>p.drafts.some(q=>q.id===id)&&!p.byId.has(id)));assert.equal(r.primaryTextVerified,false);}
 assert.ok(a.related.some(c=>c.id==='fisher'&&c.rows[0].grade==='pre1'&&c.rows[1].grade==='one'));
 assert.equal(a.related.some(c=>c.id==='dream'),g==='one');
 if(g==='one'){
  assert.ok(a.rows.find(r=>r.word==='鶏鳴狗盗').meaning.includes('人を指す'));
  assert.ok(a.rows.find(r=>r.word==='蟷螂の斧').usageNote.includes('螳螂'));
  assert.ok(a.rows.find(r=>r.word==='鴻鵠の志').supplementalRef.endsWith('0000487600'));
 }else assert.ok(a.rows.find(r=>r.word==='虎の威を仮る狐').usageNote.includes('藉る'));
 assert.throws(()=>makeStoryAtlas(classics,deep,context,data['yoji-'+g],g,{...p,drafts:[]}));
}
console.log('STORY ATLAS PASS: 24 proverbs, 5 idiom origins, 77 isolated cards, related stories');
