// 直前対策の抽出、模試・自己評価の時間順、期限、級別隔離を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildStudyPool,newState,rateStudyCard,parseState} from './extended-preview/learn-model.js';
import {startMock,newBook,setResponse,submitMock,markMock,completeMock,parseBook} from './extended-preview/mock-model.js';
import {finalReviewPlan,reviewWindow} from './extended-preview/final-review-model.js';
import {localDate} from './extended-preview/diagnostic-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8'));
const [summary,dictSummary,kokuji]=await Promise.all([json('summary.json'),json('dictionary-summary.json'),json('kokuji-reference.json')]);
const now=new Date(2027,1,1,12).getTime(),today=localDate(new Date(now)),day=86400000;
for(const grade of ['pre1','one']){
 const [index,dict,practice,vocabulary,yoji,special]=await Promise.all([json(grade+'.json'),json('dictionary-'+grade+'.json'),json(grade+'-practice.json'),json('vocab-'+grade+'.json'),json('yoji-'+grade+'.json'),json('special-'+grade+'.json')]);
 const pool=buildStudyPool(grade,{index,dict,practice,summary,dictSummary,vocabulary,yoji,special,kokuji});
 const empty=newState(grade);
 let book=startMock(newBook(grade),pool,now-600000,'final');
 const [wrong,good,blank]=book.active.ids;
 book=setResponse(book,wrong,{text:'試し',paper:false,flag:false},now-590000);
 book=setResponse(book,good,{text:'試し',paper:false,flag:false},now-580000);
 const active=book;
 book=submitMock(book,now-500000);book=markMock(book,wrong,'again');book=markMock(book,good,'good');book=completeMock(book,now-400000);
 const original=JSON.stringify(book);
 assert.deepEqual(parseBook(original,grade,pool),book);
 const activeOnly=finalReviewPlan(pool,empty,active,{now,today,examDate:'2027-02-04',budget:10});
 assert.equal(activeOnly.rows.length,0);
 let state=rateStudyCard(empty,pool.byId,wrong,'good',now-700000); // 検定より前の確認は解消扱いにしない
 const extra=pool.reference.filter(q=>!book.history[0].ids.includes(q.id)).slice(0,3);
 state=rateStudyCard(state,pool.byId,extra[0].id,'again',now);
 state=rateStudyCard(state,pool.byId,extra[1].id,'good',now-1000);
 state=rateStudyCard(state,pool.byId,extra[2].id,'good',now+10*day);
 const plan=finalReviewPlan(pool,state,book,{now,today,examDate:'2027-02-04',budget:10});
 assert.equal(plan.window.days,3);assert.equal(plan.counts.wrong,1);assert.equal(plan.counts.blank,98);assert.equal(plan.counts.again,1);assert.equal(plan.counts.future,1);
 assert.equal(plan.mock.length,99);assert.equal(plan.todayRows[0].id,wrong);assert.equal(plan.todayRows[1].id,extra[0].id);
 assert.ok(!plan.rows.some(r=>r.id===good||r.id===extra[2].id));
 assert.deepEqual(plan.schedule.map(d=>d.date),['2027-02-01','2027-02-02','2027-02-03']);
 assert.ok(plan.schedule.every(d=>d.cards.length<=10));
 const allocated=plan.schedule.flatMap(d=>d.cards).concat(plan.overflow);
 assert.equal(new Set(allocated.map(r=>r.id)).size,plan.rows.length);
 assert.equal(plan.overflow.length,plan.rows.length-30);
 const updated=rateStudyCard(state,pool.byId,wrong,'good',now);
 const cleared=finalReviewPlan(pool,updated,book,{now,today,examDate:'2027-02-04',budget:10});
 assert.equal(cleared.counts.wrong,0);assert.ok(!cleared.mock.some(r=>r.id===wrong));assert.equal(cleared.counts.blank,98);
 assert.deepEqual(parseState(JSON.stringify(updated),grade,pool.byId),updated);
 assert.equal(JSON.stringify(book),original);
 // 同じカードの後の検定結果が良好なら、過去の要復習から外す。
 const newer={...book,history:[...book.history,{...book.history[0],id:'second',completedAt:now-1,marks:{...book.history[0].marks,[wrong]:'good'}}]};
 assert.ok(!finalReviewPlan(pool,empty,newer,{now,today}).mock.some(r=>r.id===wrong));
 const futureOnly=finalReviewPlan(pool,rateStudyCard(empty,pool.byId,extra[1].id,'good',now),newBook(grade),{now,today,examDate:'2027-02-04',budget:20});
 assert.equal(futureOnly.todayRows.length,0);assert.equal(futureOnly.schedule[1].cards[0].id,extra[1].id);
 assert.throws(()=>finalReviewPlan(pool,empty,{...book,grade:grade==='pre1'?'one':'pre1'},{now,today}));
 assert.ok(plan.rows.every(r=>pool.byId.has(r.id)&&r.card.reviewStatus!=='unreviewed'));
}
assert.deepEqual(reviewWindow('2027-02-01','2027-02-08'),{status:'final',days:7,left:7});
assert.equal(reviewWindow('2027-02-01','2027-02-09').status,'early');
assert.equal(reviewWindow('2027-02-01','2027-02-01').status,'elapsed');
assert.equal(reviewWindow('2027-02-01','').status,'unset');
assert.throws(()=>reviewWindow('2027-02-01','2027-02-30'));
console.log('FINAL REVIEW PASS: mock priority, later self-check, unique calendar allocation, deadlines, grade isolation');
