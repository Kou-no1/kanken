// 練習検定の教材・中断記録・振り返りを純粋関数で検査する。
export function inspectMockPools(config,pools){
 const fields=(Array.isArray(config?.fields)?config.fields:[]).map(f=>{
  const data=pools?.[f.id],loaded=Array.isArray(data);
  const valid=loaded?[...new Map(data.filter(q=>q&&typeof q.id==='string'&&q.id).map(q=>[q.id,q])).values()]:[];
  const required=Math.max(0,Math.trunc(Number(f.questionCount)||0)), points=Math.max(0,Number(f.pointsPerQuestion)||0);
  const available=loaded?valid.length:null, planned=loaded?Math.min(required,available):null;
  return {id:f.id,label:f.name||f.id,required,available,planned,points,flags:loaded?valid.filter(q=>q.needsReview||q.sourceConfidence==='check'||['original-draft','original-reading-draft'].includes(q.sourceEvidence)).length:null};
 });
 return {fields,required:fields.reduce((s,f)=>s+f.required,0),planned:fields.reduce((s,f)=>s+(f.planned||0),0),plannedPoints:fields.reduce((s,f)=>s+(f.planned||0)*f.points,0),missing:fields.filter(f=>f.available===null).length,short:fields.filter(f=>f.available!==null&&f.planned<f.required).length,scopeVerified:config?.gradeReadingScopeVerified!==false};
}

export function checkSavedMock(saved,questions){
 if(!saved||!Array.isArray(saved.questionRefs)||!saved.questionRefs.length)return 'missing-refs';
 const refs=saved.questionRefs;
 if(!Array.isArray(questions)||questions.length!==refs.length)return 'unavailable';
 const keys=new Set();
 for(let i=0;i<refs.length;i++){
  const q=questions[i],ref=refs[i],key=ref?.field+':'+ref?.id;
  if(!ref||!q||q.field!==ref.field||q.id!==ref.id||keys.has(key))return 'unavailable';
  keys.add(key);
 }
 const index=Number(saved.index);
 if(!Number.isInteger(index)||index<0||index>=questions.length)return 'invalid-progress';
 const results=Array.isArray(saved.results)?saved.results:[];
 if(results.length!==index+(saved.answered?1:0)&&results.length!==index+1)return 'invalid-progress';
 for(let i=0;i<results.length;i++){
  if(!results[i]||results[i].itemId!==questions[i]?.id||results[i].field!==questions[i]?.field||typeof results[i].correct!=='boolean')return 'invalid-progress';
 }
 if(typeof saved.remainingSeconds!=='number'||!Number.isFinite(saved.remainingSeconds)||saved.remainingSeconds<0)return 'invalid-progress';
 return 'ready';
}

export function buildMockReview(questions,results){
 const map=new Map((Array.isArray(results)?results:[]).filter(r=>r&&typeof r.itemId==='string'&&typeof r.field==='string').map(r=>[r.field+':'+r.itemId,r]));
 return (Array.isArray(questions)?questions:[]).map((q,index)=>{
  const result=map.get(q.field+':'+q.id);
  return {number:index+1,field:q.field,prompt:q.prompt||'',answer:Array.isArray(q.answer)?q.answer:[q.answer],explanation:q.explanation||'',given:result?.given,status:!result?'unanswered':result.correct?'correct':'wrong',draft:['original-draft','original-reading-draft'].includes(q.sourceEvidence)||Boolean(q.needsReview)};
 }).filter(x=>x.status!=='correct');
}

export function remainingAt(deadline,now){return Math.max(0,Math.ceil((deadline-now)/1000));}
