// 安全なプリント教材の選定。
import {explicitStudyKeys} from './recovery-lab.js';
// 紙の復習プリント。学習記録は読み取り専用。教材の出典・校閲状態を変更しない。
export function eligibleQuestion(q) {
  if (!q || !['yomi','kakitori'].includes(q.field) || q.needsReview || q.sourceConfidence !== 'high') return false;
  if (/draft|unverified|exclude/i.test(String(q.sourceEvidence||''))) return false;
  if (typeof q.prompt !== 'string' || !q.prompt.trim() || q.prompt.length > 160) return false;
  if (q.context != null && (typeof q.context !== 'string' || q.context.length > 100)) return false;
  if (Array.isArray(q.choices) && q.choices.length) return false;
  const answers=Array.isArray(q.answer)?q.answer:[q.answer];
  return answers.length>0 && answers.every(a=>typeof a==='string' && a.trim() && a.length<=30);
}

export function prepareWorksheet(questions, {limit=10, field='all', target='all'}={}) {
  const max=[5,10,20].includes(Number(limit))?Number(limit):10;
  const seenIds=new Set(), seenPrompts=new Set(), out=[];
  for(const q of questions||[]){
    if(!eligibleQuestion(q) || (field!=='all'&&q.field!==field) || (target!=='all'&&explicitStudyKeys(q).char!==target))continue;
    const id=q.itemId||q.id;
    const key=q.field+'|'+q.prompt.trim().replace(/\s+/g,' ')+'|'+(q.context||'').trim();
    if(typeof id!=='string'||!id||seenIds.has(id)||seenPrompts.has(key))continue;
    seenIds.add(id);seenPrompts.add(key);
    out.push({id,field:q.field,prompt:q.prompt.trim(),context:q.context||'',answers:[...new Set(Array.isArray(q.answer)?q.answer:[q.answer])],explanation:typeof q.explanation==='string'&&q.explanation.length<=160?q.explanation:''});
    if(out.length>=max)break;
  }
  return out;
}

export function splitWorksheet(rows, perPage=5) {
  if(!Number.isInteger(perPage)||perPage<1)throw new RangeError('invalid page size');
  const pages=[];
  for(let i=0;i<rows.length;i+=perPage)pages.push(rows.slice(i,i+perPage));
  return pages;
}

export function dailyPracticeOrder(questions, day) {
  const byField={yomi:[],kakitori:[]};
  for(const q of questions||[])if(eligibleQuestion(q))byField[q.field].push(q);
  const hash=Array.from(String(day)).reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,0);
  const rotate=items=>{if(!items.length)return [];const offset=hash%items.length;return [...items.slice(offset),...items.slice(0,offset)];};
  const reading=rotate(byField.yomi), writing=rotate(byField.kakitori), out=[];
  for(let i=0;i<Math.max(reading.length,writing.length);i++){
    if(reading[i])out.push(reading[i]);if(writing[i])out.push(writing[i]);
  }
  return out;
}

// v2.7：解答の長さや正字を使わず、問題の指示に応じて記入欄を決める。
export function worksheetAnswerStyle(q) {
  if(q.field==='yomi')return 'reading';
  // Use the instruction, never the answer length, to choose the pupil's writing area.
  return /(?:□に入る漢字|漢字一字|漢字1字|一字で|1字で)/u.test(q.prompt)?'single':'writing';
}

// 旧小学校級の書き取りは信頼度欄を欠く。現級の正本と問題文を完全照合した候補だけを復習プリントで使用する。
export function schoolWorksheetEvidence(questions, grade, kanji) {
  if(!Number.isInteger(grade)||grade<5||grade>10)return questions;
  const master=new Map((kanji||[]).map(k=>[k.char,k]));
  return (questions||[]).map(q=>{
    if(!q||q.field!=='kakitori'||q.sourceConfidence!=null||q.sourceEvidence!=null||q.needsReview||q.mode!=='handwrite'||q.answerType!=='targetChar')return q;
    if(typeof q.id!=='string'||!new RegExp('^g'+grade+'-kakitori-\\d{4}$').test(q.id))return q;
    const k=master.get(q.targetChar);
    if(!k||k.bushuConfidence!=='high'||q.answer!==k.char||typeof q.word!=='string'||typeof q.reading!=='string'||!q.word.includes(k.char))return q;
    const entry=k.words?.find(w=>w.w===q.word&&w.reading===q.reading&&w.confidence==='high'&&w.usableForQuestions===true);
    if(!entry||k.bushu===k.char)return q;
    const masked=q.word.replace(k.char,'□');
    if(masked.includes(k.char))return q;
    const expected='「'+masked+'」（'+q.reading+'）の□に入る漢字を書きなさい。部首：'+k.bushu+'、画数：'+k.strokes+'画';
    if(q.prompt!==expected)return q;
    return {...q,sourceConfidence:'high',sourceEvidence:'school-master-exact-match'};
  });
}
