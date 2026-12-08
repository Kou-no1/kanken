import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {generateUpper} from './build-upper-data.mjs';
export async function validateUpperData(){
 const result=await generateUpper();
 for(const [p,c] of Object.entries(result.files))assert.deepEqual(JSON.parse(await readFile(new URL('../'+p,import.meta.url),'utf8')),JSON.parse(c),p);
 for (const entry of result.summary) {
  assert.deepEqual(entry.shortFields, [], entry.grade+'の分野別問題数');
  assert.equal(entry.wordCoverage,entry.characters,entry.grade+'の新出字の読み網羅');
  assert.equal(entry.writingCoverage,entry.characters,entry.grade+'の書き取り網羅');
  const g = entry.grade==='準2級' ? 2.5 : Number(entry.grade.replace('級',''));
  const prefix = 'data/grades/'+g+'/';
  const master = JSON.parse(result.files[prefix+'kanji.json']).items;
  const base = JSON.parse(result.files[prefix+'base.json']).items;
  const scope = new Set([...base,...master.map(x=>x.char)]);
  const ids = new Set();
  for (const [p,c] of Object.entries(result.files)) {
   if (!p.startsWith(prefix+'questions/')) continue;
   for (const q of JSON.parse(c).questions) {
    assert.ok(q.id && !ids.has(q.id), p+'の問題ID重複');
    ids.add(q.id);
    assert.ok(q.prompt && q.answer && q.explanation, q.id+'の必須項目');
    if(q.choices) assert.equal(q.choices.filter(x=>x===q.answer).length,1,q.id+'の正答選択肢');
    if(q.targetChar) assert.ok(scope.has(q.targetChar),q.id+'の配当範囲');
   }
  }
 }
 assert.equal(result.summary.reduce((s,x)=>s+x.characters,0),797);
 assert.deepEqual(result.summary.map(x=>x.exam),[[120,200,140],[120,200,140],[120,200,160]]);
 return result.summary;
}
