// 実教材の集計・最新評価の上書き・級別記録・予定日を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {upperProgress,selectAgain,studyMilestones} from './extended-preview/upper-progress-model.js';
import {newState,rateStudyCard} from './extended-preview/learn-state.js';
import {defaultSettings,domainFor,localDate} from './extended-preview/diagnostic-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))]))),{pools}=assembleReview(data);
const now=new Date(2026,11,11,12).getTime(),yesterday=new Date(2026,11,10,12).getTime(),old=new Date(2026,11,2,12).getTime();
for(const grade of ['pre1','one']){
 const p=pools[grade],[a,b,c]=p.reference,empty=newState(grade),settings={...defaultSettings(grade),examDate:'2026-12-21',budget:10,goal:100};
 assert.deepEqual(upperProgress(p,grade,null,{now}),{available:false,total:p.reference.length});
 const initial=upperProgress(p,grade,empty,{now,settings});
 assert.equal(initial.metrics.seen,0);assert.equal(initial.dates.length,7);assert.ok(initial.dates.every(x=>x.count===0));assert.equal(initial.schedule.days,10);assert.equal(initial.schedule.minimumNewPerDay,10);
 assert.equal(initial.goal.count,0);assert.equal(initial.goal.target,10);assert.equal(initial.goal.cards.length,10);assert.equal(initial.goal.complete,false);
 assert.ok(initial.milestones.every(m=>!m.earned));
 const rated=rateStudyCard(rateStudyCard(rateStudyCard(rateStudyCard(empty,p.byId,a.id,'again',yesterday),p.byId,a.id,'again',now),p.byId,b.id,'good',yesterday),p.byId,c.id,'again',old),snapshot=JSON.stringify(rated);
 const r=upperProgress(p,grade,rated,{now,settings});
 assert.equal(r.metrics.seen,3);assert.equal(r.metrics.again,2);assert.equal(r.metrics.due,3);assert.equal(r.domains.length,6);assert.equal(r.domains.reduce((n,d)=>n+d.total,0),p.reference.length);
 assert.equal(r.dates.find(d=>d.date===localDate(new Date(now))).count,1);assert.equal(r.dates.find(d=>d.date===localDate(new Date(yesterday))).count,1);assert.equal(r.dates.reduce((n,d)=>n+d.count,0),2);
 assert.equal(r.goal.count,1);assert.equal(r.goal.remaining,9);assert.equal(r.goal.cards.length,9);assert.ok(!r.goal.cards.some(q=>q.id===a.id));assert.equal(r.milestones.filter(m=>m.earned).length,1);
 assert.equal(r.recent[0].id,a.id);assert.equal(r.recent[0].seen,2);assert.deepEqual(selectAgain(r).cards,[c,a]);
 const domain=domainFor(a,p.specialGroups);assert.ok(selectAgain(r,{domain,limit:5}).cards.every(q=>domainFor(q,p.specialGroups)===domain));
 const improved=upperProgress(p,grade,rateStudyCard(rated,p.byId,a.id,'good',now),{now});
 assert.equal(improved.metrics.again,1);assert.deepEqual(selectAgain(improved).cards,[c]);assert.equal(JSON.stringify(rated),snapshot);
 assert.ok(!Object.prototype.hasOwnProperty.call(r.domains[0],'recall'));assert.ok(r.again.every(x=>p.byId.get(x.id)===x.card));
 let reached=newState(grade);for(const q of p.reference.slice(0,10))reached=rateStudyCard(reached,p.byId,q.id,'again',now);
 const done=upperProgress(p,grade,reached,{now,settings});
 assert.equal(done.goal.count,10);assert.equal(done.goal.remaining,0);assert.equal(done.goal.complete,true);assert.deepEqual(done.goal.cards,[]);assert.deepEqual(done.milestones.filter(m=>m.earned).map(m=>m.id),['first','ten']);
 assert.equal(upperProgress(p,grade,reached,{now}).goal,null);
 assert.equal(upperProgress(p,grade,rateStudyCard(reached,p.byId,p.reference[0].id,'good',now),{now,settings}).goal.count,10);
 assert.equal(upperProgress(p,grade,reached,{now:new Date(2026,11,12,12).getTime(),settings}).goal.count,0);
 assert.throws(()=>upperProgress(p,grade,newState(grade==='pre1'?'one':'pre1'),{now}));
 assert.throws(()=>selectAgain({available:false}));assert.throws(()=>upperProgress(p,grade,{...rated,ratings:{...rated.ratings,[p.drafts[0].id]:rated.ratings[a.id]}},{now}));
}
assert.equal(studyMilestones(0,0).length,0);assert.deepEqual(studyMilestones(50,50).map(m=>m.target),[1,10,50]);assert.throws(()=>studyMilestones(11,10));
console.log('UPPER PROGRESS PASS: latest records only, 6 domains, again practice, calendar, exam schedule, isolated grades');
