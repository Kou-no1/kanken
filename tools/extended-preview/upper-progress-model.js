// 既存の最終自己評価から確認状況を集計。日別の全履歴や正答率を推定しない。
import {parseState,studyMetrics,selectStudyCards} from './learn-state.js';
import {DOMAINS,domainFor,domainStats,calendarDay,localDate,parseSettings,scheduleEstimate} from './diagnostic-model.js';
const DAY=86400000;
const order=(a,b)=>a<b?-1:a>b?1:0;
// 達成は確認した異なるカードの累計。正答・習得・検定合格を意味しない。
const MILESTONES=[{id:'first',target:1,label:'はじめの一歩'},{id:'ten',target:10,label:'学びの芽'},{id:'fifty',target:50,label:'積み重ね'},{id:'hundred',target:100,label:'100枚の挑戦'},{id:'three-hundred',target:300,label:'300枚の歩み'},{id:'thousand',target:1000,label:'千枚の記録'},{id:'three-thousand',target:3000,label:'三千枚の記録'},{id:'ten-thousand',target:10000,label:'一万枚の記録'}];
export function studyMilestones(seen,total){
 if(!Number.isSafeInteger(seen)||!Number.isSafeInteger(total)||seen<0||total<seen)throw Error('達成集計不正');
 return MILESTONES.filter(m=>m.target<=total).map(m=>({...m,earned:seen>=m.target,current:Math.min(seen,m.target)}));
}
function todayGoalPlan(pool,state,schedule,today,count,now){
 if(!schedule)return null;
 const target=schedule.budget,remaining=Math.max(0,target-count);
 // 今日既に確認したカードは対象外。期限到来と未確認のカードだけから抽出する。
 const exclude=Object.entries(state.ratings).filter(([,r])=>r.lastAt<=now&&localDate(new Date(r.lastAt))===today).map(([id])=>id);
 const cards=remaining?selectStudyCards(pool.reference,state,{mode:'recommended',limit:30,now,exclude,groups:pool.specialGroups}).slice(0,remaining):[];
 if(cards.some(q=>pool.byId.get(q.id)!==q||q.gradeScopeVerified!==false||!['source-matched','dictionary-matched'].includes(q.reviewStatus)))throw Error('目標の対象外カード');
 return {date:today,count,target,remaining,complete:remaining===0,cards};
}
export function upperProgress(pool,grade,state,{now=Date.now(),settings=null}={}){
 if(!['pre1','one'].includes(grade)||!Array.isArray(pool?.reference)||!(pool.byId instanceof Map)||!Number.isSafeInteger(now)||now<0)throw Error('学習進捗条件不正');
 const today=localDate(new Date(now)),day=calendarDay(today);
 if(day===null)throw Error('現在日付不正');
 if(state===null)return {available:false,total:pool.reference.length};
 const current=parseState(JSON.stringify(state),grade,pool.byId),metrics=studyMetrics(pool.reference,current,now),domains=domainStats(pool,current,now);
 const dates=Array.from({length:7},(_,i)=>({date:new Date((day-6+i)*DAY).toISOString().slice(0,10),count:0}));
 const byDate=new Map(dates.map(d=>[d.date,d])),recent=[],again=[];
 let outsideCalendar=0;
 for(const q of pool.reference){
  if(pool.byId.get(q.id)!==q)throw Error('教材ID不一致');
  const r=current.ratings[q.id];if(!r)continue;
  const domain=domainFor(q,pool.specialGroups),item={card:q,id:q.id,domain,lastAt:r.lastAt,dueAt:r.dueAt,rating:r.rating,seen:r.seen};
  if(r.rating==='again')again.push(item);
  const date=new Date(r.lastAt);
  if(r.lastAt>now||!Number.isFinite(date.getTime())){outsideCalendar++;continue;}
  const entry=byDate.get(localDate(date));if(entry)entry.count++;
  recent.push(item);
 }
 recent.sort((a,b)=>b.lastAt-a.lastAt||order(a.id,b.id));
 again.sort((a,b)=>a.dueAt-b.dueAt||a.lastAt-b.lastAt||order(a.id,b.id));
 if(again.length!==metrics.again||domains.reduce((n,r)=>n+r.seen,0)!==metrics.seen)throw Error('学習集計不一致');
 const schedule=settings===null?null:parseSettings(JSON.stringify(settings),grade);
 const goal=todayGoalPlan(pool,current,schedule,today,dates[dates.length-1].count,now);
 return {available:true,total:metrics.total,metrics,goal,milestones:studyMilestones(metrics.seen,metrics.total),domains:domains.map(({recall,...r})=>r),dates,recent:recent.slice(0,10),again,outsideCalendar,schedule:schedule?{examDate:schedule.examDate,budget:schedule.budget,...scheduleEstimate(schedule,today,metrics.newCount)}:null};
}
export function selectAgain(report,{domain='all',limit=10}={}){
 if(!['all',...DOMAINS.map(d=>d[0])].includes(domain)||![5,10,20].includes(limit)||!report?.available||!Array.isArray(report.again))throw Error('集中復習条件不正');
 const items=report.again.filter(r=>domain==='all'||r.domain===domain);
 return {available:items.length,cards:items.slice(0,limit).map(r=>r.card)};
}
