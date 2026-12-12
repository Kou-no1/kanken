// 学習記録から分野横断の参考ドリルを選ぶ。予約・保存・採点状態を変更しない。
export function adaptiveAnswerKey(value){
 return Array.from(String(value??'')).map(c=>c>='ァ'&&c<='ヶ'?String.fromCodePoint(c.codePointAt(0)-96):c).join('').normalize('NFKC').replace(/[\s・,，。．]/g,'').trim();
}

export function adaptiveQuestionKind(q,field){
 if(!q||typeof q.id!=='string'||!q.id||q.field!==field||typeof q.prompt!=='string'||!q.prompt.trim()||q.prompt.length>300||q.needsReview||q.sourceConfidence!=='high'||/draft|unverified|exclude/i.test(String(q.sourceEvidence||'')))return '';
 const answers=Array.isArray(q.answer)?q.answer:[q.answer];
 if(!answers.length||!answers.every(a=>typeof a==='string'&&adaptiveAnswerKey(a)&&Array.from(a).length<=60))return '';
 if(Array.isArray(q.choices)&&q.choices.length){
  if(q.choices.length<2||q.choices.length>8||!q.choices.every(c=>typeof c==='string'&&adaptiveAnswerKey(c)&&Array.from(c).length<=100))return '';
  const keys=q.choices.map(adaptiveAnswerKey),expected=new Set(answers.map(adaptiveAnswerKey));
  if(new Set(keys).size!==keys.length||keys.filter(x=>expected.has(x)).length!==1)return '';
  return 'choice';
 }
 if(q.mode==='choice')return '';
 if(q.mode==='kana'||field==='yomi')return answers.every(a=>/^[ぁ-ゖァ-ヶー]+$/u.test(a)&&Array.from(a).length<=20)?'kana':'';
 if(['handwrite','writing','correction'].includes(q.mode)&&answers.every(a=>Array.from(a).length<=12))return 'writing';
 return '';
}

export function confirmSchoolReadingChoice(pool,grade,kanji){
 if(!Number.isInteger(grade)||grade<5||grade>10)return pool;
 const master=new Map((kanji||[]).map(k=>[k.char,k]));
 return (pool||[]).map(q=>{
  if(!q||q.field!=='readChoice'||q.mode!=='choice'||q.sourceConfidence!=null||q.sourceEvidence!=null||q.needsReview||typeof q.id!=='string'||!new RegExp('^g'+grade+'-read-choice-\\d{4}$').test(q.id)||typeof q.word!=='string'||q.prompt!=='「'+q.word+'」の読みを選びなさい。')return q;
  const k=master.get(q.targetChar);
  if(!k||!q.word.includes(k.char)||typeof q.answer!=='string')return q;
  const rows=(k.words||[]).filter(w=>w.w===q.word&&w.confidence==='high'&&w.usableForQuestions===true&&!/draft|unverified|exclude/i.test(String(w.sourceEvidence||''))&&typeof w.reading==='string'&&w.reading);
  if(!rows.length||new Set(rows.map(w=>w.reading)).size!==1||rows[0].reading!==q.answer)return q;
  return {...q,sourceConfidence:'high',sourceEvidence:'school-master-exact-match'};
 });
}

export function adaptiveBlocked(state={}){
 return new Set([...(Array.isArray(state.retryQueue)?state.retryQueue:[]),...(Array.isArray(state.requireRelearn)?state.requireRelearn:[])].map(x=>x?.itemId).filter(x=>typeof x==='string'));
}

export function adaptiveDay(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}

export function adaptiveHistory(sessions,field){
 const rows=(Array.isArray(sessions)?sessions:[]).filter(s=>s?.type==='drill'&&s.field===field&&Number.isSafeInteger(s.count)&&s.count>0&&Number.isSafeInteger(s.correct)&&s.correct>=0&&s.correct<=s.count).slice(-3);
 const count=rows.reduce((n,s)=>n+s.count,0),correct=rows.reduce((n,s)=>n+s.correct,0);
 return {count,correct,accuracy:count>=10?correct/count:null};
}

export function adaptiveBucket(item,today){
 if(!item||(!(Number(item.seen)>0)&&!item.lastAnsweredAt&&!(Number(item.wrong)>0)&&!item.lastRating&&!(Number(item.level)>0)))return 'fresh';
 if(Number(item.level)<5&&(Number(item.wrong)>0||['wrong','again'].includes(item.lastRating)))return 'weak';
 if(typeof item.due==='string'&&item.due<=today)return 'due';
 return 'other';
}

