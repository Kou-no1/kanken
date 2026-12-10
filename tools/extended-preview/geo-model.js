// 地名・国名の当て字を既存の学習カードに索引付けする。カードIDと復習記録を共用する。
export function geoIndex(data,special,reference,grade){
 const m=data?.metadata;
 if(!['pre1','one'].includes(grade)||m?.version!==1||m.gradeScopeVerified!==false||m.releaseStatus!=='development-only'||!Array.isArray(data.grades?.[grade])||!Array.isArray(special?.items))throw Error('地名資料不正');
 const rows=new Map(special.items.map(r=>[r.word,r])),byId=new Map(reference.map(q=>[q.id,q])),ids=new Set(),words=new Set();
 for(const r of data.grades[grade]){
  const s=rows.get(r.word);
  if(!s?.ateji||words.has(r.word)||JSON.stringify(s.readings)!==JSON.stringify(r.readings)||JSON.stringify(s.sourceIds)!==JSON.stringify(r.sourceIds))throw Error('地名の辞書照合不正 '+r.word);
  const id='extended-'+grade+'-'+(s.reuse?'vocab':'special')+'-read-'+s.id,q=byId.get(id);
  if(!q||q.word!==r.word||q.sourceEvidence!=='jmdict'||q.answer!==s.readings.join('、')||JSON.stringify(q.sourceIds)!==JSON.stringify(s.sourceIds))throw Error('地名カード不正 '+r.word);
  if(ids.has(id))throw Error('地名カード重複');
  words.add(r.word);ids.add(id);
 }
 return {ids,metrics:{words:words.size,reused:ids.size}};
}
