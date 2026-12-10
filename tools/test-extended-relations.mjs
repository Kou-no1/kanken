// 語彙関係カードの生成・辞書照合・旧記録との互換性・校閲前隔離を検証。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compileRelations,relationCards,REL_FIELDS} from './extended-preview/relations-model.js';
import {SOURCE,makeScopes} from './extended-preview/vocab-model.js';
import {buildStudyPool,newState,rateStudyCard,parseState,selectStudyCards} from './extended-preview/learn-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8'));
const drafts=await json('relations-drafts.json');
const [pre1,one,joyo,summary,dictSummary,kokuji,yojiContext,yojiDeep]=await Promise.all([json('pre1.json'),json('one.json'),json('../../../data/source/常用漢字表本表.json'),json('summary.json'),json('dictionary-summary.json'),json('kokuji-reference.json'),json('yoji-context-drafts.json'),json('yoji-deep-drafts.json')]);
const scopes=makeScopes(joyo,pre1,one);
const fixture={...drafts,grades:{pre1:[drafts.grades.pre1.find(p=>p.kind==='hom')],one:[]}};
const [fa,fb]=fixture.grades.pre1[0].terms;
const fake=(id,t,appliesToKanji=[t.word])=>({id,kanji:[{text:t.word}],kana:[{text:t.reading,appliesToKanji}]});
const small=compileRelations(fixture,[fake('1',fa),fake('2',fb)],scopes);
assert.equal(relationCards(small.pre1,'pre1').cards.length,3);
assert.throws(()=>compileRelations(fixture,[fake('1',fa),fake('2',fb,['無関係'])],scopes),/一致なし/);
assert.throws(()=>compileRelations(fixture,[fake('1',fa),fake('1',fb)],scopes),/項目不正/);
for(const g of ['pre1','one']){
 const [dict,practice,vocabulary,yoji,special,relations]=await Promise.all([json('dictionary-'+g+'.json'),json(g+'-practice.json'),json('vocab-'+g+'.json'),json('yoji-'+g+'.json'),json('special-'+g+'.json'),json('relations-'+g+'.json')]);
 const index=g==='pre1'?pre1:one,base={index,dict,practice,summary,dictSummary,vocabulary,yoji,special,kokuji,yojiContext,yojiDeep};
 const before=buildStudyPool(g,base),after=buildStudyPool(g,{...base,relations}),out=relationCards(relations,g);
 assert.equal(relations.metrics.sourceEntries,SOURCE.entries);
 assert.deepEqual(relations.metrics,{sourceEntries:SOURCE.entries,pairs:40,ant:12,syn:14,hom:14,cards:172});
 assert.equal(out.cards.length,172);assert.equal(after.drafts.length,before.drafts.length+172);
 assert.equal(out.cards.filter(q=>q.field==='rel-context').length,52);
 assert.ok(out.cards.filter(q=>q.field==='rel-context').every(q=>!q.prompt.includes(q.word)&&q.explanation.includes('別の適切な語')));
 assert.deepEqual(after.drafts.slice(0,before.drafts.length),before.drafts);
 assert.deepEqual(after.reference,before.reference);assert.deepEqual(after.byId,before.byId);
 const rated=rateStudyCard(newState(g),before.byId,before.reference[0].id,'good',1700000000000);
 assert.deepEqual(parseState(JSON.stringify(rated),g,after.byId),rated);
 assert.deepEqual(relations.pairs.map(p=>({...p,terms:p.terms.map(({sourceIds,...t})=>t)})),drafts.grades[g]);
 for(const q of out.cards){
  assert.equal(q.reviewStatus,'unreviewed');assert.equal(q.gradeScopeVerified,false);
  assert.ok(!after.byId.has(q.id));assert.throws(()=>rateStudyCard(rated,after.byId,q.id,'good',1700000000000));
  if(q.mode==='choice'){assert.equal(q.options.length,2);assert.ok(q.options.includes(q.answer));assert.ok(q.options.every(w=>!q.prompt.includes(w)));}
 }
 for(const f of Object.values(REL_FIELDS)){const selected=selectStudyCards(after.drafts,rated,{field:f,mode:'free',limit:5});assert.equal(selected.length,5);assert.ok(selected.every(q=>q.field===f));}
 const bad=pair=>({...relations,pairs:[pair,...relations.pairs.slice(1)]});
 const first=relations.pairs[0];
 assert.throws(()=>relationCards(bad({...first,terms:[{...first.terms[0],sourceIds:[]},first.terms[1]]}),g));
 const hp=relations.pairs.find(p=>p.kind==='hom');
 assert.throws(()=>relationCards(bad({...hp,terms:[hp.terms[0],{...hp.terms[1],reading:'ちがう'}]}),g));
 assert.throws(()=>relationCards({...relations,metadata:{...relations.metadata,reviewStatus:'reviewed'}},g));
}
console.log('RELATIONS PASS: 80 pairs / 344 draft cards; source-backed cards and records unchanged');
