// 既存の称号・独自文脈教材を参照する。新規の採点問題は作らない。
export const labels={
  "idiom": "四字熟語",
  "pair": "対義語・類義語",
  "structure": "熟語の構成",
  "homophone": "同音異義語",
  "spelling": "文に合う漢字",
  "okuri": "送り仮名"
};
const structures=["似た意味の漢字を重ねる","反対・対応する意味を組み合わせる","上の字が下の字を修飾する","下の字が上の字の目的語・補語になる","上の字が下の字を打ち消す"];
export function normalize(value){return Array.from(String(value??"").normalize("NFKC").toLowerCase()).map(c=>c>="ァ"&&c<="ヶ"?String.fromCodePoint(c.codePointAt(0)-96):c).join("").replace(/[\s・-]/g,"");}

export function compileContext({context,usage,titles}){
 const entries=[],ids=new Set();
 const nonempty=s=>typeof s==="string"&&s.trim().length>0;
 const reading=s=>typeof s==="string"&&/^[ぁ-ゖー]+$/.test(s);
 const scene=(s,word)=>{if(!nonempty(s)||s.split("【】").length!==2)throw Error("文脈の穴が不正");return s.replace("【】",word);};
 const add=(source,section,index,value)=>{
  const id=source+":"+section+":"+(index+1);
  if(ids.has(id)||!nonempty(value.word)||!labels[value.kind])throw Error("語句台帳の形式不正");
  ids.add(id);
  entries.push({id,source,section,review:source==="titles"?"existing-reference":"unreviewed",...value});
 };
 if(context?.metadata?.status!=="original-draft"||usage?.metadata?.status!=="original-draft")throw Error("独自教材の版を再確認してください");
 if(!Array.isArray(titles.titles))throw Error("称号教材が不正");
 titles.titles.forEach((t,i)=>{
  if(!nonempty(t.word)||!reading(t.reading)||!nonempty(t.meaning)||!nonempty(t.example))throw Error("称号教材が不正");
  add("titles","titles",i,{kind:"idiom",word:t.word,reading:t.reading,meaning:t.meaning,example:t.example,related:[]});
 });
 context.idioms.forEach(([word,r,meaning,example],i)=>{
  if(!reading(r)||!nonempty(meaning)||!nonempty(example))throw Error("四字熟語の形式不正");
  add("context","idioms",i,{kind:"idiom",word,reading:r,meaning,scene:example,related:[]});
 });
 context.pairs.forEach(([word,other,otherReading,kind,meaning],i)=>{
  if(!nonempty(other)||other===word||!reading(otherReading)||!["対義","類義"].includes(kind)||!nonempty(meaning))throw Error("対義・類義の形式不正");
  add("context","pairs",i,{kind:"pair",word,related:[other],otherReading,relation:kind,meaning});
 });
 context.structures.forEach(([word,type,breakdown,meaning],i)=>{
  if(!Number.isInteger(type)||!structures[type]||!nonempty(breakdown)||!nonempty(meaning))throw Error("構成の形式不正");
  add("context","structures",i,{kind:"structure",word,relation:structures[type],breakdown,meaning,related:[]});
 });
 usage.homophones.forEach(([word,other,r,s,meaning],i)=>{
  if(!nonempty(other)||word===other||!reading(r)||!nonempty(meaning))throw Error("同音異義語の形式不正");
  add("usage","homophones",i,{kind:"homophone",word,reading:r,meaning,example:scene(s,word),related:[other]});
 });
 usage.corrections.forEach(([word,other,s,meaning],i)=>{
  if(!nonempty(other)||word===other||!nonempty(meaning))throw Error("表記例の形式不正");
  // 誤字候補や別の実在語を、無条件に誤りとして表示しない。正しい文例だけ扱う。
  add("usage","corrections",i,{kind:"spelling",word,meaning,example:scene(s,word),related:[]});
 });
 usage.okuri.forEach(([word,r,char,s],i)=>{
  if(!reading(r)||!nonempty(char)||Array.from(char).length!==1||!word.startsWith(char)||!reading(word.slice(char.length))||!r.endsWith(word.slice(char.length)))throw Error("送り仮名の形式不正");
  add("usage","okuri",i,{kind:"okuri",word,reading:r,example:scene(s,word),breakdown:"漢字："+char+"／送り仮名："+word.slice(char.length),related:[]});
 });
 const byWord=new Map(),byReading=new Map();
 for(const item of entries){
  for(const word of [item.word,...item.related]){
   const a=byWord.get(word)||[];a.push(item);byWord.set(word,a);
  }
  if(item.kind==="homophone"){
   const a=byReading.get(item.reading)||[];a.push(item);byReading.set(item.reading,a);
  }
 }
 return {entries,byWord,byReading};
}

export function searchContext(model,{query="",kind="all",includeDrafts=false}={}){
 const term=normalize(query);
 return model.entries.filter(e=>(includeDrafts||e.review==="existing-reference")&&(kind==="all"||e.kind===kind)&&(!term||[e.word,e.reading,e.otherReading,e.meaning,e.example,e.scene,e.breakdown,e.relation,...e.related].some(v=>normalize(v).includes(term))));
}

export function contextForWord(model,word,includeDrafts=false){
 return (model.byWord.get(word)||[]).filter(e=>includeDrafts||e.review==="existing-reference");
}

export function homophoneGroup(model,entry,includeDrafts=false){
 if(entry.kind!=="homophone"||!includeDrafts)return [];
 return (model.byReading.get(entry.reading)||[]).filter(x=>x.word!==entry.word&&x.review==="unreviewed");
}
