// 熟語の構成・意味・既存文脈を出典別に扱う自己確認モデル。
export const STRUCTURE_LABELS=["似た意味の漢字を重ねる","反対・対応する意味を組み合わせる","上の字が下の字を修飾する","下の字が上の字の目的語・補語になる","上の字が下の字を打ち消す"];
export function wordLabText(s){return typeof s==='string'&&s.trim()?s.trim():'';}

export function structureKind(answer){
 const short=['同義','対義','修飾','目的語・補語','打消し'];
 return Math.max(STRUCTURE_LABELS.indexOf(answer),short.indexOf(answer));
}

export function wordLabMask(scene,word){
 if(!wordLabText(scene)||!wordLabText(word))return '';
 const bits=scene.split(word);
 return bits.length===2?bits.join('【　】'):'';
}

export function buildWordLab(model,supplement,questions){
 const rows=[],seen=new Set(),structureClaims=new Map();
 const add=x=>{
  if(!wordLabText(x.word)||!wordLabText(x.id))return;
  const key=[x.kind,x.word,x.prompt||'',x.relation||'',x.review].join('|');
  if(seen.has(key))return;seen.add(key);rows.push(x);
  if(x.kind==='structure'){
   const a=structureClaims.get(x.word)||new Set();a.add(x.relation);structureClaims.set(x.word,a);
  }
 };
 for(const x of model?.entries||[]){
  if(!x||!['existing-reference','unreviewed'].includes(x.review))continue;
  const base={id:x.id,word:x.word,reading:wordLabText(x.reading),meaning:wordLabText(x.meaning),review:x.review,source:x.source};
  if(x.kind==='structure'&&Array.from(x.word).length===2&&STRUCTURE_LABELS.includes(x.relation)){
   add({...base,kind:'structure',relation:x.relation,breakdown:wordLabText(x.breakdown),prompt:'この熟語の構成を考えよう。',answer:x.relation});
  }else if(x.kind==='idiom'&&Array.from(x.word).length===4&&base.meaning){
   const scene=wordLabText(x.scene),example=wordLabText(x.example);
   const prompt=scene?(scene.includes(x.word)?wordLabMask(scene,x.word):scene):wordLabMask(example,x.word);
   if(prompt)add({...base,kind:'idiom',prompt,answer:x.word,example:example||scene});
  }else if(['homophone','spelling','okuri'].includes(x.kind)){
   const prompt=wordLabMask(x.example,x.word);
   if(prompt)add({...base,kind:x.kind,prompt,answer:x.word,example:x.example,breakdown:wordLabText(x.breakdown),related:Array.isArray(x.related)?x.related.filter(w=>typeof w==='string'):[]});
  }else if(x.kind==='pair'&&Array.isArray(x.related)&&x.related.length===1&&['対義','類義'].includes(x.relation)&&wordLabText(x.related[0])){
   add({...base,kind:'pair',relation:x.relation,prompt:'「'+x.word+'」の'+x.relation+'語を思い出そう。',answer:x.related[0],answerReading:wordLabText(x.otherReading)});
  }
 }
 if(supplement?.metadata?.status==='original-draft'&&supplement.metadata.version===1){
  for(const x of supplement.idioms||[]){
   if(Array.from(x.word||'').length!==4||!wordLabText(x.reading)||!wordLabText(x.meaning)||!wordLabText(x.scene))continue;
   const prompt=x.scene.includes(x.word)?wordLabMask(x.scene,x.word):x.scene;
   if(prompt)add({id:'supplement:'+x.id,word:x.word,kind:'idiom',reading:x.reading,meaning:x.meaning,prompt,answer:x.word,example:x.scene,source:'supplement',review:'unreviewed'});
  }
  for(const x of supplement.corrections||[]){
   if(!wordLabText(x.word)||!wordLabText(x.meaning)||!wordLabText(x.scene)||x.scene.split('【】').length!==2||x.scene.includes(x.word))continue;
   add({id:'supplement:'+x.id,word:x.word,kind:'spelling',reading:wordLabText(x.reading),meaning:x.meaning,prompt:x.scene.replace('【】','【　】'),answer:x.word,example:x.scene.replace('【】',x.word),source:'supplement',review:'unreviewed'});
  }
 }
 for(const q of questions||[]){
  if(!q||q.field!=='kousei'||typeof q.word!=='string'||Array.from(q.word).length!==2||!Array.from(q.word).every(c=>/^\p{Script=Han}$/u.test(c))||q.needsReview||!wordLabText(q.explanation))continue;
  const k=structureKind(q.answer);if(k<0||!Array.isArray(q.choices)||!q.choices.includes(q.answer))continue;
  const relation=STRUCTURE_LABELS[k];
  add({id:'drill:'+q.id,word:q.word,kind:'structure',relation,meaning:'',breakdown:q.explanation,prompt:'この熟語の構成を考えよう。',answer:relation,source:'drill',review:/draft|unverified|exclude/i.test(String(q.sourceEvidence||''))?'unreviewed':'existing-reference'});
 }
 return rows.map(x=>({...x,conflict:x.kind==='structure'&&structureClaims.get(x.word)?.size>1}));
}

export function filterWordLab(rows,{kind='all',mode='study',includeDrafts=false,scope=null,query='',exact=false}={}){
 const text=s=>typeof s==='string'?Array.from(s.normalize('NFKC')).map(c=>c>='ァ'&&c<='ヶ'?String.fromCodePoint(c.codePointAt(0)-96):c).join(''):'';
 const needle=text(query.trim());
 const inScope=word=>!scope||Array.from(word||'').filter(c=>/^\p{Script=Han}$/u.test(c)).every(c=>scope.has(c));
 return (rows||[]).filter(r=>(includeDrafts||r.review==='existing-reference')&&(kind==='all'||r.kind===kind)&&inScope(r.word)&&(r.kind!=='pair'||inScope(r.answer))&&(!needle||(exact?text(r.word)===needle:[r.word,r.reading,r.meaning,r.relation,r.answer].some(v=>text(v).includes(needle))))&&(mode!=='practice'||!r.conflict));
}

export function chooseWordLabSet(rows,limit=5,offset=0){
 const unique=[],seen=new Set();
 for(const r of rows||[]){if(!r||r.conflict||!r.prompt||!r.answer)continue;const key=[r.kind,r.word,r.prompt,r.answer].join('|');if(seen.has(key))continue;seen.add(key);unique.push(r);}
 const size=[5,10,20].includes(limit)?limit:5,start=unique.length?((Math.trunc(Number(offset)||0)%unique.length)+unique.length)%unique.length:0;
 return {total:unique.length,cards:[...unique.slice(start),...unique.slice(0,start)].slice(0,size)};
}
