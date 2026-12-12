// 冊子、暗記カード、案内を同一スナップショットで構成。問題データ・保存領域は変更しない。
import {makeStudyBooklet,bookletSetCode} from './study-booklet-model.js';
import {paperCandidates} from './study-paper-model.js';
import {makePocketCards,validatePocketCards,CARD_GRADES} from './pocket-card-model.js';
export const PACK_MODES={linked:'冊子と連動',again:'苦手な読み',due:'期限が来た復習'};
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const key=q=>JSON.stringify([q.word,q.source,[...q.sourceIds].sort()]);
function packCode(p){
 let h=2166136261;
 for(const c of JSON.stringify([p.grade,p.days,p.perDay,p.mode,p.bookletCode,p.cards.code,p.cards.count]))h=Math.imul(h^c.codePointAt(0),16777619);
 return (h>>>0).toString(16).toUpperCase().padStart(8,'0');
}
export function makeStudyPack(pool,grade,{days=7,perDay=5,mode='linked',state=null,seed='pack-0',now=Date.now()}={}){
 if(!has(CARD_GRADES,grade)||![7,30].includes(days)||![5,10].includes(perDay)||!has(PACK_MODES,mode)||typeof seed!=='string'||!seed.trim()||seed.length>70||!Number.isSafeInteger(now)||now<0)throw Error('攻略パックの条件不正');
 const booklet=makeStudyBooklet(pool,grade,{days,perDay,domain:'all',seed:seed+'-booklet'}),bookletCode=bookletSetCode(booklet);
 let cardPool=pool;
 if(mode==='linked'){
  // 冊子の表記・辞書出典・項目IDが一致する読みだけ。書き取りから同じ語の読みへもつなぐ。
  const words=new Set(booklet.schedule.flatMap(d=>d.rows.map(key)));
  const ids=new Set(paperCandidates(pool,grade).filter(q=>!q.writing&&words.has(key(q))).map(q=>q.id));
  cardPool={...pool,reference:pool.reference.filter(q=>ids.has(q.id))};
 }
 const cards=makePocketCards(cardPool,grade,{mode:mode==='linked'?'basic':mode,state,count:days===7?12:24,seed:seed+'-cards',now});
 const plan={grade,days,perDay,mode,booklet,bookletCode,cards};
 return {...plan,code:packCode(plan)};
}
export function validateStudyPack(p){
 if(!p||!has(CARD_GRADES,p.grade)||!has(PACK_MODES,p.mode)||![7,30].includes(p.days)||![5,10].includes(p.perDay)||p.booklet?.grade!==p.grade||p.booklet.days!==p.days||p.booklet.perDay!==p.perDay||p.booklet.domain!=='all'||!Array.isArray(p.booklet.schedule)||p.booklet.schedule.length!==p.days||p.bookletCode!==bookletSetCode(p.booklet)||p.cards?.grade!==p.grade||p.cards.mode!==(p.mode==='linked'?'basic':p.mode)||p.cards.domain!=='all'||p.cards.count!==(p.days===7?12:24)||!Array.isArray(p.cards.rows)||p.code!==packCode(p))throw Error('攻略パックの組み合わせ不正');
 if(p.cards.rows.length)validatePocketCards(p.cards);
 else if(p.cards.available!==0||p.cards.pages!==0||p.cards.missing!==p.cards.count)throw Error('空カードの集計不正');
 if(p.mode==='linked'){
  const words=new Set(p.booklet.schedule.flatMap(d=>d.rows.map(key)));
  if(p.cards.rows.some(q=>!words.has(key(q))))throw Error('冊子とカードの出典不一致');
 }
 return p;
}
