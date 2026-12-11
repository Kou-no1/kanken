// 発展カードの語・選択肢・出典・構造と既存の復習記録を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {deepCards,DEEP_FIELDS} from './extended-preview/yoji-deep-model.js';
import {buildStudyPool,newState,rateStudyCard,parseState,selectStudyCards} from './extended-preview/learn-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8'));
const [yojiContext,yojiDeep,summary,dictSummary]=await Promise.all([json('yoji-context-drafts.json'),json('yoji-deep-drafts.json'),json('summary.json'),json('dictionary-summary.json')]);
for(const grade of ['pre1','one']){
 const [index,dict,practice,vocabulary,yoji]=await Promise.all([json(grade+'.json'),json('dictionary-'+grade+'.json'),json(grade+'-practice.json'),json('vocab-'+grade+'.json'),json('yoji-'+grade+'.json')]);
 const base={index,dict,practice,summary,dictSummary,vocabulary,yoji,yojiContext},old=buildStudyPool(grade,base),next=buildStudyPool(grade,{...base,yojiDeep});
 const pack=deepCards(yojiDeep,yojiContext,yoji,grade);
 assert.equal(pack.pairs,8);assert.equal(pack.structures,4);assert.equal(pack.stories,grade==='pre1'?3:2);
 assert.equal(pack.cards.length,28+pack.stories);
 assert.deepEqual(next.reference,old.reference);assert.deepEqual(next.byId,old.byId);
 assert.deepEqual(next.drafts.slice(0,old.drafts.length),old.drafts);
 assert.equal(next.drafts.length,old.drafts.length+pack.cards.length);
 const rated=rateStudyCard(newState(grade),old.byId,old.reference[0].id,'good',1700000000000);
 assert.deepEqual(parseState(JSON.stringify(rated),grade,next.byId),rated);
 for(const q of pack.cards){
  assert.ok(!next.byId.has(q.id)&&q.reviewStatus==='unreviewed'&&q.gradeScopeVerified===false);
  assert.throws(()=>rateStudyCard(rated,next.byId,q.id,'good',1700000000000));
  if(q.mode==='choice'){assert.equal(q.options.length,2);assert.equal(new Set(q.options).size,2);assert.ok(q.options.includes(q.answer));assert.ok(q.options.every(w=>!q.prompt.includes(w)));}
  if(q.field==='yoji-origin')assert.match(q.referenceUrl,/^https:\/\/www\.kanjipedia\.jp\/kotoba\/\d+$/);
 }
 for(const field of DEEP_FIELDS)assert.ok(selectStudyCards(next.drafts,rated,{field,mode:'free',limit:5}).every(q=>q.field===field));
 const checkedIds=yojiDeep.grades[grade].pairs.map(p=>p.id);
 assert.equal(checkedIds.length,8);
 for(const id of checkedIds){
  const cards=pack.cards.filter(q=>q.id.includes('-yoji-deep-'+id+'-'));
  assert.equal(cards.length,3);
  assert.ok(cards.every(q=>q.explanation.includes('語義の追加参照')&&q.explanation.includes('公式の許容解答は未確認')));
 }
 for(const id of (grade==='pre1'?['reason','discussion','rules']:['debate','action'])){
  const comparison=pack.cards.find(q=>q.id.endsWith('-'+id+'-compare'));
  assert.ok(comparison&&/両方|重なる/.test(comparison.answer));
 }
 for(const id of (grade==='pre1'?['surprise','energy','clarity','feeling']:['drive','manners','path','exhaust'])){
  const comparison=pack.cards.find(q=>q.id.endsWith('-'+id+'-compare'));
  assert.ok(comparison&&/両方|どちらも/.test(comparison.answer));
 }
 const part=yojiDeep.grades[grade],bad=changes=>({...yojiDeep,grades:{...yojiDeep.grades,[grade]:{...part,...changes}}});
 assert.throws(()=>deepCards(bad({pairs:[{...part.pairs[0],b:part.pairs[0].a}]}),yojiContext,yoji,grade));
 assert.throws(()=>deepCards(bad({pairs:[{...part.pairs[0],caseA:part.pairs[0].a}]}),yojiContext,yoji,grade));
 assert.throws(()=>deepCards(bad({stories:[{...part.stories[0],url:'https://example.com'}]}),yojiContext,yoji,grade));
}
console.log('YOJI DEEP: 16 comparisons / 32 choices / 8 structures / 5 origins; isolated drafts');
