// Phase 23–28: 既存記録を読む学習支援モデル。
export function explicitStudyKeys(q){
 const han=s=>typeof s==='string'&&/^\p{Script=Han}$/u.test(s);
 const char=han(q?.targetChar)?q.targetChar:han(q?.answerChar)&&q?.itemId?.startsWith('kanji:')?q.answerChar:'';
 return {char,word:typeof q?.word==='string'&&q.word.length<=30&&char&&q.word.includes(char)?q.word:''};
}

export function focusFieldCounts(questions){
 const counts=new Map();for(const q of questions||[])if(q&&typeof q.field==='string'&&q.field)counts.set(q.field,(counts.get(q.field)||0)+1);return counts;
}

export function selectRelatedQuestions(source,pool,limit=3){
 const keys=explicitStudyKeys(source);if(!keys.char)return [];
 const seen=new Set([source.id]),prompts=new Set([source.prompt]),rows=[];
 for(const q of pool||[]){
  if(!q||typeof q.id!=='string'||!q.id||seen.has(q.id)||prompts.has(q.prompt)||!['yomi','kakitori'].includes(q.field)||q.sourceConfidence!=='high'||q.needsReview||/draft|unverified|exclude/i.test(String(q.sourceEvidence||'')))continue;
  const k=explicitStudyKeys(q),answers=Array.isArray(q.answer)?q.answer:[q.answer];
  if(k.char!==keys.char||typeof q.prompt!=='string'||!q.prompt.trim()||!answers.length||!answers.every(a=>typeof a==='string'&&a.trim()))continue;
  seen.add(q.id);prompts.add(q.prompt);rows.push({...q,relatedKind:keys.word&&k.word===keys.word?'same-word':'same-character'});
 }
 rows.sort((a,b)=>Number(a.relatedKind==='same-word')-Number(b.relatedKind==='same-word')||Number(a.field===source.field)-Number(b.field===source.field)||a.id.localeCompare(b.id));
 return rows.slice(0,Math.max(0,Math.min(5,Number.isInteger(limit)?limit:3)));
}

export function localDateKey(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}

export function studyWeek(plan,state={},now=new Date()){
 if(!Number.isFinite(now.getTime()))return [];
 const rows=[],remaining=[...(plan.remaining||[])];
 for(let i=0;i<7;i++){
  const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i,12),day=localDateKey(d),weekday=d.getDay();
  if(plan.examDate&&day>=plan.examDate)break;
  const scheduled=plan.pattern==='weekdays'?weekday>=1&&weekday<=5:plan.pattern==='six'?weekday!==0:true;
  let action='rest',steps=[];
  if(scheduled){
   if(i===0&&state.learning?.today?.date===day&&state.learning.today.newStepDone===true)action='review';
   else if(plan.status==='ready'&&plan.firstPhaseEnd&&day<=plan.firstPhaseEnd&&remaining.length){action='step';steps=remaining.splice(0,Math.max(1,plan.paceSteps||1));}
   else if(['ready','review-only','no-study-days'].includes(plan.status))action='review';
   else action='optional';
  }
  rows.push({day,weekday,action,steps});
 }
 return rows;
}

export function summarizeFamilyReport(sessions,days=7,now=new Date()){
 const size=[7,14,30].includes(days)?days:7,end=localDateKey(now),start=localDateKey(new Date(now.getFullYear(),now.getMonth(),now.getDate()-size+1,12));
 const result={start,end,days:size,activeDays:0,sets:0,minutes:0,drillCount:0,drillCorrect:0,fields:[]},active=new Set(),fields=new Map();
 for(const s of Array.isArray(sessions)?sessions:[]){
  if(!s||typeof s.at!=='string'||!Number.isFinite(Date.parse(s.at))||!['drill','focus','review','retry24','step'].includes(s.type))continue;
  const day=localDateKey(new Date(s.at));if(day<start||day>end)continue;
  active.add(day);result.sets++;if(Number.isFinite(s.seconds)&&s.seconds>=0)result.minutes+=s.seconds/60;
  if(s.type!=='drill'||!Number.isInteger(s.count)||!Number.isInteger(s.correct)||s.count<=0||s.correct<0||s.correct>s.count)continue;
  result.drillCount+=s.count;result.drillCorrect+=s.correct;
  if(typeof s.field==='string'&&s.field){const f=fields.get(s.field)||{id:s.field,count:0,correct:0};f.count+=s.count;f.correct+=s.correct;fields.set(s.field,f);}
 }
 result.activeDays=active.size;result.minutes=Math.round(result.minutes);result.fields=[...fields.values()].sort((a,b)=>b.count-a.count||a.id.localeCompare(b.id));return result;
}

export function worksheetTargets(questions,eligible){
 const counts=new Map();for(const q of questions||[]){if(!eligible(q))continue;const char=explicitStudyKeys(q).char;if(char)counts.set(char,(counts.get(char)||0)+1);}
 return [...counts.entries()].map(([char,count])=>({char,count})).sort((a,b)=>b.count-a.count||a.char.localeCompare(b.char,'ja'));
}
