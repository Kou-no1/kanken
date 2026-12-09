// JMdictの固定版に基づく難読語・書き取りの自己確認カード。検定採点には使わない。
export const SOURCE={name:'JMdict / EDRDG via scriptin/jmdict-simplified',tag:'3.6.2+20261208010459',dictDate:'2026-12-07',url:'https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261208010459/jmdict-eng-3.6.2%2B20261208010459.json.tgz',sha256:'e7c338cdec0beea69fc26d6274a41ad9db1a94719ad9b3285df9f2efd41419d0',bytes:11589099,entries:219426,license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',attributionUrl:'https://www.edrdg.org/edrdg/licence.html'};
export const GLYPH_REVISION='0be3577f7939ec85d2b4e373a7a94262e7449e13';
export const MAX_PER_FOCUS=6;
const han=c=>/^\p{Script=Han}$/u.test(c)&&c!=='々';
const kana=s=>typeof s==='string'&&/^[ぁ-ゖァ-ヶー]+$/u.test(s);
const wordId=s=>Array.from(s).map(c=>c.codePointAt(0).toString(16)).join('-');
const lexical=s=>typeof s==='string'&&Array.from(s).length>=2&&Array.from(s).length<=8&&Array.from(s).some(han)&&Array.from(s).every(c=>han(c)||/^[ぁ-ゖァ-ヶー]$/u.test(c));
const order=(a,b)=>a<b?-1:a>b?1:0;
// 書き取りの別表記調査でのみ仮名の種類をそろえる。表示と解答の文字は変えない。
const readingKey=s=>Array.from(s).map(c=>c>='ァ'&&c<='ヶ'?String.fromCodePoint(c.codePointAt(0)-96):c).join('');
const unsafe=new Set(['vulg','derog','sens','X','obsc','sl','col','joc','yoji']); // yojiは次の四字熟語専用工程に分離
const irregular=new Set(['iK','oK','io','sK','ik','ok','sk','obs']);
const tagged=(a,set)=>(a||[]).some(x=>set.has(x));
export function makeScopes(joyo,pre1,one){
 const base=new Set(joyo.map(r=>r['漢字']?.['通用字体']).filter(c=>typeof c==='string'&&Array.from(c).length===1&&han(c)));
 const focus={pre1:new Set(pre1.items.map(r=>r.char).filter(c=>c&&han(c))),one:new Set(one.items.map(r=>r.char).filter(c=>c&&han(c)))};
 if(base.size!==2136||focus.pre1.size!==844||focus.one.size!==2535||pre1.metadata.source.revision!==GLYPH_REVISION||one.metadata.source.revision!==GLYPH_REVISION)throw Error('候補字の版・件数不一致');
 // 「芸」は同じ符号位置の別字種を含む。元台帳は変えず、新出字の目印からだけ除外する。
 const excluded={pre1:[...focus.pre1].filter(c=>base.has(c)||focus.one.has(c)),one:[...focus.one].filter(c=>base.has(c)||focus.pre1.has(c))};
 for(const g of ['pre1','one'])for(const c of excluded[g])focus[g].delete(c);
 return {pre1:{focus:focus.pre1,scope:new Set([...base,...focus.pre1]),excluded:excluded.pre1},one:{focus:focus.one,scope:new Set([...base,...focus.pre1,...focus.one]),excluded:excluded.one}};
}
function validSourceEntry(w){
 if(!w||typeof w.id!=='string'||!/^\d+$/.test(w.id)||!Array.isArray(w.kanji)||!Array.isArray(w.kana)||!Array.isArray(w.sense))throw Error('JMdict entry format');
 for(const k of w.kanji)if(typeof k.text!=='string'||!Array.isArray(k.tags)||typeof k.common!=='boolean')throw Error('JMdict spelling format '+w.id);
 for(const k of w.kana)if(typeof k.text!=='string'||!Array.isArray(k.tags)||typeof k.common!=='boolean'||!Array.isArray(k.appliesToKanji)||!k.appliesToKanji.every(t=>typeof t==='string'))throw Error('JMdict reading format '+w.id);
}
export function collectWords(words,scopes,excluded={pre1:new Set(),one:new Set()}){
 // 全辞書に対して、表記と読みの制限を厳密に適用する。選別外の同音語も書取の曖昧さ判定に使用。
 const maps={pre1:new Map(),one:new Map()},byReading=new Map(),entryIds=new Set(),seen={pre1:0,one:0};
 for(const w of words){
  validSourceEntry(w);if(entryIds.has(w.id))throw Error('JMdict ID duplicate '+w.id);entryIds.add(w.id);
  const blocked=w.sense.some(s=>tagged(s.misc,unsafe)||tagged(s.partOfSpeech,unsafe));
  for(const k of w.kanji){
   const word=k.text,applicable=w.kana.filter(a=>a.appliesToKanji.includes('*')||a.appliesToKanji.includes(word));
   for(const a of applicable){
    if(!kana(a.text))continue;
    const key=readingKey(a.text);
    if(!byReading.has(key))byReading.set(key,new Set());
    byReading.get(key).add(word);
   }
   if(!lexical(word))continue;
   const chars=Array.from(word).filter(han);
   for(const g of ['pre1','one']){
    const {focus,scope}=scopes[g],targets=[...new Set(chars.filter(c=>focus.has(c)))];
    if(!targets.length||chars.some(c=>!scope.has(c))||excluded[g]?.has(word))continue;
    const m=maps[g];if(!m.has(word))m.set(word,{word,targets,readings:new Set(),ids:new Set(),common:false,blocked:false});
    const item=m.get(word);
    // 一つでも不適格な同表記の辞書項目があれば、読みを勝手に間引かず除外する。
    if(blocked||tagged(k.tags,irregular)||!applicable.length||applicable.some(a=>!kana(a.text)||tagged(a.tags,irregular)))item.blocked=true;
    item.ids.add(w.id);
    for(const a of applicable)if(kana(a.text))item.readings.add(a.text);
    item.common=item.common||k.common||applicable.some(a=>a.common);
   }
  }
 }
 const packs={};
 for(const g of ['pre1','one']){
  const candidates=[...maps[g].values()].filter(r=>!r.blocked&&r.readings.size>0&&r.readings.size<=8&&r.ids.size<=12);
  candidates.sort((a,b)=>Number(b.common)-Number(a.common)||a.readings.size-b.readings.size||Array.from(a.word).length-Array.from(b.word).length||order(a.word,b.word));
  const focusCounts=new Map(),covered=new Set(),items=[];let ambiguous=0,writes=0;
  for(const r of candidates){
   const available=r.targets.filter(c=>(focusCounts.get(c)||0)<MAX_PER_FOCUS).sort((a,b)=>(focusCounts.get(a)||0)-(focusCounts.get(b)||0)||order(a,b));
   if(!available.length)continue;
   const focus=available[0],readings=[...r.readings].sort(order),letters=Array.from(r.word);
   let writing=null;
   // 一読みだけの語で、全辞書の同じ読み・同じ文字数・同じ伏字以外の文字を照合。
   // 書き取りも自己確認であり、辞書外の別解や漢検の許容字体は保証しない。
   if(readings.length===1){
    const all=[...(byReading.get(readingKey(readings[0]))||[])];
    for(let pos=0;pos<letters.length;pos++){
     if(letters[pos]!==focus)continue;
     const alternatives=all.filter(w=>{const c=Array.from(w);return c.length===letters.length&&c.every((x,i)=>i===pos||x===letters[i]);});
     if(alternatives.length===1&&alternatives[0]===r.word){
      const display=letters.map((c,i)=>i===pos?'□':c).join('');
      writing={display,position:pos,character:focus,reading:readings[0]};writes++;break;
     }
    }
   }else ambiguous++;
   for(const c of r.targets)covered.add(c);
   focusCounts.set(focus,(focusCounts.get(focus)||0)+1);
   items.push({id:wordId(r.word),word:r.word,readings,sourceIds:[...r.ids].sort(order),focus,targets:r.targets,common:r.common,writing});
  }
  packs[g]={metadata:{version:1,grade:g,source:SOURCE,glyphRevision:GLYPH_REVISION,license:SOURCE.license,gradeScopeVerified:false,answerEquivalenceVerified:false,releaseStatus:'development-only',note:'辞書から表記・適用読みを抽出した派生教材。語義・例文は含めない。公式の級別範囲・許容字体は未確認。'},metrics:{sourceEntries:entryIds.size,eligible:candidates.length,words:items.length,multipleReadings:ambiguous,writing:writes,covered:covered.size,focusTotal:scopes[g].focus.size,excludedSameCodepoint:scopes[g].excluded||[],uncovered:[...scopes[g].focus].filter(c=>!covered.has(c)).sort(order)},items};
 }
 return packs;
}
export function vocabularyCards(pack,grade){
 if(!pack||pack.metadata?.version!==1||pack.metadata.grade!==grade||pack.metadata.source?.sha256!==SOURCE.sha256||pack.metadata.glyphRevision!==GLYPH_REVISION||pack.metadata.gradeScopeVerified!==false||pack.metadata.answerEquivalenceVerified!==false||!Array.isArray(pack.items)||pack.items.length!==pack.metrics.words)throw Error('難読語資料の版・級不一致');
 const cards=[],ids=new Set(),words=new Set();let writingCount=0,multiple=0;
 for(const r of pack.items){
  if(!lexical(r.word)||r.id!==wordId(r.word)||words.has(r.word)||!Array.isArray(r.readings)||!r.readings.length||r.readings.length>8||!r.readings.every(kana)||new Set(r.readings).size!==r.readings.length||!Array.isArray(r.sourceIds)||!r.sourceIds.length||!r.sourceIds.every(x=>typeof x==='string'&&/^\d+$/.test(x))||!Array.isArray(r.targets)||!r.targets.includes(r.focus)||!r.word.includes(r.focus))throw Error('難読語カード不正 '+r.id);
  words.add(r.word);if(r.readings.length>1)multiple++;
  const shared={word:r.word,sourceEvidence:'jmdict',reviewStatus:'source-matched',gradeScopeVerified:false,sourceIds:r.sourceIds};
  const note='JMdict掲載の表記・読み。出典項目ID：'+r.sourceIds.join('、')+'。検定での出題級・別解は未確認。';
  const id='extended-'+grade+'-vocab-';
  cards.push({...shared,id:id+'read-'+r.id,field:'voc-read',mode:'flashcard',prompt:'「'+r.word+'」の辞書掲載の読みを一つ思い出しましょう。',answer:r.readings.join('、'),explanation:(r.readings.length>1?'複数の掲載読みがあります。':'この固定辞書の掲載読みです。')+note});
  if(r.writing!==null){
   const w=r.writing,letters=Array.from(r.word);
   if(!w||r.readings.length!==1||!Number.isInteger(w.position)||w.position<0||w.position>=letters.length||letters[w.position]!==w.character||w.character!==r.focus||w.reading!==r.readings[0]||w.display!==letters.map((c,i)=>i===w.position?'□':c).join(''))throw Error('書き取りカード不正 '+r.id);
   cards.push({...shared,id:id+'write-'+r.id,field:'voc-write',mode:'writing',prompt:'読み：'+w.reading+'　「'+w.display+'」の□に入る漢字を一字書きましょう。',answer:r.word,explanation:'空欄は「'+w.character+'」。'+note});writingCount++;
  }
 }
 for(const q of cards){if(ids.has(q.id))throw Error('重複カード');ids.add(q.id);}
 if(writingCount!==pack.metrics.writing||multiple!==pack.metrics.multipleReadings)throw Error('カード数不一致');
 return cards;
}
