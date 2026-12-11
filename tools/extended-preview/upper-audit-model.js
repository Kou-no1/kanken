// 上位級の公開前監査。教材の数量・抽出の安定性・校閲状態を別々に示す。
import {FIELD_LABELS,storageKey,VERSION,newState,parseState,rateStudyCard} from './learn-model.js';
import {SECTIONS,LIMIT,sectionFor,selectMock,newBook,parseBook,startMock,mockKey} from './mock-model.js';
import {formatInventory,buildFormatPlan} from './format-model.js';
import {paperCandidates} from './study-paper-model.js';
import {makePocketCards} from './pocket-card-model.js';
export const AUDIT_SEEDS=['audit-0','audit-1','audit-2','audit-3','audit-4'];
const order=(a,b)=>a<b?-1:a>b?1:0;
const distinct=qs=>new Set(qs.map(q=>q.word)).size;
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
export function auditUpperGrade(pool,grade,{seeds=AUDIT_SEEDS}={}){
 assert(['pre1','one'].includes(grade)&&Array.isArray(pool?.reference)&&Array.isArray(pool?.drafts)&&pool.byId instanceof Map,'監査対象不正');
 assert(Array.isArray(seeds)&&seeds.length>=1&&seeds.length<=10&&new Set(seeds).size===seeds.length&&seeds.every(s=>typeof s==='string'&&s.trim()&&s.length<=40),'監査条件不正');
 const reference=pool.reference,drafts=pool.drafts,ids=new Set(),byField=new Map();
 for(const [list,isDraft] of [[reference,false],[drafts,true]])for(const q of list){
  assert(q&&typeof q.id==='string'&&q.id&&!ids.has(q.id)&&q.gradeScopeVerified===false&&Object.prototype.hasOwnProperty.call(FIELD_LABELS,q.field),'教材ID・範囲状態不正');
  assert(isDraft?q.reviewStatus==='unreviewed'&&!pool.byId.has(q.id):['source-matched','dictionary-matched'].includes(q.reviewStatus)&&pool.byId.get(q.id)===q,'出典と校閲状態の分離不正');
  ids.add(q.id);
  if(!byField.has(q.field))byField.set(q.field,{id:q.field,label:FIELD_LABELS[q.field],reference:0,drafts:0});
  byField.get(q.field)[isDraft?'drafts':'reference']++;
 }
 assert(pool.byId.size===reference.length,'保存ID台帳不一致');
 const fields=[...byField.values()].sort((a,b)=>order(a.id,b.id));
 const paper=paperCandidates(pool,grade),cards=makePocketCards(pool,grade,{mode:'basic',count:24,seed:'audit-cards'});
 const mock=SECTIONS.map(s=>{const candidates=reference.filter(q=>sectionFor(q,pool)===s.id);return {id:s.id,label:s.label,required:s.count,candidates:candidates.length,uniqueWords:distinct(candidates)};});
 const units=formatInventory(pool,grade).map(u=>({...u,minSelected:u.required,maxMissing:0,minReferenceSelected:u.required,maxDraftSelected:0}));
 const byUnit=new Map(units.map(u=>[u.id,u])),runs=[];
 let history=[];
 for(const seed of seeds){
  let mockCount=null,mockError='';
  try{
   const selected=selectMock(pool,seed,history);
   assert(selected.length===LIMIT&&new Set(selected).size===LIMIT&&distinct(selected.map(id=>pool.byId.get(id)))===LIMIT,'練習検定の重複・欠落');
   mockCount=selected.length;history.push({ids:selected});
  }catch(e){mockError=e instanceof Error?e.message:'抽出失敗';}
  const plan=buildFormatPlan(pool,grade,seed);
  assert(plan.officialEquivalent===false&&plan.expected===130&&plan.officialPoints===200,'大問の構成不正');
  assert(plan.questions.length+plan.missing===plan.expected&&new Set(plan.questions.map(q=>q.card.id)).size===plan.questions.length,'大問の件数・重複不正');
  for(const row of plan.rows){
   const u=byUnit.get(row.id),draftCount=row.cards.filter(q=>q.reviewStatus==='unreviewed').length;
   assert(u&&row.count===u.required&&row.cards.length===row.selected&&row.selected+row.missing===row.count&&row.formatVerified===false,'大問の抽出状態不正');
   u.minSelected=Math.min(u.minSelected,row.selected);u.maxMissing=Math.max(u.maxMissing,row.missing);
   u.minReferenceSelected=Math.min(u.minReferenceSelected,row.selected-draftCount);u.maxDraftSelected=Math.max(u.maxDraftSelected,draftCount);
  }
  runs.push({seed,mockCount,mockError,formatCount:plan.questions.length,formatMissing:plan.missing,formatDrafts:plan.questions.filter(q=>q.card.reviewStatus==='unreviewed').length});
 }
 // 課題の優先順位は実装内の不足・校閲依存・候補余裕度。公式網羅率ではない。
 for(const u of units){
  const capacity=u.completePairs===null?u.uniqueWords:u.completePairs*2;
  u.capacity=capacity;u.lowReserve=capacity<u.required*2;
  u.priority=u.maxMissing>0||capacity<u.required?'P1':u.referenceWords===0?'P2':u.lowReserve?'P3':'P4';
 }
 const ranked=[...units].sort((a,b)=>order(a.priority,b.priority)||b.maxMissing-a.maxMissing||a.section-b.section||order(a.id,b.id));
 // 現行の版と保存キーで往復できることを確認。実利用者の保存領域は参照・変更しない。
 const now=1700000000000,first=reference[0];
 assert(first,'出典付き教材なし');
 const state=rateStudyCard(newState(grade),pool.byId,first.id,'again',now);
 assert(JSON.stringify(parseState(JSON.stringify(state),grade,pool.byId))===JSON.stringify(state),'自己確認の保存互換性不正');
 const sampleMock=runs.find(r=>r.mockCount===LIMIT);
 if(sampleMock){
  const book=startMock(newBook(grade),pool,now,sampleMock.seed);
  assert(JSON.stringify(parseBook(JSON.stringify(book),grade,pool))===JSON.stringify(book),'検定の保存互換性不正');
 }
 return {grade,reference:reference.length,drafts:drafts.length,officialScopeVerified:false,releaseAllowed:false,parentRows:pool.parentRows,matched:pool.matched,unresolved:pool.unresolved,fields,units:ranked,mock,runs,paper:{cards:paper.length,uniqueWords:distinct(paper),pocketWords:cards.available},storage:{revision:VERSION,studyKey:storageKey(grade),mockKey:mockKey(grade),roundTrip:'synthetic-only'},gaps:{missingUnits:ranked.filter(u=>u.priority==='P1').length,draftOnlyUnits:ranked.filter(u=>u.referenceWords===0).length,lowReserveUnits:ranked.filter(u=>u.lowReserve).length,mockFailures:runs.filter(r=>r.mockError).length},gates:[
  {id:'scope',label:'公式の級別範囲・読みの網羅',status:'未確認'},
  {id:'content',label:'独自語義・例文・別解の人的校閲',status:'未完了'},
  {id:'glyph',label:'許容字体・字形の確認',status:'未確認'},
  {id:'marking',label:'公式採点との一致',status:'未確認'},
  {id:'device',label:'Safari・ChromeOS・PWA等の実機',status:'未確認'},
  {id:'print',label:'紙教材の目視・実寸試し刷り',status:'未確認'},
  {id:'rights',label:'公開・商用利用条件の最終確認',status:'未確認'},
  {id:'release',label:'上位級の公開承認',status:'未承認'}
 ]};
}
