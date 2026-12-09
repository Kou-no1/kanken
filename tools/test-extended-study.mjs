// 上位級の実データ・復習選択・保存領域の回帰検査。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildStudyPool,storageKey,newState,parseState,studyMetrics,selectStudyCards,rateStudyCard,DAY} from './extended-preview/learn-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8'));
const summary=await json('summary.json'),dictSummary=await json('dictionary-summary.json');
for(const grade of ['pre1','one']){
 const input={index:await json(grade+'.json'),dict:await json('dictionary-'+grade+'.json'),practice:await json(grade+'-practice.json'),summary,dictSummary};
 const snapshot=JSON.stringify(input),pool=buildStudyPool(grade,input),state=newState(grade),now=1700000000000;
 assert.equal(pool.reference.length,grade==='pre1'?3376:9667);
 assert.equal(pool.drafts.length,grade==='pre1'?169:200);
 assert.equal(pool.byId.size,pool.reference.length);
 assert.equal(JSON.stringify(input),snapshot);
 assert.ok(pool.reference.every(q=>q.reviewStatus!=='unreviewed'&&q.gradeScopeVerified===false));
 assert.ok(pool.drafts.every(q=>q.reviewStatus==='unreviewed'&&!pool.byId.has(q.id)));
 assert.equal(studyMetrics(pool.reference,state,now).newCount,pool.reference.length);
 const first=selectStudyCards(pool.reference,state,{limit:5,now});assert.equal(first.length,5);assert.equal(new Set(first.map(q=>q.id)).size,5);
 const id=first[0].id,one=rateStudyCard(state,pool.byId,id,'again',now);assert.equal(one.ratings[id].dueAt,now);
 assert.equal(selectStudyCards(pool.reference,one,{mode:'review',limit:5,now})[0].id,id);
 const two=rateStudyCard(one,pool.byId,id,'good',now);assert.equal(two.ratings[id].dueAt,now+DAY);assert.equal(studyMetrics(pool.reference,two,now).due,0);
 const three=rateStudyCard(two,pool.byId,id,'good',now+DAY);assert.equal(three.ratings[id].dueAt,now+4*DAY);
 assert.deepEqual(parseState(JSON.stringify(three),grade,pool.byId),three);
 assert.throws(()=>parseState(JSON.stringify(three),grade==='pre1'?'one':'pre1',pool.byId));
 assert.throws(()=>rateStudyCard(state,pool.byId,pool.drafts[0].id,'good',now));
 assert.throws(()=>parseState('{"version":0}',grade,pool.byId));
 assert.throws(()=>parseState(JSON.stringify({...three,ratings:{bogus:three.ratings[id]}}),grade,pool.byId));
 assert.equal(selectStudyCards(pool.reference,state,{mode:'review',now}).length,0);
 assert.ok(selectStudyCards(pool.reference,state,{exclude:first.map(q=>q.id),limit:5,now}).every(q=>!first.some(a=>a.id===q.id)));
 assert.equal(Object.keys(state.ratings).length,0);
}
assert.notEqual(storageKey('pre1'),storageKey('one'));
const registry=JSON.parse(await readFile(new URL('../data/grades.json',import.meta.url),'utf8'));
assert.equal(registry.grades.length,10);assert.ok(!registry.grades.some(g=>g.grade<2));
const sw=await readFile(new URL('../sw.js',import.meta.url),'utf8');assert.ok(!sw.includes('extended-preview'));
console.log('extended study checks passed: 13,043 reference cards / 369 drafts');
