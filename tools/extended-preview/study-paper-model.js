// 出典付き上位級教材から紙の学習セットを作る。独自例文・未校閲問題は対象外。
export function paperCandidates(pool,grade){
 if(!['pre1','one'].includes(grade)||!Array.isArray(pool?.reference)||!(pool.byId instanceof Map))throw Error('印刷教材の条件不正');
 const domains={'dict-on':'character','dict-kun':'character','dict-strokes':'radical','dict-radical':'radical','voc-read':'word','voc-write':'write','yoji-dict-read':'idiom','yoji-dict-write':'idiom','special-gikun':'special','special-ateji':'special','jukujikun':'special'};
 const ids=new Set(),out=[];
 const text=(s,max)=>typeof s==='string'&&s.trim()===s&&s.length>0&&Array.from(s).length<=max;
 for(const q of pool.reference){
  if(!q||typeof q.id!=='string'||ids.has(q.id)||pool.byId.get(q.id)!==q)throw Error('印刷候補のID不正');
  ids.add(q.id);
  if(!Object.hasOwn(domains,q.field))continue;
  const dict=q.sourceEvidence==='kanjidic2'&&q.reviewStatus==='dictionary-matched'&&q.field.startsWith('dict-');
  const jm=q.sourceEvidence==='jmdict'&&q.reviewStatus==='source-matched'&&['voc-read','voc-write','yoji-dict-read','yoji-dict-write','special-gikun','special-ateji'].includes(q.field);
  const joyo=q.sourceEvidence==='joyo-appendix'&&q.reviewStatus==='source-matched'&&q.field==='jukujikun';
  if(!(dict||jm||joyo)||q.gradeScopeVerified!==false)continue;
  if(!q.id.startsWith('extended-'+(joyo?(grade==='pre1'?'1.5':'1'):grade)+'-')||!text(q.word,30)||!text(q.prompt,150)||!text(q.answer,160))continue;
  if(jm&&(!Array.isArray(q.sourceIds)||!q.sourceIds.length||q.sourceIds.some(x=>typeof x!=='string'||!/^\d+$/.test(x))||new Set(q.sourceIds).size!==q.sourceIds.length))continue;
  const writing=q.field==='voc-write'||q.field==='yoji-dict-write';
  let solution=q.answer,fullAnswer=null;
  if(writing){
   // 問題の伏字から正確に一字を復元し、熟語全体を一字の解答欄に入れない。
   if(q.mode!=='writing'||q.answer!==q.word||q.prompt.includes(q.word))continue;
   const match=q.prompt.match(/「([^」]+)」/u);if(!match)continue;
   const mask=Array.from(match[1]),letters=Array.from(q.word),pos=mask.indexOf('□');
   if(pos<0||mask.lastIndexOf('□')!==pos||mask.length!==letters.length||mask.some((c,i)=>i!==pos&&c!==letters[i])||!/^\p{Script=Han}$/u.test(letters[pos])||mask.includes(letters[pos])||q.prompt.includes(letters[pos]))continue;
   solution=letters[pos];fullAnswer=q.word;
  }else if(!['flashcard','kana'].includes(q.mode)||q.prompt.includes(q.answer))continue;
  let domain=domains[q.field];
  // 辞書タグの共用カードは読みだけを特殊読みに振り分ける。書き取りは書き取りのまま。
  if(q.field==='voc-read'&&(pool.specialGroups?.get('special-gikun')?.has(q.id)||pool.specialGroups?.get('special-ateji')?.has(q.id)))domain='special';
  const source=dict?'KANJIDIC2':jm?'JMdict':'常用漢字表付表';
  out.push({id:q.id,word:q.word,domain,field:q.field,prompt:q.prompt,solution,fullAnswer,writing,source,sourceIds:jm?[...q.sourceIds]:[]});
 }
 return out;
}
export function makeStudyPaper(pool,grade,state,{domain='all',mode='basic',count=10,seed='initial',now=Date.now()}={}){
 const domains=['all','character','word','write','idiom','special','radical'];
 if(!domains.includes(domain)||!['basic','due','again'].includes(mode)||![5,10,20].includes(count)||typeof seed!=='string'||!seed||seed.length>100||!Number.isSafeInteger(now)||now<0||mode!=='basic'&&(!state||state.grade!==grade||!state.ratings||typeof state.ratings!=='object'||Array.isArray(state.ratings)))throw Error('印刷条件不正');
 const all=paperCandidates(pool,grade),hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0;};
 const order=(a,b)=>a<b?-1:a>b?1:0;
 const selected=all.filter(q=>{
  if(domain!=='all'&&q.domain!==domain)return false;
  if(mode==='basic')return true;
  const r=Object.hasOwn(state.ratings,q.id)?state.ratings[q.id]:null;
  if(!r)return false;
  if(!['good','again'].includes(r.rating)||!Number.isSafeInteger(r.dueAt)||r.dueAt<0)throw Error('復習記録の形式不正');
  return r.dueAt<=now&&(mode!=='again'||r.rating==='again');
 });
 selected.sort((a,b)=>{
  if(mode!=='basic'){const ar=state.ratings[a.id],br=state.ratings[b.id],diff=Number(br.rating==='again')-Number(ar.rating==='again')||ar.dueAt-br.dueAt;if(diff)return diff;}
  return hash(seed+'|'+a.id)-hash(seed+'|'+b.id)||order(a.id,b.id);
 });
 const words=new Set(),rows=[];
 for(const q of selected){if(words.has(q.word))continue;words.add(q.word);rows.push(q);}
 return {grade,domain,mode,count,seed,available:rows.length,rows:rows.slice(0,count),missing:Math.max(0,count-rows.length)};
}
