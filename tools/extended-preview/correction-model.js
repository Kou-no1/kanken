// 一字置換の誤字訂正案。固定辞書・字体台帳との照合を行い、採点や許容字体の断定はしない。
import {SOURCE,GLYPH_REVISION,vocabularyCards} from './vocab-model.js';
import {yojiCards} from './yoji-model.js';
import {verifyGlyphAudit} from './glyph-audit-model.js';
const text=(v,max)=>typeof v==='string'&&v.trim()===v&&v.length>0&&Array.from(v).length<=max;
const han=s=>/^\p{Script=Han}+$/u.test(s);
const validMeta=m=>m?.version===1&&m.reviewStatus==='unreviewed'&&m.gradeScopeVerified===false&&m.releaseStatus==='development-only';
function validateRow(r,variants){
 if(!r||!text(r.word,8)||!text(r.wrong,8)||!han(r.word)||!han(r.wrong)||!text(r.example,180)||!text(r.meaning,120)||!text(r.why,200)||r.example.split('□').length!==2||r.example.includes(r.word)||r.example.includes(r.wrong)||r.meaning.includes(r.word))throw Error('誤字訂正案の構造不正');
 const a=Array.from(r.word),b=Array.from(r.wrong),diff=a.map((c,i)=>c===b[i]?-1:i).filter(i=>i>=0);
 if(a.length!==b.length||diff.length!==1)throw Error('一文字置換ではない: '+r.word);
 const i=diff[0];
 // 既知の異体字関係や正規化同値の字を、誤字候補として採用しない。
 if(variants.has(a[i]+'|'+b[i])||a[i].normalize('NFKC')===b[i].normalize('NFKC'))throw Error('字体の違いを誤字にしない: '+r.word);
 return {index:i,expected:a[i],wrong:b[i]};
}
function variantSet(audit){
 verifyGlyphAudit(audit);const set=new Set();
 for(const r of audit.rows)if(r.type==='variant'&&!r.unresolved&&r.parent&&r.char){set.add(r.parent+'|'+r.char);set.add(r.char+'|'+r.parent);}
 return set;
}
function lookupWords(vocab,yoji,g){
 vocabularyCards(vocab,g);yojiCards(yoji,g);
 return new Map([...vocab.items,...yoji.items].map(r=>[r.word,r]));
}
export function compileCorrections(drafts,rawWords,packs,audit){
 if(!validMeta(drafts?.metadata)||!Array.isArray(rawWords))throw Error('誤字訂正資料不正');
 const variants=variantSet(audit),wanted=new Set(),bad=new Set(),out={};
 for(const g of ['pre1','one']){
  if(!Array.isArray(drafts.grades?.[g]))throw Error('級別資料不正');
  const lookup=lookupWords(packs[g].vocabulary,packs[g].yoji,g),seen=new Set(),rows=[];
  for(const r of drafts.grades[g]){
   const diff=validateRow(r,variants),src=lookup.get(r.word);
   if(!src||seen.has(r.word)||lookup.has(r.wrong)||wanted.has(r.wrong))throw Error('語の照合不一致 '+r.word);
   seen.add(r.word);wanted.add(r.wrong);
   rows.push({...r,change:diff,sourceIds:src.sourceIds,readings:src.readings});
  }
  out[g]={metadata:{...drafts.metadata,grade:g,source:SOURCE,glyphRevision:GLYPH_REVISION,answerEquivalenceVerified:false},metrics:{sourceEntries:rawWords.length,words:rows.length},items:rows};
 }
 const ids=new Set();
 for(const entry of rawWords){
  if(!entry||typeof entry.id!=='string'||ids.has(entry.id)||!Array.isArray(entry.kanji))throw Error('固定辞書項目不正');
  ids.add(entry.id);for(const spelling of entry.kanji)if(wanted.has(spelling.text))bad.add(spelling.text);
 }
 if(bad.size)throw Error('意図的置換が辞書掲載表記に一致 '+JSON.stringify([...bad].sort()));
 return out;
}
export function correctionCards(pack,vocab,yoji,audit,grade){
 const m=pack?.metadata;
 if(!['pre1','one'].includes(grade)||!validMeta(m)||m.grade!==grade||m.source?.sha256!==SOURCE.sha256||m.glyphRevision!==GLYPH_REVISION||m.answerEquivalenceVerified!==false||pack.metrics?.sourceEntries!==SOURCE.entries||!Array.isArray(pack.items)||pack.items.length!==pack.metrics.words)throw Error('誤字訂正パック不正');
 const variants=variantSet(audit),lookup=lookupWords(vocab,yoji,grade),seen=new Set(),cards=[];
 for(const r of pack.items){
  const diff=validateRow(r,variants),src=lookup.get(r.word);
  if(!src||lookup.has(r.wrong)||seen.has(r.word)||JSON.stringify(diff)!==JSON.stringify(r.change)||JSON.stringify(src.sourceIds)!==JSON.stringify(r.sourceIds)||JSON.stringify(src.readings)!==JSON.stringify(r.readings))throw Error('誤字訂正カード照合不正 '+r.word);
  seen.add(r.word);const [before,after]=r.example.split('□');
  cards.push({id:'extended-'+(grade==='pre1'?1.5:1)+'-correction-'+src.id,field:'correction',word:r.word,mode:'writing',reviewStatus:'unreviewed',sourceEvidence:'editorial-draft',gradeScopeVerified:false,sourceIds:src.sourceIds,passageTitle:'誤字訂正',passageKind:'correction',passage:{before,focus:r.wrong,after},prompt:'強調された語には意図的に一文字の置換があります。文に合う熟語を書き直しましょう。',answer:r.word,completedPassage:before+r.word+after,explanation:'置換：'+diff.wrong+' → '+diff.expected+'。'+r.why+'　意味：'+r.meaning+'　辞書掲載読み：'+r.readings.join('、')+'。JMdict ID '+r.sourceIds.join('、')+'。独自編集の見本。別解・許容字体・出題級は未確認。'});
 }
 return {cards,metrics:{words:seen.size,cards:cards.length}};
}
