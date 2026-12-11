// 四字熟語の辞書参照・独自編集資料を完全一致で接続し、学習目的別に整理する。
export const YOJI_FILTERS={all:'すべて',story:'故事・由来',structure:'二字ずつの構成',compare:'似た熟語の使い分け'};
const fields={read:'yoji-dict-read',write:'yoji-dict-write',meaning:'yoji-meaning',context:'yoji-context',recall:'yoji-recall',structure:'yoji-structure',story:'yoji-origin'};
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const text=s=>typeof s==='string'&&s.trim()===s&&s.length>0;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const exactIds=ids=>Array.isArray(ids)&&ids.length&&ids.every(x=>typeof x==='string'&&/^\d+$/.test(x))&&new Set(ids).size===ids.length?[...ids].sort(cmp).join(','):null;
const normalize=s=>Array.from(s.normalize('NFKC')).map(c=>c>='ァ'&&c<='ヶ'?String.fromCodePoint(c.codePointAt(0)-96):c).join('');
export function buildYojiStudio(pool,grade){
 if(!['pre1','one'].includes(grade)||!Array.isArray(pool?.reference)||!Array.isArray(pool?.drafts))throw Error('四字熟語研究室の条件不正');
 const refPrefix='extended-'+grade+'-',draftPrefix='extended-'+(grade==='pre1'?'1.5':'1')+'-',seen=new Set(),rows=new Map(),drafts=[],pairs=new Map();
 const validate=(q,draft)=>{
  const ids=exactIds(q.sourceIds);
  if(!text(q.id)||!q.id.startsWith(draft?draftPrefix:refPrefix)||seen.has(q.id)||!text(q.word)||Array.from(q.word).length!==4||!text(q.prompt)||!text(q.answer)||q.gradeScopeVerified!==false||q.reviewStatus!==(draft?'unreviewed':'source-matched')||q.sourceEvidence!==(draft?'editorial-draft':'jmdict')||!ids)throw Error('四字熟語資料不正 '+q.id);
  seen.add(q.id);return ids;
 };
 for(const q of pool.reference){
  if(!q||![fields.read,fields.write].includes(q.field))continue;
  const ids=validate(q,false);
  if(!rows.has(q.word))rows.set(q.word,{word:q.word,ids,cards:{},pairs:[]});
  const r=rows.get(q.word),key=q.field===fields.read?'read':'write';
  if(r.ids!==ids||has(r.cards,key))throw Error('四字熟語辞書参照不一致 '+q.word);
  r.cards[key]=q;
 }
 const draftKeys=Object.entries(fields).filter(([k])=>!['read','write'].includes(k));
 for(const q of pool.drafts){
  if(!q||![...draftKeys.map(([,f])=>f),'yoji-choice','yoji-compare'].includes(q.field))continue;
  const ids=validate(q,true),r=rows.get(q.word);
  if(!r?.cards.read||r.ids!==ids)continue;
  if(['yoji-compare','yoji-choice'].includes(q.field)){drafts.push(q);continue;}
  const key=draftKeys.find(([,f])=>q.field===f)[0];
  if(has(r.cards,key))throw Error('四字熟語の編集資料重複 '+q.word+' '+key);
  r.cards[key]=q;
 }
 const usable=new Map([...rows].filter(([,r])=>r.cards.read&&r.cards.meaning&&r.cards.context&&r.cards.recall));
 for(const q of drafts){
  const match=q.id.match(/-yoji-deep-([a-z-]+)-(compare|a|b)$/);
  if(!match)throw Error('比較資料のID不正 '+q.id);
  const [,key,slot]=match;
  if(q.field!==(slot==='compare'?'yoji-compare':'yoji-choice'))throw Error('比較資料の形式不正 '+q.id);
  if(!pairs.has(key))pairs.set(key,{key});
  const pair=pairs.get(key);if(has(pair,slot))throw Error('比較資料の重複 '+q.id);pair[slot]=q;
 }
 let pairCount=0;
 for(const p of pairs.values()){
  if(!p.a||!p.b||!p.compare)continue;
  const a=usable.get(p.a.word),b=usable.get(p.b.word);
  if(!a||!b)continue;
  const validChoice=q=>q.mode==='choice'&&Array.isArray(q.options)&&q.options.length===2&&new Set(q.options).size===2&&q.options.includes(a.word)&&q.options.includes(b.word)&&q.answer===q.word&&!q.options.some(w=>q.prompt.includes(w));
  if(a===b||p.compare.word!==a.word||!validChoice(p.a)||!validChoice(p.b))throw Error('比較資料の対応不正 '+p.key);
  const pair={id:p.key,words:[a.word,b.word],cards:[p.a,p.b,p.compare]};
  a.pairs.push(pair);b.pairs.push(pair);pairCount++;
 }
 const items=[...usable.values()].map(r=>({word:r.word,reading:r.cards.read.answer,cards:r.cards,pairs:r.pairs.sort((a,b)=>cmp(a.id,b.id))})).sort((a,b)=>cmp(a.word,b.word));
 return {items,dictionaryCount:[...rows.values()].filter(r=>r.cards.read).length,storyCount:items.filter(r=>r.cards.story).length,structureCount:items.filter(r=>r.cards.structure).length,pairCount};
}
export function searchYojiStudio(studio,{query='',filter='all',page=0,pageSize=6}={}){
 if(!Array.isArray(studio?.items)||typeof query!=='string'||Array.from(query).length>80||!has(YOJI_FILTERS,filter)||!Number.isSafeInteger(page)||page<0||!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>20)throw Error('四字熟語検索条件不正');
 const term=normalize(query.trim()),matches=studio.items.filter(r=>{
  if(filter==='story'&&!r.cards.story||filter==='structure'&&!r.cards.structure||filter==='compare'&&!r.pairs.length)return false;
  return !term||[r.word,r.reading,r.cards.meaning.answer,...r.pairs.flatMap(p=>p.words)].some(s=>normalize(s).includes(term));
 });
 const pages=Math.max(1,Math.ceil(matches.length/pageSize)),current=Math.min(page,pages-1);
 return {total:matches.length,pages,page:current,items:matches.slice(current*pageSize,(current+1)*pageSize)};
}
export function yojiStudyRoute(row,kind,pairId){
 if(!row?.cards?.read)throw Error('四字熟語の学習ルート不正');
 const c=row.cards;
 if(kind==='basic')return [c.read,c.write,c.meaning,c.context,c.recall].filter(Boolean);
 if(kind==='story')return c.story?[c.story,c.meaning,c.context]:[];
 if(kind==='structure')return c.structure?[c.structure,c.meaning,c.context]:[];
 if(kind==='compare')return row.pairs.find(p=>p.id===pairId)?.cards.slice()||[];
 throw Error('四字熟語の学習目的不正');
}
