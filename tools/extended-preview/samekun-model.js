// 同訓異字の比較・文脈選択。既存の語彙関係モデルで読みと辞書項目を照合する。
import {relationCards} from './relations-model.js';
export function sameKunCards(pack,grade){
 if(pack?.metadata?.sameKun!==true||!Array.isArray(pack.pairs))throw Error('同訓異字パック不正');
 for(const p of pack.pairs){
  // 送り仮名の長さは語ごとに異なることがある。各語の読みの末尾とは一致させる。
  if(p.kind!=='hom'||!p.terms.every(t=>/^\p{Script=Han}[ぁ-ゖ]+$/u.test(t.word))||!p.terms.every(t=>t.reading.endsWith(t.word.slice(1))))throw Error('同訓異字の形不正');
 }
 const result=relationCards(pack,grade);
 return {cards:result.cards.map(q=>({...q,id:q.id.replace('-relations-','-samekun-'),field:'rel-kun'})),metrics:{pairs:result.metrics.pairs,cards:result.cards.length}};
}
