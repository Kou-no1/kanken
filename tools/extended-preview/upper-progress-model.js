// 既存の最終自己評価から確認状況を集計。日別の全履歴や正答率を推定しない。
import {parseState,studyMetrics} from './learn-state.js';
import {DOMAINS,domainFor,domainStats,calendarDay,localDate,parseSettings,scheduleEstimate} from './diagnostic-model.js';
const DAY=86400000;
const order=(a,b)=>a<b?-1:a>b?1:0;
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
 return {available:true,total:metrics.total,metrics,domains:domains.map(({recall,...r})=>r),dates,recent:recent.slice(0,10),again,outsideCalendar,schedule:schedule?{examDate:schedule.examDate,budget:schedule.budget,...scheduleEstimate(schedule,today,metrics.newCount)}:null};
}
export function selectAgain(report,{domain='all',limit=10}={}){
 if(!['all',...DOMAINS.map(d=>d[0])].includes(domain)||![5,10,20].includes(limit)||!report?.available||!Array.isArray(report.again))throw Error('集中復習条件不正');
 const items=report.again.filter(r=>domain==='all'||r.domain===domain);
 return {available:items.length,cards:items.slice(0,limit).map(r=>r.card)};
}
