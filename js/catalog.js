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
  const available=Array.isArray(pools[field.id]);
  const items=available?pools[field.id]:[];
  const drafts=items.filter(q=>['original-draft','original-reading-draft'].includes(q.sourceEvidence)||q.sourceConfidence==='check'||q.needsReview).length;
  return {id:field.id,label:field.label,count:available?items.length:null,drafts:available?drafts:null,required:field.count,short:available&&items.length<field.count,available};
 });
}

// 読みは対象字と熟語内の字、書き取りは正答として指定された対象字だけを数える。
export function characterCoverage(kanji,pools){
 const chars=[...new Set((kanji||[]).map(x=>x.char).filter(Boolean))],scope=new Set(chars);
 const reading=new Set(),writing=new Set();
 for(const q of Array.isArray(pools.yomi)?pools.yomi:[]){
   if(q?.answer==null||q?.answer==='')continue;
   for(const c of [...Array.from(String(q.word||'')),q.targetChar])if(scope.has(c))reading.add(c);
 }
 for(const q of Array.isArray(pools.kakitori)?pools.kakitori:[]){
   if(!scope.has(q?.targetChar))continue;
   const answers=Array.isArray(q.answer)?q.answer:[q.answer];
   if(answers.some(a=>Array.from(String(a??'')).includes(q.targetChar)))writing.add(q.targetChar);
 }
 const make=(key,covered)=>Array.isArray(pools[key])?{count:covered.size,total:chars.length,missing:chars.filter(c=>!covered.has(c))}:null;
 return {reading:make('yomi',reading),writing:make('kakitori',writing)};
}
