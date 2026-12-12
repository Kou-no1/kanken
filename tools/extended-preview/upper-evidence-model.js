// 上位級の全収録カードを読み取り、出典と複数読みの確認状況を集計する。
export const SOURCE_LABELS={"kanjidic2":"KANJIDIC2（漢字辞書）","jmdict":"JMdict（語彙辞書）","joyo-appendix":"文化庁・常用漢字表付表","kanjipedia":"漢字ペディア"};
export const LEXICAL_FIELDS=["voc-read","yoji-dict-read","special-gikun","special-ateji","jukujikun","kokuji-read"];
export function evidenceReadingKey(value){return Array.from(String(value??'').normalize('NFKC')).map(c=>c>='ァ'&&c<='ヶ'?String.fromCodePoint(c.codePointAt(0)-96):c).join('');}

export function storedReadingParts(q){
 if(!LEXICAL_FIELDS.includes(q?.field)||typeof q.answer!=='string')return null;
 const parts=q.answer.split('、').map(x=>x.trim());
 if(!parts.length||!parts.every(x=>/^[ぁ-ゖァ-ヶー]+$/u.test(x)))return null;
 return [...new Set(parts)];
}

export function buildEvidenceIndex(pool,grade,{readingNotes=[],idiomNotes=[]}={}){
 if(!['pre1','one'].includes(grade)||!Array.isArray(pool?.reference)||!(pool.byId instanceof Map)||pool.byId.size!==pool.reference.length||!Array.isArray(pool.drafts)||pool.drafts.length)throw Error('出典付き教材の整合性不正');
 const sourceCounts=Object.fromEntries(Object.keys(SOURCE_LABELS).map(k=>[k,0])),fields=new Map(),words=new Map(),groups=new Map(),readingIds=new Set(),noteIds=new Set([...readingNotes,...idiomNotes].map(q=>q?.id));
 let unparsed=0,readingCount=0;
 for(const q of pool.reference){
  if(!q||typeof q.id!=='string'||pool.byId.get(q.id)!==q||!Object.prototype.hasOwnProperty.call(SOURCE_LABELS,q.sourceEvidence)||!['dictionary-matched','source-matched'].includes(q.reviewStatus)||q.gradeScopeVerified!==false||typeof q.word!=='string'||!q.word||typeof q.answer!=='string'||!q.answer)throw Error('出典付きカード不正');
  sourceCounts[q.sourceEvidence]++;
  fields.set(q.field,(fields.get(q.field)||0)+1);
  const word=words.get(q.word)||{word:q.word,cards:[],sources:new Set(),fields:new Set()};
  word.cards.push(q);word.sources.add(q.sourceEvidence);word.fields.add(q.field);words.set(q.word,word);
  if(!LEXICAL_FIELDS.includes(q.field))continue;
  readingCount++;readingIds.add(q.id);
  const group=groups.get(q.word)||{word:q.word,claims:[],keys:new Map(),unparsed:0,contextCount:0};
  const readings=storedReadingParts(q);
  if(!readings){group.unparsed++;unparsed++;}
  else for(const r of readings){
   const key=evidenceReadingKey(r),variants=group.keys.get(key)||new Set();variants.add(r);group.keys.set(key,variants);
  }
  if(noteIds.has(q.id))group.contextCount++;
  group.claims.push({card:q,readings});
  groups.set(q.word,group);
 }
 for(const q of [...readingNotes,...idiomNotes])if(!q||pool.byId.get(q.id)!==q||!readingIds.has(q.id))throw Error('補足教材の対象不一致');
 const readingGroups=[...groups.values()].map(g=>({word:g.word,claims:g.claims,readings:[...g.keys.values()].flatMap(s=>[...s]),readingCount:g.keys.size,unparsed:g.unparsed,contextCount:g.contextCount,multiple:g.keys.size>1})).sort((a,b)=>a.word.localeCompare(b.word,'ja'));
 const groupByWord=new Map(readingGroups.map(g=>[g.word,g]));
 const wordRows=[...words.values()].map(w=>({...w,sources:[...w.sources],fields:[...w.fields],readingGroup:groupByWord.get(w.word)||null}));
 return {grade,total:pool.reference.length,sourceCounts,fields:[...fields].map(([id,count])=>({id,count})),words:wordRows,byWord:new Map(wordRows.map(w=>[w.word,w])),readingGroups,readingCount,unparsed,multipleCount:readingGroups.filter(g=>g.multiple).length,multipleWithoutContext:readingGroups.filter(g=>g.multiple&&!g.contextCount).length,contextCount:noteIds.size,readingContextCount:new Set(readingNotes.map(q=>q.id)).size,idiomContextCount:new Set(idiomNotes.map(q=>q.id)).size};
}

export function searchEvidence(index,{query='',source='all',field='all',status='multiple'}={}){
 const raw=String(query??'').trim().slice(0,80),kana=/^[ぁ-ゖァ-ヶー]+$/u.test(raw),key=kana?evidenceReadingKey(raw):'';
 const filtered=[];
 for(const row of index?.words||[]){
  const group=row.readingGroup;
  if(status==='multiple'&&!group?.multiple||status==='needs-context'&&!(group?.multiple&&!group.contextCount)||status==='context'&&!group?.contextCount||status==='unparsed'&&!group?.unparsed)continue;
  const cards=row.cards.filter(q=>(source==='all'||q.sourceEvidence===source)&&(field==='all'||q.field===field));
  if(!cards.length)continue;
  if(raw&&!row.word.includes(raw)&&!cards.some(q=>q.id.includes(raw)||q.sourceIds?.some(id=>id===raw))&&!(kana&&group?.readings.some(r=>evidenceReadingKey(r).includes(key))))continue;
  filtered.push({word:row.word,cards,readingGroup:group});
 }
 return filtered.sort((a,b)=>Number(b.word===raw)-Number(a.word===raw)||a.word.localeCompare(b.word,'ja'));
}

export function cardEvidenceSummary(index,q){
 const row=index?.byWord.get(q?.word);
 if(!row||!row.cards.includes(q))return null;
 const group=row.readingGroup;
 return {source:SOURCE_LABELS[q.sourceEvidence],sourceIds:Array.isArray(q.sourceIds)?q.sourceIds.filter(s=>typeof s==='string'&&/^\d+$/.test(s)):[],referenceUrl:typeof q.referenceUrl==='string'&&/^https:\/\/www\.kanjipedia\.jp\/kanji\/\d+$/.test(q.referenceUrl)?q.referenceUrl:'',cardId:q.id,reviewStatus:q.reviewStatus,readings:LEXICAL_FIELDS.includes(q.field)?group?.readings||[]:[],multiple:LEXICAL_FIELDS.includes(q.field)&&!!group?.multiple,unparsed:LEXICAL_FIELDS.includes(q.field)?group?.unparsed||0:0,contextCount:LEXICAL_FIELDS.includes(q.field)?group?.contextCount||0:0};
}
