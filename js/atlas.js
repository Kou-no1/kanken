// 10級〜2級の既存漢字マスターを参照。学習記録や教材は変更しない。
export function confirmedWord(w){
 return typeof w?.w==="string"&&w.w.trim()!==""&&typeof w.reading==="string"&&w.reading.trim()!==""&&w.confidence==="high"&&w.sourceEvidence!=="original-reading-draft";
}

export function norm(value){
 return Array.from(String(value??"").normalize("NFKC").toLowerCase()).map(c=>c>="ァ"&&c<="ヶ"?String.fromCodePoint(c.codePointAt(0)-96):c).join("").replace(/[\s・-]/g,"");
}

export function makeAtlas(sets){
 const chars=[],charMap=new Map(),wordMap=new Map(),loaded=new Set();
 const sorted=[...sets].sort((a,b)=>b.profile.grade-a.profile.grade);
 for(const {profile:p,items} of sorted){
  if(!Number.isFinite(p.grade)||p.grade<2||p.grade>10||loaded.has(p.grade)||!Array.isArray(items)||items.length!==p.newKanjiCount)throw Error("級別漢字データの件数が一致しません。");
  loaded.add(p.grade);
  for(const item of items){
   if(typeof item.char!=="string"||Array.from(item.char).length!==1||charMap.has(item.char))throw Error("漢字の重複または不正な字形があります。");
   const entry={...item,grade:p.grade,gradeLabel:p.label,schoolYear:p.schoolYear||null};
   chars.push(entry);charMap.set(item.char,entry);
   for(const w of item.words||[]){
    if(typeof w.w!=="string"||!w.w.trim())continue;
    if(!wordMap.has(w.w))wordMap.set(w.w,{word:w.w,sources:[],readings:[],unconfirmed:0});
    const target=wordMap.get(w.w);
    const confirmed=confirmedWord(w);
    target.sources.push({char:item.char,grade:p.grade,gradeLabel:p.label,reading:confirmed?w.reading:"",confirmed,eligible:confirmed&&w.usableForQuestions===true,confidence:w.confidence||"none",sourceEvidence:w.sourceEvidence||""});
    if(confirmed&&!target.readings.includes(w.reading))target.readings.push(w.reading);
    if(!confirmed)target.unconfirmed++;
   }
  }
 }
 return {chars,charMap,wordMap,words:[...wordMap.values()],loaded};
}

export function visibleGrades(grade,scope,current){
 return scope==="all"||scope==="current"&&grade===current||String(grade)===scope;
}

export function filterChars(atlas,{scope="current",current=4,query="",mastery="all",strokes="",radical=""}={},learned={}){
 const q=norm(query),rad=norm(radical);
 return atlas.chars.filter(x=>{
  if(!visibleGrades(x.grade,scope,current))return false;
  if(mastery!=="all"){
   if(x.grade!==current)return false;
   const known=Number(learned["kanji:"+x.char]?.level)>=5;
   if(mastery==="known"&&!known||mastery==="unknown"&&known)return false;
  }
  if(strokes!==""&&Number(strokes)!==x.strokes)return false;
  if(rad&&![x.bushu,x.bushuName,x.bushuRadical].some(s=>norm(s).includes(rad)))return false;
  if(!q)return true;
  return [x.char,x.bushu,x.bushuName,x.bushuRadical,...(x.on||[]),...(x.kun||[]),...(x.words||[]).flatMap(w=>[w.w,confirmedWord(w)?w.reading:""])].some(v=>norm(v).includes(q));
 });
}

export function filterWords(atlas,{scope="current",current=4,query="",wordStatus="confirmed"}={}){
 const q=norm(query);
 return atlas.words.flatMap(w=>{
  const sources=w.sources.filter(s=>visibleGrades(s.grade,scope,current));
  if(!sources.length)return [];
  const readings=[...new Set(sources.filter(s=>s.confirmed).map(s=>s.reading))];
  if(wordStatus==="confirmed"&&!readings.length||wordStatus==="pending"&&readings.length)return [];
  if(q&&![w.word,...readings].some(v=>norm(v).includes(q)))return [];
  return [{word:w.word,sources,readings,unconfirmed:sources.filter(s=>!s.confirmed).length,allReadings:w.readings}];
 });
}

export function relatedCards(atlas,char,max=5){
 const item=atlas.charMap.get(char);
 if(!item||atlas.loaded.size!==10||!Number.isInteger(max)||max<1)return [];
 const cards=[],seen=new Set();
 for(const w of item.words||[]){
  if(!confirmedWord(w)||w.usableForQuestions!==true||seen.has(w.w))continue;
  const word=atlas.wordMap.get(w.w);
  // 複数読み・未確認の読み候補がある語は、単一の読みを問うカードにしない。
  if(!word||word.readings.length!==1||word.unconfirmed>0)continue;
  seen.add(w.w);cards.push({word:w.w,reading:word.readings[0],char:item.char,grade:item.grade});
  if(cards.length>=max)break;
 }
 return cards;
}
