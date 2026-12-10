// 独自短文を固定辞書の語彙・四字熟語パックと照合し、読み・書き取り・読解を生成する。
import {vocabularyCards} from './vocab-model.js';
import {yojiCards} from './yoji-model.js';
export const PASSAGE_FIELDS=['passage-read','passage-write','passage-comprehension'];
const validText=(s,max)=>typeof s==='string'&&s.trim()===s&&s.length>0&&Array.from(s).length<=max;
const isKana=s=>typeof s==='string'&&/^[ぁ-ゖァ-ヶー]+$/u.test(s);
const validMeta=m=>m?.version===1&&m.reviewStatus==='unreviewed'&&m.gradeScopeVerified===false&&m.releaseStatus==='development-only';
export function passageCards(data,vocabulary,yoji,grade){
 if(!['pre1','one'].includes(grade)||!validMeta(data?.metadata)||!Array.isArray(data.grades?.[grade]))throw Error('文章教材の版・級不正');
 // 既存のパック検証を通し、表記・全読み・出典IDをそのまま参照する。
 vocabularyCards(vocabulary,grade);yojiCards(yoji,grade);
 const words=new Map();
 for(const r of [...vocabulary.items,...yoji.items]){
  if(words.has(r.word))throw Error('辞書パック重複 '+r.word);
  words.set(r.word,r);
 }
 const ids=new Set(),used=new Set(),bodies=new Set(),cards=[];
 let essay=0,idiom=0;
 for(const p of data.grades[grade]){
  if(!p||!/^[a-z][a-z-]+$/.test(p.id)||ids.has(p.id)||!validText(p.title,30)||!validText(p.body,240)||bodies.has(p.body)||!['essay','idiom'].includes(p.kind)||!Array.isArray(p.targets)||p.targets.length!==3)throw Error('文章の構造不正');
  ids.add(p.id);bodies.add(p.body);if(p.kind==='essay')essay++;else idiom++;
  const prefix='extended-'+(grade==='pre1'?1.5:1)+'-passage-'+p.id+'-',sourceIds=new Set(),glossary=[];
  const base={reviewStatus:'unreviewed',sourceEvidence:'editorial-draft',gradeScopeVerified:false,passageTitle:p.title,passageKind:p.kind};
  for(const t of p.targets){
   const r=words.get(t.word);
   if(!r||used.has(t.word)||!validText(t.meaning,120)||t.meaning.includes(t.word)||p.body.split(t.word).length!==2||p.title.includes(t.word)||!r.readings.every(isKana))throw Error('文章の指定語不正 '+t.word);
   used.add(t.word);for(const id of r.sourceIds)sourceIds.add(id);
   const [before,after]=p.body.split(t.word),reading=r.readings.join('・');
   const note='意味：'+t.meaning+'　辞書掲載読み：'+reading+'。JMdict ID '+r.sourceIds.join('、')+'。本文・語義は独自編集・校閲前。';
   const shared={...base,word:t.word,sourceIds:r.sourceIds};
   cards.push({...shared,id:prefix+r.id+'-read',field:'passage-read',mode:'flashcard',passage:{before,focus:t.word,after},prompt:'強調された語の読みを思い出しましょう。',answer:reading,explanation:note});
   cards.push({...shared,id:prefix+r.id+'-write',field:'passage-write',mode:'writing',passage:{before,focus:'〔'+reading+'〕',after},prompt:'強調された読みを、この文章に合う漢字表記で書きましょう。',answer:t.word,explanation:note+'　見本の表記であり、別の適切な表記を誤りとは断定しません。',completedPassage:p.body});
   glossary.push(t.word+'（'+reading+'）：'+t.meaning);
  }
  const q=p.comprehension;
  if(!q||!validText(q.question,120)||!Array.isArray(q.options)||q.options.length!==2||!q.options.every(s=>validText(s,120))||new Set(q.options).size!==2||![0,1].includes(q.answer)||!validText(q.reason,180))throw Error('読解の構造不正 '+p.id);
  cards.push({...base,id:prefix+'comprehension',field:'passage-comprehension',word:p.title,mode:'choice',passage:{before:p.body,focus:'',after:''},prompt:q.question,options:q.options,answer:q.options[q.answer],explanation:q.reason+'　語彙の確認：'+glossary.join('　')+'　独自編集・校閲前。',sourceIds:[...sourceIds].sort()});
 }
 return {cards,metrics:{passages:ids.size,essay,idiom,words:used.size,reading:used.size,writing:used.size,comprehension:ids.size,cards:cards.length}};
}
