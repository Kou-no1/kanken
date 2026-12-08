// 文脈で読み・書き分けを練習する独自追加問題。
export function appendUsageDrafts({grade,scope,pool,drafts,items=[]}){
 const allowed=s=>Array.from(String(s)).filter(c=>/[\u3400-\u9fff\uf900-\ufaff]/.test(c)).every(c=>scope.has(c));
 const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);return(h>>>0).toString(36)};
 const kana=s=>/^[ぁ-ゖー]+$/.test(s);
 const oneSlot=s=>typeof s==='string'&&s.split('【】').length===2;
 const counts={};
 function add(field,key,value){
  if(!Array.isArray(pool[field]))return;
  const id=`g${String(grade).replace('.','p')}-${field}-usage-${hash(key)}`;
  if(pool[field].some(q=>q.id===id||q.prompt===value.prompt))return;
  const question={id,field,...value,sourceEvidence:'original-draft'};
  if(question.choices){
   if(new Set(question.choices).size!==question.choices.length||question.choices.filter(c=>c===question.answer).length!==1)throw Error(id);
   const n=parseInt(hash(id),36)%question.choices.length;
   question.choices=[...question.choices.slice(n),...question.choices.slice(0,n)];
  }
  pool[field].push(question);counts[field]=(counts[field]||0)+1;
 }
 for(const [answer,other,reading,scene,reason] of drafts.homophones||[]){
  if(!oneSlot(scene)||answer===other||!kana(reading)||!allowed(answer+other+scene))continue;
  const prompt=scene.replace('【】','（'+reading+'）')+' 括弧内を文に合う漢字に直しなさい。';
  add('doon',answer+':'+scene,{mode:grade===3?'choice':'handwrite',word:answer,reading,prompt,answer,...(grade===3?{choices:[answer,other]}:{}),explanation:'正しくは「'+scene.replace('【】',answer)+'」。'+answer+'：'+reason});
 }
 for(const [word,wrong,scene,reason] of drafts.corrections||[]){
  const a=Array.from(word),b=Array.from(wrong);
  if(a.length!==b.length||!oneSlot(scene)||!allowed(word+wrong+scene))continue;
  const diff=a.map((c,i)=>c!==b[i]?i:-1).filter(i=>i>=0);
  if(diff.length!==1)continue;
  const answer=a[diff[0]];
  add('goji',word+':'+scene,{mode:'handwrite',targetChar:answer,word,prompt:'「'+scene.replace('【】',wrong)+'」の誤字一字を正しい漢字に直しなさい。',answer,explanation:'正しくは「'+scene.replace('【】',word)+'」。'+reason});
 }
 for(const [word,reading,char,scene] of drafts.okuri||[]){
  if(!oneSlot(scene)||!kana(reading)||!allowed(word+scene)||!scope.has(char)||!word.startsWith(char)||!kana(word.slice(char.length))||!reading.endsWith(word.slice(char.length)))continue;
  // 既存の常用漢字表由来の語例に存在する場合は一致も記録する。未照合でも独自下書きの扱いを変えない。
  const item=items.find(x=>x.char===char);
  const match=Boolean(item?.words?.some(w=>w.w===word&&w.reading===reading&&w.confidence==='high'));
  add('okurigana',word+':'+scene,{mode:'handwrite',targetChar:char,word,reading,prompt:scene.replace('【】','（'+reading+'）')+' 括弧内を漢字「'+char+'」と送り仮名で書きなさい。',answer:word,explanation:'正しくは「'+scene.replace('【】',word)+'」。漢字は「'+char+'」、送り仮名は「'+word.slice(char.length)+'」です。',dictionaryExampleMatch:match});
 }
 return counts;
}
