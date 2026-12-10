// 練習検定と自己確認の記録を読み取り、受検直前の復習対象を組み立てる。
import {attempted} from './mock-model.js';
import {BUDGETS,calendarDay,localDate,domainFor,DOMAINS} from './diagnostic-model.js';
const order=(a,b)=>a<b?-1:a>b?1:0;
const DAY=86400000;
const labels=new Map(DOMAINS);
const reasons={wrong:'練習検定で要復習',blank:'練習検定で未解答',again:'学習で要再確認',due:'復習期限到来',future:'期間内に復習期限'};
const rank={wrong:0,again:1,blank:2,due:3,future:4};
export function reviewCandidates(pool,state,book,{now=Date.now(),today=localDate(new Date(now)),days=7}={}){
 const start=calendarDay(today);
 if(start===null||!Number.isSafeInteger(now)||now<0||!Number.isInteger(days)||days<1||days>7||!state||!state.ratings)throw Error('直前対策の条件不正');
 if(book&&book.grade!==state.grade)throw Error('履歴の級不一致');
 const history=new Map();
 // 完了済みの検定だけを対象にし、最新の結果を使用する。
 for(const run of book?.history||[]){
  if(run.phase!=='done')throw Error('未完了の履歴');
  for(const id of run.ids){
   if(!pool.byId.has(id))throw Error('未登録の履歴カード');
   const prior=history.get(id),kind=run.marks[id]==='good'?'good':attempted(run.responses[id])?'wrong':'blank';
   const record={at:run.completedAt,kind,misses:(prior?.misses||0)+(kind==='good'?0:1)};
   if(prior&&prior.at>record.at)history.set(id,{...prior,misses:record.misses});else history.set(id,record);
  }
 }
 const rows=[];
 for(const q of pool.reference){
  if(!pool.byId.has(q.id))throw Error('診断対象外');
  const h=history.get(q.id),r=state.ratings[q.id],mockPending=!!h&&h.kind!=='good'&&!(r?.rating==='good'&&r.lastAt>h.at);
  let reason=null,earliest=0;
  if(mockPending)reason=h.kind;
  else if(r?.rating==='again')reason='again';
  else if(r&&r.dueAt<=now)reason='due';
  else if(r){
   const date=calendarDay(localDate(new Date(r.dueAt)));
   if(date!==null){earliest=Math.max(1,date-start);if(earliest<days)reason='future';}
  }
  if(!reason)continue;
  const domain=domainFor(q,pool.specialGroups);
  rows.push({id:q.id,card:q,reason,label:reasons[reason],domain,domainLabel:labels.get(domain),earliest,mockPending,misses:h?.misses||0,lastMissAt:mockPending?h.at:0,dueAt:r?.dueAt??Number.MAX_SAFE_INTEGER});
 }
 rows.sort((a,b)=>rank[a.reason]-rank[b.reason]||b.misses-a.misses||b.lastMissAt-a.lastMissAt||a.dueAt-b.dueAt||order(a.id,b.id));
 return rows;
}
export function reviewWindow(today,examDate){
 const start=calendarDay(today);
 if(start===null)throw Error('今日の日付不正');
 if(examDate==='')return {status:'unset',days:7};
 const end=calendarDay(examDate);
 if(end===null)throw Error('受検日不正');
 const left=end-start;
 if(left<=0)return {status:'elapsed',days:7,left};
 if(left>7)return {status:'early',days:7,left};
 return {status:'final',days:left,left};
}
export function finalReviewPlan(pool,state,book,{now=Date.now(),today=localDate(new Date(now)),examDate='',budget=20}={}){
 if(!BUDGETS.includes(budget))throw Error('学習枚数不正');
 const window=reviewWindow(today,examDate),start=calendarDay(today);
 const rows=reviewCandidates(pool,state,book,{now,today,days:window.days});
 const schedule=Array.from({length:window.days},(_,i)=>({date:new Date((start+i)*DAY).toISOString().slice(0,10),cards:[]}));
 const overflow=[];
 // 一枚を一日に割り当てる。期限前には割り当てず、復習が成功した後の次の期限は予測しない。
 for(const r of rows){
  const day=schedule.find((d,i)=>i>=r.earliest&&d.cards.length<budget);
  if(day)day.cards.push(r);else overflow.push(r);
 }
 const mock=rows.filter(r=>r.mockPending),todayRows=schedule[0].cards;
 const counts=Object.fromEntries(Object.keys(reasons).map(k=>[k,rows.filter(r=>r.reason===k).length]));
 return {window,budget,rows,schedule,overflow,mock,todayRows,counts};
}
