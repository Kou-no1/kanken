// 開発限定の校閲台帳。元教材・学習記録を変更しない。
export const categories={
  "parent-glyph": "親字の未解決字形",
  "variant-glyph": "旧字・異体字の未解決字形",
  "variant-dictionary": "異体字の辞書未照合",
  "variant-equivalence": "字体の許容・同値関係",
  "question-review": "独自練習の内容校閲",
  "question-scope": "付表練習の級別範囲",
  "extended-content": "追加教材の内容校閲",
  "extended-glyph": "字体比較教材の確認",
  "extended-scope": "辞書参照教材の級別範囲"
};
export const decisions={
  "pending": "未着手",
  "fix": "要修正・保留",
  "memo": "根拠メモあり"
};
export function buildQueue({pre1,one,variants,pre1Practice,onePractice,dictionarySummary,summary}){
  const out=[];
  const counts={};
  const keys=new Set();
  const add=(category,grade,row,extra={})=>{
    if(!row||typeof row.id!=="string"||!row.id||!categories[category])throw Error("Invalid review row");
    const key=category+":"+grade+":"+row.id;
    if(keys.has(key))throw Error("Duplicate review key: "+key);
    keys.add(key);
    out.push({key,category,grade,id:row.id,group:row.group||"",character:row.char||"",parent:row.parentChar||"",parentId:row.parentId||"",word:row.word||"",field:row.field||"",kind:row.kind||"",reference:row.ref||"",prompt:row.prompt||"",answer:row.answer||"",explanation:row.explanation||"",source:row.sourceEvidence||"",...extra});
    counts[category]=(counts[category]||0)+1;
  };
  for(const [grade,index] of [["pre1",pre1],["one",one]]){
    for(const row of index.items){
      if(row.char===null)add("parent-glyph",grade,row);
    }
  }
  const variantById=new Map();
  for(const row of variants){
    const grade=({"準1級":"pre1","1級":"one","1/準1級":"both"})[row.label];
    if(!grade||variantById.has(row.id))throw Error("Unknown variant grade or duplicate ID");
    variantById.set(row.id,{row,grade});
    if(row.char===null)add("variant-glyph",grade,row);
    if(row.answerEquivalence==="unverified")add("variant-equivalence",grade,row);
  }
  for(const missing of dictionarySummary.coverage.variants.missing){
    const matched=variantById.get(missing.id);
    if(!matched||!missing.char||matched.row.char!==missing.char)throw Error("Dictionary missing row mismatch: "+missing.id);
    add("variant-dictionary",matched.grade,matched.row);
  }
  for(const [grade,data] of [["pre1",pre1Practice],["one",onePractice]]){
    for(const q of data.questions){
      if(q.reviewStatus==="unreviewed")add("question-review",grade,q,{scopeVerified:q.gradeScopeVerified===true});
      else if(q.reviewStatus==="source-matched"&&q.gradeScopeVerified!==true)add("question-scope",grade,q,{scopeVerified:false});
      else if(!["source-matched","reviewed"].includes(q.reviewStatus))throw Error("Unknown question review status: "+q.reviewStatus);
    }
  }
  if(!summary||summary.metadata.officialScopeVerified!==false||dictionarySummary.metadata.gradeScopeVerified!==false)throw Error("Scope metadata changed; review workflow must be rechecked");
  return {rows:out,counts,revision:summary.metadata.source.revision,dictionaryRevision:dictionarySummary.metadata.source.revision};
}

export function filterQueue(rows,criteria={},records=new Map()){
  const {grade="all",category="all",status="all",query=""}=criteria;
  const term=String(query).trim().toLowerCase();
  return rows.filter(r=>(grade==="all"||r.grade===grade||r.grade==="both")&&(category==="all"||r.category===category)&&(status==="all"||(records.get(r.key)?.status||"pending")===status)&&(!term||[r.id,r.group,r.character,r.parent,r.parentId,r.word,r.field,r.prompt,r.answer,r.explanation,categories[r.category]].some(v=>String(v||"").toLowerCase().includes(term))));
}

export function pageOf(rows,page,size=24){
  const pages=Math.max(1,Math.ceil(rows.length/size));
  const current=Math.min(Math.max(Number.isInteger(page)?page:0,0),pages-1);
  return {page:current,pages,items:rows.slice(current*size,(current+1)*size)};
}

export function gradeLabel(grade){return ({"pre1":"準1級","one":"1級","both":"準1級・1級"})[grade]||"未確認";}

export function safeReference(value){return /^https:\/\/www\.kanjipedia\.jp\/kanji\/[0-9]+$/.test(value)?value:"";}

import {safeClassicSource} from './classics-model.js';
export function safeReviewReference(value){return safeClassicSource(value)||safeReference(value)||(/^https:\/\/www\.kanjipedia\.jp\/kotoba\/[0-9]+$/.test(value)?value:'')||(value==='https://www.bunka.go.jp/kokugo_nihongo/sisaku/joho/joho/kijun/naikaku/kanji/joyokanjisakuin/index.html'?value:'');}

export function csvCell(value){
  let s=String(value??"");
  // 表計算ソフトで数式として評価される可能性がある値を文字列化する。
  if(/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
}

export function reviewCsv(rows,records,meta){
  const columns=["校閲ID","級","確認種別","元ID","グループ","文字","親字","親字ID","語","分野","問題","解答","解説","出典区分","参照URL","作業状態","確認メモ","字形台帳revision","辞書revision","根拠資料名","参照箇所","修正候補"];
  const lines=[columns,...rows.map(r=>{const m=records.get(r.key)||{};return [r.key,gradeLabel(r.grade),categories[r.category],r.id,r.group,r.character,r.parent,r.parentId,r.word,r.field,r.prompt,r.answer,r.explanation,r.source,safeReviewReference(r.reference),decisions[m.status||"pending"],m.note||"",meta.revision,meta.dictionaryRevision,m.sourceTitle||"",m.sourceLocator||"",m.proposal||""]})];
  return "\uFEFF"+lines.map(row=>row.map(csvCell).join(",")).join("\r\n")+"\r\n";
}
