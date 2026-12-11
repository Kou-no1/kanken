// 実教材に対する品質監査と、保存ID・校閲分離・候補不足の検証。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {auditUpperGrade,AUDIT_SEEDS} from './extended-preview/upper-audit-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url);
const data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))])));
const {pools}=assembleReview(data);
const reports={};
for(const grade of ['pre1','one']){
 const p=pools[grade],before=JSON.stringify([p.reference,p.drafts,[...p.byId.keys()]]),a=auditUpperGrade(p,grade);
 assert.equal(a.reference,p.reference.length);assert.equal(a.drafts,p.drafts.length);
 assert.equal(a.fields.reduce((n,f)=>n+f.reference,0),a.reference);assert.equal(a.fields.reduce((n,f)=>n+f.drafts,0),a.drafts);
 assert.equal(a.units.reduce((n,u)=>n+u.required,0),130);assert.equal(a.units.reduce((n,u)=>n+u.required*u.points,0),200);
 assert.equal(a.mock.reduce((n,u)=>n+u.required,0),100);assert.equal(a.runs.length,AUDIT_SEEDS.length);
 assert.ok(a.runs.every(r=>r.formatCount+r.formatMissing===130&&r.formatDrafts<=r.formatCount));
 assert.ok(a.units.every(u=>u.minSelected+u.maxMissing===u.required&&u.minReferenceSelected<=u.minSelected&&u.priority.match(/^P[1-4]$/)));
 assert.ok(a.units.filter(u=>u.referenceWords===0).every(u=>u.maxDraftSelected>=u.minSelected));
 assert.equal(a.gaps.lowReserveUnits,a.units.filter(u=>u.capacity<u.required*2).length);
 assert.equal(a.officialScopeVerified,false);assert.equal(a.releaseAllowed,false);assert.ok(a.gates.every(g=>g.status!=='合格'));
 assert.equal(a.storage.roundTrip,'synthetic-only');assert.equal(a.storage.studyKey,'kanken_extended_'+grade+'_selfcheck_v1');
 assert.equal(JSON.stringify([p.reference,p.drafts,[...p.byId.keys()]]),before);
 assert.throws(()=>auditUpperGrade({...p,byId:new Map()},grade));assert.throws(()=>auditUpperGrade(p,grade,{seeds:[]}));
 const minimal={...p,reference:p.reference.slice(0,1),drafts:[],byId:new Map([[p.reference[0].id,p.reference[0]]]),specialGroups:new Map()};
 const shortage=auditUpperGrade(minimal,grade,{seeds:['shortage']});
 assert.ok(shortage.gaps.missingUnits>0&&shortage.gaps.mockFailures===1&&shortage.runs[0].formatMissing>0);
 reports[grade]={reference:a.reference,drafts:a.drafts,parentRows:a.parentRows,matched:a.matched,unresolved:a.unresolved,paper:a.paper,gaps:a.gaps,runs:a.runs,priority:a.units.filter(u=>u.priority!=='P4'||u.lowReserve).map(u=>({id:u.id,priority:u.priority,required:u.required,referenceWords:u.referenceWords,draftWords:u.draftWords,uniqueWords:u.uniqueWords,completePairs:u.completePairs,capacity:u.capacity,lowReserve:u.lowReserve,maxMissing:u.maxMissing}))};
}
console.log('UPPER AUDIT PASS '+JSON.stringify(reports));
