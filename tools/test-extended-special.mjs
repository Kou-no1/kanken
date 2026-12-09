// 辞書タグ・既存カード共用・国字の読み書きと級別保存を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {collectSpecial,specialCards,TAG_FIELDS} from './extended-preview/special-reading-model.js';
import {vocabularyCards,SOURCE,makeScopes} from './extended-preview/vocab-model.js';
import {kokujiCards} from './extended-preview/kokuji-model.js';
import {buildStudyPool,newState,rateStudyCard,parseState,selectStudyCards,matchesStudyField} from './extended-preview/learn-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8'));
const ks=(text,tags=[])=>({text,tags}),ka=(text,tags=[],appliesToKanji=['*'])=>({text,tags,appliesToKanji});
const row=(id,kanji,kana,sense=[])=>({id,kanji,kana,sense});
const mini=[row('1',[ks('阿山',['ateji']),ks('阿川')],[ka('あさん',[],['阿山']),ka('あかわ',['gikun'],['阿川'])]),row('2',[ks('阿川')],[ka('あせん')]),row('3',[ks('蛙田')],[ka('かえるた',['gikun'])]),row('4',[ks('蛙田')],[ka('あた',['ik'])]),row('5',[ks('丫川',['ateji'])],[ka('あかわ',['gikun'])])];
const tiny={pre1:{focus:new Set(['阿','蛙']),scope:new Set(Array.from('阿蛙山川田'))},one:{focus:new Set(['丫']),scope:new Set(Array.from('阿蛙丫山川田'))}};
const id='963f-5ddd',old={id,word:'阿川',readings:['あかわ','あせん'],sourceIds:['1','2']};
const empty={pre1:new Set(),one:new Set()},fixture=collectSpecial(mini,tiny,empty,{pre1:{items:[old]},one:{items:[]}});
assert.equal(fixture.pre1.metrics.words,2);assert.equal(fixture.pre1.metrics.reused,1);assert.equal(fixture.one.metrics.words,1);
const reused={id:'extended-pre1-vocab-read-'+id,word:old.word,answer:old.readings.join('、'),sourceIds:old.sourceIds};
const fp=specialCards(fixture.pre1,'pre1',[reused]);
assert.deepEqual([...fp.groups.get('special-gikun')],[reused.id]);assert.equal(fp.cards.length,1);
assert.throws(()=>specialCards(fixture.pre1,'pre1',[]));assert.throws(()=>collectSpecial([...mini,mini[0]],tiny,empty,{pre1:{items:[]},one:{items:[]}}));
assert.equal(specialCards(fixture.one,'one',[]).groups.get('special-gikun').size,1);
if(process.argv.includes('--fixture-only')){console.log('SPECIAL FIXTURE PASS');process.exit(0);}
const [summary,dictSummary,context,deep,kokuji,specialSummary,pre1,one,joyo]=await Promise.all([json('summary.json'),json('dictionary-summary.json'),json('yoji-context-drafts.json'),json('yoji-deep-drafts.json'),json('kokuji-reference.json'),json('special-summary.json'),json('pre1.json'),json('one.json'),json('../../../data/source/常用漢字表本表.json')]);
const scopes=makeScopes(joyo,pre1,one),seen=new Set();
for(const g of ['pre1','one']){
 const [dict,practice,vocabulary,yoji,special]=await Promise.all([json('dictionary-'+g+'.json'),json(g+'-practice.json'),json('vocab-'+g+'.json'),json('yoji-'+g+'.json'),json('special-'+g+'.json')]);
 const index=g==='pre1'?pre1:one,base={index,dict,practice,summary,dictSummary,vocabulary,yoji,yojiContext:context,yojiDeep:deep};
 const old=buildStudyPool(g,base),next=buildStudyPool(g,{...base,special,kokuji}),sp=specialCards(special,g,vocabularyCards(vocabulary,g)),kp=kokujiCards(kokuji,index,g);
 assert.equal(kp.characters,g==='pre1'?9:14);assert.equal(kp.cards.length,kp.characters*2);
 assert.equal(special.metrics.sourceEntries,SOURCE.entries);assert.deepEqual(special.metrics,specialSummary.grades[g]);assert.ok(special.metrics.words>0);
 assert.equal(next.reference.length,old.reference.length+sp.cards.length+kp.cards.length);
 assert.deepEqual(next.drafts,old.drafts);
 for(const [id,q] of old.byId)assert.deepEqual(next.byId.get(id),q);
 const rated=rateStudyCard(newState(g),old.byId,old.reference[0].id,'good',1700000000000);
 assert.deepEqual(parseState(JSON.stringify(rated),g,next.byId),rated);
 for(const field of TAG_FIELDS){
  assert.ok(next.specialGroups.get(field).size>0);
  const chosen=selectStudyCards(next.reference,rated,{field,limit:5,groups:next.specialGroups});
  assert.equal(chosen.length,Math.min(5,next.specialGroups.get(field).size));assert.ok(chosen.every(q=>matchesStudyField(q,field,next.specialGroups)));
 }
 for(const r of special.items){
  assert.ok(!seen.has(r.word));seen.add(r.word);
  const chars=Array.from(r.word).filter(c=>/^\p{Script=Han}$/u.test(c));
  assert.ok(chars.some(c=>scopes[g].focus.has(c))&&chars.every(c=>scopes[g].scope.has(c)));
 }
 for(const c of kp.cards){assert.ok(next.byId.has(c.id));assert.equal(c.gradeScopeVerified,false);if(c.mode==='writing')assert.ok(!c.prompt.includes(c.answer));}
 assert.throws(()=>kokujiCards({...kokuji,grades:{...kokuji.grades,[g]:[{...kokuji.grades[g][0],url:'https://example.com'}]}},index,g));
 const common=sp.cards.find(c=>c.field===TAG_FIELDS[0])||next.byId.get([...next.specialGroups.get(TAG_FIELDS[0])][0]);
 assert.ok(next.byId.has(common.id));const saved=rateStudyCard(rated,next.byId,common.id,'good',1700000000001);assert.equal(parseState(JSON.stringify(saved),g,next.byId).ratings[common.id].seen,1);
}
console.log('SPECIAL PACKS '+JSON.stringify(specialSummary.grades)+' / KOKUJI 23 characters, 46 cards');
