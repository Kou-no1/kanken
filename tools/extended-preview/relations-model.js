// 語彙の関係と文脈の独自教材。辞書の表記・読みの根拠だけを確定し、意味関係は校閲前として扱う。
import {SOURCE,GLYPH_REVISION} from './vocab-model.js';
export const REL_FIELDS={ant:'rel-ant',syn:'rel-syn',hom:'rel-hom'};
const owns=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const text=(s,max=180)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max;
const kana=s=>typeof s==='string'&&/^[ぁ-ゖァ-ヶー]+$/u.test(s);
const han=c=>/^\p{Script=Han}$/u.test(c);
const key=(w,r)=>JSON.stringify([w,r]);
const sorted=a=>[...a].sort();
const validMeta=m=>m?.version===1&&m.reviewStatus==='unreviewed'&&m.gradeScopeVerified===false&&m.releaseStatus==='development-only';
function validatePair(p){
 if(!p||!text(p.id,50)||!/^[a-z][a-z-]+$/.test(p.id)||!owns(REL_FIELDS,p.kind)||!Array.isArray(p.terms)||p.terms.length!==2||!text(p.contrast))throw Error('語彙ペア構造不正');
 for(const t of p.terms){
  if(!t||!text(t.word,30)||!Array.from(t.word).some(han)||!Array.from(t.word).every(c=>han(c)||kana(c))||!kana(t.reading)||!text(t.meaning)||!text(t.example)||(t.example.match(/□/g)||[]).length!==1||t.meaning.includes('□')||t.meaning.includes(t.word)||t.example.includes(t.word))throw Error('語彙教材不正 '+p.id);
 }
 const [a,b]=p.terms;
 if(a.word===b.word||a.example===b.example||a.example.includes(b.word)||b.example.includes(a.word)||p.kind==='hom'&&a.reading!==b.reading)throw Error('語彙ペア重複・同音不一致 '+p.id);
}
export function compileRelations(drafts,words,scopes){
 if(!validMeta(drafts?.metadata)||!Array.isArray(words)||!['pre1','one'].every(g=>Array.isArray(drafts.grades?.[g])))throw Error('語彙編集資料不正');
 const wanted=new Map();
 for(const g of ['pre1','one']){
  const seen=new Set();
  for(const p of drafts.grades[g]){
   validatePair(p);
   if(seen.has(p.id))throw Error('ペアID重複 '+p.id);
   seen.add(p.id);
   const chars=p.terms.flatMap(t=>Array.from(t.word).filter(han));
   if(chars.some(c=>!scopes[g].scope.has(c))||!chars.some(c=>scopes[g].focus.has(c)))throw Error('候補字集合外 '+g+' '+p.id);
   for(const t of p.terms)if(!wanted.has(key(t.word,t.reading)))wanted.set(key(t.word,t.reading),new Set());
  }
 }
 const entries=new Set();
 for(const w of words){
  if(!w||typeof w.id!=='string'||!/^\d+$/.test(w.id)||entries.has(w.id)||!Array.isArray(w.kanji)||!Array.isArray(w.kana))throw Error('固定辞書項目不正');
  entries.add(w.id);
  for(const k of w.kanji)for(const r of w.kana){
   if(!Array.isArray(r.appliesToKanji)||!r.appliesToKanji.some(v=>v==='*'||v===k.text))continue;
   const target=wanted.get(key(k.text,r.text));if(target)target.add(w.id);
  }
 }
 const packs={},missing=[...wanted].filter(([,ids])=>!ids.size).map(([k])=>JSON.parse(k));
 if(missing.length)throw Error('固定辞書に表記・読みの一致なし '+JSON.stringify(missing));
 for(const g of ['pre1','one']){
  const pairs=drafts.grades[g].map(p=>({...p,terms:p.terms.map(t=>({...t,sourceIds:sorted(wanted.get(key(t.word,t.reading)))}))}));
  const metrics={sourceEntries:entries.size,pairs:pairs.length,ant:pairs.filter(p=>p.kind==='ant').length,syn:pairs.filter(p=>p.kind==='syn').length,hom:pairs.filter(p=>p.kind==='hom').length,cards:pairs.length*3+2*pairs.filter(p=>p.kind!=='hom').length};
  packs[g]={metadata:{...drafts.metadata,grade:g,source:SOURCE,glyphRevision:GLYPH_REVISION,license:SOURCE.license,answerEquivalenceVerified:false},metrics,pairs};
 }
 return packs;
}
export function relationCards(pack,grade){
 const m=pack?.metadata;
 if(!['pre1','one'].includes(grade)||!validMeta(m)||m.grade!==grade||m.source?.sha256!==SOURCE.sha256||m.glyphRevision!==GLYPH_REVISION||m.answerEquivalenceVerified!==false||!Array.isArray(pack.pairs)||!pack.metrics)throw Error('語彙関係パック不正');
 const cards=[],seen=new Set(),counts={ant:0,syn:0,hom:0};
 for(const p of pack.pairs){
  validatePair(p);
  if(seen.has(p.id))throw Error('ペア重複 '+p.id);seen.add(p.id);counts[p.kind]++;
  const [a,b]=p.terms;
  for(const t of p.terms)if(!Array.isArray(t.sourceIds)||!t.sourceIds.length||!t.sourceIds.every(id=>typeof id==='string'&&/^\d+$/.test(id))||new Set(t.sourceIds).size!==t.sourceIds.length)throw Error('辞書根拠不足 '+p.id);
  if(p.kind==='hom'&&a.sourceIds.some(id=>b.sourceIds.includes(id)))throw Error('同一辞書項目の異表記を同音異義語としない '+p.id);
  const prefix='extended-'+(grade==='pre1'?1.5:1)+'-relations-'+p.id+'-';
  const field=REL_FIELDS[p.kind],explain=p.contrast+'　'+p.terms.map(t=>t.word+'（'+t.reading+'）：'+t.meaning+' 用例：'+t.example.replace('□',t.word)).join('　')+'　表記・読みの参照：JMdict ID '+p.terms.map(t=>t.word+' '+t.sourceIds.join('、')).join('／')+'。意味・用例・関係は独自編集・校閲前。';
  const shared={field,reviewStatus:'unreviewed',sourceEvidence:'editorial-draft',sourceIds:sorted(new Set([...a.sourceIds,...b.sourceIds])),gradeScopeVerified:false};
  const question=p.kind==='hom'?'同じ読みでも意味はどう異なりますか。':p.kind==='syn'?'意味が近い点と、使い方の違いを考えましょう。':'どのような観点で対照的な意味になりますか。';
  cards.push({...shared,id:prefix+'compare',word:a.word,mode:'flashcard',prompt:a.word+' と '+b.word+'。'+question,answer:p.contrast,explanation:explain});
  for(const [i,t] of p.terms.entries()){
   const other=p.terms[1-i];
   if(p.kind==='hom'){
    cards.push({...shared,id:prefix+'case-'+i,word:t.word,mode:'choice',options:[b.word,a.word],prompt:'読み：'+t.reading+'　'+t.example+'　□に入る語を選びましょう。',answer:t.word,explanation:explain+'　選択肢内の想定例。正式な採点は行いません。'});
   }else{
    cards.push({...shared,id:prefix+'recall-'+i,word:t.word,mode:'flashcard',prompt:'「'+other.word+'」と'+(p.kind==='ant'?'対照的な':'近い')+'意味を持つ語を思い出しましょう。読みの手掛かり：'+t.reading+'。',answer:t.word+'（'+t.reading+'）',explanation:explain+'　この関係は解答例で、他の適切な語を排除しません。'});
   }
  }
 }
 // 対義・類義の文脈練習は、別解を排除しない読みヒント付き自己確認。
 // 以前の比較・逆引きカードのID・内容を維持するため、別フィールド・新規IDで追加する。
 for(const p of pack.pairs){
  if(p.kind==='hom')continue;
  for(const [i,t] of p.terms.entries()){
   const other=p.terms[1-i];
   cards.push({id:'extended-'+(grade==='pre1'?1.5:1)+'-relations-'+p.id+'-context-'+i,field:'rel-context',word:t.word,mode:'flashcard',prompt:t.example+'　□に合う語を思い出しましょう。読みの手掛かり：'+t.reading+'。',answer:t.word+'（'+t.reading+'）',explanation:'意味：'+t.meaning+'　用例：'+t.example.replace('□',t.word)+'　関連語：'+other.word+'（'+other.reading+'） '+other.meaning+'　比較：'+p.contrast+'　表記・読みの参照：JMdict ID '+t.sourceIds.join('、')+'。独自編集・校閲前。別の適切な語や表記を排除しません。',reviewStatus:'unreviewed',sourceEvidence:'editorial-draft',sourceIds:sorted(new Set([...t.sourceIds,...other.sourceIds])),gradeScopeVerified:false});
  }
 }
 if(pack.metrics.pairs!==seen.size||pack.metrics.cards!==cards.length||Object.keys(counts).some(k=>pack.metrics[k]!==counts[k]))throw Error('語彙関係集計不一致');
 return {cards,metrics:pack.metrics};
}
