// 誤答振り返りの表示データを組み立てる。
import {explicitStudyKeys} from './recovery-lab.js';
// 初回の誤答・自己評価と解き直しを分けて表示する。保存・採点は行わない。
const ratingLabel = {good:'○ 完璧',again:'△ 惜しい',wrong:'× まだ'};
function text(value){return typeof value==='string'?value:'';}
export function buildDrillReview({fieldId,questions,baseCount,results,readingScopeUnverified}){
  const base=(Array.isArray(questions)?questions:[]).slice(0,baseCount);
  const first=new Map(),retries=new Map(),seen=new Set();
  for(const result of (Array.isArray(results)?results:[])){
    if(!result||typeof result.itemId!=='string'||typeof result.correct!=='boolean')continue;
    const target=result.isImmediateRetry?retries:first;
    if(!target.has(result.itemId))target.set(result.itemId,result);
  }
  const rows=[];
  for(const [index,q] of base.entries()){
    if(!q||typeof q.id!=='string'||seen.has(q.id))continue;
    seen.add(q.id);
    const attempt=first.get(q.id);
    if(!attempt||attempt.correct)continue;
    const retry=retries.get(q.id);
    const writing=!(Array.isArray(q.choices)&&q.choices.length)&&fieldId!=='yomi'&&q.mode!=='kana';
    const answers=[...new Set((Array.isArray(q.answer)?q.answer:[q.answer]).filter(a=>typeof a==='string'&&a.trim()))];
    rows.push({
      id:q.id,field:fieldId,...explicitStudyKeys(q),number:index+1,instruction:text(q.instruction),prompt:text(q.prompt),context:text(q.context),
      given:writing?(ratingLabel[attempt.rating]||'自己評価の記録なし'):text(attempt.given),
      writing,answers,explanation:text(q.explanation),
      firstLabel:attempt.rating==='again'?'惜しい':'もう一度',
      retryState:retry?(retry.correct?'resolved':'incorrect'):'not-attempted',
      retryLabel:retry?(retry.correct?(writing?'解き直し：自己評価○':'解き直し：正解'):(retry.rating==='again'?'解き直し：惜しい':'解き直し：もう一度')):'解き直し：未実施',
      draft:['original-draft','original-reading-draft'].includes(q.sourceEvidence),
      needsReview:q.needsReview===true,
      readingScopeUnverified:readingScopeUnverified===true&&['yomi','doon','okurigana','kakitori','sameReading','onkun','readChoice','addYomi'].includes(fieldId)
    });
  }
  return rows;
}

 // 初回の誤答だけが対象。解き直し○は今回の結果であり、習得や復習予約の解除ではない。
export function summarizeDrillReview(rows){
  const summary={all:0,pending:0,resolved:0};
  for(const row of rows){
    summary.all++;
    summary[row.retryState==='resolved'?'resolved':'pending']++;
  }
  return summary;
}
export function filterDrillReview(rows,filter){
  if(filter==='pending')return rows.filter(row=>row.retryState!=='resolved');
  if(filter==='resolved')return rows.filter(row=>row.retryState==='resolved');
  return rows.slice();
}
