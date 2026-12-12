// 両級の実教材を使って今日の練習・期限到来・記録保護・既存抽出との一致を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {upperHomePlan,QUICK_LIMIT,UPPER_VIEWS,readUpperRoute,upperRouteHref} from './extended-preview/upper-home-model.js';
import {newState,rateStudyCard,selectStudyCards} from './extended-preview/learn-state.js';
const dir=new URL('./extended-preview/data/',import.meta.url),data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))]))),{pools}=assembleReview(data),now=1700000000000;
// 検定結果からの復習条件と既存の深いリンクを保ち、未知の目的を実行しない。
const base='https://example.invalid/kanken/upper/learn.html?grade=pre1&reviewSection=reading&reviewReason=again#final-review';
for(const grade of ['pre1','one'])for(const view of Object.keys(UPPER_VIEWS)){
 const href=upperRouteHref(base,grade,view),url=new URL(href);
 assert.deepEqual(readUpperRoute(href),{grade,view});
 assert.equal(url.pathname,'/kanken/upper/learn.html');
 assert.equal(url.searchParams.get('reviewSection'),'reading');assert.equal(url.searchParams.get('reviewReason'),'again');
}
for(const view of ['final-review','upper-scope','corrected-appendix'])assert.equal(readUpperRoute('https://example.invalid/learn.html?grade=one#'+view).view,view);
assert.deepEqual(readUpperRoute('https://example.invalid/learn.html'),{grade:'pre1',view:'home'});
for(const hash of ['unknown','constructor','__proto__','fields/anything','%3Cscript%3E'])assert.deepEqual(readUpperRoute('https://example.invalid/learn.html?grade=unknown#'+hash),{grade:'pre1',view:'home'});
assert.throws(()=>upperRouteHref(base,'2','fields'));assert.throws(()=>upperRouteHref(base,'one','constructor'));assert.throws(()=>upperRouteHref(base,'one','unknown'));
for(const grade of ['pre1','one']){
 const p=pools[grade],initial=newState(grade),first=p.reference[0],second=p.reference[1];
 const fresh=upperHomePlan(p,grade,initial,now);
 assert.equal(fresh.today.length,QUICK_LIMIT);assert.equal(fresh.metrics.due,0);assert.equal(fresh.review.length,0);
 assert.deepEqual(fresh.today,selectStudyCards(p.reference,initial,{mode:'recommended',limit:10,now,groups:p.specialGroups}));
 const state=rateStudyCard(rateStudyCard(initial,p.byId,first.id,'again',now),p.byId,second.id,'good',now),snapshot=JSON.stringify(state),active=upperHomePlan(p,grade,state,now);
 assert.equal(active.metrics.due,1);assert.equal(active.metrics.seen,2);assert.deepEqual(active.review,[first]);assert.equal(active.today[0],first);assert.ok(!active.today.includes(second));
 assert.ok([...active.today,...active.review].every(q=>p.byId.get(q.id)===q));assert.equal(JSON.stringify(state),snapshot);
 const locked=upperHomePlan(p,grade,null,now);assert.equal(locked.recordAvailable,false);assert.equal(locked.metrics,null);assert.equal(locked.review.length,0);assert.equal(locked.today.length,10);assert.equal(locked.todayMode,'free');
 const small={...p,reference:[first,second],byId:new Map([[first.id,first],[second.id,second]])};
 const complete=rateStudyCard(rateStudyCard(newState(grade),small.byId,first.id,'good',now),small.byId,second.id,'good',now);
 assert.deepEqual(upperHomePlan(small,grade,complete,now).today,[]);
 assert.throws(()=>upperHomePlan(p,grade,newState(grade==='pre1'?'one':'pre1'),now));
 assert.throws(()=>upperHomePlan({...p,reference:[p.drafts[0]]},grade,initial,now));
}
console.log('UPPER HOME PASS: both grades, quick start, due priority, complete and locked state, draft rejection, routes and legacy deep links');
