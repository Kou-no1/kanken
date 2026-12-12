// 常用漢字表の音訓と既存の語の読み・校閲前文例を区別する参照学習モデル。
export function readingKey(s){return typeof s==='string'?Array.from(s.normalize('NFKC')).map(c=>c>='ァ'&&c<='ヶ'?String.fromCodePoint(c.codePointAt(0)-96):c).join('').replace(/-/g,''):'';}

export function canonicalList(values,kind){
 const rule=kind==='on'?/^[ァ-ヶー]+$/u:/^[ぁ-ゖー]+(?:-[ぁ-ゖー]+)?$/u;
 return [...new Set((Array.isArray(values)?values:[]).filter(s=>typeof s==='string'&&rule.test(s)))];
}

export function readingCards(items,{mode='mixed',char='',limit=10,offset=0}={}){
 const cards=[],seen=new Set();
 for(const x of items||[]){
  if(!x||typeof x.char!=='string'||!/^\p{Script=Han}$/u.test(x.char)||seen.has(x.char)||char&&x.char!==char)continue;seen.add(x.char);
  const on=canonicalList(x.on,'on'),kun=canonicalList(x.kun,'kun');
  const examples=(kind,values)=>{
   const keys=new Set(values.map(readingKey)),out=[],used=new Set();
   for(const w of Array.isArray(x.words)?x.words:[]){
    if(!w||typeof w.w!=='string'||!w.w.includes(x.char)||used.has(w.w)||w.confidence!=='high'||/draft|unverified|exclude/i.test(String(w.sourceEvidence||''))||typeof w.reading!=='string'||! /^[ぁ-ゖー]+$/u.test(w.reading)||!keys.has(readingKey(w.r)))continue;
    // 語の中の表層音は漢字表の音訓と同じとは限らない。
    if((kind==='on'&&canonicalList([w.r],'on').length===0)||(kind==='kun'&&canonicalList([w.r],'kun').length===0))continue;
    used.add(w.w);out.push({word:w.w,reading:w.reading,sourceReading:w.r});
    if(out.length===3)break;
   }return out;
  };
  if(mode==='on'||mode==='kun'){
   const values=mode==='on'?on:kun;if(values.length)cards.push({char:x.char,kind:mode,readings:values,examples:examples(mode,values)});
  }else{
   const onKeys=new Set(on.map(readingKey)),kunKeys=new Set(kun.map(readingKey));
   for(const [kind,values,other] of [['on',on,kunKeys],['kun',kun,onKeys]]){
    for(const value of values){
     const reading=readingKey(value);if(other.has(reading)||cards.some(c=>c.char===x.char&&c.kind===kind&&c.reading===reading))continue;
     cards.push({char:x.char,kind,reading,readings:[value],examples:examples(kind,[value])});
    }
   }
  }
 }
 const start=cards.length?((Math.trunc(Number(offset)||0)%cards.length)+cards.length)%cards.length:0;
 const ordered=[...cards.slice(start),...cards.slice(0,start)];
 return {total:cards.length,cards:ordered.slice(0,[5,10,20].includes(limit)?limit:10)};
}

export function confirmedReadingGroups(atlas,grade){
 if(!atlas||atlas.loaded?.size!==10)return [];
 const groups=new Map();
 for(const item of atlas.words||[]){
  if(!item||typeof item.word!=='string'||!item.word.trim()||item.unconfirmed!==0||!Array.isArray(item.readings)||item.readings.length!==1||! /^[ぁ-ゖー]+$/u.test(item.readings[0]))continue;
  const reading=item.readings[0],sources=(item.sources||[]).filter(s=>s.confirmed&&s.reading===reading&&!/draft|unverified|exclude/i.test(String(s.sourceEvidence||'')));
  if(!sources.length)continue;
  const group=groups.get(reading)||{reading,kind:'confirmed',words:[]};
  if(!group.words.some(w=>w.word===item.word))group.words.push({word:item.word,reading,grades:[...new Set(sources.map(s=>s.grade))],labels:[...new Set(sources.map(s=>s.gradeLabel))]});
  groups.set(reading,group);
 }
 return [...groups.values()].filter(g=>g.words.length>=2&&(grade==='all'||g.words.some(w=>w.grades.includes(grade)))).sort((a,b)=>a.reading.localeCompare(b.reading,'ja')).map(g=>({...g,words:g.words.sort((a,b)=>a.word.localeCompare(b.word,'ja'))}));
}

export function draftComparisonGroups(model){
 const groups=new Map();
 for(const x of model?.entries||[]){
  if(x?.kind!=='homophone'||x.review!=='unreviewed'||! /^[ぁ-ゖー]+$/u.test(x.reading)||typeof x.word!=='string'||!x.word||typeof x.meaning!=='string'||!x.meaning||typeof x.example!=='string'||!x.example.includes(x.word))continue;
  const g=groups.get(x.reading)||{reading:x.reading,kind:'draft',words:[]};
  if(!g.words.some(w=>w.word===x.word))g.words.push({word:x.word,reading:x.reading,meaning:x.meaning,example:x.example,related:Array.isArray(x.related)?x.related.filter(v=>typeof v==='string'):[]});
  groups.set(x.reading,g);
 }
 return [...groups.values()].flatMap(g=>{
  // 別の語の出典行もあり、同じ読みの関連語として明示されたものだけを比較する。
  const words=g.words.filter(w=>g.words.some(other=>other.word!==w.word&&(w.related.includes(other.word)||other.related.includes(w.word))));
  return words.length>=2?[{...g,words}]:[];
 }).sort((a,b)=>a.reading.localeCompare(b.reading,'ja'));
}

export function filterReadingGroups(groups,query=''){
 const q=readingKey(String(query).trim()).toLowerCase();
 return (groups||[]).filter(g=>!q||readingKey(g.reading).includes(q)||g.words.some(w=>readingKey(w.word).includes(q)));
}
