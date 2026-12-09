// 固定JMdictで四字熟語タグが確認できる表記・読みだけを自己確認に追加する。
import {SOURCE,GLYPH_REVISION} from './vocab-model.js';
const order=(a,b)=>a<b?-1:a>b?1:0;
const letters=s=>Array.from(s);
const han=c=>/^\p{Script=Han}$/u.test(c)&&c!=='々';
const four=s=>typeof s==='string'&&letters(s).length===4&&letters(s).every(han);
const kana=s=>typeof s==='string'&&/^[ぁ-ゖァ-ヶー]+$/u.test(s);
const key=s=>letters(s).map(c=>c>='ァ'&&c<='ヶ'?String.fromCodePoint(c.codePointAt(0)-96):c).join('');
const wordId=s=>letters(s).map(c=>c.codePointAt(0).toString(16)).join('-');
const irregular=new Set(['iK','oK','io','sK','ik','ok','sk','obs']);
const unsafe=new Set(['vulg','derog','sens','X','obsc','sl','col','joc']);
const tagged=(a,set)=>(a||[]).some(x=>set.has(x));
const applies=(s,word,reading)=>(!s.appliesToKanji||s.appliesToKanji.includes('*')||s.appliesToKanji.includes(word))&&(!s.appliesToKana||s.appliesToKana.includes('*')||s.appliesToKana.includes(reading));
const isYoji=s=>(s.misc||[]).includes('yoji')||(s.partOfSpeech||[]).includes('yoji');
export function collectYoji(words,scopes,excluded={pre1:new Set(),one:new Set()}){
 const entries=new Set(),maps={pre1:new Map(),one:new Map()},byReading=new Map();
 for(const w of words){
  if(!w||typeof w.id!=='string'||!/^\d+$/.test(w.id)||entries.has(w.id)||!Array.isArray(w.kanji)||!Array.isArray(w.kana)||!Array.isArray(w.sense))throw Error('JMdict項目不正');
  entries.add(w.id);
  for(const k of w.kanji){
   if(typeof k.text!=='string'||!Array.isArray(k.tags))throw Error('JMdict表記不正');
   const word=k.text,chars=letters(word);
   if(chars.length!==4)continue;
   const readings=w.kana.filter(a=>Array.isArray(a.appliesToKanji)&&(a.appliesToKanji.includes('*')||a.appliesToKanji.includes(word)));
   for(const a of readings){
    if(!kana(a.text))continue;
    const r=key(a.text);
    if(!byReading.has(r))byReading.set(r,new Set());
    byReading.get(r).add(word);
   }
   if(!four(word))continue;
   for(const g of ['pre1','one']){
    const scope=scopes[g],targets=[...new Set(chars.filter(c=>scope.focus.has(c)))];
    if(!targets.length||chars.some(c=>!scope.scope.has(c))||excluded[g]?.has(word))continue;
    if(!maps[g].has(word))maps[g].set(word,{word,targets,readings:new Set(),ids:new Set(),blocked:false});
    const item=maps[g].get(word);
    // 同一表記の全項目・全適用読みを照合。一部だけを選ぶことはしない。
    if(tagged(k.tags,irregular)||!readings.length||readings.some(a=>!kana(a.text)||tagged(a.tags,irregular)||!w.sense.some(s=>isYoji(s)&&applies(s,word,a.text))||w.sense.some(s=>applies(s,word,a.text)&&tagged([...(s.misc||[]),...(s.partOfSpeech||[])],unsafe))))item.blocked=true;
    item.ids.add(w.id);
    for(const a of readings)if(kana(a.text))item.readings.add(a.text);
   }
  }
 }
 const result={};
 for(const g of ['pre1','one']){
  const items=[],covered=new Set();
  for(const r of [...maps[g].values()].sort((a,b)=>order(a.word,b.word))){
   if(r.blocked||!r.readings.size||r.readings.size>8||r.ids.size>12)continue;
   const chars=letters(r.word),readings=[...r.readings].sort(order);
   let writing=null;
   if(readings.length===1){
    const all=[...(byReading.get(key(readings[0]))||[])];
    for(let p=0;p<4;p++){
     if(!r.targets.includes(chars[p]))continue;
     const alternatives=all.filter(w=>letters(w).every((c,i)=>i===p||c===chars[i]));
     if(alternatives.length===1&&alternatives[0]===r.word){
      writing={position:p,display:chars.map((c,i)=>i===p?'□':c).join(''),character:chars[p]};break;
     }
    }
   }
   for(const c of r.targets)covered.add(c);
   items.push({id:wordId(r.word),word:r.word,readings,targets:r.targets,sourceIds:[...r.ids].sort(order),writing});
  }
  result[g]={metadata:{version:1,grade:g,source:SOURCE,glyphRevision:GLYPH_REVISION,license:SOURCE.license,gradeScopeVerified:false,answerEquivalenceVerified:false,releaseStatus:'development-only',note:'四字熟語タグと表記・読みを固定辞書から抽出。語義は未収録。出題級・許容字体は未確認。'},metrics:{sourceEntries:entries.size,words:items.length,writing:items.filter(r=>r.writing).length,multipleReadings:items.filter(r=>r.readings.length>1).length,covered:covered.size,focusTotal:scopes[g].focus.size},items};
 }
 return result;
}
export function yojiCards(pack,grade){
 const m=pack?.metadata,metrics=pack?.metrics;
 if(!['pre1','one'].includes(grade)||m?.version!==1||m.grade!==grade||m.source?.sha256!==SOURCE.sha256||m.glyphRevision!==GLYPH_REVISION||m.gradeScopeVerified!==false||m.answerEquivalenceVerified!==false||m.releaseStatus!=='development-only'||!Array.isArray(pack.items)||pack.items.length!==metrics?.words)throw Error('四字熟語資料の版・級不一致');
 const cards=[],ids=new Set(),covered=new Set();let writing=0,multiple=0;
 for(const r of pack.items){
  if(!four(r.word)||r.id!==wordId(r.word)||ids.has(r.id)||!Array.isArray(r.readings)||!r.readings.length||r.readings.length>8||!r.readings.every(kana)||new Set(r.readings).size!==r.readings.length||!Array.isArray(r.sourceIds)||!r.sourceIds.length||!r.sourceIds.every(x=>typeof x==='string'&&/^\d+$/.test(x))||new Set(r.sourceIds).size!==r.sourceIds.length||!Array.isArray(r.targets)||!r.targets.length||!r.targets.every(c=>letters(r.word).includes(c))||new Set(r.targets).size!==r.targets.length)throw Error('四字熟語カード不正');
  ids.add(r.id);for(const c of r.targets)covered.add(c);
  if(r.readings.length>1)multiple++;
  const shared={word:r.word,sourceEvidence:'jmdict',reviewStatus:'source-matched',gradeScopeVerified:false,sourceIds:r.sourceIds};
  const note='JMdict四字熟語タグ・掲載読み。出典項目ID：'+r.sourceIds.join('、')+'。出題級・別解・語義は未確認。';
  const prefix='extended-'+grade+'-yoji-dict-';
  cards.push({...shared,id:prefix+'read-'+r.id,field:'yoji-dict-read',mode:'flashcard',prompt:'「'+r.word+'」の読みを思い出しましょう。',answer:r.readings.join('、'),explanation:(r.readings.length>1?'複数の掲載読みがあります。':'この固定辞書の掲載読みです。')+note});
  if(r.writing!==null){
   const w=r.writing,chars=letters(r.word);
   if(!w||r.readings.length!==1||!Number.isInteger(w.position)||w.position<0||w.position>3||chars[w.position]!==w.character||!r.targets.includes(w.character)||w.display!==chars.map((c,i)=>i===w.position?'□':c).join(''))throw Error('四字熟語書き取りカード不正');
   cards.push({...shared,id:prefix+'write-'+r.id,field:'yoji-dict-write',mode:'writing',prompt:'読み：'+r.readings[0]+'　「'+w.display+'」の□に入る漢字を書きましょう。',answer:r.word,explanation:'空欄は「'+w.character+'」。'+note});writing++;
  }
 }
 if(writing!==metrics.writing||multiple!==metrics.multipleReadings||covered.size!==metrics.covered)throw Error('四字熟語集計不一致');
 return cards;
}