export function buildAdaptivePlan(definitions,pools,state={},options={}){
 const mode=['balanced','review','fresh'].includes(options.mode)?options.mode:'balanced',limit=[5,10,20].includes(options.limit)?options.limit:10;
 const target=typeof options.field==='string'?options.field:'all',today=adaptiveDay(options.now instanceof Date?options.now:new Date()),reserved=adaptiveBlocked(state),excluded=new Set(options.excludeIds||[]);
 const fields=[],seen=new Set(),reservedItems=new Set(),sourceExcluded=new Set(),unavailable=[];
 const reasons={weak:'過去の誤答・惜しい記録',due:'通常復習の期限到来',fresh:'まだ練習していない',other:'定着を再確認'};
 for(const [index,def] of (definitions||[]).entries()){
  if(!def||typeof def.id!=='string'||target!=='all'&&target!==def.id)continue;
  if(!Array.isArray(pools?.[def.id])){unavailable.push(def.id);continue;}
  const queues={weak:[],due:[],fresh:[],other:[]};
  for(const q of pools[def.id]){
   if(!q||typeof q.id!=='string'||!q.id||seen.has(q.id))continue;
   const id='question:'+q.id,kind=adaptiveQuestionKind(q,def.id);
   if(reserved.has(id)){reservedItems.add(id);continue;}
   if(!kind){sourceExcluded.add(id);continue;}
   if(excluded.has(id))continue;
   seen.add(q.id);
   const item=state.srs?.[id],bucket=adaptiveBucket(item,today);
   queues[bucket].push({id,field:def.id,label:def.label,question:q,kind,bucket,reason:reasons[bucket],wrong:Math.max(0,Number(item?.wrong)||0),last:String(item?.lastAnsweredAt||''),due:String(item?.due||'')});
  }
  queues.weak.sort((a,b)=>b.wrong-a.wrong||a.last.localeCompare(b.last)||a.id.localeCompare(b.id));
  queues.due.sort((a,b)=>a.due.localeCompare(b.due)||a.last.localeCompare(b.last)||a.id.localeCompare(b.id));
  queues.other.sort((a,b)=>a.last.localeCompare(b.last)||a.id.localeCompare(b.id));
  const history=adaptiveHistory(state.stats?.sessions,def.id),counts=Object.fromEntries(Object.entries(queues).map(([k,v])=>[k,v.length]));
  fields.push({id:def.id,label:def.label,index,queues,counts,history,selected:0});
 }
 const patterns=mode==='review'?['weak','due']:mode==='fresh'?['fresh']:['weak','fresh','due','fresh','weak','due'];
 const allowed=mode==='review'?['weak','due']:mode==='fresh'?['fresh']:['weak','due','fresh','other'];
 const available=fields.reduce((n,f)=>n+allowed.reduce((m,k)=>m+f.counts[k],0),0),cards=[];
 function fieldOrder(a,b){
  const aa=a.history.accuracy,bb=b.history.accuracy;
  const priority=f=>f.history.accuracy!==null&&f.history.accuracy<.8?0:f.history.accuracy===null?1:2;
  return a.selected-b.selected||priority(a)-priority(b)||(aa??1)-(bb??1)||b.counts.weak-a.counts.weak||a.index-b.index;
 }
 for(let i=0;i<limit;i++){
  const preferred=patterns[i%patterns.length],order=[...new Set([preferred,...allowed])];
  let chosen=null;
  for(const bucket of order){
   const candidates=fields.filter(f=>f.queues[bucket].length).sort(fieldOrder);
   if(candidates.length){const field=candidates[0];chosen=field.queues[bucket].shift();field.selected++;break;}
  }
  if(!chosen)break;cards.push(chosen);
 }
 return {mode,limit,target,cards,available,reserved:reservedItems.size,sourceExcluded:sourceExcluded.size,unavailable,fields:fields.map(({id,label,counts,history,selected})=>({id,label,counts,history,selected}))};
}

export function summarizeAdaptiveResults(results){
 const rows=new Map();let automatic=0,correct=0,writing=0,good=0,again=0,wrong=0,skipped=0;
 for(const r of results||[]){
  if(r?.status==='skipped'){skipped++;continue;}
  if(!r||!['good','again','wrong'].includes(r.rating))continue;
  const row=rows.get(r.field)||{field:r.field,label:r.label,count:0,review:0};row.count++;
  if(r.kind==='writing'){writing++;if(r.rating==='good')good++;else if(r.rating==='again')again++;else wrong++;}
  else{automatic++;if(r.rating==='good')correct++;}
  if(r.rating!=='good')row.review++;
  rows.set(r.field,row);
 }
 return {automatic,correct,writing,good,again,wrong,skipped,rows:[...rows.values()].sort((a,b)=>b.review-a.review||a.label.localeCompare(b.label,'ja'))};
}
