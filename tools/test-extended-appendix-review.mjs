// 付表訂正の学習カード・履歴・級別保存の互換性を検査する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {serializeReferencePool,hydrateReferencePool} from './extended-preview/upper-candidate-pool.js';
import {APPENDIX_CORRECTIONS,correctedAppendixCards,correctedAppendixHistoryCount} from './extended-preview/upper-appendix-corrections.js';
import {newState,rateStudyCard,parseState} from './extended-preview/learn-state.js';
const dir=new URL('./extended-preview/data/',import.meta.url),data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))]))),{pools}=assembleReview(data);
for(const grade of ['pre1','one']){
 const p=hydrateReferencePool(serializeReferencePool(pools[grade],grade),grade),cards=correctedAppendixCards(p,grade);
 assert.equal(cards.length,4);assert.deepEqual(cards.map(q=>q.answer),APPENDIX_CORRECTIONS.map(c=>c.reading));
 assert.ok(cards.every(q=>p.byId.get(q.id)===q));
 assert.equal(correctedAppendixHistoryCount(cards,{ids:[cards[0].id,cards[1].id,cards[1].id,'other']}),2);
 assert.equal(correctedAppendixHistoryCount(cards,{ids:[]}),0);
 const state=rateStudyCard(newState(grade),p.byId,cards[0].id,'good',1700000000000),raw=JSON.stringify(state);
 correctedAppendixCards(p,grade);assert.deepEqual(parseState(raw,grade,p.byId),state);assert.equal(JSON.stringify(state),raw);
 const missing=new Map(p.byId);missing.delete(cards[0].id);assert.throws(()=>correctedAppendixCards({...p,byId:missing},grade));
 const invalid=new Map(p.byId);invalid.set(cards[0].id,{...cards[0],answer:'かじ'});assert.throws(()=>correctedAppendixCards({...p,byId:invalid},grade));
 assert.throws(()=>correctedAppendixCards(p,grade==='one'?'pre1':'one'));
}
console.log('APPENDIX REVIEW PASS: corrected cards, grade isolation, historical ID match without regrading, no mutation');
