// 四字熟語の読み・書き取り生成、固定資料との照合と旧記録の互換性を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {collectYoji,yojiCards} from './extended-preview/yoji-model.js';
import {makeScopes,SOURCE} from './extended-preview/vocab-model.js';
import {buildStudyPool,newState,rateStudyCard,parseState,selectStudyCards} from './extended-preview/learn-model.js';
const ks=text=>({text,tags:[]}),ka=(text,appliesToKanji=['*'],tags=[])=>({text,tags,appliesToKanji});
const y={misc:['yoji']};
const row=(id,word,reading,sense=[y])=>({id,kanji:[ks(word)],kana:[ka(reading)],sense});
const tiny={pre1:{focus:new Set(['阿','蛙']),scope:new Set(Array.from('阿蛙山川田海'))},one:{focus:new Set(['丫']),scope:new Set(Array.from('阿蛙丫山川田海'))}};
const fixture=[
 row('1','阿山川田','あさんせんでん'),
 row('2','蛙山川田','かえるさんせんでん'),
 row('3','海山川田','かえるさんせんでん',[]),
 row('4','阿田山川','あでんさんせん'),row('5','阿田山川','あたやまかわ'),
 row('6','蛙田川山','かえるたかわやま'),row('7','蛙田川山','かわずたかわやま',[]),
 row('8','丫山川田','あやまかわた'),
 row('9','阿川海田','あせんかいでん',[{misc:['yoji','derog']}]),
 row('10','阿山川','あさんせん'),
 {id:'11',kanji:[ks('阿海山田'),ks('阿田海山')],kana:[ka('あかいさんでん',['阿海山田']),ka('あでんかいさん',['阿田海山'])],sense:[{misc:['yoji'],appliesToKanji:['阿海山田'],appliesToKana:['あかいさんでん']}]},
 row('12','阿川田海','あせんでんかい')
];
const p=collectYoji(fixture,tiny,{pre1:new Set(['阿川田海']),one:new Set()});
const find=w=>p.pre1.items.find(x=>x.word===w);
assert.equal(find('阿山川田').writing.display,'□山川田');
assert.equal(find('蛙山川田').writing,null);
assert.deepEqual(find('阿田山川').readings,['あたやまかわ','あでんさんせん']);
assert.equal(find('阿田山川').writing,null);
for(const w of ['蛙田川山','阿川海田','阿山川','阿田海山','阿川田海','丫山川田'])assert.equal(find(w),undefined);
assert.ok(find('阿海山田'));assert.equal(p.one.items.length,1);
assert.equal(yojiCards(p.pre1,'pre1').length,p.pre1.metrics.words+p.pre1.metrics.writing);
assert.throws(()=>yojiCards({...p.pre1,metadata:{...p.pre1.metadata,gradeScopeVerified:true}},'pre1'));
assert.throws(()=>collectYoji([...fixture,fixture[0]],tiny));
console.log('四字熟語の固定フィクスチャ合格');
if(process.argv.includes('--fixture-only'))process.exit(0);
const root=new URL('../',import.meta.url),dir='tools/extended-preview/data/',json=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const [joyo,pre1,one,summary,dictSummary,yojiSummary]=await Promise.all([json('data/source/常用漢字表本表.json'),json(dir+'pre1.json'),json(dir+'one.json'),json(dir+'summary.json'),json(dir+'dictionary-summary.json'),json(dir+'yoji-summary.json')]);
const scopes=makeScopes(joyo,pre1,one),all=new Set();
for(const grade of ['pre1','one']){
 const [dict,practice,vocabulary,yoji]=await Promise.all([json(dir+'dictionary-'+grade+'.json'),json(dir+grade+'-practice.json'),json(dir+'vocab-'+grade+'.json'),json(dir+'yoji-'+grade+'.json')]);
 const index=grade==='pre1'?pre1:one,base={index,dict,practice,summary,dictSummary,vocabulary};
 const old=buildStudyPool(grade,base),expanded=buildStudyPool(grade,{...base,yoji}),cards=yojiCards(yoji,grade);
 assert.equal(yoji.metrics.sourceEntries,SOURCE.entries);assert.ok(cards.length>0);
 assert.deepEqual(yojiSummary.grades[grade],{...yoji.metrics,cards:cards.length});
 assert.equal(expanded.reference.length,old.reference.length+cards.length);assert.equal(expanded.drafts.length,old.drafts.length);
 for(const [id,q] of old.byId)assert.deepEqual(expanded.byId.get(id),q);
 const rated=rateStudyCard(newState(grade),old.byId,old.reference[0].id,'good',1700000000000);
 assert.deepEqual(parseState(JSON.stringify(rated),grade,expanded.byId),rated);
 const existing=new Set(vocabulary.items.map(r=>r.word));
 for(const r of yoji.items){
  assert.ok(!all.has(r.word)&&!existing.has(r.word));all.add(r.word);
  assert.ok(Array.from(r.word).every(c=>scopes[grade].scope.has(c)));
  assert.ok(r.targets.every(c=>scopes[grade].focus.has(c)));
 }
 assert.ok(selectStudyCards(expanded.reference,rated,{field:'yoji-dict-read',limit:5}).every(q=>q.field==='yoji-dict-read'));
 assert.ok(cards.every(q=>q.gradeScopeVerified===false&&q.sourceEvidence==='jmdict'&&q.reviewStatus==='source-matched'));
}
console.log('YOJI PACKS '+JSON.stringify(yojiSummary.grades));
