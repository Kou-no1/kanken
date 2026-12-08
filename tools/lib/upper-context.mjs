// 独自の文脈付き追加問題。既存問題とID、配点を変更しない。
export function appendContextDrafts({grade,scope,pool,drafts}){
 const chars=s=>Array.from(String(s)).filter(c=>/[\u3400-\u9fff\uf900-\ufaff]/.test(c));
 const allowed=s=>chars(s).every(c=>scope.has(c));
 const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);return(h>>>0).toString(36)};
 const labels=["似た意味の漢字を重ねる","反対・対応する意味を組み合わせる","上の字が下の字を修飾する","下の字が上の字の目的語・補語になる","上の字が下の字を打ち消す"];
 const added={};
 function add(field,key,value){
  if(!pool[field])return;
  const id=`g${String(grade).replace(".","p")}-${field}-context-${hash(key)}`;
  if(pool[field].some(q=>q.id===id||q.word===value.word))return;
  const item={id,field,...value,sourceEvidence:"original-draft"};
  if(item.choices){const n=parseInt(hash(id),36)%item.choices.length;item.choices=[...item.choices.slice(n),...item.choices.slice(0,n)];if(new Set(item.choices).size!==item.choices.length||item.choices.filter(c=>c===item.answer).length!==1)throw Error(id);}
  pool[field].push(item);added[field]=(added[field]||0)+1;
 }
 const idioms=drafts.idioms.filter(([word])=>allowed(word));
 for(const [word,reading,meaning,scene] of idioms){
  const letters=Array.from(word),pos=parseInt(hash(word),36)%letters.length,answer=letters[pos];letters[pos]="□";
  const context=allowed(scene)?scene:undefined;
  add("yoji",word,{mode:"handwrite",targetChar:answer,word,reading,prompt:`「${letters.join("")}」（${reading}）の□に入る漢字を書きなさい。`,...(context?{context}:{}),answer,explanation:`${word}：${meaning}。使う場面：${scene}`});
  const distractors=idioms.filter(x=>x[0]!==word&&x[2]!==meaning).map(x=>x[2]);
  if(distractors.length>=3){const offset=parseInt(hash(word),36)%distractors.length,choices=[meaning,...[...distractors.slice(offset),...distractors.slice(0,offset)].slice(0,3)];add("yojiMeaning",word,{mode:"choice",word,prompt:`四字熟語「${word}」の意味を選びなさい。`,answer:meaning,choices,explanation:`${word}（${reading}）：${meaning}。使う場面：${scene}`});}
 }
 for(const [word,answer,reading,kind,reason] of drafts.pairs)if(allowed(word+answer))add("taigi",word+answer,{mode:"handwrite",word,prompt:`「${word}」の${kind}語（読み：${reading}）を書きなさい。`,answer,reading,explanation:`${word}の${kind}語の一つは「${answer}」です。${reason}`});
 for(const [word,type,breakdown,reason] of drafts.structures)if(allowed(word))add("kousei",word,{mode:"choice",word,prompt:`「${word}」の熟語の構成を選びなさい。`,answer:labels[type],choices:labels,explanation:`${breakdown} ${reason}`});
 return added;
}
