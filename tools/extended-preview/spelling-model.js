// 固定版JMdictの同一項目・共通読み・共通語義範囲の表記を比較する。検定の別解承認ではない。
import {SOURCE,GLYPH_REVISION,vocabularyCards} from './vocab-model.js';
import {yojiCards} from './yoji-model.js';
import {specialCards} from './special-reading-model.js';
const order=(a,b)=>a<b?-1:a>b?1:0;
const word=s=>typeof s==='string'&&Array.from(s).length>=2&&Array.from(s).length<=8&&/^\p{Script=Han}[\p{Script=Han}ぁ-ゖァ-ヶー]*$/u.test(s);
const kana=s=>typeof s==='string'&&/^[ぁ-ゖァ-ヶー]+$/u.test(s);
const code=s=>Array.from(s).map(c=>c.codePointAt(0).toString(16)).join('-');
const unique=a=>new Set(a).size===a.length;
const sorted=a=>[...a].sort(order);
const blockedTags=new Set(['iK','oK','sK','io','ik','ok','sk','obs']);
const unsafe=new Set(['vulg','derog','sens','X','obsc','sl','col','joc','arch','obs']);
const blocked=(tags,set)=>tags.some(t=>set.has(t));
const applies=(restriction,value)=>Array.isArray(restriction)&&(restriction.includes('*')||restriction.includes(value));
export function anchorsFrom(packs,grade){
 const {vocabulary,yoji,special}=packs;
 const voc=vocabularyCards(vocabulary,grade);
 yojiCards(yoji,grade);specialCards(special,grade,voc);
 const anchors=new Map();
 for(const [kind,pack] of [['vocab',vocabulary],['yoji',yoji],['special',special]]){
  for(const r of pack.items){
   if(!anchors.has(r.word))anchors.set(r.word,[]);
   anchors.get(r.word).push({kind,readings:r.readings,sourceIds:r.sourceIds});
  }
 }
 return anchors;
}
function anchorKinds(anchors,spelling,entryId,reading){
 return sorted(new Set((anchors.get(spelling)||[]).filter(a=>a.sourceIds.includes(entryId)&&a.readings.includes(reading)).map(a=>a.kind)));
}
function metricsFor(groups){
 return {groups:groups.length,entries:new Set(groups.map(r=>r.entryId)).size,spellings:new Set(groups.flatMap(r=>r.forms.map(f=>f.word))).size,anchorWords:new Set(groups.flatMap(r=>r.forms.filter(f=>f.anchorKinds.length).map(f=>f.word))).size,yojiGroups:groups.filter(r=>r.forms.some(f=>f.anchorKinds.includes('yoji'))).length};
}
export function collectSpellings(words,anchorsByGrade){
 if(!Array.isArray(words))throw Error('辞書形式不正');
 const entries=new Set(),out={pre1:[],one:[]};
 for(const entry of words){
  if(!entry||typeof entry.id!=='string'||!/^\d+$/.test(entry.id)||entries.has(entry.id)||!Array.isArray(entry.kanji)||!Array.isArray(entry.kana)||!Array.isArray(entry.sense))throw Error('辞書項目不正');
  entries.add(entry.id);
  if(entry.kanji.length<2)continue;
  if(!entry.kanji.every(k=>typeof k.text==='string'&&Array.isArray(k.tags)&&typeof k.common==='boolean')||!entry.kana.every(k=>typeof k.text==='string'&&Array.isArray(k.tags)&&Array.isArray(k.appliesToKanji))||!entry.sense.every(s=>Array.isArray(s.appliesToKanji)&&Array.isArray(s.appliesToKana)&&Array.isArray(s.misc)&&Array.isArray(s.partOfSpeech)))throw Error('辞書の制限形式不正 '+entry.id);
  const relevant=['pre1','one'].filter(g=>entry.kanji.some(k=>(anchorsByGrade[g].get(k.text)||[]).some(a=>a.sourceIds.includes(entry.id))));
  if(!relevant.length)continue;
  const groups=new Map();
  for(const r of entry.kana){
   if(!kana(r.text)||blocked(r.tags,blockedTags))continue;
   const spellings=entry.kanji.filter(k=>word(k.text)&&!blocked(k.tags,blockedTags)&&applies(r.appliesToKanji,k.text));
   if(spellings.length<2)continue;
   for(const [i,s] of entry.sense.entries()){
    if(!applies(s.appliesToKana,r.text)||blocked([...s.misc,...s.partOfSpeech],unsafe))continue;
    const forms=spellings.filter(k=>applies(s.appliesToKanji,k.text)).sort((a,b)=>order(a.text,b.text));
    if(forms.length<2||!unique(forms.map(f=>f.text)))continue;
    // 同じ語義番号に適用される表記だけを一組にする。別々の語義を推移的に結合しない。
    const key=JSON.stringify([r.text,forms.map(f=>f.text)]),prior=groups.get(key);
    if(prior){if(!prior.senseNumbers.includes(i+1))prior.senseNumbers.push(i+1);}
    else groups.set(key,{reading:r.text,forms,senseNumbers:[i+1]});
   }
  }
  for(const r of groups.values()){
   const id=entry.id+'-'+code(r.reading)+'-s'+r.senseNumbers[0];
   for(const grade of relevant){
    const forms=r.forms.map(k=>({word:k.text,tags:sorted(new Set(k.tags)),common:k.common,anchorKinds:anchorKinds(anchorsByGrade[grade],k.text,entry.id,r.reading)}));
    if(!forms.some(f=>f.anchorKinds.length))continue;
    out[grade].push({id,entryId:entry.id,reading:r.reading,senseNumbers:r.senseNumbers,forms});
   }
  }
 }
 const packs={};
 for(const grade of ['pre1','one']){
  const groups=out[grade].sort((a,b)=>order(a.reading,b.reading)||order(a.id,b.id));
  packs[grade]={metadata:{version:1,grade,source:SOURCE,glyphRevision:GLYPH_REVISION,releaseStatus:'development-only',gradeScopeVerified:false,answerEquivalenceVerified:false,note:'同一辞書項目・同一掲載読み・同一語義の適用範囲で照合。掲載語義の番号のみ記録。語義全文・公式許容字体は未収録。異なる文脈での置換可否は保証しない。'},metrics:{sourceEntries:entries.size,...metricsFor(groups)},groups};
 }
 return packs;
}
export function verifySpellings(pack,anchors,grade,sourceEntries=SOURCE.entries){
 const m=pack?.metadata;
 if(!['pre1','one'].includes(grade)||m?.version!==1||m.grade!==grade||m.source?.sha256!==SOURCE.sha256||m.glyphRevision!==GLYPH_REVISION||m.releaseStatus!=='development-only'||m.gradeScopeVerified!==false||m.answerEquivalenceVerified!==false||pack.metrics?.sourceEntries!==sourceEntries||!Array.isArray(pack.groups))throw Error('異表記パック不正');
 const seen=new Set();
 for(const r of pack.groups){
  if(!r||typeof r.entryId!=='string'||!/^\d+$/.test(r.entryId)||!kana(r.reading)||!Array.isArray(r.senseNumbers)||!r.senseNumbers.length||!unique(r.senseNumbers)||!r.senseNumbers.every((n,i)=>Number.isInteger(n)&&n>0&&(i===0||n>r.senseNumbers[i-1]))||r.id!==r.entryId+'-'+code(r.reading)+'-s'+r.senseNumbers[0]||seen.has(r.id)||!Array.isArray(r.forms)||r.forms.length<2||!unique(r.forms.map(f=>f.word)))throw Error('異表記組不正 '+r?.id);
  seen.add(r.id);
  for(const f of r.forms){
   if(!word(f.word)||typeof f.common!=='boolean'||!Array.isArray(f.tags)||!f.tags.every(t=>typeof t==='string')||!unique(f.tags)||blocked(f.tags,blockedTags)||!Array.isArray(f.anchorKinds)||JSON.stringify(f.anchorKinds)!==JSON.stringify(anchorKinds(anchors,f.word,r.entryId,r.reading)))throw Error('表記・教材照合不正 '+f.word);
  }
  if(!r.forms.some(f=>f.anchorKinds.length))throw Error('学習教材の根拠なし '+r.id);
 }
 const expected={sourceEntries,...metricsFor(pack.groups)};
 if(Object.keys(expected).some(k=>expected[k]!==pack.metrics[k]))throw Error('異表記集計不一致');
 return pack;
}
export function filterSpellings(groups,{query='',kind='all',exact=false}={}){
 if(!['all','yoji','vocab','special'].includes(kind))throw Error('分類不正');
 const q=String(query).trim();
 // 読み検索ではひらがな・カタカナだけをそろえる。漢字の正規化・異体字の自動同一視は行わない。
 const readingKey=s=>Array.from(s).map(c=>c>='ァ'&&c<='ヶ'?String.fromCodePoint(c.codePointAt(0)-96):c).join('');
 const match=(s,t)=>exact?s===t:s.includes(t);
 return groups.filter(r=>(kind==='all'||r.forms.some(f=>f.anchorKinds.includes(kind)))&&(!q||match(r.entryId,q)||match(readingKey(r.reading),readingKey(q))||r.forms.some(f=>match(f.word,q))));
}
