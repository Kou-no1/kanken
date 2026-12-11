// 配信カードとリポジトリに保持された固定出典の抽出スナップショットを独立照合する。
import {APPENDIX_SOURCE,APPENDIX_CHECKED,correctedUpperAppendix} from './extended-appendix.mjs';
const order=(a,b)=>a<b?-1:a>b?1:0;
const equalSet=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&JSON.stringify([...a].sort(order))===JSON.stringify([...b].sort(order));
const readingFields=new Set(['dict-on','dict-kun','voc-read','yoji-dict-read','special-gikun','special-ateji','jukujikun','kokuji-read']);
const buckets=(rows,key)=>{
 const m=new Map();for(const row of rows){const k=key(row);if(!m.has(k))m.set(k,[]);m.get(k).push(row);}return m;
};
function unique(rows,key){const map=new Map();for(const row of rows){const k=key(row);if(map.has(k))throw Error('出典索引重複 '+k);map.set(k,row);}return map;}
export function auditReferenceSources(pool,grade,data,rawAppendix){
 if(!['pre1','one'].includes(grade)||!Array.isArray(pool?.reference)||pool.drafts?.length!==0||!(pool.byId instanceof Map)||pool.byId.size!==pool.reference.length)throw Error('公開候補の出典監査対象不正');
 const appendix=correctedUpperAppendix(rawAppendix),dict=data['dictionary-'+grade],vocab=unique(data['vocab-'+grade].items,r=>r.word),yoji=unique(data['yoji-'+grade].items,r=>r.word),special=unique(data['special-'+grade].items,r=>r.word),kokuji=unique(data['kokuji-reference'].grades[grade],r=>r.word);
 const prompts=buckets(pool.reference,q=>q.prompt),rows=[],sourceCounts={},flagCounts={};
 for(const q of pool.reference){
  if(pool.byId.get(q.id)!==q||q.gradeScopeVerified!==false)throw Error('監査対象外 '+q.id);
  const errors=[],flags=[];let sourceFile='',sourceKey='',expected='';
  const check=(condition,code)=>{if(!condition)errors.push(code);};
  if(q.sourceEvidence==='kanjidic2'){
   sourceFile='dictionary-'+grade+'.json';sourceKey=q.word;
   const k=dict[q.word];let answers=[];
   if(k){
    if(q.field==='dict-on')answers=k.on;
    else if(q.field==='dict-kun')answers=k.kun;
    else if(q.field==='dict-strokes')answers=k.strokes===null?[]:[String(k.strokes)+'画'];
    else if(q.field==='dict-radical')answers=k.radical?.glyph&&k.radical?.name?[k.radical.glyph+'（'+k.radical.name+'）']:[];
   }
   expected=answers.join('、');check(!!k&&answers.length>0&&equalSet(q.answers,answers)&&q.answer===expected,'dictionary-answer');
   if(q.field==='dict-radical')flags.push('classical-radical-not-official');
   if(q.field==='dict-strokes'&&k?.alternateStrokes?.length)flags.push('alternate-strokes');
  }else if(q.sourceEvidence==='jmdict'){
   const isYoji=q.field.startsWith('yoji-dict-'),isSpecial=q.field.startsWith('special-');
   const r=(isYoji?yoji:isSpecial?special:vocab).get(q.word);
   sourceFile=(isYoji?'yoji-':isSpecial?'special-':'vocab-')+grade+'.json';sourceKey=r?.sourceIds.join('|')||'';
   check(!!r&&equalSet(q.sourceIds,r.sourceIds),'dictionary-entry-ids');
   if(q.field.endsWith('-write')){
    expected=r?.word||'';check(!!r?.writing&&q.answer===expected&&q.prompt.includes(r.writing.display)&&q.prompt.includes(r.readings[0]),'masked-writing');
    flags.push('writing-accepted-forms-unverified');
   }else{
    expected=r?.readings.join('、')||'';check(!!r&&q.answer===expected,'dictionary-reading');
   }
   if(isSpecial||pool.specialGroups.get('special-gikun')?.has(q.id)||pool.specialGroups.get('special-ateji')?.has(q.id))flags.push('dictionary-tag-not-official-category');
   if(pool.specialGroups.get('geo-name')?.has(q.id))flags.push('historical-geography');
  }else if(q.sourceEvidence==='joyo-appendix'){
   sourceFile='常用漢字表付表.json + extended-appendix.mjs';sourceKey=APPENDIX_SOURCE;
   const m=q.id.match(/-appendix-(\d+)-(\d+)$/),r=m&&appendix[Number(m[1])-1];
   expected=r?.['読み'].join('、')||'';
   check(!!r&&r['語'][Number(m[2])-1]===q.word&&r['読み'].length===1&&q.answer===expected,'appendix-row');
   sourceKey+=' #'+(m?m[1]+':'+m[2]:'?');
  }else if(q.sourceEvidence==='kanjipedia'){
   sourceFile='kokuji-reference.json';const r=kokuji.get(q.word);sourceKey=r?.url||'';
   expected=q.field==='kokuji-write'?r?.word||'':r?.reading||'';
   check(!!r&&q.referenceUrl===r.url&&q.answer===expected,'kokuji-reading-form');
   flags.push('editorial-context-unreviewed');
   if(q.field==='kokuji-write')flags.push('writing-accepted-forms-unverified');
  }else errors.push('unrecognized-source');
  if(readingFields.has(q.field)&&q.answer.includes('、'))flags.push('multiple-readings');
  if(q.word.normalize('NFKC')!==q.word)flags.push('unicode-form-review');
  const peers=prompts.get(q.prompt);
  if(peers.length>1)flags.push(new Set(peers.map(p=>p.answer)).size>1?'same-prompt-different-answer':'same-prompt-same-answer');
  sourceCounts[q.sourceEvidence]=(sourceCounts[q.sourceEvidence]||0)+1;
  for(const f of flags)flagCounts[f]=(flagCounts[f]||0)+1;
  rows.push({grade,id:q.id,field:q.field,word:q.word,answer:q.answer,expected,source:q.sourceEvidence,sourceFile,sourceKey,check:errors.length?'mismatch':'snapshot-match',errors,flags,humanReview:'pending',officialScope:'unverified',acceptedForms:'unverified'});
 }
 const mismatches=rows.filter(r=>r.errors.length).length;
 return {grade,cards:rows.length,sourceCounts,flagCounts,mismatches,appendixChecked:APPENDIX_CHECKED,releaseAllowed:false,rows};
}
