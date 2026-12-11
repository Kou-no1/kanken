// Phase 18C：元字形・資料上の関連・正答許容を分離した照合優先台帳。学習データは変更しない。
import {verifyGlyphAudit,REVISION,DICT_REVISION} from './glyph-audit-model.js';
export const TRIAGE={alias:'辞典の異体字欄を確認済み',joyo:'常用漢字表に関連する字体あり',collision:'画像名候補が別行と重複',hint:'画像名候補のみ',none:'文字候補なし',dictionary:'既知の文字・辞書完全一致なし'};
const safe=s=>typeof s==='string'&&/^https:\/\/www\.kanjipedia\.jp\/kanji\/\d+$/.test(s);
const han=s=>typeof s==='string'&&/^\p{Script=Han}$/u.test(s);
const point=s=>han(s)?'U+'+s.codePointAt(0).toString(16).toUpperCase().padStart(4,'0'):'';
const same=(a,b)=>a===b;
const priority={alias:0,joyo:1,collision:2,hint:3,none:4,dictionary:5};
const order=(a,b)=>a<b?-1:a>b?1:0;
export function buildGlyphTriage(raw){
 const data=verifyGlyphAudit(raw),rows=[];
 if(data.rows.some(r=>r.hint&&(!han(r.hint.char)||r.hint.codepoint!==point(r.hint.char))||r.ref&&!safe(r.ref)||r.officialAlias&&(!han(r.officialAlias.alias)||r.officialAlias.glyphResolved!==false||r.officialAlias.acceptedAnswerVerified!==false||r.officialAlias.scopeVerified!==false||r.officialAlias.ref!==r.ref)))throw Error('根拠参照の形式不正');
 for(const r of data.rows){
  if(!r.unresolved&&!r.dictionaryMissing)continue;
  const forms=r.joyoOld?r.joyoOld.split('・'):[];
  if(forms.some(c=>!han(c))||forms.length!==new Set(forms).size)throw Error('常用漢字表候補不正 '+r.id);
  const hint=r.hint?.char||null,normalized=hint?hint.normalize('NFKC'):null;
  const relation=!r.unresolved?'known-text':!forms.length?'not-compared':!hint?'no-hint':forms.includes(hint)?'exact-hint':forms.some(f=>f.normalize('NFKC')===normalized)?'normalized-hint':'different-hint';
  const category=!r.unresolved?'dictionary':r.officialAlias?'alias':forms.length?'joyo':r.collision?'collision':hint?'hint':'none';
  const next=category==='alias'?'異体字欄と見出しの字形・符号位置を区別し、要覧等の根拠を確認する。':category==='joyo'?'常用漢字表の関連字体を参照し、辞典の当該行の字形と別々に照合する。':category==='collision'?'別行の文字・配当・字体区分を確認し、画像名からの置換を禁止する。':category==='hint'?'見出しの原資料と符号位置を照合する。画像名だけでは決定しない。':category==='dictionary'?'当該文字の辞書項目を別資料で確認する。親字の読み・画数を代入しない。':'辞典の掲載箇所・文字情報を確認する。推測で補わない。';
  rows.push({id:r.id,group:r.group,gradeLabel:r.label,type:r.type,page:r.page,category,parent:r.parent,knownChar:r.char,knownCodepoint:r.codepoint,hint,hintCodepoint:r.hint?.codepoint||'',joyoForms:forms,relation,collision:r.collision,matchingRows:r.matchingRows.map(m=>({...m})),officialAlias:r.officialAlias?{...r.officialAlias}:null,reference:r.ref||'',next,glyphUnresolved:r.unresolved,dictionaryMissing:r.dictionaryMissing,officialScopeVerified:false,acceptedAnswerVerified:false});
 }
 rows.sort((a,b)=>priority[a.category]-priority[b.category]||Number(b.type==='parent')-Number(a.type==='parent')||order(a.id,b.id));
 const counts=Object.fromEntries(Object.keys(TRIAGE).map(k=>[k,rows.filter(r=>r.category===k).length]));
 const relations=Object.fromEntries(['exact-hint','normalized-hint','different-hint','no-hint'].map(k=>[k,rows.filter(r=>r.category==='joyo'&&r.relation===k).length]));
 if(rows.filter(r=>r.glyphUnresolved).length!==data.metrics.unresolved||counts.dictionary!==data.metrics.dictionaryMissing||counts.joyo!==data.metrics.unresolvedWithJoyo||counts.alias!==data.metrics.officialAlias)throw Error('精査台帳の件数不一致');
 return {version:1,revision:REVISION,dictionaryRevision:DICT_REVISION,releaseAllowed:false,acceptedAnswerVerified:false,unresolved:data.metrics.unresolved,knownDictionaryMissing:counts.dictionary,counts,relations,rows};
}
export function filterGlyphTriage(report,{category='all',grade='all',query=''}={}){
 if(!report||!Array.isArray(report.rows)||!['all',...Object.keys(TRIAGE)].includes(category)||!['all','準1級','1級'].includes(grade)||typeof query!=='string'||query.length>120)throw Error('精査条件不正');
 const term=query.trim().toUpperCase();
 return report.rows.filter(r=>(category==='all'||r.category===category)&&(grade==='all'||r.gradeLabel===grade||r.gradeLabel==='1/準1級')&&(!term||[r.id,r.group,r.knownChar,r.parent,r.hint,r.hintCodepoint,r.knownCodepoint,...r.joyoForms,r.reference].some(v=>String(v||'').toUpperCase().includes(term))));
}
