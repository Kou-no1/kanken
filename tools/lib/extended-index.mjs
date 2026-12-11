// 準1級・1級の候補台帳を作る。通常アプリの保存や採点に接続しない。
import {correctedUpperAppendix} from './extended-appendix.mjs';
export function parseGradeCsv(s){
 let rows=[],row=[],field='',quoted=false;
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(quoted){if(c==='"'&&s[i+1]==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;}
  else if(c==='"')quoted=true;
  else if(c===','){row.push(field);field='';}
  else if(c==='\n'){row.push(field.replace(/\r$/,''));rows.push(row);row=[];field='';}
  else field+=c;
 }
 if(quoted)throw Error('CSV quote');
 if(field||row.length){row.push(field.replace(/\r$/,''));rows.push(row);}
 const h=rows.shift().map(x=>x.replace(/^\uFEFF/,''));
 for(const key of ['字種ID','字項ID','漢字テキスト','字体','漢検級','漢字ペディア'])if(!h.includes(key))throw Error(key);
 return rows.filter(r=>r.some(Boolean)).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]||''])));
}

export function buildExtendedIndex(csv,appendix,drafts,source){
 const rows=parseGradeCsv(csv),ids=new Set(),parents=new Map();
 for(const r of rows){
  const id=r['字項ID'];
  if(!id||ids.has(id))throw Error('duplicate row '+id);ids.add(id);
  if(r['字体']==='親字'){
   if(parents.has(r['字種ID']))throw Error('duplicate parent');
   parents.set(r['字種ID'],r);
  }
 }
 const text=r=>r['漢字テキスト']||null;
 const valid=c=>typeof c==='string'&&Array.from(c).length===1&&/^\p{Script=Han}$/u.test(c);
 const rowEntry=r=>({id:r['字項ID'],group:r['字種ID'],char:valid(text(r))?text(r):null,label:r['漢検級'],kind:r['字体'],status:valid(text(r))?'text-candidate':'glyph-unresolved',ref:/^https:\/\/www\.kanjipedia\.jp\/kanji\/\d+$/.test(r['漢字ペディア'])?r['漢字ペディア']:null});
 const parentRows=[...parents.values()], base=parentRows.filter(r=>!['準1級','1級'].includes(r['漢検級']));
 const byGrade={};
 const variants=rows.filter(r=>r['字体']!=='親字'&&['1級','準1級','1/準1級'].includes(r['漢検級'])).map(r=>{
  const p=parents.get(r['字種ID']);if(!p)throw Error('missing parent');
  return {...rowEntry(r),parentId:p['字項ID'],parentChar:valid(text(p))?text(p):null,parentLabel:p['漢検級'],answerEquivalence:'unverified'};
 });
 for(const [grade,label] of [[1.5,'準1級'],[1,'1級']]){
  const items=parentRows.filter(r=>r['漢検級']===label).map(rowEntry);
  byGrade[grade]={metadata:{grade,label,releaseStatus:'development-only',sourceStatus:'candidate-not-official-scope',source},items};
 }
 const scope={};
 for(const grade of [1.5,1]){
  const active=base.concat(parentRows.filter(r=>r['漢検級']==='準1級'||grade===1&&r['漢検級']==='1級'));
  const relevant=variants.filter(v=>v.label==='1/準1級'||v.label==='準1級'||grade===1&&v.label==='1級');
  scope[grade]=new Set([...active.map(text),...relevant.map(v=>v.char)].filter(valid));
 }
 const fields=['yomi','kakitori','jukujikun','ateji','kokuji','variant','kotowaza','classical','yoji'];
 const pools={},correctedAppendix=correctedUpperAppendix(appendix);
 for(const grade of [1.5,1]){
  const set=scope[grade],out=[],used=new Set();
  const fits=s=>Array.from(String(s)).filter(c=>/\p{Script=Han}/u.test(c)&&c!=='々').every(c=>set.has(c));
  function add(q){
   if(used.has(q.id))throw Error('duplicate question '+q.id);
   used.add(q.id);out.push(q);
  }
  for(const [i,row] of correctedAppendix.entries()){
   const answers=[...new Set(row['読み']||[])].filter(x=>/^[ぁ-ゖー]+$/.test(x));
   if(answers.length!==1)continue;
   for(const [j,word] of (row['語']||[]).entries()){
    if(typeof word!=='string'||!word||!fits(word))continue;
    add({id:`extended-${grade}-appendix-${i+1}-${j+1}`,field:'jukujikun',word,prompt:`常用漢字表の付表で示される「${word}」の読みを答えましょう。`,answer:answers[0],mode:'kana',explanation:`付表の読みは「${answers[0]}」です。`,sourceEvidence:'joyo-appendix',reviewStatus:'source-matched',gradeScopeVerified:false});
   }
  }
  for(const row of drafts.items){
   if(row.minGrade===1&&grade!==1)continue;
   if(!fields.includes(row.field)||!fits(row.word)||!fits(row.answer))continue;
   add({...row,id:`extended-${grade}-${row.id}`,sourceEvidence:'original-draft',reviewStatus:'unreviewed',gradeScopeVerified:false});
  }
  // 字体の関係は確認用のカード。採点問題には変換しない。
  pools[grade]={metadata:{grade,releaseStatus:'development-only',gradeScopeVerified:false},questions:out,counts:Object.fromEntries(fields.map(f=>[f,out.filter(q=>q.field===f).length]))};
 }
 const summary={metadata:{source,releaseStatus:'development-only',officialScopeVerified:false,answerEquivalenceVerified:false,sourceRowCount:rows.length},grades:Object.fromEntries([1.5,1].map(g=>{
  const items=byGrade[g].items;
  return [g,{label:byGrade[g].metadata.label,parentRows:items.length,textCandidates:items.filter(x=>x.char!==null).length,unresolvedGlyphs:items.filter(x=>x.char===null).length,questionCount:pools[g].questions.length,fieldCounts:pools[g].counts}];
 })),variants:{rows:variants.length,textCandidates:variants.filter(x=>x.char!==null).length,unresolvedGlyphs:variants.filter(x=>x.char===null).length},baseParentRows:base.length,notes:['親字の件数であり公式対象字数ではない。','未解決字形は推測しない。外部の字形画像を複製しない。','旧字・異体字の関係は採点上の同値を保証しない。','常用漢字表付表は復習素材。熟字訓・当て字の厳密な区分と級別出題範囲は未確認。','未校閲問題は通常の学習、模試、SRS、GASへ接続しない。']};
 return {byGrade,variants,summary,pools};
}
