// 分野別学習の選定・集計。既存の級別保存と24時間リトライを維持する。
export function localDay(date=new Date()){
 return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}

export function blockedIds(state={}){
 return new Set([...(Array.isArray(state.retryQueue)?state.retryQueue:[]),...(Array.isArray(state.requireRelearn)?state.requireRelearn:[])].map(x=>x?.itemId).filter(Boolean));
}

export function questionBuckets(pool,state={},date=new Date()){
 const blocked=blockedIds(state),today=localDay(date),seen=new Set(),buckets={weak:[],fresh:[],due:[],other:[],blocked:0,total:0};
 for(const q of pool||[]){
  if(!q||typeof q.id!=='string'||!q.id||seen.has(q.id))continue;
  seen.add(q.id);buckets.total++;
  const id='question:'+q.id,item=state.srs?.[id];
  if(blocked.has(id)){buckets.blocked++;continue;}
  if(!item||(!(Number(item.seen)>0)&&!item.lastAnsweredAt&&!(Number(item.wrong)>0)&&!item.lastRating&&!(Number(item.level)>0))){buckets.fresh.push(q);continue;}
  if(Number(item.level)<5&&(Number(item.wrong)>0||['wrong','again'].includes(item.lastRating))){buckets.weak.push(q);continue;}
  if(typeof item.due==='string'&&item.due<=today){buckets.due.push(q);continue;}
  buckets.other.push(q);
 }
 const item=q=>state.srs?.['question:'+q.id]||{};
 const order=(a,b)=>String(item(a).lastAnsweredAt||'').localeCompare(String(item(b).lastAnsweredAt||''))||a.id.localeCompare(b.id);
 buckets.weak.sort((a,b)=>Number(['wrong','again'].includes(item(b).lastRating))-Number(['wrong','again'].includes(item(a).lastRating))||(Number(item(b).wrong)||0)-(Number(item(a).wrong)||0)||order(a,b));
 buckets.due.sort((a,b)=>String(item(a).due).localeCompare(String(item(b).due))||order(a,b));
 buckets.other.sort(order);
 return buckets;
}

export function selectDrillQuestions(pool,state={},mode='mixed',limit=10,date=new Date()){
 const max=[5,10,20].includes(Number(limit))?Number(limit):10,b=questionBuckets(pool,state,date);
 if(mode==='fresh')return b.fresh.slice(0,max);
 if(mode==='weak')return b.weak.slice(0,max);
 // 苦手・未練習・期限到来を交互に。足りない時だけその他の問題を補う。
 const selected=[];
 for(let i=0;i<Math.max(b.weak.length,b.fresh.length,b.due.length)&&selected.length<max;i++){
  for(const bucket of [b.weak,b.fresh,b.due])if(bucket[i]&&selected.length<max)selected.push(bucket[i]);
 }
 return [...selected,...b.other.slice(0,Math.max(0,max-selected.length))].slice(0,max);
}

export function summarizeDrillField(sessions,fieldId){
 const recent=(Array.isArray(sessions)?sessions:[]).filter(s=>s&&s.type==='drill'&&s.field===fieldId&&Number.isInteger(s.count)&&s.count>0&&Number.isInteger(s.correct)&&s.correct>=0&&s.correct<=s.count).slice(-3);
 const answered=recent.reduce((sum,s)=>sum+s.count,0),correct=recent.reduce((sum,s)=>sum+s.correct,0);
 return {sets:recent.length,answered,correct,accuracy:answered>=10?correct/answered:null};
}

export function recommendDrillField(fields,pools,state={},mode='mixed',date=new Date()){
 const candidates=(fields||[]).map((f,index)=>{
  const list=pools[f.id];if(!Array.isArray(list))return null;
  const b=questionBuckets(list,state,date);
  const size=mode==='fresh'?b.fresh.length:mode==='weak'?b.weak.length:b.total-b.blocked;
  if(!size)return null;
  return {id:f.id,label:f.label,index,size,weak:b.weak.length,fresh:b.fresh.length,history:summarizeDrillField(state.stats?.sessions,f.id)};
 }).filter(Boolean);
 if(!candidates.length)return null;
 if(mode==='weak'){
  candidates.sort((a,b)=>b.weak-a.weak||a.index-b.index);
  return {...candidates[0],reason:'練習できる苦手問題が'+candidates[0].weak+'問あります。'};
 }
 if(mode==='fresh'){
  candidates.sort((a,b)=>Number(a.history.answered>0)-Number(b.history.answered>0)||b.fresh-a.fresh||a.index-b.index);
  return {...candidates[0],reason:'未練習の問題が'+candidates[0].fresh+'問あります。'};
 }
 const weak=candidates.filter(x=>x.history.accuracy!==null&&x.history.accuracy<.8);
 if(weak.length){weak.sort((a,b)=>a.history.accuracy-b.history.accuracy||b.history.answered-a.history.answered||a.index-b.index);const f=weak[0];return {...f,reason:'直近最大3セットの正答率が'+Math.round(f.history.accuracy*100)+'％でした。'};}
 const first=candidates.find(x=>x.history.accuracy===null&&x.fresh>0);
 if(first)return {...first,reason:'この分野の学習記録を増やしてみましょう。'};
 candidates.sort((a,b)=>b.weak-a.weak||b.fresh-a.fresh||a.index-b.index);
 const f=candidates[0];
 return {...f,reason:f.weak?'苦手問題を含めて練習できます。':'定着を確認するための練習です。'};
}

export function drillAnswerPolicy(state,itemId,rating,date=new Date()){
 if(blockedIds(state).has(itemId))return 'blocked';
 const item=state.srs?.[itemId];
 if(!item||rating==='wrong'||!item.due||item.due<=localDay(date))return 'record';
 return 'practice-only';
}

export function badgeEligible(mode,limit,actual){
 return mode==='mixed'&&Number(limit)===10&&Number(actual)===10;
}
