// 固定語彙を再照合し、追加44枚の根拠、旧カード・保存・校閲との分離、候補増を検証。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {reserveCards} from './extended-preview/format-reserve-model.js';
import {formatInventory,buildFormatPlan} from './extended-preview/format-model.js';
import {selectMock} from './extended-preview/mock-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))])));
const {pools,model}=assembleReview(data);
for(const grade of ['pre1','one']){
 const p=pools[grade],out=reserveCards(data['vocab-'+grade],data['dictionary-'+grade],grade);
 assert.equal(out.cards.length,22);assert.deepEqual(p.formatReserve,out.metrics);
 const newIds=new Set(out.cards.map(q=>q.id));assert.equal(newIds.size,22);
 const without={...p,drafts:p.drafts.filter(q=>!newIds.has(q.id))};
 const before=formatInventory(without,grade),after=formatInventory(p,grade),unit=(list,id)=>list.find(u=>u.id===id);
 assert.equal(unit(after,'pair').completePairs,grade==='pre1'?15:17);
 assert.equal(unit(before,'pair').completePairs,grade==='pre1'?7:10);
 assert.equal(unit(after,grade==='pre1'?'common':'word-bank').uniqueWords,grade==='pre1'?14:18);
 assert.equal(unit(before,grade==='pre1'?'common':'word-bank').uniqueWords,grade==='pre1'?8:10);
 const ids=new Set(data['vocab-'+grade].items.flatMap(q=>q.sourceIds));
 for(const q of out.cards){
  assert.equal(q.reviewStatus,'unreviewed');assert.equal(q.gradeScopeVerified,false);assert.ok(!p.byId.has(q.id)&&q.sourceIds.every(id=>ids.has(id)));
  assert.deepEqual(p.drafts.find(x=>x.id===q.id),q);
  assert.ok(model.rows.some(r=>r.grade===grade&&r.id===q.id&&r.category==='extended-content'));
  assert.ok(!q.prompt.includes(q.answer));
 }
 for(const q of without.drafts)assert.ok(p.drafts.includes(q));
 assert.deepEqual(selectMock(p,'reserve-fixed'),selectMock(without,'reserve-fixed'));
 for(const seed of ['initial','fixed',...Array.from({length:12},(_,i)=>'reserve-'+i)]){
  const plan=buildFormatPlan(p,grade,seed);assert.equal(plan.missing,0);assert.equal(plan.questions.length,130);
  assert.equal(new Set(plan.questions.map(q=>q.card.word)).size,130);
 }
 const bad=structuredClone(data['vocab-'+grade]),word=grade==='pre1'?'煽動':'喘息';
 bad.items.find(r=>r.word===word).readings=['あ'];
 assert.throws(()=>reserveCards(bad,data['dictionary-'+grade],grade));
 console.log('FORMAT RESERVE PASS '+grade+' '+JSON.stringify({metrics:out.metrics,before:before.filter(u=>['pair','common','word-bank'].includes(u.id)),after:after.filter(u=>['pair','common','word-bank'].includes(u.id))}));
}
