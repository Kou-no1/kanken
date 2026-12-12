// 上位級の自己確認診断・分野別の復習計画。正式な正答率や合格予測には使用しない。
export const DOMAINS=[['character','漢字の音訓'],['word','語彙の読み'],['write','書き取り'],['idiom','四字熟語'],['special','特殊読み・国字'],['radical','部首・画数']];
export const MIN_SAMPLE=5;
export const BUDGETS=[10,20,30];
export const GOALS=[100,300,1000];
const DAY=86400000;
const order=(a,b)=>a<b?-1:a>b?1:0;
const isReference=q=>q&&['source-matched','dictionary-matched'].includes(q.reviewStatus)&&q.gradeScopeVerified===false;
export function domainFor(q,groups){
 if(!isReference(q))throw Error('診断対象外');
 if(q.field==='kokuji-read'||q.field==='kokuji-write'||q.field==='jukujikun'||q.field==='special-gikun'||q.field==='special-ateji'||groups?.get('special-gikun')?.has(q.id)||groups?.get('special-ateji')?.has(q.id))return 'special';
 if(q.field.startsWith('yoji-dict-'))return 'idiom';
 if(q.field==='dict-on'||q.field==='dict-kun')return 'character';
 if(q.field==='dict-radical'||q.field==='dict-strokes')return 'radical';
 if(q.field==='voc-read')return 'word';
 if(q.field==='voc-write')return 'write';
 throw Error('未分類の出典付きカード: '+q.field);
}
export function domainBuckets(pool){
 const buckets=new Map(DOMAINS.map(([id])=>[id,[]])),seen=new Set();
 for(const q of pool.reference){
  if(seen.has(q.id))throw Error('診断対象の重複');seen.add(q.id);
  buckets.get(domainFor(q,pool.specialGroups)).push(q);
 }
 return buckets;
}
export function domainStats(pool,state,now){
 const buckets=domainBuckets(pool);
 return DOMAINS.map(([id,label])=>{
  const cards=buckets.get(id);let seen=0,good=0,again=0,due=0;
  for(const q of cards){const r=state.ratings[q.id];if(!r)continue;seen++;if(r.rating==='good')good++;else again++;if(r.dueAt<=now)due++;}
  return {id,label,total:cards.length,seen,good,again,due,newCount:cards.length-seen,coverage:cards.length?Math.round(100*seen/cards.length):null,recall:seen>=MIN_SAMPLE?Math.round(100*good/seen):null};
 });
}
function hash(s){let h=2166136261;for(const c of s){h=Math.imul(h^c.codePointAt(0),16777619);}return h>>>0;}
export function diagnosticSample(pool,seed,perDomain=5){
 if(typeof seed!=='string'||![3,5].includes(perDomain))throw Error('診断条件不正');
 const buckets=domainBuckets(pool),out=[];
 for(const [id] of DOMAINS){
  const list=buckets.get(id).map(q=>({q,rank:hash(seed+'|'+q.id)})).sort((a,b)=>a.rank-b.rank||order(a.q.id,b.q.id));
  out.push(...list.slice(0,perDomain).map(x=>x.q));
 }
 return out;
}
export function diagnosticResult(pool,cards,ratings){
 if(!Array.isArray(cards)||!Array.isArray(ratings)||ratings.length>cards.length||new Set(cards.map(q=>q.id)).size!==cards.length||!ratings.every(r=>['good','again'].includes(r)))throw Error('診断結果不正');
 const rows=DOMAINS.map(([id,label])=>({id,label,asked:0,answered:0,good:0,again:0}));
 const lookup=new Map(rows.map(r=>[r.id,r]));
 cards.forEach((q,i)=>{if(!pool.byId.has(q.id))throw Error('診断対象外');const row=lookup.get(domainFor(q,pool.specialGroups));row.asked++;if(i<ratings.length){row.answered++;row[ratings[i]]++;}});
 return rows;
}
export function dailyPlan(pool,state,{budget=20,now=Date.now()}={}){
 if(!BUDGETS.includes(budget))throw Error('学習枚数不正');
 const buckets=domainBuckets(pool),stats=domainStats(pool,state,now),due=[],fresh=new Map(),out=[];
 for(const [id] of DOMAINS){
  const list=buckets.get(id),unused=[];
  for(const q of list){const r=state.ratings[q.id];if(!r)unused.push(q);else if(r.dueAt<=now)due.push(q);}
  // 新規は毎日、分野ごとに散らばるよう並べる。
  unused.sort((a,b)=>hash(Math.floor(now/DAY)+'|'+a.id)-hash(Math.floor(now/DAY)+'|'+b.id)||order(a.id,b.id));fresh.set(id,unused);
 }
 due.sort((a,b)=>Number(state.ratings[b.id].rating==='again')-Number(state.ratings[a.id].rating==='again')||state.ratings[a.id].dueAt-state.ratings[b.id].dueAt||order(a.id,b.id));
 out.push(...due.slice(0,budget));
 // まず再確認が多い分野、次にまだ診断材料の少ない分野を優先。以後は分野を巡回。
 const priority=[...stats].sort((a,b)=>b.again-a.again||Number(a.recall!==null)-Number(b.recall!==null)||(a.recall??0)-(b.recall??0)||(a.coverage??0)-(b.coverage??0)||order(a.id,b.id));
 const positions=new Map(priority.map(s=>[s.id,0]));
 while(out.length<budget){
  let added=false;
  for(const s of priority){const i=positions.get(s.id),q=fresh.get(s.id)[i];if(!q)continue;out.push(q);positions.set(s.id,i+1);added=true;if(out.length===budget)break;}
  if(!added)break;
 }
 const reviews=out.filter(q=>!!state.ratings[q.id]).length;
 return {cards:out,reviews,newCards:out.length-reviews,dueRemaining:Math.max(0,due.length-reviews),dueTotal:due.length};
}
export function calendarDay(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;
 const [y,m,d]=s.split('-').map(Number);
 if(y<2000||y>2100)return null;
 const date=new Date(Date.UTC(y,m-1,d));
 return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d?date.getTime()/DAY:null;
}
export function localDate(now=new Date()){
 return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
}
export function planSettingsKey(grade){if(!['pre1','one'].includes(grade))throw Error('級不正');return 'kanken_extended_'+grade+'_plan_v1';}
export function defaultSettings(grade){planSettingsKey(grade);return {version:1,grade,examDate:'',budget:20,goal:300};}
export function parseSettings(raw,grade){
 if(raw===null||raw===undefined)return defaultSettings(grade);
 const s=JSON.parse(raw);
 if(!s||s.version!==1||s.grade!==grade||!BUDGETS.includes(s.budget)||!GOALS.includes(s.goal)||typeof s.examDate!=='string'||s.examDate!==''&&calendarDay(s.examDate)===null)throw Error('学習計画の保存形式不正');
 return {version:1,grade,examDate:s.examDate,budget:s.budget,goal:s.goal};
}
export function scheduleEstimate(settings,today,newCount){
 const start=calendarDay(today),end=calendarDay(settings.examDate);
 if(start===null||!Number.isSafeInteger(newCount)||newCount<0||!BUDGETS.includes(settings.budget)||!GOALS.includes(settings.goal))throw Error('計画条件不正');
 const target=Math.min(settings.goal,newCount);
 if(!settings.examDate)return {status:'unset',target};
 if(end===null)throw Error('受検日不正');
 const days=end-start;
 if(days<=0)return {status:'elapsed',days:0,target};
 const minimumNewPerDay=Math.ceil(target/days),capacity=days*settings.budget;
 return {status:'active',target,days,minimumNewPerDay,capacity,possible:capacity>=target,remainingCapacity:Math.max(0,capacity-target)};
}
