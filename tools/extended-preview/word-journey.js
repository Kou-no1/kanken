// 既存の辞書と校閲前の意味・用例を、級・表記・出典IDの完全一致で接続する。保存や採点は行わない。
import {WORD_THEMES,wordTheme} from './word-themes.js';
export function buildWordJourneys(pool,grade){
 if(!['pre1','one'].includes(grade)||!Array.isArray(pool?.reference)||!Array.isArray(pool?.drafts))throw Error('語彙学習の条件不正');
 const referencePrefix='extended-'+grade+'-',draftPrefix='extended-'+(grade==='pre1'?'1.5':'1')+'-';
 const referenceFields=['voc-read','voc-write','yoji-dict-read','yoji-dict-write'];
 const draftFields=['yoji-meaning','voc-meaning','yoji-context','yoji-recall','voc-recall','yoji-structure','yoji-origin','passage-read','passage-write'];
 const refs=new Map(),drafts=new Map(),seen=new Set();
 const order=(a,b)=>a<b?-1:a>b?1:0;
 const exactIds=ids=>Array.isArray(ids)&&ids.length&&ids.every(id=>typeof id==='string'&&/^\d+$/.test(id))&&new Set(ids).size===ids.length?[...ids].sort(order).join(','):null;
 for(const [list,fields,prefix,isDraft] of [[pool.reference,referenceFields,referencePrefix,false],[pool.drafts,draftFields,draftPrefix,true]]){
  for(const q of list){
   if(!q||!fields.includes(q.field))continue;
   if(typeof q.id!=='string'||!q.id.startsWith(prefix)||seen.has(q.id)||typeof q.word!=='string'||!q.word.trim()||q.gradeScopeVerified!==false||q.reviewStatus!==(isDraft?'unreviewed':'source-matched')||q.sourceEvidence!==(isDraft?'editorial-draft':'jmdict')||typeof q.prompt!=='string'||!q.prompt.trim()||typeof q.answer!=='string'||!q.answer.trim())throw Error('語彙学習カード不正');
   seen.add(q.id);
   const ids=exactIds(q.sourceIds);
   if(!ids)throw Error('語彙学習の辞書根拠不正');
   const key=JSON.stringify([q.word,ids]),map=isDraft?drafts:refs;
   if(!map.has(key))map.set(key,[]);
   map.get(key).push(q);
  }
 }
 const out=[];
 for(const [key,list] of refs){
  const connected=drafts.get(key)||[];
  if(!connected.length)continue;
  const sorted=a=>[...a].sort((a,b)=>order(a.id,b.id));
  const get=(cards,fields)=>fields.map(field=>sorted(cards.filter(q=>q.field===field))[0]).find(Boolean);
  const read=get(list,['yoji-dict-read','voc-read']);
  if(!read)continue;
  const write=get(list,['yoji-dict-write','voc-write'])||get(connected,['passage-write']);
  const meaning=get(connected,['yoji-meaning','voc-meaning']);
  const context=get(connected,['yoji-context','passage-read']);
  const recall=get(connected,['yoji-recall','voc-recall']);
  const advanced=get(connected,['yoji-origin','yoji-structure']);
  const steps=[['read','読み',read],['write','書き取り',write],['meaning','意味',meaning],['context','文脈・用例',context],['recall','意味から思い出す',recall],['advanced','故事・構成',advanced]].filter(x=>x[2]).map(([id,label,card])=>({id,label,card}));
  if(!steps.some(s=>s.card.reviewStatus==='unreviewed'))continue;
  out.push({id:read.id,word:read.word,reading:read.answer,kind:read.field==='yoji-dict-read'?'yoji':'vocab',theme:read.field==='voc-read'?wordTheme(grade,read.word):null,steps});
 }
 return out.sort((a,b)=>order(a.word,b.word)||order(a.id,b.id));
}
export function searchWordJourneys(rows,{query='',kind='all',theme='all',page=0,pageSize=8}={}){
 if(!Array.isArray(rows)||typeof query!=='string'||Array.from(query).length>60||!['all','yoji','vocab'].includes(kind)||!(theme==='all'||WORD_THEMES.some(([id])=>id===theme))||!Number.isSafeInteger(page)||page<0||!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>20)throw Error('語彙検索条件不正');
 const kana=s=>Array.from(s.normalize('NFKC')).map(c=>c>='ァ'&&c<='ヶ'?String.fromCodePoint(c.codePointAt(0)-96):c).join('');
 const term=kana(query.trim()),filtered=rows.filter(r=>(kind==='all'||r.kind===kind)&&(theme==='all'||r.kind==='vocab'&&r.theme===theme)&&(!term||kana(r.word).includes(term)||kana(r.reading).includes(term)));
 const pages=Math.max(1,Math.ceil(filtered.length/pageSize)),current=Math.min(page,pages-1);
 return {total:filtered.length,pages,page:current,items:filtered.slice(current*pageSize,(current+1)*pageSize)};
}
