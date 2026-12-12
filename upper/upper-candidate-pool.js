// 出典付き自己確認版の配信用スナップショット。校閲前の問題を含めない。
import {VERSION,FIELD_LABELS,storageKey} from './learn-state.js';
import {domainFor} from './diagnostic-model.js';
const EXPECTED={pre1:10510,one:19649},allowedFields=new Set(['dict-on','dict-kun','dict-strokes','dict-radical','voc-read','voc-write','yoji-dict-read','yoji-dict-write','special-gikun','special-ateji','jukujikun','kokuji-read','kokuji-write']);
const groupKeys=new Set(['special-gikun','special-ateji','geo-name']);
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const str=v=>typeof v==='string'&&v.trim().length>0;
export const CANDIDATE_COUNTS=Object.freeze({...EXPECTED});
export function serializeReferencePool(pool,grade){
 storageKey(grade);
 if(!Array.isArray(pool?.reference)||!(pool.byId instanceof Map)||!(pool.specialGroups instanceof Map)||!(pool.specialNotes instanceof Map)||pool.reference.some(q=>pool.byId.get(q.id)!==q))throw Error('出典付きプール不正');
 const data={metadata:{version:1,grade,revision:VERSION,releaseStatus:'reference-only-candidate',officialScopeVerified:false,acceptedAnswerVerified:false,license:'CC BY-SA 4.0',referenceCount:pool.reference.length},reference:pool.reference,specialGroups:[...pool.specialGroups].map(([k,v])=>[k,[...v]]),specialNotes:[...pool.specialNotes]};
 hydrateReferencePool(data,grade);return data;
}
export function hydrateReferencePool(data,grade){
 storageKey(grade);const m=data?.metadata;
 if(m?.version!==1||m.grade!==grade||m.revision!==VERSION||m.releaseStatus!=='reference-only-candidate'||m.officialScopeVerified!==false||m.acceptedAnswerVerified!==false||m.license!=='CC BY-SA 4.0'||m.referenceCount!==EXPECTED[grade]||!Array.isArray(data.reference)||data.reference.length!==EXPECTED[grade]||!Array.isArray(data.specialGroups)||!Array.isArray(data.specialNotes)||Object.keys(data).some(k=>!['metadata','reference','specialGroups','specialNotes'].includes(k)))throw Error('公開候補の資料版・級・件数不正');
 const byId=new Map();
 for(const q of data.reference){
  if(!obj(q)||!str(q.id)||byId.has(q.id)||!allowedFields.has(q.field)||!Object.prototype.hasOwnProperty.call(FIELD_LABELS,q.field)||!str(q.word)||!str(q.prompt)||!str(q.answer)||!['flashcard','kana','writing'].includes(q.mode)||q.gradeScopeVerified!==false||!['source-matched','dictionary-matched'].includes(q.reviewStatus))throw Error('出典付きカード不正');
  const source=q.sourceEvidence,legacy=source==='joyo-appendix';
  if(!q.id.startsWith('extended-'+(legacy?(grade==='pre1'?'1.5':'1'):grade)+'-'))throw Error('級混入 '+q.id);
  if(source==='kanjidic2'){if(q.reviewStatus!=='dictionary-matched'||!q.field.startsWith('dict-'))throw Error('辞書区分不正');}
  else if(source==='jmdict'){if(q.reviewStatus!=='source-matched'||!['voc-read','voc-write','yoji-dict-read','yoji-dict-write','special-gikun','special-ateji'].includes(q.field)||!Array.isArray(q.sourceIds)||!q.sourceIds.length||new Set(q.sourceIds).size!==q.sourceIds.length||q.sourceIds.some(id=>typeof id!=='string'||!/^\d+$/.test(id)))throw Error('語彙出典不正');}
  else if(legacy){if(q.reviewStatus!=='source-matched'||q.field!=='jukujikun')throw Error('付表区分不正');}
  else if(source==='kanjipedia'){if(q.reviewStatus!=='source-matched'||!['kokuji-read','kokuji-write'].includes(q.field)||!/^https:\/\/www\.kanjipedia\.jp\/kanji\/\d+$/.test(q.referenceUrl||''))throw Error('国字の参照不正');}
  else throw Error('出典区分不正');
  byId.set(q.id,q);
 }
 const specialGroups=new Map(),specialNotes=new Map();
 for(const pair of data.specialGroups){if(!Array.isArray(pair)||pair.length!==2||!groupKeys.has(pair[0])||specialGroups.has(pair[0])||!Array.isArray(pair[1])||new Set(pair[1]).size!==pair[1].length||pair[1].some(id=>!byId.has(id)))throw Error('特殊読み索引不正');specialGroups.set(pair[0],new Set(pair[1]));}
 for(const pair of data.specialNotes){if(!Array.isArray(pair)||pair.length!==2||!byId.has(pair[0])||specialNotes.has(pair[0])||!str(pair[1]))throw Error('特殊読み注記不正');specialNotes.set(...pair);}
 for(const q of data.reference)domainFor(q,specialGroups);
 return {reference:data.reference,drafts:[],byId,specialGroups,specialNotes};
}
const cache=new Map();
export async function loadReferenceCandidate(grade){
 storageKey(grade);
 if(!cache.has(grade))cache.set(grade,fetch('data/reference-'+grade+'.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('教材取得失敗');return r.json();}).then(data=>hydrateReferencePool(data,grade)).catch(e=>{cache.delete(grade);throw e;}));
 return cache.get(grade);
}
