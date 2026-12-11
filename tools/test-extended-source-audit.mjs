// 上位級の固定出典監査と付表補正・合成改変の回帰検証。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {hydrateReferencePool,serializeReferencePool} from './extended-preview/upper-candidate-pool.js';
import {APPENDIX_CORRECTIONS,correctedUpperAppendix} from './lib/extended-appendix.mjs';
import {auditReferenceSources} from './lib/upper-source-audit.mjs';
const dir=new URL('./extended-preview/data/',import.meta.url),read=async u=>JSON.parse(await readFile(u,'utf8')),raw=await read(new URL('../data/source/常用漢字表付表.json',import.meta.url)),original=JSON.stringify(raw);
const corrected=correctedUpperAppendix(raw);assert.equal(JSON.stringify(raw),original);assert.equal(corrected.length,116);
for(const c of APPENDIX_CORRECTIONS){assert.deepEqual(corrected[c.row-1]['語'],[c.word]);assert.deepEqual(corrected[c.row-1]['読み'],[c.reading]);}
assert.throws(()=>correctedUpperAppendix(corrected));
const data=Object.fromEntries(await Promise.all(names.map(async n=>[n,await read(new URL(n+'.json',dir))]))),{pools}=assembleReview(data);
for(const grade of ['pre1','one']){
 const p=hydrateReferencePool(serializeReferencePool(pools[grade],grade),grade);
 for(const c of APPENDIX_CORRECTIONS){const q=p.byId.get('extended-'+(grade==='pre1'?'1.5':'1')+'-appendix-'+c.row+'-1');assert.equal(q.word,c.word);assert.equal(q.answer,c.reading);assert.ok(q.prompt.includes(c.word));assert.ok(q.explanation.includes(c.reading));}
 const snapshot=auditReferenceSources(p,grade,data,raw);
 assert.equal(snapshot.mismatches,0);assert.equal(Object.values(snapshot.sourceCounts).reduce((a,b)=>a+b,0),p.reference.length);
 assert.ok(snapshot.rows.every(r=>r.humanReview==='pending'&&r.officialScope==='unverified'&&r.acceptedForms==='unverified'));
 for(const source of ['kanjidic2','jmdict','joyo-appendix','kanjipedia']){
  const q=p.reference.find(q=>q.sourceEvidence===source),bad={...q,answer:'不一致テスト'},mini={...p,reference:[bad],byId:new Map([[bad.id,bad]])};
  const report=auditReferenceSources(mini,grade,data,raw);assert.equal(report.mismatches,1,source);
 }
}
console.log('UPPER SOURCE AUDIT TEST PASS: four appendix corrections, both grades, source mismatch detection, all records pending human review');
