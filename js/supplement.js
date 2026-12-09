// 独立した参考練習。採点・保存には接続しない。
export const labels=["同義（近い意味）","対義・対応","修飾","目的語・補語","打ち消し"];
export function validateDrafts(data){
 if(data?.metadata?.status!=="original-draft"||data.metadata.version!==1||!Array.isArray(data.pairs)||!Array.isArray(data.structures))throw Error("参考教材の版が不正です。");
 const ids=new Set(),pairKeys=new Set(),words=new Set(),text=s=>typeof s==="string"&&s.trim()!=="",kana=s=>typeof s==="string"&&/^[ぁ-ゖー]+$/.test(s);
 const id=(v,p)=>{if(typeof v!=="string"||!new RegExp("^"+p+"[0-9]{3}$").test(v)||ids.has(v))throw Error("IDの不正・重複");ids.add(v);};
 for(const r of data.pairs){
  id(r.id,"p");
  if(!text(r.left)||!text(r.right)||r.left===r.right||!kana(r.leftReading)||!kana(r.rightReading)||!text(r.reason)||!["対義","対応"].includes(r.relation))throw Error("対語の形式 "+r.id);
  const key=[r.left,r.right].sort().join("|");if(pairKeys.has(key))throw Error("対語の重複 "+r.id);pairKeys.add(key);
 }
 for(const r of data.structures){
  id(r.id,"s");
  if(typeof r.word!=="string"||Array.from(r.word).length!==2||!Array.from(r.word).every(c=>/[\u3400-\u9fff\uf900-\ufaff]/.test(c))||!kana(r.reading)||!Number.isInteger(r.type)||!labels[r.type]||!text(r.reason)||words.has(r.word))throw Error("熟語構成の形式 "+r.id);
  words.add(r.word);
 }
 return true;
}

export function inScope(word,scope){return Array.from(word).filter(c=>/[\u3400-\u9fff\uf900-\ufaff]/.test(c)).every(c=>scope.has(c));}

export function buildSupplement(data,atlas,grade){
 validateDrafts(data);
 if(atlas.loaded.size!==10||!atlas.loaded.has(grade))throw Error("全級の教材を読み込んでください。");
 const scope=new Set(atlas.chars.filter(c=>c.grade>=grade).map(c=>c.char)),questions={pair:[],structure:[],addYomi:[]};
 for(const p of data.pairs)if(inScope(p.left+p.right,scope))questions.pair.push({id:"extra-"+p.id,field:"pair",word:p.left,reading:p.leftReading,answer:p.right,answerReading:p.rightReading,relation:p.relation,explanation:p.reason,review:"unreviewed"});
 for(const p of data.structures)if(inScope(p.word,scope))questions.structure.push({id:"extra-"+p.id,field:"structure",word:p.word,reading:p.reading,answer:labels[p.type],explanation:p.reason,review:"unreviewed"});
 const seen=new Set();
 for(const ch of atlas.chars.filter(c=>c.grade===grade)){
  for(const w of ch.words||[]){
   const word=atlas.wordMap.get(w.w);
   if(w.usableForQuestions!==true||w.confidence!=="high"||w.sourceEvidence==="original-reading-draft"||!word||word.readings.length!==1||word.unconfirmed!==0||seen.has(w.w)||!inScope(w.w,scope))continue;
   const reading=word.readings[0],letters=Array.from(reading);
   if(!/^[ぁ-ゖー]+$/.test(reading)||letters.length<2)continue;
   const slots=letters.map((c,i)=>/[ゃゅょっぁぃぅぇぉゎー]/.test(c)?-1:i).filter(i=>i>=0);
   if(!slots.length)continue;
   const at=slots[letters.length%slots.length],answer=letters[at];
   seen.add(w.w);letters[at]="□";
   questions.addYomi.push({id:"extra-add-"+grade+"-"+w.w,field:"addYomi",word:w.w,shown:letters.join(""),answer,reading,explanation:w.w+"："+reading,review:"dictionary-reference"});
  }
 }
 return questions;
}

export function pickQuestions(list,limit=10,seen=new Set(),random=Math.random){
 if(![5,10,20,30].includes(limit))throw Error("問題数が不正");
 const fresh=list.filter(q=>!seen.has(q.id)),rest=list.filter(q=>seen.has(q.id));
 const shuffle=items=>{const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
 return [...shuffle(fresh),...shuffle(rest)].slice(0,Math.min(limit,list.length));
}
