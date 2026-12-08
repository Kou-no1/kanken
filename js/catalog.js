// 検索・教材の整備状況を純粋関数として分離。
export function normalizeSearch(value) {
 return Array.from(String(value ?? '').normalize('NFKC').toLowerCase()).map(c=>c>='ァ'&&c<='ヶ'?String.fromCodePoint(c.codePointAt(0)-96):c).join('').replace(/[\s・-]/g,'');
}
export function searchKanji(items, query, mode='all', learned={}) {
 const needle=normalizeSearch(query);
 return items.filter(item=>{
  const known=Number(learned['kanji:'+item.char]?.level)>=5;
  if(mode==='known'&&!known || mode==='unknown'&&known)return false;
  if(!needle)return true;
  return [item.char,item.bushu,item.bushuName,...(item.on||[]),...(item.kun||[]),...(item.words||[]).flatMap(w=>[w.w,w.reading,w.r])].some(x=>normalizeSearch(x).includes(needle));
 });
}
export function summarizePools(fields,pools) {
 return fields.map(field=>{
  const items=pools[field.id]||[];
  const drafts=items.filter(q=>['original-draft','original-reading-draft'].includes(q.sourceEvidence)||q.sourceConfidence==='check'||q.needsReview).length;
  return {id:field.id,label:field.label,count:items.length,drafts,required:field.count,short:items.length<field.count};
 });
}
