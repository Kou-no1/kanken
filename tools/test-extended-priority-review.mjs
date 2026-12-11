// 優先校閲台帳とUnicode対応の回帰検証。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {serializeReferencePool,hydrateReferencePool} from './extended-preview/upper-candidate-pool.js';
import {auditReferenceSources} from './lib/upper-source-audit.mjs';
import {buildUpperPriorityReview} from './lib/upper-priority-review.mjs';
import {upperUnicodeEvidence} from './extended-preview/upper-unicode-note.js';
const dir=new URL('./extended-preview/data/',import.meta.url),read=async u=>JSON.parse(await readFile(u,'utf8')),raw=await read(new URL('../data/source/常用漢字表付表.json',import.meta.url));
const data=Object.fromEntries(await Promise.all(names.map(async n=>[n,await read(new URL(n+'.json',dir))]))),assembled=assembleReview(data),pools={},rows=[];
for(const grade of ['pre1','one']){
 pools[grade]=hydrateReferencePool(serializeReferencePool(assembled.pools[grade],grade),grade);
 rows.push(...auditReferenceSources(pools[grade],grade,data,raw).rows);
}
const report=buildUpperPriorityReview(rows,pools);
assert.equal(report.total,30159);assert.equal(report.noFlag+report.flagged,30159);
assert.equal(report.counts.P0,0);assert.equal(report.unicodeEvidenceCount,4);
assert.equal(new Set(report.queue.map(r=>r.grade+'|'+r.id)).size,report.queue.length);
assert.equal(Object.values(report.counts).reduce((a,b)=>a+b,0),report.flagged);
const unicode=report.queue.filter(r=>r.unicodeEvidence);assert.equal(unicode.length,4);
assert.ok(unicode.every(r=>r.grade==='one'&&r.word==='屮'&&r.priority==='P1'&&r.unicodeEvidence.normalized==='屮'&&r.acceptedForms==='unverified'));
assert.ok(report.queue.every(r=>r.humanReview==='pending'&&r.releaseAllowed===false));
assert.equal(upperUnicodeEvidence(pools.one.reference.find(q=>q.word==='屮'),'pre1'),null);
assert.throws(()=>buildUpperPriorityReview([rows[0],rows[0]],pools));assert.throws(()=>buildUpperPriorityReview([{...rows[0],flags:['unknown']}],pools));
const mismatch=buildUpperPriorityReview([{...rows[0],errors:['dictionary-answer']}],pools);assert.equal(mismatch.counts.P0,1);
console.log('UPPER PRIORITY REVIEW PASS '+JSON.stringify({total:report.total,flagged:report.flagged,counts:report.counts,unicodeEvidence:report.unicodeEvidenceCount}));
