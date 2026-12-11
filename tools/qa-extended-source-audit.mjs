// 全配信候補カードの照合台帳。生成物は配信サイト外・上書き禁止。
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {hydrateReferencePool,CANDIDATE_COUNTS} from './extended-preview/upper-candidate-pool.js';
import {buildUpperPriorityReview} from './lib/upper-priority-review.mjs';
import {auditReferenceSources} from './lib/upper-source-audit.mjs';
const dir=new URL('./extended-preview/data/',import.meta.url),out=new URL('./out/',import.meta.url),json=async u=>JSON.parse(await readFile(u,'utf8'));
const rawAppendix=await json(new URL('../data/source/常用漢字表付表.json',import.meta.url)),names=['dictionary-pre1','dictionary-one','vocab-pre1','vocab-one','yoji-pre1','yoji-one','special-pre1','special-one','kokuji-reference'],data=Object.fromEntries(await Promise.all(names.map(async n=>[n,await json(new URL(n+'.json',dir))])));
const manifestBytes=await readFile(new URL('integrated-candidate/integrated-manifest.json',out)),manifest=JSON.parse(manifestBytes),sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(manifest.releaseAllowed,false);
const all=[],pools={},summary={version:1,releaseAllowed:false,status:'snapshot-audit-not-human-review',integratedManifestSha256:sha(manifestBytes),grades:{}};
for(const grade of ['pre1','one']){
 const path='upper/data/reference-'+grade+'.json',bytes=await readFile(new URL('integrated-candidate/'+path,out)),entry=manifest.files.find(f=>f.path===path);
 assert.equal(sha(bytes),entry.sha256);assert.equal(bytes.length,entry.bytes);
 const pool=hydrateReferencePool(JSON.parse(bytes),grade),report=auditReferenceSources(pool,grade,data,rawAppendix);
 pools[grade]=pool;const {rows,...stats}=report;assert.equal(stats.cards,CANDIDATE_COUNTS[grade]);summary.grades[grade]=stats;all.push(...rows);
}
const fields=['grade','id','field','word','answer','expected','source','sourceFile','sourceKey','check','errors','flags','humanReview','officialScope','acceptedForms'];
const cell=v=>{let s=Array.isArray(v)?v.join('|'):String(v??'');if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
await writeFile(new URL('upper-source-audit.csv',out),'\uFEFF'+[fields.map(cell).join(','),...all.map(r=>fields.map(f=>cell(r[f])).join(','))].join('\r\n')+'\r\n',{flag:'wx'});
await writeFile(new URL('upper-source-audit.json',out),JSON.stringify(summary,null,2)+'\n',{flag:'wx'});
const priority=buildUpperPriorityReview(all,pools),{queue,...prioritySummary}=priority;
const priorityFields=['priority','grade','id','field','word','answer','source','sourceFile','sourceKey','primary','flags','checks','humanReview','officialScope','acceptedForms','reviewer','reviewNotes'];
await writeFile(new URL('upper-priority-review.csv',out),'\uFEFF'+[priorityFields.map(cell).join(','),...queue.map(r=>priorityFields.map(f=>cell(r[f])).join(','))].join('\r\n')+'\r\n',{flag:'wx'});
await writeFile(new URL('upper-priority-review.json',out),JSON.stringify({...priority,integratedManifestSha256:summary.integratedManifestSha256},null,2)+'\n',{flag:'wx'});
console.log('UPPER PRIORITY REVIEW '+JSON.stringify(prioritySummary));
console.log('UPPER SOURCE SNAPSHOT AUDIT '+JSON.stringify(summary));
assert.equal(all.length,30159);assert.equal(all.filter(r=>r.check==='mismatch').length,0,'出典スナップショットと不一致（校閲台帳を確認）');
