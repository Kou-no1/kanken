// 準1級・1級の出典付き自己確認。通常級の記録・採点とは独立。
import {dictionaryCards} from './dictionary-cards.js';
import {vocabularyCards} from './vocab-model.js';
import {yojiCards} from './yoji-model.js';
import {contextCards} from './yoji-context-model.js';
import {deepCards} from './yoji-deep-model.js';
import {specialCards} from './special-reading-model.js';
import {kokujiCards} from './kokuji-model.js';
import {relationCards} from './relations-model.js';
import {passageCards} from './passages-model.js';
import {correctionCards} from './correction-model.js';
import {glyphStudyCards} from './glyph-study-model.js';
import {sameKunCards} from './samekun-model.js';
import {geoIndex} from './geo-model.js';
import {classicsCards} from './classics-model.js';
import {extraCards} from './format-extra-model.js';
import {reserveCards} from './format-reserve-model.js';
import {literacyCards} from './format-literacy-model.js';
import {completionCards} from './format-completion-model.js';
export const VERSION='2026-12-09-fixed-1';
export const DAY=86400000;
export const GRADE_LABELS={pre1:'準1級',one:'1級'};
export const FIELD_LABELS={'dict-on':'音読み','dict-kun':'訓読み','dict-strokes':'基本画数','dict-radical':'古典部首','voc-read':'辞書の難読語','voc-write':'辞書の一字書き取り','voc-meaning':'難読語の意味','voc-recall':'意味から難読語','yoji-dict-read':'四字熟語の読み','yoji-dict-write':'四字熟語の一字書き取り','yoji-meaning':'四字熟語の意味','yoji-recall':'意味から四字熟語','yoji-context':'四字熟語の用例','yoji-compare':'似た熟語の比較','yoji-choice':'文脈から二択','yoji-structure':'四字熟語の構成','yoji-origin':'故事の由来','special-gikun':'義訓・熟字訓（辞書タグ）','special-ateji':'当て字（辞書タグ）','kokuji-read':'国字の読み','kokuji-write':'国字の書き取り','rel-ant':'対義語・対照語','rel-syn':'類義語・使い分け','rel-hom':'同音異義語','rel-context':'対義・類義語の文脈練習','rel-kun':'同訓異字','geo-name':'地名・国名の当て字','classic-read':'古典原文の読み','classic-write':'古典原文の書き取り','classic-meaning':'古典原文の意味','story-read':'故事成語・諺の読み','story-origin':'故事成語・諺の由来','story-write':'故事成語・諺の書き取り','format-outside':'常用漢字の表外読み','format-pair':'熟語と一字訓','format-common':'二文に共通する漢字','format-wordbank':'語選択・書き取り','passage-read':'文章の読み','passage-write':'文章の書き取り','passage-comprehension':'文章の内容理解','correction':'誤字訂正','glyph-compare':'旧字体・字体の比較',yomi:'難読語',kakitori:'書き取り',jukujikun:'付表・熟字訓候補',ateji:'当て字候補',kokuji:'国字候補',variant:'字体',kotowaza:'故事成語・諺',classical:'文語・文章語',yoji:'四字熟語'};
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const owns=(v,k)=>Object.prototype.hasOwnProperty.call(v,k);
export function storageKey(grade){if(!owns(GRADE_LABELS,grade))throw Error('級不正');return 'kanken_extended_'+grade+'_selfcheck_v1';}
export function buildStudyPool(grade,{index,dict,practice,summary,dictSummary,vocabulary=null,yoji=null,yojiContext=null,yojiDeep=null,special=null,kokuji=null,relations=null,passages=null,corrections=null,glyphAudit=null,samekun=null,geo=null,classics=null,formatExtra=null,formatCompletion=null}){
 storageKey(grade);
 const id=grade==='pre1'?1.5:1,expected=summary?.grades?.[id],coverage=dictSummary?.coverage?.[grade];
 if(index?.metadata?.grade!==id||practice?.metadata?.grade!==id||practice.metadata.gradeScopeVerified!==false||index.metadata.sourceStatus!=='candidate-not-official-scope'||summary?.metadata?.officialScopeVerified!==false||dictSummary?.metadata?.gradeScopeVerified!==false||dictSummary?.metadata?.exactMatchOnly!==true||!expected||!coverage)throw Error('資料の版・級・確認状態が不正');
 if(index.metadata.source?.revision!=='0be3577f7939ec85d2b4e373a7a94262e7449e13'||dictSummary.metadata.source?.revision!=='04014e06019fc9d4af76e6dbb64ec709fe863c4d')throw Error('固定資料の版不一致');
 if(!Array.isArray(index.items)||index.items.length!==expected.parentRows||!Array.isArray(practice.questions)||practice.questions.length!==expected.questionCount||!obj(dict))throw Error('教材件数が不一致');
 const matched=index.items.filter(r=>r.char&&dict[r.char]?.char===r.char);
 if(matched.length!==coverage.matched)throw Error('辞書照合件数が不一致');
 const dictionary=dictionaryCards(matched,dict,grade);
 if(dictionary.length!==dictSummary.coverage.cards[grade].total)throw Error('辞書カード件数が不一致');
 const reference=[],drafts=[],ids=new Set();
 const vocab=vocabulary?vocabularyCards(vocabulary,grade):[];
 const context=yojiContext?contextCards(yojiContext,yoji,grade):null;
 const deep=yojiDeep?deepCards(yojiDeep,yojiContext,yoji,grade):null;
 const tagged=special?specialCards(special,grade,vocab):null;
 const national=kokuji?kokujiCards(kokuji,index,grade):null;
 const relation=relations?relationCards(relations,grade):null;
 const passage=passages?passageCards(passages,vocabulary,yoji,grade):null;
 const correction=corrections?correctionCards(corrections,vocabulary,yoji,glyphAudit,grade):null;
 const glyph=glyphAudit?glyphStudyCards(glyphAudit,grade):null;
 const kun=samekun?sameKunCards(samekun,grade):null;
 const classic=classics?classicsCards(classics,index,dict,vocabulary,grade):null;
 const extra=formatExtra?extraCards(formatExtra,dict,grade):null;
 const reserve=extra&&vocabulary?reserveCards(vocabulary,dict,grade):null;
 const literacy=extra?literacyCards(grade,yoji,yojiDeep,dict):null;
 const completion=formatCompletion?completionCards(formatCompletion,vocabulary,grade):null;
 for(const q of [...dictionary,...practice.questions,...vocab,...(yoji?yojiCards(yoji,grade):[]),...(context?context.cards:[]),...(deep?deep.cards:[]),...(tagged?tagged.cards:[]),...(national?national.cards:[]),...(relation?relation.cards:[]),...(passage?passage.cards:[]),...(correction?correction.cards:[]),...(glyph?glyph.cards:[]),...(kun?kun.cards:[]),...(classic?classic.cards:[]),...(extra?extra.cards:[]),...(reserve?reserve.cards:[]),...(literacy?literacy.cards:[]),...(completion?completion.cards:[])]){
  if(typeof q.id!=='string'||!q.id.startsWith('extended-'+(q.reviewStatus==='dictionary-matched'||['jmdict','kanjipedia'].includes(q.sourceEvidence)?grade:id)+'-')||ids.has(q.id)||!owns(FIELD_LABELS,q.field)||typeof q.prompt!=='string'||!q.prompt.trim()||typeof q.answer!=='string'||!q.answer.trim()||q.gradeScopeVerified!==false)throw Error('カードの構造・IDが不正: '+q.id);
  ids.add(q.id);
  if(q.reviewStatus==='dictionary-matched'&&q.sourceEvidence==='kanjidic2'||q.reviewStatus==='source-matched'&&['joyo-appendix','jmdict','kanjipedia'].includes(q.sourceEvidence))reference.push(q);
  else if(q.reviewStatus==='unreviewed')drafts.push(q);
  else throw Error('根拠区分が不正: '+q.id);
 }
 const specialGroups=tagged?.groups||new Map();const places=geo?geoIndex(geo,special,reference,grade):null;
 if(places)specialGroups.set('geo-name',places.ids);
 return {reference,drafts,byId:new Map(reference.map(q=>[q.id,q])),parentRows:expected.parentRows,matched:coverage.matched,unresolved:expected.unresolvedGlyphs,vocabulary:vocabulary?.metrics||null,yoji:yoji?.metrics||null,yojiContext:context?{words:context.words,cards:context.cards.length}:null,yojiDeep:deep?{pairs:deep.pairs,stories:deep.stories,structures:deep.structures,cards:deep.cards.length}:null,special:tagged?.metrics||null,specialGroups,specialNotes:tagged?.notes||new Map(),kokuji:national?{characters:national.characters,cards:national.cards.length}:null,relations:relation?.metrics||null,passages:passage?.metrics||null,corrections:correction?.metrics||null,glyphStudy:glyph?.metrics||null,samekun:kun?.metrics||null,geo:places?.metrics||null,classics:classic?.metrics||null,formatExtra:extra?.metrics||null,formatReserve:reserve?.metrics||null,formatLiteracy:literacy?.metrics||null,formatCompletion:completion?.metrics||null};
}
export function newState(grade){storageKey(grade);return {version:1,revision:VERSION,grade,ratings:{}};}
export function parseState(raw,grade,byId){
 if(raw===null||raw===undefined)return newState(grade);
 const data=JSON.parse(raw);
 if(!obj(data)||data.version!==1||data.revision!==VERSION||data.grade!==grade||!obj(data.ratings))throw Error('記録の版・級が不一致');
 for(const [id,r] of Object.entries(data.ratings)){
  if(!byId.has(id)||!obj(r)||!['good','again'].includes(r.rating)||!Number.isSafeInteger(r.seen)||r.seen<1||!Number.isInteger(r.streak)||r.streak<0||r.streak>5||!Number.isSafeInteger(r.lastAt)||r.lastAt<0||!Number.isSafeInteger(r.dueAt)||r.dueAt<r.lastAt)throw Error('記録の形式不正');
 }
 return data;
}
export function studyMetrics(pool,state,now){
 let seen=0,due=0,again=0;
 for(const q of pool){const r=state.ratings[q.id];if(r){seen++;if(r.dueAt<=now)due++;if(r.rating==='again')again++;}}
 return {total:pool.length,seen,newCount:pool.length-seen,due,again};
}
export function matchesStudyField(q,field,groups=null){return field==='all'||(groups?.has(field)?groups.get(field).has(q.id):q.field===field);}
export function selectStudyCards(pool,state,{field='all',mode='recommended',limit=10,now=Date.now(),exclude=[],groups=null}={}){
 if(!['recommended','review','new','free'].includes(mode)||![5,10,20,30].includes(limit)||field!=='all'&&!owns(FIELD_LABELS,field))throw Error('学習条件が不正');
 const excluded=new Set(exclude),items=pool.filter(q=>matchesStudyField(q,field,groups)&&!excluded.has(q.id)),due=[],fresh=[],later=[];
 for(const q of items){const r=state.ratings[q.id];if(!r)fresh.push(q);else if(r.dueAt<=now)due.push(q);else later.push(q);}
 due.sort((a,b)=>state.ratings[a.id].dueAt-state.ratings[b.id].dueAt||a.id.localeCompare(b.id));
 later.sort((a,b)=>state.ratings[a.id].dueAt-state.ratings[b.id].dueAt||a.id.localeCompare(b.id));
 const list=mode==='review'?due:mode==='new'?fresh:mode==='free'?[...due,...fresh,...later]:[...due,...fresh];
 return list.slice(0,limit);
}
export function rateStudyCard(state,byId,id,rating,now){
 if(!byId.has(id)||!['again','good'].includes(rating)||!Number.isSafeInteger(now)||now<0)throw Error('対象外の自己評価');
 const prev=state.ratings[id],last=Math.max(now,prev?.lastAt||0);
 const streak=rating==='again'?0:Math.min(5,(prev?.streak||0)+1);
 const days=[0,1,3,7,14,30][streak];
 const record={rating,seen:Math.min(Number.MAX_SAFE_INTEGER,(prev?.seen||0)+1),streak,lastAt:last,dueAt:last+days*DAY};
 return {...state,ratings:{...state.ratings,[id]:record}};
}
