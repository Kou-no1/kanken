// JMdictの表記・読みタグによる熟字訓・義訓候補と当て字の学習索引。公式配当ではない。
import {SOURCE,GLYPH_REVISION} from './vocab-model.js';
export const TAG_FIELDS=['special-gikun','special-ateji'];
const han=c=>/^\p{Script=Han}$/u.test(c)&&c!=='々';
const kana=s=>typeof s==='string'&&/^[ぁ-ゖァ-ヶー]+$/u.test(s);
const chars=s=>Array.from(s);
const idFor=s=>chars(s).map(c=>c.codePointAt(0).toString(16)).join('-');
const order=(a,b)=>a<b?-1:a>b?1:0;
const lexical=s=>typeof s==='string'&&chars(s).length>=2&&chars(s).length<=8&&chars(s).some(han)&&chars(s).every(c=>han(c)||kana(c));
const unsafe=new Set(['vulg','derog','sens','X','obsc','sl','col','joc','yoji']);
const irregular=new Set(['iK','oK','io','sK','ik','ok','sk','obs']);
const tagged=(a,set)=>(a||[]).some(x=>set.has(x));
const sorted=s=>[...s].sort(order);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function collectSpecial(words,scopes,excluded,vocab){
 const maps={pre1:new Map(),one:new Map()},entryIds=new Set();
 for(const w of words){
  if(!w||typeof w.id!=='string'||!/^\d+$/.test(w.id)||entryIds.has(w.id)||!Array.isArray(w.kanji)||!Array.isArray(w.kana)||!Array.isArray(w.sense))throw Error('辞書項目不正');
  entryIds.add(w.id);
  const blocked=w.sense.some(s=>tagged(s.misc,unsafe)||tagged(s.partOfSpeech,unsafe));
  for(const k of w.kanji){
   if(!lexical(k.text))continue;
   const word=k.text,hs=chars(word).filter(han);
   const applicable=w.kana.filter(a=>Array.isArray(a.appliesToKanji)&&(a.appliesToKanji.includes('*')||a.appliesToKanji.includes(word)));
   for(const g of ['pre1','one']){
    const {focus,scope}=scopes[g];
    if(!hs.some(c=>focus.has(c))||hs.some(c=>!scope.has(c))||excluded[g].has(word))continue;
    const map=maps[g];
    if(!map.has(word))map.set(word,{word,readings:new Set(),gikun:new Set(),ateji:false,ids:new Set(),blocked:false});
    const row=map.get(word);
    if(blocked||tagged(k.tags,irregular)||!applicable.length||applicable.some(a=>!kana(a.text)||tagged(a.tags,irregular)))row.blocked=true;
    row.ids.add(w.id);
    if((k.tags||[]).includes('ateji'))row.ateji=true;
    for(const r of applicable)if(kana(r.text)){
     row.readings.add(r.text);if((r.tags||[]).includes('gikun'))row.gikun.add(r.text);
    }
   }
  }
 }
 const out={};
 for(const g of ['pre1','one']){
  const existing=new Map(vocab[g].items.map(r=>[r.word,r])),items=[];
  for(const row of [...maps[g].values()].sort((a,b)=>order(a.word,b.word))){
   if(row.blocked||!row.readings.size||row.readings.size>8||row.ids.size>12||!row.ateji&&!row.gikun.size)continue;
   const readings=sorted(row.readings),sourceIds=sorted(row.ids),old=existing.get(row.word),id=idFor(row.word);
   // 一般の難読語カードに同一表記・全読み・出典がある場合はIDを再利用する。
   if(old&&(!eq(old.readings,readings)||!eq(old.sourceIds,sourceIds)||old.id!==id))throw Error('既存語彙との照合不一致 '+row.word);
   items.push({id,word:row.word,readings,sourceIds,gikun:sorted(row.gikun),ateji:row.ateji,reuse:!!old});
  }
  out[g]={metadata:{version:1,grade:g,source:SOURCE,glyphRevision:GLYPH_REVISION,license:SOURCE.license,gradeScopeVerified:false,answerEquivalenceVerified:false,releaseStatus:'development-only',note:'gikunは義訓または熟字訓の辞書タグ。atejiは音を当てる表記のタグ。漢検公式分類ではない。'},metrics:{sourceEntries:entryIds.size,words:items.length,gikun:items.filter(r=>r.gikun.length).length,ateji:items.filter(r=>r.ateji).length,reused:items.filter(r=>r.reuse).length,added:items.filter(r=>!r.reuse).length},items};
 }
 return out;
}
export function specialCards(pack,grade,vocabCards){
 const m=pack?.metadata,metrics=pack?.metrics;
 if(!['pre1','one'].includes(grade)||m?.version!==1||m.grade!==grade||m.source?.sha256!==SOURCE.sha256||m.glyphRevision!==GLYPH_REVISION||m.gradeScopeVerified!==false||m.answerEquivalenceVerified!==false||m.releaseStatus!=='development-only'||!Array.isArray(pack.items)||pack.items.length!==metrics?.words)throw Error('特殊読み資料の版・級不一致');
 const old=new Map(vocabCards.map(c=>[c.id,c])),groups=new Map(TAG_FIELDS.map(f=>[f,new Set()])),notes=new Map(),cards=[],seen=new Set();
 let reused=0,gikun=0,ateji=0;
 for(const row of pack.items){
  if(!lexical(row.word)||row.id!==idFor(row.word)||seen.has(row.id)||!Array.isArray(row.readings)||!row.readings.length||row.readings.length>8||!row.readings.every(kana)||new Set(row.readings).size!==row.readings.length||!Array.isArray(row.sourceIds)||!row.sourceIds.length||!row.sourceIds.every(s=>typeof s==='string'&&/^\d+$/.test(s))||new Set(row.sourceIds).size!==row.sourceIds.length||!Array.isArray(row.gikun)||!row.gikun.every(r=>row.readings.includes(r))||new Set(row.gikun).size!==row.gikun.length||typeof row.ateji!=='boolean'||typeof row.reuse!=='boolean'||!row.ateji&&!row.gikun.length)throw Error('特殊読みカード不正');
  seen.add(row.id);
  const oldId='extended-'+grade+'-vocab-read-'+row.id,prev=old.get(oldId);
  if(row.reuse!==!!prev||prev&&(prev.word!==row.word||prev.answer!==row.readings.join('、')||!eq(prev.sourceIds,row.sourceIds)))throw Error('再利用カード不一致 '+row.word);
  const id=row.reuse?oldId:'extended-'+grade+'-special-read-'+row.id;
  const fields=[];
  if(row.gikun.length){fields.push('special-gikun');gikun++;}
  if(row.ateji){fields.push('special-ateji');ateji++;}
  for(const field of fields)groups.get(field).add(id);
  const note=[row.gikun.length?'辞書の義訓・熟字訓タグ付きの読み：'+row.gikun.join('、'):'',row.ateji?'辞書の音による当て字タグ付き表記。':'','公式の分類・出題級は未確認。'].filter(Boolean).join(' ');
  notes.set(id,note);
  if(row.reuse){reused++;continue;}
  cards.push({id,field:fields[0],word:row.word,sourceEvidence:'jmdict',sourceIds:row.sourceIds,reviewStatus:'source-matched',gradeScopeVerified:false,mode:'flashcard',prompt:'「'+row.word+'」の辞書掲載の読みを思い出しましょう。',answer:row.readings.join('、'),explanation:'固定版JMdictの掲載読み。項目ID：'+row.sourceIds.join('、')+'。'});
 }
 if(reused!==metrics.reused||cards.length!==metrics.added||gikun!==metrics.gikun||ateji!==metrics.ateji)throw Error('特殊読み集計不一致');
 return {cards,groups,notes,metrics};
}
