// 固定版JMdictの生成語彙と自己確認カード、読み制限・別表記・級別記録を検査。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {SOURCE,makeScopes,collectWords,vocabularyCards,MAX_PER_FOCUS} from './extended-preview/vocab-model.js';
import {buildStudyPool,newState,rateStudyCard,parseState,selectStudyCards} from './extended-preview/learn-model.js';
const root=new URL('../',import.meta.url),dir='tools/extended-preview/data/',json=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const [joyo,pre1,one,summary,dictSummary,vocabSummary]=await Promise.all([json('data/source/常用漢字表本表.json'),json(dir+'pre1.json'),json(dir+'one.json'),json(dir+'summary.json'),json(dir+'dictionary-summary.json'),json(dir+'vocab-summary.json')]);
const scopes=makeScopes(joyo,pre1,one);
assert.equal(scopes.pre1.focus.size,844);assert.equal(scopes.one.focus.size,2534);assert.deepEqual(scopes.one.excluded,['芸']);
const ks=text=>({text,tags:[],common:true}),ka=(text,appliesToKanji=['*'],tags=[])=>({text,tags,common:true,appliesToKanji});
const mini=[
 {id:'1',kanji:[ks('阿山'),ks('阿川')],kana:[ka('あさん',['阿山']),ka('あせん',['阿川'])],sense:[{misc:[]}]},
 {id:'2',kanji:[ks('阿山')],kana:[ka('あざん')],sense:[{misc:[]}]},
 {id:'3',kanji:[ks('蛙山')],kana:[ka('かえるやま')],sense:[{misc:[]}]},
 {id:'4',kanji:[ks('海山')],kana:[ka('カエルヤマ')],sense:[{misc:[]}]},
 {id:'5',kanji:[ks('蛙川')],kana:[ka('かえるかわ')],sense:[{misc:[]}]},
 {id:'6',kanji:[ks('阿田')],kana:[ka('あた',['*'],['ik'])],sense:[{misc:[]}]},
 {id:'7',kanji:[ks('丫山')],kana:[ka('あやま')],sense:[{misc:[]}]},
 {id:'8',kanji:[ks('阿田')],kana:[ka('あた')],sense:[{misc:[]}]}
];
const tiny={pre1:{focus:new Set(['阿','蛙']),scope:new Set(Array.from('阿蛙山川田海'))},one:{focus:new Set(['丫']),scope:new Set(Array.from('阿蛙丫山川田海'))}};
const fixture=collectWords(mini,tiny);
assert.deepEqual(fixture.pre1.items.find(r=>r.word==='阿山').readings,['あさん','あざん']);
assert.equal(fixture.pre1.items.find(r=>r.word==='阿山').writing,null);
assert.deepEqual(fixture.pre1.items.find(r=>r.word==='阿川').readings,['あせん']);
assert.equal(fixture.pre1.items.find(r=>r.word==='蛙山').writing,null);
assert.equal(fixture.pre1.items.find(r=>r.word==='蛙川').writing.display,'□川');
assert.ok(!fixture.pre1.items.some(r=>r.word==='阿田'));
assert.ok(!fixture.pre1.items.some(r=>r.word==='丫山'));
assert.equal(fixture.one.items.length,1);
assert.throws(()=>collectWords([...mini,mini[0]],tiny));
const allWords=new Set();
for(const grade of ['pre1','one']){
 const pack=await json(dir+'vocab-'+grade+'.json'),m=pack.metrics,scope=scopes[grade],cards=vocabularyCards(pack,grade),focusCounts=new Map();
 assert.equal(pack.metadata.source.sha256,SOURCE.sha256);
 assert.equal(m.sourceEntries,SOURCE.entries);assert.equal(m.focusTotal,scope.focus.size);
 assert.deepEqual(vocabSummary.grades[grade],{...m,cards:cards.length});
 assert.equal(cards.length,m.words+m.writing);
 assert.ok(m.words>0&&m.writing>0&&m.covered>0);
 const index=grade==='pre1'?pre1:one,dict=await json(dir+'dictionary-'+grade+'.json'),practice=await json(dir+grade+'-practice.json'),base={index,dict,practice,summary,dictSummary};
 const old=buildStudyPool(grade,base),expanded=buildStudyPool(grade,{...base,vocabulary:pack});
 assert.equal(expanded.reference.length,old.reference.length+cards.length);
 assert.equal(expanded.drafts.length,old.drafts.length);
 for(const [id,q] of old.byId){assert.deepEqual(expanded.byId.get(id),q);}
 const previouslyRated=rateStudyCard(newState(grade),old.byId,old.reference[0].id,'good',1700000000000);
 assert.deepEqual(parseState(JSON.stringify(previouslyRated),grade,expanded.byId),previouslyRated);
 assert.ok(selectStudyCards(expanded.reference,previouslyRated,{field:'voc-read',limit:5}).every(q=>q.field==='voc-read'));
 assert.ok(selectStudyCards(expanded.reference,previouslyRated,{field:'voc-write',limit:5}).every(q=>q.field==='voc-write'));
 const covered=new Set(),existing=new Set(practice.questions.filter(q=>q.reviewStatus==='source-matched').map(q=>q.word));
 for(const row of pack.items){
  assert.ok(!allWords.has(row.word));allWords.add(row.word);assert.ok(!existing.has(row.word));
  assert.ok(scope.focus.has(row.focus)&&row.targets.every(c=>scope.focus.has(c)));
  assert.ok(Array.from(row.word).filter(c=>/^\p{Script=Han}$/u.test(c)).every(c=>scope.scope.has(c)));
  for(const c of row.targets)covered.add(c);
  focusCounts.set(row.focus,(focusCounts.get(row.focus)||0)+1);
  assert.ok(row.writing===null||row.readings.length===1);
 }
 assert.equal(covered.size,m.covered);assert.equal(m.uncovered.length+m.covered,m.focusTotal);
 assert.ok([...focusCounts.values()].every(n=>n<=MAX_PER_FOCUS));
 assert.ok(cards.every(q=>q.gradeScopeVerified===false&&q.reviewStatus==='source-matched'&&q.sourceEvidence==='jmdict'));
 assert.throws(()=>vocabularyCards({...pack,metadata:{...pack.metadata,gradeScopeVerified:true}},grade));
 assert.throws(()=>vocabularyCards({...pack,items:[{...pack.items[0],readings:[]},...pack.items.slice(1)]},grade));
}
console.log('advanced vocabulary checks passed: '+JSON.stringify(Object.fromEntries(Object.entries(vocabSummary.grades).map(([g,m])=>[g,{words:m.words,writing:m.writing,cards:m.cards,covered:m.covered}]))));
