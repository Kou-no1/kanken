import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hydrateReferencePool} from '../upper/upper-candidate-pool.js';
import {rounds,examKey,roundNumber,buildExam,score,newAttempt,restore,submit,duration} from '../upper/exam-model.js';
for(const grade of ['pre1','one']){
 const pool=hydrateReferencePool(JSON.parse(readFileSync(new URL('../upper/data/reference-'+grade+'.json',import.meta.url))),grade);
 const exam=buildExam(grade,pool);
 test(grade+' 大問別の問題数・配点・問題番号',()=>{
  assert.deepEqual(exam.sections.map(s=>s.questions.length),grade==='pre1'?[30,10,10,5,20,5,15,10,10,15]:[30,20,5,15,10,10,10,10,20]);
  assert.deepEqual(exam.sections.map(s=>s.total),grade==='pre1'?[30,10,10,10,40,10,30,20,20,20]:[30,40,10,30,10,10,20,20,30]);
  assert.equal(new Set(exam.items.map(q=>q.no)).size,130);
  assert.equal(score(exam,exam.items.map(()=>true)).total,200);
  assert.equal(score(exam,[]).total,0);
  const last=exam.sections.at(-1);
  for(const q of last.questions)assert.ok(last.extra.includes('〔'+q.no+' '+q.prompt.split('　')[1]+'〕'));
  for(const q of exam.items){
   assert.ok(q.answer.trim()&&q.prompt.trim());
   assert.doesNotMatch(q.prompt,/undefined|＿/);
  }
 });
 test(grade+' 提出、自己採点、再開、異なる級と壊れた記録の拒否',()=>{
  const s=newAttempt(exam,60000);
  assert.equal(duration,3600000);
  assert.equal(s.end,3660000);
  s.answers[0]=exam.items[0].answer;
  s.answers[1]='別解';
  assert.deepEqual(restore(exam,JSON.stringify(s)),s);
  submit(exam,s);
  assert.deepEqual(s.marks.slice(0,3),[true,null,false]);
  s.marks[1]=true;submit(exam,s);
  assert.equal(score(exam,s.marks).total,2);
  for(const change of [{id:'other'},{section:80},{answers:[]},{marks:[]},{mode:'invalid'},{end:-1}]){
   assert.throws(()=>restore(exam,JSON.stringify({...s,...change})));
  }
 });
}
for(const grade of ['pre1','one']){
 test(grade+' 全5回の構成・設問の重複・保存先・別回の答案拒否',()=>{
  const pool=hydrateReferencePool(JSON.parse(readFileSync(new URL('../upper/data/reference-'+grade+'.json',import.meta.url))),grade);
  const first=buildExam(grade,pool);
  const prompts=new Set();
  assert.deepEqual(rounds,[1,2,3,4,5]);
  assert.equal(new Set(rounds.map(n=>examKey(grade,n))).size,5);
  assert.equal(examKey(grade,1),'kanken_exam_'+grade+'_01_v2');
  for(const n of rounds){
   const e=buildExam(grade,pool,n);
   assert.equal(roundNumber('?round='+n),n);
   assert.deepEqual(e.sections.map(s=>[s.name,s.questions.length,s.total]),first.sections.map(s=>[s.name,s.questions.length,s.total]));
   assert.equal(new Set(e.items.map(q=>q.no)).size,130);
   assert.equal(score(e,e.items.map(()=>true)).total,200);
   for(const q of e.items){
    assert.ok(q.answer.trim() && q.prompt.trim());
    assert.doesNotMatch(q.prompt+q.answer,/undefined|＿|[〈〉:]/);
    prompts.add(q.prompt);
   }
   if(n>1)assert.throws(()=>restore(e,JSON.stringify(newAttempt(first,60000))));
  }
  assert.equal(prompts.size,650);
  assert.equal(roundNumber('?round=6'),1);
  assert.throws(()=>buildExam(grade,pool,6));
 });
}
test('校閲版の語群と解答の整合、旧答案との分離',()=>{
 for(const g of ['pre1','one']){
  const pool=hydrateReferencePool(JSON.parse(readFileSync(new URL('../upper/data/reference-'+g+'.json',import.meta.url))),g);
  for(const n of rounds){
   const e=buildExam(g,pool,n);
   assert.throws(()=>restore(e,JSON.stringify({...newAttempt(e,0),id:g+'-0'+n+'-v1'})));
   const section=name=>e.sections.find(s=>s.name===name);
   const y=section('四字熟語');
   const [a,b]=y.extra.split('\n').map(s=>s.split('　').slice(1));
   const rel=section('対義語・類義語');
   for(const [group,size] of [[a,12],[b,8],[rel.extra.split('　'),12]]){
    assert.equal(group.length,size);
    assert.equal(new Set(group).size,size);
    if(group!==b)for(const word of group)assert.match(word,/^[ぁ-んー]+$/);
   }
   for(const q of y.questions.slice(10))assert.ok(b.includes(q.note));
   for(const q of y.questions.slice(0,10)){
    assert.equal(q.prompt.replace('□□',q.answer).length,4);
    if(q.answer==='画竜')assert.ok(a.includes('がりょう'));
   }
   rel.questions.forEach((q,i)=>assert.ok(q.prompt.startsWith(i<5?'対義語':'類義語')));
   if(g==='one'&&n===3)assert.ok(rel.extra.split('　').includes('けだい'));
   for(const q of e.sections.at(-1).questions)assert.ok(e.sections.at(-1).extra.includes('〔'+q.no+' '+q.prompt.split('　')[1]+'〕'));
   const attempt=newAttempt(e,0);
   attempt.answers=e.items.map(q=>q.answer);
   submit(e,attempt);
   assert.equal(score(e,attempt.marks).total,200);
  }
 }
});
