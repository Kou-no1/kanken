// 独立追加練習の出題候補検査。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeAtlas} from '../js/atlas.js';
import {validateDrafts,inScope,buildSupplement,pickQuestions} from '../js/supplement.js';
const root=new URL('../',import.meta.url);
const json=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const profiles=(await json('data/grades.json')).grades;
const sets=await Promise.all(profiles.map(async profile=>{const j=await json(profile.dataRoot+'/'+profile.masterFile);return {profile,items:Array.isArray(j)?j:j.kanji||j.items};}));
const data=await json('data/source/supplemental-vocab-drafts.json'),atlas=makeAtlas(sets);
const snapshot=JSON.stringify(data);
assert.ok(validateDrafts(data));assert.equal(data.pairs.length,113);assert.equal(data.structures.length,43);
const counts=[];
for(const p of profiles){
 const pool=buildSupplement(data,atlas,p.grade),all=Object.values(pool).flat(),scope=new Set(atlas.chars.filter(c=>c.grade>=p.grade).map(c=>c.char));
 assert.equal(new Set(all.map(q=>q.id)).size,all.length);
 assert.ok(pool.pair.every(q=>inScope(q.word+q.answer,scope)&&q.review==='unreviewed'));
 assert.ok(pool.structure.every(q=>inScope(q.word,scope)&&q.review==='unreviewed'));
 assert.ok(pool.addYomi.every(q=>q.shown.split('□').length===2&&q.shown.replace('□',q.answer)===q.reading&&atlas.wordMap.get(q.word).readings.length===1&&atlas.wordMap.get(q.word).unconfirmed===0&&inScope(q.word,scope)));
 assert.ok(pool.addYomi.length>0);
 const first=pickQuestions(pool.addYomi,10,new Set(),()=>0.4),seen=new Set(first.map(q=>q.id)),second=pickQuestions(pool.addYomi,10,seen,()=>0.4);
 assert.equal(first.length,Math.min(10,pool.addYomi.length));assert.equal(new Set(first.map(q=>q.id)).size,first.length);
 if(pool.addYomi.length>=20)assert.ok(second.every(q=>!seen.has(q.id)));
 counts.push({grade:p.grade,pair:pool.pair.length,structure:pool.structure.length,addYomi:pool.addYomi.length});
}
assert.equal(JSON.stringify(data),snapshot);
assert.throws(()=>buildSupplement(data,{...atlas,loaded:new Set([10])},10));
assert.throws(()=>pickQuestions([],11));
assert.throws(()=>validateDrafts({...data,pairs:[...data.pairs,data.pairs[0]]}));
assert.throws(()=>validateDrafts({...data,pairs:[{...data.pairs[0],relation:'関連'}]}));
assert.throws(()=>validateDrafts({...data,structures:[{...data.structures[0],type:8}]}));
const view=await readFile(new URL('js/views/supplement.js',root),'utf8');assert.ok(!/localStorage|sessionStorage|saveState|updateState|recordSrsResult|sendBeacon/.test(view));
const sw=await readFile(new URL('sw.js',root),'utf8');for(const p of ['js/supplement.js','js/views/supplement.js','data/source/supplemental-vocab-drafts.json'])assert.ok(sw.includes("'./"+p+"'"));
process.stdout.write('supplement checks passed: '+JSON.stringify(counts)+'\n');
