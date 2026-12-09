// 受検日から固定STEPの残りを逆算。習得済みと学習済みを混同しない。
const DAY=86400000;
export const STUDY_PATTERNS=Object.freeze({daily:'毎日',weekdays:'平日',six:'週6日（日曜休み）'});
export const RESERVE_OPTIONS=Object.freeze([0,7,14]);
export function dateOrdinal(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const [y,m,d]=value.split('-').map(Number),date=new Date(0);
  date.setUTCFullYear(y,m-1,d);date.setUTCHours(0,0,0,0);
  if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)return null;
  return Math.floor(date.getTime()/DAY);
}
function todayOrdinal(date){return dateOrdinal([date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-'));}
function isoDay(n){return new Date(n*DAY).toISOString().slice(0,10);}
function isStudyDay(n,pattern){const weekday=new Date(n*DAY).getUTCDay();return pattern==='weekdays'?weekday>=1&&weekday<=5:pattern==='six'?weekday!==0:true;}
export function countStudyDays(start,end,pattern='daily'){
  const n=Math.max(0,end-start);if(!n)return 0;
  const week=pattern==='weekdays'?5:pattern==='six'?6:7;
  const full=Math.floor(n/7),tail=n%7;let result=full*week;
  for(let i=0;i<tail;i++)if(isStudyDay(start+i,pattern))result++;
  return result;
}
export function getRemainingSteps(items,state={}){
  const completed=Math.max(0,Math.floor(Number(state.learning?.completedSteps)||0));
  const groups=new Map();
  for(const item of items||[]){
    const step=Number(item.step);if(!Number.isInteger(step)||step<1)continue;
    groups.set(step,(groups.get(step)||0)+1);
  }
  const all=[...groups.entries()].sort((a,b)=>a[0]-b[0]);
  return {totalSteps:all.length,completedSteps:all.filter(([n])=>n<=completed).length,remaining:all.filter(([n])=>n>completed).map(([id,chars])=>({id,chars})),unassigned:(items||[]).length-all.reduce((s,[,n])=>s+n,0)};
}
export function buildExamPlan(items,state={},options={}){
  const progress=getRemainingSteps(items,state),remainingChars=progress.remaining.reduce((s,x)=>s+x.chars,0),remainingSteps=progress.remaining.length;
  const date=options.now instanceof Date?options.now:new Date(),today=todayOrdinal(date);
  const exam=dateOrdinal(state.examDate),reserve=RESERVE_OPTIONS.includes(Number(options.reserve))?Number(options.reserve):7;
  const pattern=Object.prototype.hasOwnProperty.call(STUDY_PATTERNS,options.pattern)?options.pattern:'daily';
  const base={...progress,remainingSteps,remainingChars,pattern,reserve,examDate:state.examDate||'',examDateCustomized:state.settings?.examDateCustomized===true,daysUntil:null,newStudyDays:0,reviewDays:0,paceSteps:null,paceChars:null,firstPhaseEnd:null,status:'unset',nextStep:progress.remaining[0]||null};
  if(exam===null||today===null)return base;
  const daysUntil=exam-today;if(daysUntil<=0)return {...base,daysUntil,status:daysUntil===0?'today':'past'};
  const boundary=Math.max(today,exam-reserve),doneToday=state.learning?.today?.date===isoDay(today)&&state.learning.today.newStepDone===true;
  const start=today+(doneToday?1:0);
  const newStudyDays=countStudyDays(start,boundary,pattern),reviewDays=countStudyDays(boundary,exam,pattern);
  const firstPhaseEnd=boundary>today?isoDay(boundary-1):null;
  const info={...base,daysUntil,newStudyDays,reviewDays,firstPhaseEnd};
  if(progress.unassigned)return {...info,status:'unassigned'};
  if(!remainingSteps)return {...info,status:'review-only'};
  if(!newStudyDays)return {...info,status:'no-study-days'};
  return {...info,status:'ready',paceSteps:Math.ceil(remainingSteps/newStudyDays),paceChars:Math.ceil(remainingChars/newStudyDays)};
}

// 受検日は任意。本人が保存した日付は過去日でも表示し、期限切れの既定値だけを外す。
export function examDateStatus(value, now = new Date()){
 const exam=dateOrdinal(value),today=todayOrdinal(now);
 if(exam===null||today===null)return {status:'unset',days:null,date:''};
 const days=exam-today;
 return {status:days<0?'past':days===0?'today':'future',days,date:value};
}
export function chooseExamDate(state,defaultDate,now=new Date()){
 if(state?.settings?.examDateCustomized===true)return state.examDate||'';
 const planned=examDateStatus(defaultDate,now);
 return planned.status==='future'||planned.status==='today'?planned.date:'';
}
