// 同訓異字の比較・文脈選択。既存の語彙関係モデルで読みと辞書項目を照合する。
import {relationCards} from './relations-model.js';
export function sameKunCards(pack,grade){
 if(pack?.metadata?.sameKun!==true||!Array.isArray(pack.pairs))throw Error('同訓異字パック不正');
 for(const p of pack.pairs){
  if(p.kind!=='hom'||!p.terms.every(t=>/^\p{Script=Han}[ぁ-ゖ]+$/u.test(t.word))||p.terms[0].word.slice(1)!==p.terms[1].word.slice(1)||!p.terms.every(t=>t.reading.endsWith(t.word.slice(1))))throw Error('同訓異字の形不正');
 }
 const result=relationCards(pack,grade);
 return {cards:result.cards.map(q=>({...q,id:q.id.replace('-relations-','-samekun-'),field:'rel-kun'})),metrics:{pairs:result.metrics.pairs,cards:result.cards.length}};
}
