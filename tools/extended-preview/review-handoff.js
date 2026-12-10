// 校閲作業の引き継ぎと構造検査。候補字・採点ルールを変更しない。
export function glyphInfo(value,parent){
  const points=s=>Array.from(s||"").map(c=>"U+"+c.codePointAt(0).toString(16).toUpperCase().padStart(4,"0")).join(" ");
  const normalized=value?value.normalize("NFKC"):"";
  return {points:points(value),parentPoints:points(parent),normalized:normalized!==value?normalized:"",matchesParent:!!value&&!!parent&&normalized!==value&&normalized===parent};
}

export function hasRecord(r){
  return !!r&&(r.status!=="pending"||!!r.note.trim()||!!r.sourceTitle.trim()||!!r.sourceLocator.trim()||!!r.proposal.trim());
}

export function cleanRecord(input){
  if(!input||typeof input!=="object"||Array.isArray(input))throw Error("作業記録の形式が不正です。");
  if(!["pending","fix","memo"].includes(input.status))throw Error("作業状態が不正です。");
  const out={status:input.status};
  for(const [key,max] of [["note",2000],["sourceTitle",300],["sourceLocator",500],["proposal",500]]){
    if(typeof input[key]!=="string"||input[key].length>max)throw Error("記入欄の形式・文字数が不正です。");
    out[key]=input[key];
  }
  if(out.status==="memo"&&(!out.sourceTitle.trim()||!out.sourceLocator.trim()))throw Error("根拠資料名と参照箇所を入力してください。");
  return out;
}

export function rowSnapshot(r){
  // キーだけでなく、同じIDの元問題・字体・出典が変更されていないことを検証する。
  const fields=["review-row-v1",r.key,r.category,r.grade,r.id,r.group,r.character,r.parent,r.parentId,r.word,r.field,r.kind,r.reference,r.prompt,r.answer,r.explanation,r.source,r.scopeVerified===true];
  // 旧行のスナップショットは不変。追加行だけ、選択肢・本文・出典を含む元カードを検証する。
  if(typeof r.sourceSnapshot==="string")fields.push(r.sourceSnapshot);
  return JSON.stringify(fields);
}

export function makeHandoff(model,records){
  const rows=new Map(model.rows.map(r=>[r.key,r]));
  const entries=[];
  for(const [key,value] of records){
    const record=cleanRecord(value);
    if(!hasRecord(record))continue;
    const row=rows.get(key);
    if(!row)throw Error("現在の台帳にない項目があります。");
    entries.push({key,snapshot:rowSnapshot(row),record});
  }
  entries.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
  return {format:"kanken-review-handoff",version:1,revision:model.revision,dictionaryRevision:model.dictionaryRevision,entries};
}

export function mergeHandoff(model,current,input){
  if(!input||typeof input!=="object"||input.format!=="kanken-review-handoff"||input.version!==1||!Array.isArray(input.entries))throw Error("対応する校閲引き継ぎJSONではありません。");
  if(input.revision!==model.revision||input.dictionaryRevision!==model.dictionaryRevision)throw Error("元資料の版が一致しません。読み込みを中止しました。");
  if(input.entries.length>model.rows.length)throw Error("項目数が不正です。");
  const rows=new Map(model.rows.map(r=>[r.key,r])),next=new Map(current),seen=new Set();
  let added=0,same=0,conflicts=0;
  for(const entry of input.entries){
    if(!entry||typeof entry.key!=="string"||seen.has(entry.key))throw Error("項目IDの形式・重複を確認してください。");
    seen.add(entry.key);
    const row=rows.get(entry.key);
    if(!row||rowSnapshot(row)!==entry.snapshot)throw Error("元の教材が一致しない項目があります。読み込みを中止しました。");
    const record=cleanRecord(entry.record);
    if(!hasRecord(record))throw Error("空の作業記録は取り込めません。");
    const old=next.get(entry.key);
    if(old&&hasRecord(old)){
      if(JSON.stringify(cleanRecord(old))===JSON.stringify(record))same++;
      else conflicts++;
    }else{next.set(entry.key,record);added++;}
  }
  // 全件を検証するまで現メモを変更しない。競合は一部だけでも取り込みを中止する。
  if(conflicts)throw Error("異なる記録が"+conflicts+"件あります。上書きせず中止しました。両方のJSONを保存して確認してください。");
  return {records:next,added,same};
}

export function inspectPractice(questions){
  const byPrompt=new Map(),byWord=new Map();
  for(const q of questions){
    const a=byPrompt.get(q.prompt)||[];a.push(q.id);byPrompt.set(q.prompt,a);
    if(q.mode==="kana"){
      const b=byWord.get(q.word)||[];b.push({id:q.id,answer:q.answer});byWord.set(q.word,b);
    }
  }
  return {duplicatePrompts:[...byPrompt.entries()].filter(([,ids])=>ids.length>1).map(([prompt,ids])=>({prompt,ids})),
    readingConflicts:[...byWord.entries()].filter(([,items])=>new Set(items.map(x=>x.answer)).size>1).map(([word,items])=>({word,items}))};
}

export function qualitySummary(variants,pre1,one,dictionarySummary){
  const missing=new Set(dictionarySummary.coverage.variants.missing.map(r=>r.id));
  return {unresolved:variants.filter(r=>r.char===null).length,
    normalizationCandidates:variants.filter(r=>glyphInfo(r.char,r.parentChar).matchesParent).length,
    missingNormalizationCandidates:variants.filter(r=>missing.has(r.id)&&glyphInfo(r.char,r.parentChar).matchesParent).length,
    practice:{"pre1":inspectPractice(pre1.questions),"one":inspectPractice(one.questions)}};
}
