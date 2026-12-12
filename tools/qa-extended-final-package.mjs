// 生成後の実ファイルを独立して照合。公開承認や自動配信を行わない。
import assert from 'node:assert/strict';
import {readFile,writeFile,readdir,lstat} from 'node:fs/promises';
import {resolve,sep,posix} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {hydrateReferencePool} from './extended-preview/upper-candidate-pool.js';
const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,'tools/out');
const hash=b=>createHash('sha256').update(b).digest('hex');
const safe=p=>typeof p==='string'&&p===posix.normalize(p)&&!p.startsWith('/')&&!p.includes('\\')&&p.split('/').every(s=>s&&(!s.startsWith('.')||p==='.nojekyll'));
async function tree(dir,name,extras=[]){
 const path=resolve(out,dir),raw=await readFile(resolve(path,name)),manifest=JSON.parse(raw),rows=new Map();
 assert.ok(Array.isArray(manifest.files)&&manifest.files.length);
 for(const f of manifest.files){
  assert.ok(safe(f.path)&&f.path!==name&&!rows.has(f.path)&&Number.isSafeInteger(f.bytes)&&f.bytes>=0&&/^[a-f0-9]{64}$/.test(f.sha256),'配信台帳不正 '+f.path);
  const p=resolve(path,f.path),s=await lstat(p);assert.ok(s.isFile()&&!s.isSymbolicLink(),f.path);
  const b=await readFile(p);assert.equal(b.length,f.bytes,f.path);assert.equal(hash(b),f.sha256,f.path);rows.set(f.path,f);
 }
 async function walk(d){
  const all=[];for(const e of await readdir(d,{withFileTypes:true})){
   const p=resolve(d,e.name);
   if(e.isDirectory())all.push(...await walk(p));else{assert.ok(e.isFile(),'通常ファイルのみ '+p);all.push(p.slice(path.length+1).split(sep).join('/'));}
  }return all;
 }
 assert.deepEqual((await walk(path)).sort(),[...rows.keys(),name,...extras].sort(),dir);
 assert.equal([...rows.values()].reduce((n,f)=>n+f.bytes,0),manifest.totalBytes,dir);
 return {manifest,rows,digest:hash(raw),path,read:p=>readFile(resolve(path,p),'utf8')};
}
const [old,normal,upper,integrated]=await Promise.all([tree('production-v29','release-manifest.json',['.nojekyll']),tree('release-site','release-manifest.json',['.nojekyll']),tree('upper-reference-candidate','candidate-manifest.json'),tree('integrated-candidate','integrated-manifest.json')]);
const expectedCommit='4b2b0c304d06f51306657317bab6cbb1aabc5fc6';
assert.equal(execFileSync('git',['-C',resolve(root,'tools/.cache/production-v29-checkout'),'rev-parse','HEAD'],{encoding:'utf8'}).trim(),expectedCommit);
const current=await tree('production-v31','release-manifest.json');
const currentCommit='340c348b79b339292496ea1ed9f98807f0a3e46e';
assert.equal(execFileSync('git',['-C',resolve(root,'tools/.cache/production-v31-checkout'),'rev-parse','HEAD'],{encoding:'utf8'}).trim(),currentCommit);
assert.equal(current.manifest.cache,'31');assert.equal(current.manifest.releaseAllowed,true);
assert.equal(current.manifest.sourceCommit,'78b2f71f7831ffdbdf8aaa9eace16c9b144452bf');
assert.equal(old.manifest.cache,'29');assert.equal(old.rows.size,323);assert.equal(old.manifest.totalBytes,21156550);
assert.equal(normal.manifest.cache,'30');assert.equal(normal.rows.size,323);
assert.equal(upper.manifest.metadata.releaseAllowed,false);assert.equal(upper.manifest.metadata.officialScopeVerified,false);assert.equal(upper.manifest.metadata.acceptedAnswerVerified,false);
const m=integrated.manifest;
assert.equal(m.releaseStatus,'integration-staging-only');assert.equal(m.releaseAllowed,false);assert.equal(m.normalCache,'32');assert.equal(m.upperServiceWorker,false);
assert.equal(m.normalSourceManifestSha256,normal.digest);assert.equal(m.upperSourceManifestSha256,upper.digest);
assert.equal(m.normalSourceFiles,normal.rows.size);assert.equal(m.upperSourceFiles,upper.rows.size);
const registry=JSON.parse(await normal.read('data/grades.json'));
assert.deepEqual(m.normalGrades,registry.grades.map(g=>g.grade));assert.deepEqual([...m.normalGrades].sort((a,b)=>b-a),[10,9,8,7,6,5,4,3,2.5,2]);assert.deepEqual(m.upperGrades,['pre1','one']);
assert.deepEqual(m.referenceCounts,{pre1:10510,one:19649});
const inputs=new Map(normal.rows);
for(const [p,row] of upper.rows){assert.ok(!inputs.has('upper/'+p));inputs.set('upper/'+p,row);}
const allowed=['index.html','js/views/grades.js','sw.js','upper/index.html','upper/learn.html','upper/mock.html','upper/sources.html'].sort();
function compare(rows,changes){
 assert.ok(Array.isArray(changes));assert.deepEqual(changes.map(r=>r.path).sort(),allowed);
 const actual=[];
 for(const [p,before] of inputs){
  const after=rows.get(p);assert.ok(after,'入力ファイル欠落 '+p);
  if(before.sha256!==after.sha256){
   actual.push(p);const entry=changes.find(c=>c.path===p);assert.ok(entry,'未申告の変更 '+p);
   assert.equal(entry.before,before.sha256,p);assert.equal(entry.after,after.sha256,p);
  }else assert.equal(before.bytes,after.bytes,p);
 }
 assert.deepEqual(actual.sort(),allowed);
 assert.deepEqual([...rows.keys()].filter(p=>!inputs.has(p)).sort(),['.nojekyll','robots.txt']);
}
compare(integrated.rows,m.changes);
// 検査が未申告改変・台帳欠落・余分なファイルを拒否することも確認する。
const missing=new Map(integrated.rows);missing.delete('upper/data/reference-pre1.json');assert.throws(()=>compare(missing,m.changes));
const changed=new Map(integrated.rows);const stable=changed.get('data/grades.json');changed.set('data/grades.json',{...stable,sha256:'0'.repeat(64)});assert.throws(()=>compare(changed,m.changes));
const extra=new Map(integrated.rows);extra.set('upper/review.html',{bytes:1,sha256:'0'.repeat(64)});assert.throws(()=>compare(extra,m.changes));
assert.throws(()=>compare(integrated.rows,m.changes.slice(1)));
assert.equal(await integrated.read('.nojekyll'),'');
assert.equal(await integrated.read('robots.txt'),'User-agent: *\nDisallow: /\n');
for(const p of ['index.html','upper/index.html','upper/learn.html','upper/mock.html','upper/sources.html']){
 const html=await integrated.read(p);assert.ok(html.includes('noindex,nofollow'),p);
 if(p.startsWith('upper/'))assert.ok(html.includes('data-normal-grades'),p);
}
const sources=await integrated.read('upper/sources.html');
for(const token of ['EDRDG','CC BY-SA 4.0','未確認','公開候補・未承認'])assert.ok(sources.includes(token),token);
const upperData={};
for(const grade of ['pre1','one']){
 const payload=JSON.parse(await integrated.read('upper/data/reference-'+grade+'.json')),pool=hydrateReferencePool(payload,grade);
 assert.equal(pool.reference.length,m.referenceCounts[grade]);assert.equal(pool.drafts.length,0);
 upperData[grade]={cards:pool.reference.length,sha256:integrated.rows.get('upper/data/reference-'+grade+'.json').sha256};
}
const diff={added:0,changed:0,unchanged:0,removed:0};
for(const [p,f] of normal.rows){const prev=old.rows.get(p);if(!prev)diff.added++;else if(prev.sha256===f.sha256)diff.unchanged++;else diff.changed++;}
for(const p of old.rows.keys())if(!normal.rows.has(p))diff.removed++;
const report={
 version:1,releaseAllowed:false,status:'package-integrity-verified-not-approved',sourceCommit:execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),
 productionRollback:{commit:currentCommit,cache:'31',manifestSha256:current.digest,files:current.rows.size,bytes:current.manifest.totalBytes},
 historicalProductionV29:{commit:expectedCommit,cache:'29',manifestSha256:old.digest,files:old.rows.size,bytes:old.manifest.totalBytes},
 staging:{cache:'32',manifestSha256:integrated.digest,files:integrated.rows.size,bytes:m.totalBytes,normalInputSha256:normal.digest,upperInputSha256:upper.digest,normalVsHistoricalV29:diff,changedIntegrationFiles:allowed,upper:upperData},
 gates:{packageIntegrity:'passed',rollbackPackageIntegrity:'passed',browserAndMigration:'separate-ci-steps',physicalDevice:'pending',printVisualAndPhysical:'pending',humanMaterialReview:'pending',officialGradeScopeAndAcceptedForms:'pending',licenseAndPublicationScope:'pending',ownerApproval:'pending',productionHostVerification:'pending'}
};
await writeFile(resolve(out,'integrated-readiness.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log('INTEGRATED PACKAGE INTEGRITY PASS '+JSON.stringify(report));
