// 常用漢字表との完全一致が確認された字体関係だけを学習用に表示する。許容字体の採点には用いない。
import {verifyGlyphAudit} from './glyph-audit-model.js';
export function glyphStudyCards(audit,grade){
 if(!['pre1','one'].includes(grade))throw Error('級不正');
 verifyGlyphAudit(audit);
 const rows=new Map(audit.rows.map(r=>[r.id,r])),seen=new Set(),cards=[];
 for(const p of audit.pairs){
  if(!['1/準1級','準1級','1級'].includes(p.gradeLabel)||p.gradeLabel!==rows.get(p.rowId)?.label||p.source!=='joyo-table-transcription'||p.old===p.parent)throw Error('字体比較の根拠不正');
  if(p.gradeLabel!=='1/準1級'&&p.gradeLabel!==(grade==='pre1'?'準1級':'1級'))continue;
  const key=p.old+'|'+p.parent;
  if(seen.has(key))throw Error('字体比較重複');seen.add(key);
  cards.push({id:'extended-'+(grade==='pre1'?1.5:1)+'-glyph-study-'+p.rowId,field:'glyph-compare',word:p.old,mode:'flashcard',reviewStatus:'unreviewed',sourceEvidence:'glyph-reference',gradeScopeVerified:false,prompt:'この字体に対応する、常用漢字表の通用字体を思い出しましょう。',answer:p.parent,explanation:'常用漢字表の通用字体と康熙字典体の関係を固定台帳で照合。字項ID：'+p.rowId+'。公式の出題・許容字体は未確認。端末フォントによって見た目の差が出ない場合があります。',glyphQuestion:p.old,glyphPair:{old:p.old,parent:p.parent,oldCodepoint:p.oldCodepoint,parentCodepoint:p.parentCodepoint},sourceUrl:audit.metadata.joyoSource});
 }
 return {cards,metrics:{pairs:seen.size,unresolvedExcluded:audit.metrics.unresolved}};
}
