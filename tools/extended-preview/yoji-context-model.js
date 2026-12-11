// 四字熟語の意味・逆引き・用例の独自編集案。辞書一致と内容の校閲状態を分離する。
import {yojiCards} from './yoji-model.js';
const text=(v,min,max)=>typeof v==='string'&&v.trim()===v&&Array.from(v).length>=min&&Array.from(v).length<=max;
export const CONTEXT_FIELDS=['yoji-meaning','yoji-recall','yoji-context'];
// 個別辞書の照合は語義の補助証拠。公式の級・許容解答・人的校閲の完了とは扱わない。
export function yojiDictionaryReview(row){
 const r=row.dictionaryReview;
 if(r===undefined)return null;
 if(!r||typeof r!=='object'||Array.isArray(r)||!/^https:\/\/www\.kanjipedia\.jp\/kotoba\/\d+$/.test(r.url)||r.checkedAt!=='2026-12-12'||!text(r.note,4,180))throw Error('四字熟語の参照記録不正 '+row.word);
 return r;
}
export function contextCards(data,pack,grade){
 const m=data?.metadata;
 if(!['pre1','one'].includes(grade)||m?.version!==1||m.reviewStatus!=='unreviewed'||m.gradeScopeVerified!==false||m.releaseStatus!=='development-only'||!Array.isArray(data.grades?.[grade]))throw Error('四字熟語の編集資料が不正');
 // 語と掲載読みの根拠を既存の固定資料に限定する。意味・用例の正しさを自動認定しない。
 yojiCards(pack,grade);
 const words=new Map(pack.items.map(r=>[r.word,r])),seen=new Set(),contexts=new Set(),cards=[];
 for(const row of data.grades[grade]){
  const source=words.get(row.word);
  if(!source||seen.has(row.word)||!text(row.meaning,8,180)||!text(row.context,8,180)||row.meaning.includes(row.word)||row.meaning.includes('□')||row.context.includes(row.word)||(row.context.match(/□/g)||[]).length!==1||contexts.has(row.context))throw Error('意味・用例の構造不正: '+row.word);
  seen.add(row.word);contexts.add(row.context);
  const prefix='extended-'+(grade==='pre1'?1.5:1)+'-yoji-context-'+source.id+'-';
  const review=yojiDictionaryReview(row);
  const shared={...(review?{dictionaryReview:{...review}}:{}),word:row.word,reviewStatus:'unreviewed',gradeScopeVerified:false,sourceEvidence:'editorial-draft',sourceIds:source.sourceIds,mode:'flashcard'};
  const sample=row.context.replace('□',row.word),reading=source.readings.join('、'),note='表記・読みの参照：JMdict ID '+source.sourceIds.join('、')+'。意味・例文は独自編集案で校閲前。'+(review?'　語義の追加参照：漢字ペディア（'+review.checkedAt+'）。'+review.note+'　辞書の説明・関連表記であり、公式の許容解答は未確認。参照：'+review.url+'。':'');
  cards.push({...shared,id:prefix+'meaning',field:'yoji-meaning',prompt:'「'+row.word+'」は、どのような意味でしょうか。',answer:row.meaning,explanation:'読み：'+reading+'。用例：'+sample+'　'+note});
  cards.push({...shared,id:prefix+'recall',field:'yoji-recall',prompt:row.meaning+'　この意味を表す四字熟語を思い出しましょう。',answer:row.word+'（'+reading+'）',explanation:'用例：'+sample+'　これは解答例であり、類義の別解を排除しません。'+note});
  cards.push({...shared,id:prefix+'context',field:'yoji-context',prompt:row.context+'　□に入る四字熟語を思い出しましょう。',answer:row.word+'（'+reading+'）',explanation:'意味：'+row.meaning+'　用例：'+sample+'　これは解答例であり、文脈上の別解を排除しません。'+note});
 }
 return {cards,words:seen.size};
}
