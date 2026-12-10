// 文章語・故事成語の構造、辞書参照、読み書き、読解、既存記録の隔離を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {passageCards,PASSAGE_FIELDS} from './extended-preview/passages-model.js';
import {buildStudyPool,newState,rateStudyCard,parseState,selectStudyCards} from './extended-preview/learn-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8'));
const [passages,summary,dictSummary,kokuji,yojiContext,yojiDeep]=await Promise.all([json('passages-drafts.json'),json('summary.json'),json('dictionary-summary.json'),json('kokuji-reference.json'),json('yoji-context-drafts.json'),json('yoji-deep-drafts.json')]);
const words=new Set();
for(const grade of ['pre1','one']){
 const [index,dict,practice,vocabulary,yoji,special,relations]=await Promise.all([json(grade+'.json'),json('dictionary-'+grade+'.json'),json(grade+'-practice.json'),json('vocab-'+grade+'.json'),json('yoji-'+grade+'.json'),json('special-'+grade+'.json'),json('relations-'+grade+'.json')]);
 const base={index,dict,practice,summary,dictSummary,vocabulary,yoji,special,kokuji,yojiContext,yojiDeep,relations};
 const before=buildStudyPool(grade,base),after=buildStudyPool(grade,{...base,passages}),out=passageCards(passages,vocabulary,yoji,grade);
 assert.deepEqual(out.metrics,{passages:8,essay:6,idiom:2,words:24,reading:24,writing:24,comprehension:8,cards:56});
 assert.deepEqual(after.reference,before.reference);assert.deepEqual(after.byId,before.byId);assert.deepEqual(after.drafts.slice(0,before.drafts.length),before.drafts);assert.equal(after.drafts.length,before.drafts.length+56);
 const old=rateStudyCard(newState(grade),before.byId,before.reference[0].id,'good',1700000000000);
 assert.deepEqual(parseState(JSON.stringify(old),grade,after.byId),old);
 const lookup=new Map([...vocabulary.items,...yoji.items].map(r=>[r.word,r]));
 for(const p of passages.grades[grade])for(const t of p.targets){assert.ok(!words.has(t.word));words.add(t.word);}
 for(const q of out.cards){
  assert.equal(q.reviewStatus,'unreviewed');assert.equal(q.gradeScopeVerified,false);assert.ok(!after.byId.has(q.id));assert.throws(()=>rateStudyCard(old,after.byId,q.id,'good',1700000000000));
  if(q.field==='passage-read'){assert.equal(q.passage.focus,q.word);assert.equal(q.answer,lookup.get(q.word).readings.join('・'));assert.deepEqual(q.sourceIds,lookup.get(q.word).sourceIds);}
  if(q.field==='passage-write'){assert.ok(!(q.passage.before+q.passage.focus+q.passage.after+q.prompt+q.passageTitle).includes(q.answer));assert.ok(q.completedPassage.includes(q.answer));}
  if(q.mode==='choice'){assert.equal(q.options.length,2);assert.ok(q.options.includes(q.answer));assert.equal(q.passage.focus,'');}
 }
 for(const field of PASSAGE_FIELDS){const result=selectStudyCards(after.drafts,old,{field,mode:'free',limit:5});assert.equal(result.length,5);assert.ok(result.every(q=>q.field===field));}
 const first=passages.grades[grade][0],bad=p=>({...passages,grades:{...passages.grades,[grade]:[p]}});
 assert.throws(()=>passageCards(bad({...first,body:first.body+first.targets[0].word}),vocabulary,yoji,grade));
 assert.throws(()=>passageCards(bad({...first,targets:[{word:'架空語',meaning:'意味'},...first.targets.slice(1)]}),vocabulary,yoji,grade));
 assert.throws(()=>passageCards(bad({...first,comprehension:{...first.comprehension,answer:2}}),vocabulary,yoji,grade));
}
assert.equal(words.size,48);
console.log('PASSAGES PASS: 16 passages / 48 target words / 112 draft cards; existing records unchanged');
