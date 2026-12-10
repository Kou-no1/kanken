// 文章題と故事・諺の補充。辞書根拠と独自の文脈・語義を区別する。
import {SOURCE,GLYPH_REVISION,vocabularyCards} from './vocab-model.js';
const text=(s,max=240)=>typeof s==='string'&&s.trim()===s&&s.length>0&&Array.from(s).length<=max;
const kana=s=>typeof s==='string'&&/^[ぁ-ゖー]+$/u.test(s);
const word=s=>text(s,32)&&/^[\p{Script=Han}ぁ-ゖ]+$/u.test(s)&&/\p{Script=Han}/u.test(s);
const key=(w,r)=>JSON.stringify([w,r]);
const sorted=a=>[...a].sort();
const validIds=a=>Array.isArray(a)&&a.length>0&&new Set(a).size===a.length&&a.every(s=>typeof s==='string'&&/^\d+$/.test(s));
const validMeta=m=>m?.version===1&&m.reviewStatus==='unreviewed'&&m.gradeScopeVerified===false&&m.releaseStatus==='development-only';
function passageRow(r,lookup){
 const q=lookup.get(r.word);
 if(!r||!/^[a-z][a-z-]+$/.test(r.id)||!text(r.title,30)||!word(r.word)||!text(r.body)||!text(r.meaning,160)||r.body.split(r.word).length!==2||r.title.includes(r.word)||r.meaning.includes(r.word)||!q||q.readings.length!==1||!kana(q.readings[0]))throw Error('補充文章の根拠不正 '+r.word);
 return q;
}
function storyRow(r){
 if(!r||!/^[a-z][a-z-]+$/.test(r.id)||!word(r.phrase)||!word(r.target)||r.phrase===r.target||r.phrase.split(r.target).length!==2||!kana(r.reading)||!kana(r.targetReading)||!r.reading.includes(r.targetReading)||!text(r.example)||r.example.split('□').length!==2||r.example.includes(r.phrase)||r.example.includes(r.target)||!text(r.meaning,180))throw Error('故事・諺の案が不正 '+r?.id);
}
const applies=(a,v)=>Array.isArray(a)&&(a.includes('*')||a.includes(v));
export function compileCompletion(drafts,rawWords,vocab){
 if(!validMeta(drafts?.metadata)||!Array.isArray(rawWords))throw Error('補充教材不正');
 const wants=new Map(),result={};
 const demand=(w,r)=>{const k=key(w,r);if(!wants.has(k))wants.set(k,{ids:new Set(),idiom:new Set()});};
 for(const g of ['pre1','one']){
  const rows=drafts.grades?.[g];if(!rows||!Array.isArray(rows.passages)||!Array.isArray(rows.stories))throw Error('級別資料不正');
  vocabularyCards(vocab[g],g);const lookup=new Map(vocab[g].items.map(r=>[r.word,r]));
  for(const r of rows.passages)passageRow(r,lookup);
  for(const r of rows.stories){storyRow(r);demand(r.phrase,r.reading);demand(r.target,r.targetReading);}
 }
 const seen=new Set();
 for(const e of rawWords){
  if(!e||typeof e.id!=='string'||!/^\d+$/.test(e.id)||seen.has(e.id)||!Array.isArray(e.kanji)||!Array.isArray(e.kana)||!Array.isArray(e.sense))throw Error('固定辞書不正');
  seen.add(e.id);
  for(const k of e.kanji)for(const r of e.kana){
   const w=wants.get(key(k.text,r.text));if(!w||!applies(r.appliesToKanji,k.text))continue;
   w.ids.add(e.id);
   if(e.sense.some(s=>applies(s.appliesToKanji,k.text)&&applies(s.appliesToKana,r.text)&&[...(s.misc||[]),...(s.partOfSpeech||[])].some(t=>t==='proverb'||t==='yoji')))w.idiom.add(e.id);
  }
 }
 for(const g of ['pre1','one']){
  const lookup=new Map(vocab[g].items.map(r=>[r.word,r])),rows=drafts.grades[g],rejected=[],stories=[];
  const passages=rows.passages.map(r=>{const q=passageRow(r,lookup);return {...r,reading:q.readings[0],sourceIds:q.sourceIds};});
  for(const r of rows.stories){
   const p=wants.get(key(r.phrase,r.reading)),t=wants.get(key(r.target,r.targetReading));
   if(!p.idiom.size||!t.ids.size){rejected.push({id:r.id,phrase:r.phrase,reason:!p.idiom.size?'諺・四字熟語タグと適用表記・読みの一致なし':'書き取り対象の表記・読み一致なし'});continue;}
   stories.push({...r,sourceIds:sorted(p.idiom),targetSourceIds:sorted(t.ids)});
  }
  result[g]={metadata:{...drafts.metadata,grade:g,source:SOURCE,glyphRevision:GLYPH_REVISION,answerEquivalenceVerified:false},metrics:{sourceEntries:seen.size,passages:passages.length,stories:stories.length,cards:passages.length*4+stories.length,rejected:rejected.length},passages,stories,rejected};
 }
 return result;
}
export function completionCards(pack,vocabulary,grade){
 const m=pack?.metadata;
 if(!['pre1','one'].includes(grade)||!validMeta(m)||m.grade!==grade||m.source?.sha256!==SOURCE.sha256||m.glyphRevision!==GLYPH_REVISION||m.answerEquivalenceVerified!==false||pack.metrics?.sourceEntries!==SOURCE.entries||!Array.isArray(pack.passages)||!Array.isArray(pack.stories)||!Array.isArray(pack.rejected))throw Error('補充教材パック不正');
 vocabularyCards(vocabulary,grade);const lookup=new Map(vocabulary.items.map(r=>[r.word,r])),ids=new Set(),words=new Set(),titles=new Set(),cards=[];
 const common={reviewStatus:'unreviewed',sourceEvidence:'editorial-draft',gradeScopeVerified:false};
 const prefix='extended-'+(grade==='pre1'?1.5:1)+'-format-completion-';
 const add=(id,q)=>{if(ids.has(id))throw Error('補充教材ID重複');ids.add(id);cards.push({...common,id:prefix+id,...q});};
 for(const r of pack.passages){
  const src=passageRow(r,lookup);
  if(words.has(r.word)||titles.has(r.title)||r.reading!==src.readings[0]||JSON.stringify(r.sourceIds)!==JSON.stringify(src.sourceIds))throw Error('補充文章の重複・読み不正 '+r.word);
  words.add(r.word);titles.add(r.title);
  const [before,after]=r.body.split(r.word),base={word:r.word,sourceIds:r.sourceIds,passageTitle:'補充｜'+r.title,passageKind:'essay'};
  const explanation='意味：'+r.meaning+'。辞書掲載読み：'+r.reading+'。JMdict ID '+r.sourceIds.join('、')+'。独自短文・語義は人的校閲前。古典原文ではありません。';
  add(r.id+'-read',{...base,field:'passage-read',mode:'flashcard',passage:{before,focus:r.word,after},prompt:'強調された語の読みをひらがなで答えましょう。',answer:r.reading,explanation});
  add(r.id+'-write',{...base,field:'passage-write',mode:'writing',passage:{before,focus:'〔'+r.reading+'〕',after},prompt:'強調された読みを、文に合う漢字表記で書きましょう。',answer:r.word,completedPassage:r.body,explanation:explanation+'　見本であり、別の適切な表記を誤りと断定しません。'});
 }
 for(const r of pack.stories){
  storyRow(r);
  if(words.has(r.phrase)||!validIds(r.sourceIds)||!validIds(r.targetSourceIds))throw Error('故事・諺の根拠不正 '+r.phrase);
  words.add(r.phrase);
  const completed=r.example.replace('□',r.phrase),modified=r.example.replace('□',r.phrase.replace(r.target,'〔'+r.targetReading+'〕'));
  if(modified.includes(r.target))throw Error('故事の答えが見えている '+r.phrase);
  const focus='〔'+r.targetReading+'〕',[before,after]=modified.split(focus);
  if(modified.split(focus).length!==2)throw Error('故事の強調位置不正 '+r.phrase);
  add('story-'+r.id,{field:'story-write',word:r.phrase,mode:'writing',sourceIds:sorted(new Set([...r.sourceIds,...r.targetSourceIds])),passageTitle:'故事・成語・諺',passageKind:'format-story',passage:{before,focus,after},prompt:'強調部分を漢字（必要なら送り仮名も）で書きましょう。',answer:r.target,completedPassage:completed,explanation:'成語・諺：'+r.phrase+'（'+r.reading+'）。意味：'+r.meaning+'。固定JMdictの諺・四字熟語タグ付き項目ID '+r.sourceIds.join('、')+'／書き取り対象の項目ID '+r.targetSourceIds.join('、')+'。独自例文・意味は人的校閲前。由来や公式の許容表記は断定しません。'});
 }
 // 意味・逆引きは新規ID。以前の読み・書き・故事カードは変更しない。
 for(const r of pack.passages){
  const base={word:r.word,sourceIds:r.sourceIds,mode:'flashcard'};
  const explanation='読み：'+r.reading+'。用例：'+r.body+'　JMdict ID '+r.sourceIds.join('、')+'。語義・例文は独自編集、人的校閲前。';
  add(r.id+'-meaning',{...base,field:'voc-meaning',prompt:'「'+r.word+'」は、どのような意味でしょうか。',answer:r.meaning,explanation});
  add(r.id+'-recall',{...base,field:'voc-recall',prompt:r.meaning+'　この意味を表す語を思い出しましょう。',answer:r.word+'（'+r.reading+'）',explanation:'これは解答例であり、類義語や別表記を排除しません。'+explanation});
 }
 const metrics={passages:pack.passages.length,stories:pack.stories.length,cards:cards.length,rejected:pack.rejected.length};
 if(Object.keys(metrics).some(k=>metrics[k]!==pack.metrics[k]))throw Error('補充教材集計不一致');
 return {cards,metrics};
}
