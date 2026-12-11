// 意味の比較、文脈選択、構成、故事の独自編集カード。通常採点から隔離する。
import {yojiDictionaryReview} from './yoji-context-model.js';
const text=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=240;
export const DEEP_FIELDS=['yoji-compare','yoji-choice','yoji-structure','yoji-origin'];
export function deepCards(data,context,pack,grade){
 const m=data?.metadata,part=data?.grades?.[grade];
 if(!['pre1','one'].includes(grade)||m?.version!==1||m.reviewStatus!=='unreviewed'||m.gradeScopeVerified!==false||m.releaseStatus!=='development-only'||!part||!['pairs','stories','structures'].every(k=>Array.isArray(part[k])))throw Error('四字熟語発展資料不正');
 const lookup=new Map(context.grades[grade].map(r=>[r.word,r])),sources=new Map(pack.items.map(r=>[r.word,r])),cards=[],ids=new Set();
 function word(w){if(!lookup.has(w)||!sources.has(w))throw Error('発展資料の語が未収録 '+w);return lookup.get(w);}
 function add(id,field,w,prompt,answer,explanation,options){
  if(ids.has(id)||![prompt,answer,explanation].every(v=>typeof v==='string'&&v.trim()))throw Error('発展カード不正 '+id);
  ids.add(id);cards.push({id:'extended-'+(grade==='pre1'?1.5:1)+'-yoji-deep-'+id,field,word:w,prompt,answer,explanation,mode:options?'choice':'flashcard',...(options?{options}:{}),reviewStatus:'unreviewed',sourceEvidence:'editorial-draft',sourceIds:sources.get(w).sourceIds,gradeScopeVerified:false});
 }
 for(const p of part.pairs){
  const a=word(p.a),b=word(p.b);
  if(!/^[a-z-]+$/.test(p.id)||p.a===p.b||sources.get(p.a).sourceIds.some(id=>sources.get(p.b).sourceIds.includes(id))||![p.contrast,p.caseA,p.caseB].every(text)||p.caseA===p.caseB||[p.caseA,p.caseB].some(v=>v.includes(p.a)||v.includes(p.b)))throw Error('比較資料不正 '+p.id);
  const reviews=[a,b].map(yojiDictionaryReview);
  const evidence=reviews.every(Boolean)?'　語義の追加参照：'+p.a+' '+reviews[0].url+'、'+p.b+' '+reviews[1].url+'。公式の許容解答は未確認。':'';
  const explanation=p.contrast+'　'+p.a+'：'+a.meaning+'　'+p.b+'：'+b.meaning+'　独自編集・校閲前。'+evidence;
  add(p.id+'-compare','yoji-compare',p.a,p.a+' と '+p.b+' は、どんな点が違うでしょうか。',p.contrast,explanation);
  for(const [suffix,w,prompt] of [['a',p.a,p.caseA],['b',p.b,p.caseB]]){
   // 同じ二語で、想定する選択肢の位置が両カードで異なるようにする。
   const options=[p.b,p.a];
   add(p.id+'-'+suffix,'yoji-choice',w,prompt+'　次の二語ならどちらがより合うでしょうか。',w,explanation+'　表示された選択肢内の想定例で、一般の別解を排除しません。',options);
  }
 }
 for(const r of part.structures){
  word(r.word);
  if(![r.split,r.paraphrase,r.reason].every(text)||r.split.split('／').length!==2||r.split.replace('／','')!==r.word)throw Error('構成資料不正');
  add(sources.get(r.word).id+'-structure','yoji-structure',r.word,'「'+r.word+'」の二つの部分は、どのように意味を結び付けていますか。',r.split+'：'+r.paraphrase,r.reason+'　構成の理解を助ける独自編集案。検定の公式分類ではありません。');
 }
 for(const r of part.stories){
  word(r.word);
  if(![r.classic,r.story,r.lesson].every(text)||!/^https:\/\/www\.kanjipedia\.jp\/kotoba\/[0-9]+$/.test(r.url))throw Error('故事資料不正');
  add(sources.get(r.word).id+'-origin','yoji-origin',r.word,'「'+r.word+'」は、どんな故事・たとえに由来するでしょうか。',r.story,r.lesson+'　典拠：'+r.classic+'。参照：漢字ペディア '+r.url+'。独自要約・校閲前。');
  cards[cards.length-1].referenceUrl=r.url;
 }
 return {cards,pairs:part.pairs.length,stories:part.stories.length,structures:part.structures.length};
}
