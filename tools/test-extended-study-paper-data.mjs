// 固定辞書の実教材を使い、分野・出力形式・不足時・既存記録を検証。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {paperCandidates,makeStudyPaper} from './extended-preview/study-paper-model.js';
import {buildStudyPaperHtml} from './extended-preview/study-paper-print.js';
const dir=new URL('./extended-preview/data/',import.meta.url);
const data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))])));
const {pools}=assembleReview(data);
for(const grade of ['pre1','one']){
 const pool=pools[grade],reference=JSON.stringify(pool.reference),drafts=JSON.stringify(pool.drafts),eligible=paperCandidates(pool,grade);
 assert.ok(eligible.length>1000);
 const draftIds=new Set(pool.drafts.map(q=>q.id));
 for(const q of eligible){
  assert.ok(pool.byId.has(q.id)&&!draftIds.has(q.id));
  assert.ok(!q.prompt.includes(q.solution));
  if(q.writing){assert.equal(Array.from(q.solution).length,1);assert.notEqual(q.solution,q.fullAnswer);}
 }
 for(const domain of ['all','character','word','write','idiom','special','radical']){
  for(const count of [5,10,20]){
   const plan=makeStudyPaper(pool,grade,null,{domain,count,seed:'qa',now:100});
   assert.equal(plan.rows.length,count);
   assert.equal(new Set(plan.rows.map(q=>q.word)).size,count);
   for(const part of ['questions','answers','both']){
    const html=buildStudyPaperHtml(plan,part);
    assert.equal((html.match(/data-part="questions"/g)||[]).length,part==='answers'?0:count/5);
    assert.equal((html.match(/data-part="answers"/g)||[]).length,part==='questions'?0:count/5);
   }
  }
 }
 const a=eligible.find(q=>q.domain==='write'),b=eligible.find(q=>q.domain==='radical'&&q.word!==a.word),c=eligible.find(q=>q.domain==='word'&&q.word!==a.word&&q.word!==b.word);
 const state={grade,ratings:{[a.id]:{rating:'again',dueAt:50},[b.id]:{rating:'good',dueAt:10},[c.id]:{rating:'again',dueAt:101}}},saved=JSON.stringify(state);
 const due=makeStudyPaper(pool,grade,state,{mode:'due',count:5,now:100}),again=makeStudyPaper(pool,grade,state,{mode:'again',count:5,now:100});
 assert.deepEqual(due.rows.map(q=>q.id),[a.id,b.id]);assert.equal(due.missing,3);
 assert.deepEqual(again.rows.map(q=>q.id),[a.id]);assert.equal(again.missing,4);
 assert.equal(JSON.stringify(state),saved);assert.equal(JSON.stringify(pool.reference),reference);assert.equal(JSON.stringify(pool.drafts),drafts);
 console.log('STUDY PAPER DATA PASS '+grade+' '+JSON.stringify({reference:pool.reference.length,eligible:eligible.length,plans:21,documents:63}));
}
