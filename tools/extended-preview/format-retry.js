// 大問別練習の結果から解き直しを作る。初回答案・公式点数・保存領域は変更しない。
export function buildFormatRetry(plan,ratings,{mode='all',section=null}={}){
 if(!plan||!['pre1','one'].includes(plan.grade)||!Array.isArray(plan.rows)||!Array.isArray(plan.questions)||!Array.isArray(ratings)||ratings.length!==plan.questions.length||!ratings.every(r=>['good','again','blank'].includes(r))||!['all','again','blank'].includes(mode)||section!==null&&(!Number.isInteger(section)||!plan.rows.some(r=>r.section===section)))throw Error('解き直し条件不正');
 const byUnit=new Map(),ids=new Set();
 for(const row of plan.rows){
  if(!row||typeof row.id!=='string'||byUnit.has(row.id)||!Number.isInteger(row.section)||!Array.isArray(row.cards))throw Error('大問構成不正');
  byUnit.set(row.id,row);
 }
 const chosen=[];
 for(const [i,q] of plan.questions.entries()){
  const row=byUnit.get(q?.unit),card=q?.card;
  if(!row||q.section!==row.section||!card||typeof card.id!=='string'||!card.id||ids.has(card.id)||!row.cards.some(c=>c.id===card.id)||card.gradeScopeVerified!==false||!['source-matched','dictionary-matched','unreviewed'].includes(card.reviewStatus))throw Error('解き直し対象不正');
  ids.add(card.id);
  if((section===null||q.section===section)&&ratings[i]!=='good'&&(mode==='all'||ratings[i]===mode))chosen.push({...q,originalIndex:i,originalMark:ratings[i]});
 }
 const rows=plan.rows.flatMap(row=>{
  const cards=chosen.filter(q=>q.unit===row.id).map(q=>q.card);
  return cards.length?[{...row,count:cards.length,points:0,selected:cards.length,missing:0,cards,formatVerified:false}]:[];
 });
 return {grade:plan.grade,seed:plan.seed,sectionNumber:section,rows,questions:chosen,expected:chosen.length,officialPoints:0,missing:0,officialEquivalent:false,retry:{mode,section,originalMissing:plan.missing}};
}
export function retryRecovery(plan,ratings){
 if(!plan?.retry||!Array.isArray(plan.questions)||!Array.isArray(ratings)||ratings.length!==plan.questions.length||!ratings.every(r=>['good','again','blank'].includes(r)))throw Error('解き直し結果不正');
 const results={again:{total:0,good:0,again:0,blank:0},blank:{total:0,good:0,again:0,blank:0}};
 plan.questions.forEach((q,i)=>{
  if(!['again','blank'].includes(q.originalMark))throw Error('初回評価不正');
  const row=results[q.originalMark];row.total++;row[ratings[i]]++;
 });
 return results;
}
