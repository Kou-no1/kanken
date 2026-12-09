// 字形の出典を照合する。画像名やUnicode正規化で元字形を決定しない。
export const REVISION='0be3577f7939ec85d2b4e373a7a94262e7449e13';
export const DICT_REVISION='04014e06019fc9d4af76e6dbb64ec709fe863c4d';
export const CATEGORIES={all:'すべて',parent:'未解決の親字',variant:'旧字・異体字',unresolved:'字形未解決',collision:'画像名と既存文字の重複',hint:'画像名からの候補',noHint:'文字候補なし',joyo:'常用漢字表で関係一致',dictionaryMissing:'辞書未照合',officialAlias:'公式ページの異体字表示を確認'};
const han=s=>typeof s==='string'&&Array.from(s).length===1&&/^\p{Script=Han}$/u.test(s);
const safeRef=s=>typeof s==='string'&&/^https:\/\/www\.kanjipedia\.jp\/kanji\/\d+$/.test(s)?s:'';
const points=s=>han(s)?'U+'+s.codePointAt(0).toString(16).toUpperCase().padStart(4,'0'):'';
export function imageNameHint(value){
 // nw は連番、私用領域・複数符号位置・枝番付きの名称は文字候補としない。
 const match=String(value||'').match(/^https:\/\/www\.kanjipedia\.jp\/common\/images\/kanji\/(?:60|180)\/((std|pr|skj)_([0-9a-fA-F]{4,6})\.png)$/);
 if(!match)return null;
 const n=parseInt(match[3],16);
 if(n<=0||n>0x10ffff)return null;
 const char=String.fromCodePoint(n);
 return han(char)?{filename:match[1],char,codepoint:points(char),status:'filename-hint-only'}:null;
}
export function buildGlyphAudit({csvRows,joyo,pre1,one,variants,dictionarySummary,summary,officialNotes}){
 if(summary.metadata.source.revision!==REVISION||dictionarySummary.metadata.source.revision!==DICT_REVISION||summary.metadata.officialScopeVerified!==false||dictionarySummary.metadata.answerEquivalenceVerified!==false)throw Error('元資料の版・確認範囲が不正');
 if(!Array.isArray(csvRows)||csvRows.length!==summary.metadata.sourceRowCount||!Array.isArray(joyo)||joyo.length!==2136)throw Error('元資料件数が不一致');
 const source=new Map(),textRows=new Map(),oldForms=new Map();
 for(const row of csvRows){
  const id=row['字項ID'],c=row['漢字テキスト'];
  if(!id||source.has(id))throw Error('元資料ID重複');
  source.set(id,row);
  if(han(c)){if(!textRows.has(c))textRows.set(c,[]);textRows.get(c).push({id,group:row['字種ID'],label:row['漢検級']});}
 }
 for(const row of joyo){
  const common=row['漢字']?.['通用字体'],old=row['漢字']?.['康熙字典体'];
  if(!han(common)||oldForms.has(common))throw Error('常用漢字表の文字不正');
  // 常用漢字表の「弁」は丸括弧で3字体を並記する。各文字を独立して参照する。
  const forms=old?old.split('）（'):[];
  if(forms.some(c=>!han(c))||new Set(forms).size!==forms.length)throw Error('康熙字典体の形式不正: '+common);
  oldForms.set(common,forms);
 }
 const noteMap=new Map();
 for(const n of officialNotes.items){
  if(noteMap.has(n.id)||!han(n.alias)||!safeRef(n.ref)||n.scopeVerified!==false||n.glyphResolved!==false||n.acceptedAnswerVerified!==false||!/^2026-12-09$/.test(n.checkedAt))throw Error('公式参照メモ不正');
  noteMap.set(n.id,n);
 }
 const missingDict=new Set(dictionarySummary.coverage.variants.missing.map(x=>x.id)),rows=[],seen=new Set();
 const add=(r,type)=>{
  const s=source.get(r.id);
  if(!s||seen.has(r.id)||s['字種ID']!==r.group||s['漢検級']!==r.label||s['字体']!==r.kind)throw Error('候補と元資料の不一致 '+r.id);
  seen.add(r.id);
  if(r.char!==null&&s['漢字テキスト']!==r.char)throw Error('候補文字不一致 '+r.id);
  const unresolved=r.char===null,parent=type==='variant'?r.parentChar:null;
  const hint=unresolved?imageNameHint(s['漢字画像']):null;
  const matches=hint?(textRows.get(hint.char)||[]):[];
  const forms=parent?(oldForms.get(parent)||[]):[];
  const old=forms.join('・');
  const exactJoyo=!!r.char&&forms.includes(r.char);
  const normalizationHint=!!r.char&&!!parent&&r.char!==parent&&r.char.normalize('NFKC')===parent;
  const note=noteMap.get(r.id)||null;
  if(note&&(!unresolved||type!=='parent'||note.ref!==safeRef(r.ref)||!hint||note.alias!==hint.char||!matches.some(m=>m.group===r.group)))throw Error('公式参照メモが元資料と不一致 '+r.id);
  rows.push({id:r.id,group:r.group,type,label:r.label,kind:r.kind,char:r.char,parent,codepoint:points(r.char),parentCodepoint:points(parent),page:s['漢検漢字辞典掲載ページ'],ref:safeRef(r.ref),imageFilename:unresolved?String(s['漢字画像']||'').split('/').pop():'',hint,collision:matches.length>0,matchingRows:matches,joyoOld:old||null,exactJoyo,normalizationHint,dictionaryMissing:missingDict.has(r.id),officialAlias:note,unresolved,glyphResolved:!unresolved,officialScopeVerified:false,acceptedAnswerVerified:false});
 };
 for(const r of [...pre1.items,...one.items])if(r.char===null)add(r,'parent');
 for(const r of variants){if(r.answerEquivalence!=='unverified')throw Error('許容字体の確認状態が変化');add(r,'variant');}
 if(rows.length!==122+676||rows.filter(r=>r.officialAlias).length!==noteMap.size)throw Error('照合台帳の件数不一致');
 const pairs=rows.filter(r=>r.type==='variant'&&r.exactJoyo).map(r=>({id:'joyo-pair-'+r.id,rowId:r.id,parent:r.parent,old:r.char,parentCodepoint:r.parentCodepoint,oldCodepoint:r.codepoint,source:'joyo-table-transcription',gradeLabel:r.label,acceptedAnswerVerified:false}));
 const unresolvedRows=rows.filter(r=>r.unresolved);
 const metrics={rows:rows.length,unresolved:unresolvedRows.length,unresolvedParents:unresolvedRows.filter(r=>r.type==='parent').length,unresolvedVariants:unresolvedRows.filter(r=>r.type==='variant').length,collision:unresolvedRows.filter(r=>r.collision).length,nonCollidingHint:unresolvedRows.filter(r=>r.hint&&!r.collision).length,noHint:unresolvedRows.filter(r=>!r.hint).length,exactJoyo:pairs.length,unresolvedWithJoyo:unresolvedRows.filter(r=>r.joyoOld).length,dictionaryMissing:rows.filter(r=>r.dictionaryMissing).length,normalizationHints:rows.filter(r=>r.normalizationHint).length,officialAlias:rows.filter(r=>r.officialAlias).length};
 return {metadata:{version:1,revision:REVISION,dictionaryRevision:DICT_REVISION,releaseStatus:'development-only',source:'data/source/漢検漢字辞典漢字.csv + 常用漢字表本表.json',joyoSource:'https://www.bunka.go.jp/kokugo_nihongo/sisaku/joho/joho/kijun/naikaku/kanji/joyokanjisakuin/index.html',officialScopeVerified:false,acceptedAnswerVerified:false},metrics,rows,pairs};
}
export function filterGlyphAudit(rows,{grade='all',category='all',query=''}={}){
 const q=String(query).trim().toUpperCase();
 return rows.filter(r=>(grade==='all'||r.label==='1/準1級'||r.label===grade)&&
 (category==='all'||category==='parent'&&r.type==='parent'||category==='variant'&&r.type==='variant'||category==='unresolved'&&r.unresolved||category==='collision'&&r.collision||category==='hint'&&r.hint&&!r.collision||category==='noHint'&&r.unresolved&&!r.hint||category==='joyo'&&r.exactJoyo||category==='dictionaryMissing'&&r.dictionaryMissing||category==='officialAlias'&&r.officialAlias)&&
 (!q||[r.id,r.group,r.char,r.parent,r.codepoint,r.parentCodepoint,r.hint?.char,r.hint?.codepoint,r.imageFilename,r.joyoOld,r.page].some(v=>String(v||'').toUpperCase().includes(q))));
}
export function verifyGlyphAudit(data){
 if(data?.metadata?.version!==1||data.metadata.revision!==REVISION||data.metadata.dictionaryRevision!==DICT_REVISION||data.metadata.officialScopeVerified!==false||data.metadata.acceptedAnswerVerified!==false||!Array.isArray(data.rows)||!Array.isArray(data.pairs)||data.rows.length!==data.metrics.rows||data.pairs.length!==data.metrics.exactJoyo)throw Error('字体照合台帳が不正');
 const byId=new Map(data.rows.map(r=>[r.id,r]));
 if(byId.size!==data.rows.length||data.rows.some(r=>r.officialScopeVerified!==false||r.acceptedAnswerVerified!==false||r.unresolved!==(r.char===null)||r.glyphResolved===r.unresolved))throw Error('字形確認状態が不正');
 const pairs=new Set();
 for(const p of data.pairs){const r=byId.get(p.rowId);if(!r?.exactJoyo||r.unresolved||p.parent!==r.parent||p.old!==r.char||p.acceptedAnswerVerified!==false||pairs.has(p.id))throw Error('字体比較カードが不正');pairs.add(p.id);}
 return data;
}
