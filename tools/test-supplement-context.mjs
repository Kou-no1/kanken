// 参考用四字熟語・文脈表記の検査。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeAtlas} from '../js/atlas.js';
import {isKanji,within,singleDifference,validateContextDrafts,buildContextSupplement} from '../js/supplement-context.js';
const root=new URL('../',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const profiles=(await json('data/grades.json')).grades;
const sets=await Promise.all(profiles.map(async profile=>{const j=await json(profile.dataRoot+'/'+profile.masterFile);return {profile,items:Array.isArray(j)?j:j.kanji||j.items};}));
const data=await json('data/source/supplemental-context-drafts.json'),sources={context:await json('data/source/upper-context-drafts.json'),usage:await json('data/source/upper-usage-drafts.json'),titles:await json('data/titles.json')};
function testContextSupplement(assert,data,sources,atlas,profiles){
 assert.equal(validateContextDrafts(data),true);
 assert.equal(data.idioms.length,42);assert.equal(data.corrections.length,52);
 assert.equal(new Set([...data.idioms,...data.corrections].map(r=>r.id)).size,94);
 const oldIdioms=new Set([...sources.titles.titles.map(t=>t.word),...sources.context.idioms.map(t=>t[0])]);
 assert.ok(data.idioms.every(r=>!oldIdioms.has(r.word)));
 const counts=[];
 for(const p of profiles){
  const pool=buildContextSupplement(data,sources,atlas,p.grade),scope=new Set(atlas.chars.filter(c=>c.grade>=p.grade).map(c=>c.char));
  const all=Object.values(pool).flat();assert.equal(new Set(all.map(q=>q.id)).size,all.length);
  assert.equal(new Set(pool.yojiBlank.map(q=>q.word)).size,pool.yojiBlank.length);
  assert.equal(pool.yojiBlank.length,pool.yojiMeaning.length);
  for(const q of pool.yojiBlank)assert.ok(q.display.split("□").length===2&&q.display.replace("□",q.answer)===q.word&&within(q.word,scope)&&q.answerWord===q.word&&q.review==="unreviewed");
  for(const q of pool.yojiMeaning)assert.ok(q.answer===q.meaning&&q.answer&&q.scene&&q.review==="unreviewed");
  for(const q of pool.goji)assert.ok(within(q.display+q.corrected,scope)&&q.display.includes(q.wrongWord)&&q.corrected.includes(q.word)&&singleDifference(q.word,q.wrongWord)>=0&&q.answer!==q.wrongChar&&q.review==="unreviewed");
  counts.push({grade:p.grade,idioms:pool.yojiBlank.length,meaning:pool.yojiMeaning.length,corrections:pool.goji.length,newIdioms:pool.yojiBlank.filter(q=>q.source==="追加独自教材").length,newCorrections:pool.goji.filter(q=>q.source==="追加独自教材").length});
 }
 assert.throws(()=>validateContextDrafts({...data,idioms:[...data.idioms,data.idioms[0]]}));
 assert.throws(()=>validateContextDrafts({...data,corrections:[{...data.corrections[0],wrong:data.corrections[0].word}]}));
 assert.throws(()=>buildContextSupplement(data,sources,{...atlas,loaded:new Set([10])},10));
 assert.equal(singleDifference("学校","学交"),1);assert.equal(singleDifference("学校","学校"),-1);
 return counts.sort((a,b)=>b.grade-a.grade);
}
const atlas=makeAtlas(sets),snapshot=JSON.stringify([data,sources,sets]);
const counts=testContextSupplement(assert,data,sources,atlas,profiles);
assert.equal(JSON.stringify([data,sources,sets]),snapshot);
const view=await readFile(new URL('js/views/supplement.js',root),'utf8');assert.ok(!/localStorage|sessionStorage|saveState|updateState|recordSrsResult|sendBeacon/.test(view));
const sw=await readFile(new URL('sw.js',root),'utf8');assert.ok(sw.includes('./js/supplement-context.js')&&sw.includes('./data/source/supplemental-context-drafts.json'));
process.stdout.write('context supplement checks passed: '+JSON.stringify(counts)+'\n');
