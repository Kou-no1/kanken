// 既存の語彙ペアを比較する校閲用台帳。辞書照合を意味・別解の承認に昇格させない。
import {relationCards} from './relations-model.js';
export const RELATION_LABELS={ant:'対義・対照語',syn:'類義語',hom:'同音異義語'};
export const FLAG_LABELS={reused:'他のペアにも登場',reading:'同じ読みの別語が他のペアにも存在',multi:'複数の辞書項目ID',shared:'同一辞書項目に別表記あり',meaning:'同一語・同一読みで説明表現が異なる'};
export const CHECKS=['表記と読みの適用範囲','語義・品詞・使い分け','関係の成立する意味や観点','見本文の自然さと別解','級別範囲・字体（未確認）'];
const termKey=t=>JSON.stringify([t.word,t.reading]);
const order=(a,b)=>a<b?-1:a>b?1:0;
export function auditRelations(packs){
 const entries=[],terms=new Map(),readings=new Map(),sources=new Map(),totals={pre1:0,one:0};
 function add(map,key,value){if(!map.has(key))map.set(key,[]);map.get(key).push(value);}
 for(const grade of ['pre1','one']){
  const pack=packs?.[grade],{cards}=relationCards(pack,grade);
  totals[grade]=cards.length;
  for(const p of pack.pairs){
   const key=grade+':'+p.id,prefix='extended-'+(grade==='pre1'?1.5:1)+'-relations-'+p.id+'-';
   const row={key,grade,id:p.id,kind:p.kind,contrast:p.contrast,cards:cards.filter(c=>c.id.startsWith(prefix)).map(c=>c.id),terms:p.terms.map((t,i)=>({...t,sourceIds:[...t.sourceIds],exampleAnswer:t.example.replace('□',t.word),alternative:p.kind==='hom'?t.example.replace('□',p.terms[1-i].word):null}))};
   // カードIDの前方一致で別ペアを混ぜない。既存IDの種類を厳格に確認する。
   const suffixes=p.kind==='hom'?['compare','case-0','case-1']:['compare','recall-0','recall-1','context-0','context-1'];
   row.cards=suffixes.map(s=>prefix+s);
   if(row.cards.some(id=>!cards.some(c=>c.id===id&&c.reviewStatus==='unreviewed'&&c.gradeScopeVerified===false)))throw Error('校閲対象カード不一致 '+key);
   entries.push(row);
   for(const t of row.terms){const item={key,grade,word:t.word,reading:t.reading,meaning:t.meaning};add(terms,termKey(t),item);add(readings,t.reading,item);for(const id of t.sourceIds)add(sources,id,item);}
  }
 }
 const rows=entries.map(r=>{
  const flags=new Set(),related=new Set(),details=[];
  for(const t of r.terms){
   const same=(terms.get(termKey(t))||[]).filter(v=>v.key!==r.key);
   const hom=(readings.get(t.reading)||[]).filter(v=>v.key!==r.key&&v.word!==t.word&&!r.terms.some(x=>x.word===v.word));
   const shared=t.sourceIds.flatMap(id=>(sources.get(id)||[]).filter(v=>v.word!==t.word&&v.reading===t.reading));
   if(same.length)flags.add('reused');if(hom.length)flags.add('reading');if(t.sourceIds.length>1)flags.add('multi');if(shared.length)flags.add('shared');if(same.some(v=>v.meaning!==t.meaning))flags.add('meaning');
   for(const v of [...same,...hom,...shared])if(v.key!==r.key)related.add(v.key);
   details.push({word:t.word,sameWordPairs:[...new Set(same.map(v=>v.key))].sort(order),otherHomophones:[...new Set(hom.map(v=>v.word))].sort(order),sharedSourceSpellings:[...new Set(shared.map(v=>v.word))].sort(order),otherMeanings:[...new Set(same.map(v=>v.meaning).filter(m=>m!==t.meaning))]});
  }
  return {...r,flags:[...flags],related:[...related].sort(order),details,reviewStatus:'unreviewed',priority:flags.has('shared')||flags.has('meaning')?1:flags.size?2:3};
 }).sort((a,b)=>a.priority-b.priority||order(a.key,b.key));
 if(rows.reduce((n,r)=>n+r.cards.length,0)!==totals.pre1+totals.one)throw Error('語彙校閲カード集計不一致');
 return {version:1,releaseAllowed:false,meaningVerified:false,answerEquivalenceVerified:false,gradeScopeVerified:false,counts:{pairs:rows.length,cards:totals.pre1+totals.one,flagged:rows.filter(r=>r.flags.length).length,grades:Object.fromEntries(['pre1','one'].map(g=>[g,{pairs:rows.filter(r=>r.grade===g).length,cards:totals[g]}]))},rows};
}
