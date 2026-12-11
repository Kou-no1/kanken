// 出典付きの読み教材から、切って二つ折りにする暗記カードを作る。保存記録は読み取り専用で利用する。
import {paperCandidates} from './study-paper-model.js';
export const CARD_DOMAINS={all:'すべて',idiom:'四字熟語',word:'難読語・語彙',special:'熟字訓・当て字等'};
export const CARD_MODES={basic:'基本練習',again:'苦手な読み',due:'期限が来た復習'};
export const CARD_GRADES={pre1:'準1級',one:'1級'};
const has=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const length=s=>Array.from(s).length;
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0;};
const text=(s,max)=>typeof s==='string'&&s.trim()===s&&length(s)>0&&length(s)<=max;
const order=(a,b)=>a<b?-1:a>b?1:0;
function validRow(q,grade){
 if(!q||!text(q.id,160)||!text(q.word,12)||!text(q.solution,42)||!has(CARD_DOMAINS,q.domain)||q.domain==='all'||q.writing!==false||q.fullAnswer!==null)return false;
 if(!/^[\p{Script=Hiragana}\p{Script=Katakana}ー・、]+$/u.test(q.solution)||!q.solution.split('、').every(Boolean))return false;
 if(q.domain==='idiom'&&(q.field!=='yoji-dict-read'||length(q.word)!==4))return false;
 if(q.domain==='word'&&q.field!=='voc-read')return false;
 if(q.domain==='special'&&!['voc-read','special-gikun','special-ateji','jukujikun'].includes(q.field))return false;
 if(!Array.isArray(q.sourceIds)||q.sourceIds.length>8||q.sourceIds.some(x=>typeof x!=='string'||!/^\d{1,12}$/.test(x))||new Set(q.sourceIds).size!==q.sourceIds.length)return false;
 if(q.source==='JMdict')return q.sourceIds.length>0&&q.field!=='jukujikun'&&q.id.startsWith('extended-'+grade+'-');
 return q.source==='常用漢字表付表'&&q.field==='jukujikun'&&q.domain==='special'&&!q.sourceIds.length&&q.id.startsWith('extended-'+(grade==='pre1'?'1.5':'1')+'-');
}
const codeFor=(grade,domain,rows,mode)=>hash(JSON.stringify([grade,domain,rows.map(q=>[q.id,q.word,q.solution,q.source,q.sourceIds]),...(mode==='basic'?[]:[mode])])).toString(16).toUpperCase().padStart(8,'0');
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function makePocketCards(pool,grade,{domain='all',count=12,seed='cards-0',mode='basic',state=null,now=Date.now()}={}){
 if(!has(CARD_GRADES,grade)||!has(CARD_DOMAINS,domain)||!has(CARD_MODES,mode)||![4,12,24].includes(count)||!text(seed,100)||!Number.isSafeInteger(now)||now<0)throw Error('暗記カードの条件不正');
 if(mode!=='basic'&&(!obj(state)||state.grade!==grade||!obj(state.ratings)))throw Error('復習記録を確認できません');
 const candidates=paperCandidates(pool,grade).filter(q=>validRow(q,grade)&&(domain==='all'||q.domain===domain));
 const ratings=new Map(),all=candidates.filter(q=>{
  if(mode==='basic')return true;
  if(!has(state.ratings,q.id))return false;
  const r=state.ratings[q.id];
  if(!obj(r)||!['good','again'].includes(r.rating)||!Number.isSafeInteger(r.dueAt)||r.dueAt<0)throw Error('復習記録の形式不正');
  if(mode==='again'?r.rating!=='again':r.dueAt>now)return false;
  ratings.set(q.id,r);return true;
 });
 // 同じ語の複数カードは、基本では特殊読み優先、復習では実際に自己評価したカードを優先。
 const priority={special:0,idiom:1,word:2},unique=new Map();
 const ranked=(a,b)=>{
  if(mode!=='basic'){
   const ar=ratings.get(a.id),br=ratings.get(b.id);
   const diff=Number(br.rating==='again')-Number(ar.rating==='again')||ar.dueAt-br.dueAt;
   if(diff)return diff;
  }
  return hash(seed+'|'+a.id)-hash(seed+'|'+b.id)||order(a.id,b.id);
 };
 all.sort((a,b)=>mode==='basic'?priority[a.domain]-priority[b.domain]||order(a.id,b.id):ranked(a,b));
 for(const q of all)if(!unique.has(q.word))unique.set(q.word,q);
 const rows=[];
 if(mode==='basic'){
  const byDomain=['idiom','word','special'].map(d=>[...unique.values()].filter(q=>q.domain===d).sort(ranked));
  while(rows.length<Math.min(count,unique.size))for(const group of byDomain)if(group.length&&rows.length<count)rows.push(group.shift());
 }else rows.push(...[...unique.values()].sort(ranked).slice(0,count));
 return {grade,domain,mode,count,available:unique.size,missing:count-rows.length,pages:Math.ceil(rows.length/4),code:codeFor(grade,domain,rows,mode),rows};
}
export function validatePocketCards(plan){
 if(!plan||!has(CARD_GRADES,plan.grade)||!has(CARD_DOMAINS,plan.domain)||!has(CARD_MODES,plan.mode)||![4,12,24].includes(plan.count)||!Array.isArray(plan.rows)||!plan.rows.length||!Number.isSafeInteger(plan.available)||plan.available<plan.rows.length||plan.rows.length!==Math.min(plan.count,plan.available)||plan.missing!==plan.count-plan.rows.length||plan.pages!==Math.ceil(plan.rows.length/4))throw Error('暗記カードのセット不正');
 const ids=new Set(),words=new Set();
 for(const q of plan.rows){
  if(!validRow(q,plan.grade)||ids.has(q.id)||words.has(q.word)||plan.domain!=='all'&&plan.domain!==q.domain)throw Error('暗記カードの語・読み・出典不正');
  ids.add(q.id);words.add(q.word);
 }
 if(plan.code!==codeFor(plan.grade,plan.domain,plan.rows,plan.mode))throw Error('暗記カードのセット番号不一致');
 return plan;
}
