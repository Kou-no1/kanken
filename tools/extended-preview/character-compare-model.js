// 一字置換と、資料上の字体関係を混同しない。文字は正規化せず比較する。
const han=c=>typeof c==='string'&&/^\p{Script=Han}$/u.test(c);
export const codepoint=c=>han(c)?'U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0'):'';
export function correctionDifference(card){
 if(card?.field!=='correction'||card.passageKind!=='correction'||card.reviewStatus!=='unreviewed'||card.gradeScopeVerified!==false)throw Error('誤字訂正の対象外');
 const wrong=Array.from(card.passage?.focus||''),expected=Array.from(card.answer||'');
 if(!wrong.length||wrong.length!==expected.length||!wrong.every(han)||!expected.every(han))throw Error('訂正の文字不正');
 const indices=wrong.map((c,i)=>c!==expected[i]?i:-1).filter(i=>i>=0);
 if(indices.length!==1)throw Error('一字置換以外');
 const index=indices[0];
 if(wrong[index].normalize('NFKC')===expected[index].normalize('NFKC'))throw Error('正規化同値を誤字扱いしない');
 return {wrong,expected,index,wrongChar:wrong[index],expectedChar:expected[index],wrongCodepoint:codepoint(wrong[index]),expectedCodepoint:codepoint(expected[index]),acceptedAnswerVerified:false};
}
export function glyphIndex(pool,grade){
 if(!['pre1','one'].includes(grade)||!Array.isArray(pool?.drafts)||!(pool.byId instanceof Map))throw Error('字体索引不正');
 const ids=new Set(),pairs=new Set(),prefix='extended-'+(grade==='pre1'?1.5:1)+'-glyph-study-';
 const rows=pool.drafts.filter(q=>q.field==='glyph-compare').map(card=>{
  const p=card.glyphPair;
  if(!p||!card.id.startsWith(prefix)||ids.has(card.id)||pool.byId.has(card.id)||card.reviewStatus!=='unreviewed'||card.gradeScopeVerified!==false||card.sourceEvidence!=='glyph-reference'||!han(p.old)||!han(p.parent)||p.old===p.parent||p.old!==card.glyphQuestion||p.parent!==card.answer||codepoint(p.old)!==p.oldCodepoint||codepoint(p.parent)!==p.parentCodepoint||pairs.has(p.old+'|'+p.parent))throw Error('字体索引の根拠不正');
  ids.add(card.id);pairs.add(p.old+'|'+p.parent);
  return {id:card.id,old:p.old,parent:p.parent,oldCodepoint:p.oldCodepoint,parentCodepoint:p.parentCodepoint,card};
 });
 return rows;
}
export function searchGlyphIndex(rows,query=''){
 const q=String(query).trim();
 if(!q)return rows.slice();
 if(han(q))return rows.filter(r=>r.old===q||r.parent===q);
 if(/^U\+[0-9A-F]{4,6}$/i.test(q)){
  const n=parseInt(q.slice(2),16);if(n>0x10ffff)return [];
  return rows.filter(r=>[r.oldCodepoint,r.parentCodepoint].some(cp=>parseInt(cp.slice(2),16)===n));
 }
 return [];
}
