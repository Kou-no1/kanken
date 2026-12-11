// 公開候補の出典区分・保存キーと改変時の拒否、元データとの一致を確認する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {serializeReferencePool,hydrateReferencePool,CANDIDATE_COUNTS} from './extended-preview/upper-candidate-pool.js';
import {VERSION,storageKey,parseState,newState,rateStudyCard} from './extended-preview/learn-model.js';
import {selectMock} from './extended-preview/mock-model.js';
import {upperScopeReport,OFFICIAL_OVERVIEW} from './extended-preview/upper-scope-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))])));
const {pools}=assembleReview(data);
for(const grade of ['pre1','one']){
 const p=pools[grade],raw=serializeReferencePool(p,grade),hydrated=hydrateReferencePool(JSON.parse(JSON.stringify(raw)),grade),ids=new Set(hydrated.reference.map(q=>q.id));
 assert.equal(ids.size,CANDIDATE_COUNTS[grade]);assert.ok(p.drafts.every(q=>!ids.has(q.id)));assert.equal(raw.metadata.revision,VERSION);assert.equal(storageKey(grade),'kanken_extended_'+grade+'_selfcheck_v1');
 assert.deepEqual(hydrated.reference,p.reference);assert.deepEqual(selectMock(hydrated,'candidate'),selectMock(p,'candidate'));
 assert.deepEqual(parseState(JSON.stringify(rateStudyCard(newState(grade),p.byId,p.reference[0].id,'good',1700000000000)),grade,hydrated.byId).grade,grade);
 assert.throws(()=>hydrateReferencePool({...raw,drafts:[]},grade));
 assert.throws(()=>hydrateReferencePool(raw,grade==='pre1'?'one':'pre1'));
 assert.throws(()=>hydrateReferencePool({...raw,metadata:{...raw.metadata,officialScopeVerified:true}},grade));
 // Safari 15.0等、Object.hasOwnが存在しない環境でも読めること。
 const scope=upperScopeReport(hydrated,grade),rows=new Map(scope.rows.map(r=>[r.id,r]));
 assert.equal(scope.targetApprox,grade==='one'?6000:3000);assert.equal(scope.source,OFFICIAL_OVERVIEW);assert.equal(scope.totalCards,CANDIDATE_COUNTS[grade]);assert.equal(scope.officialScopeVerified,false);assert.equal(scope.releaseAllowed,false);
 for(const id of ['reading','writing','idioms','special','kokuji']){const r=rows.get(id);assert.ok(r.count>0&&r.status==='reference-practice');assert.ok(r.fields.every(f=>f.count>0&&f.count<=r.count));}
 for(const id of ['relations','homophones','correction','proverbs','classics','variants']){const r=rows.get(id);assert.equal(r.count,0);assert.equal(r.status,'not-included');assert.deepEqual(r.fields,[]);}
 assert.equal(rows.has('geo'),grade==='one');if(grade==='one')assert.ok(rows.get('geo').count>0);
 assert.throws(()=>upperScopeReport({...hydrated,drafts:[{}]},grade));
 const hasOwn=Object.hasOwn;try{Object.hasOwn=undefined;assert.equal(hydrateReferencePool(raw,grade).reference.length,CANDIDATE_COUNTS[grade]);}finally{Object.hasOwn=hasOwn;}
 const bad={...raw,reference:[{...raw.reference[0],reviewStatus:'unreviewed'},...raw.reference.slice(1)]};assert.throws(()=>hydrateReferencePool(bad,grade));
}
console.log('UPPER REFERENCE SNAPSHOT PASS: both grades, all IDs, original references, mock selection, draft rejection');
