// Verify the complete candidate and the pinned live package without changing either.
import assert from 'node:assert/strict';
import {readFile,readdir,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,relative} from 'node:path';
const old=resolve('tools/out/phase45-live'),next=resolve('tools/out/phase45-candidate'),hash=b=>createHash('sha256').update(b).digest('hex');
const expected=['family-guide.html','css/family-guide.css','js/views/settings.js','js/views/stats.js','sw.js'].sort();
async function walk(root,dir=root){
 const out=[];for(const e of await readdir(dir,{withFileTypes:true})){if(e.name==='.git')continue;const p=resolve(dir,e.name);if(e.isDirectory())out.push(...await walk(root,p));else{assert.ok(e.isFile()&&!e.isSymbolicLink());out.push(relative(root,p).replaceAll('\\','/'));}}return out;
}
async function inspect(root){
 const raw=await readFile(resolve(root,'release-manifest.json')),m=JSON.parse(raw),rows=new Map();
 for(const f of m.files){assert.ok(!rows.has(f.path)&&!f.path.includes('..')&&!f.path.startsWith('/'));const p=resolve(root,f.path),st=await lstat(p);assert.ok(st.isFile()&&!st.isSymbolicLink());const b=await readFile(p);assert.equal(b.length,f.bytes,f.path);assert.equal(hash(b),f.sha256,f.path);rows.set(f.path,f);}
 assert.equal(m.totalBytes,m.files.reduce((s,r)=>s+r.bytes,0));assert.deepEqual((await walk(root)).sort(),[...rows.keys(),'release-manifest.json'].sort());return {raw,m,rows};
}
const a=await inspect(old),b=await inspect(next);
assert.equal(b.m.previousProductionCommit,'918e725639d66dc2114f173e8a0c4d5edce7677e');assert.equal(b.m.sourceCommit,'b46964ce369f139731a163b180ca7e338247d515');assert.equal(b.m.previousReleaseManifestSha256,hash(a.raw));
assert.equal(a.m.cache,'40');assert.equal(b.m.cache,'41');assert.equal(b.m.releaseAllowed,false);
assert.deepEqual(b.m.hero,a.m.hero);assert.deepEqual(b.m.referenceCounts,a.m.referenceCounts);
assert.deepEqual([...a.rows.keys()].filter(x=>!b.rows.has(x)),[]);
const changes=[...b.rows].filter(([p,r])=>a.rows.get(p)?.sha256!==r.sha256).map(([p])=>p).sort();
assert.deepEqual(changes,expected);assert.deepEqual(b.m.changes.map(r=>r.path).sort(),expected);
for(const x of b.m.changes){assert.equal(x.before,a.rows.get(x.path)?.sha256??null);assert.equal(x.after,b.rows.get(x.path).sha256);}
for(const p of expected.filter(x=>x!=='sw.js'&&x!=='js/views/home.js'))assert.equal(hash(await readFile(resolve(p))),b.rows.get(p).sha256,p+' source equivalence');
const oldSW=await readFile(resolve(old,'sw.js'),'utf8'),newSW=await readFile(resolve(next,'sw.js'),'utf8');
assert.equal(newSW,oldSW.replace('v40`','v41`'));
assert.equal(b.rows.size,397);assert.equal(b.m.upperServiceWorker,false);assert.deepEqual(b.m.upperEvidenceAudit,a.m.upperEvidenceAudit);
assert.deepEqual(b.m.familyGuide,{products:2,saleLinks:0,sampleLinks:0,onlineOnly:true,privateMaterialsIncluded:false});
const html=await readFile(resolve(next,'family-guide.html'),'utf8');
assert.doesNotMatch(html,/<script|<form|<iframe|data-sale|data-sample|500円|980円|note\.com\/|content\.json|\.pdf/);
assert.ok([...b.rows.keys()].every(p=>!p.startsWith('products/')&&!p.startsWith('tools/')&&!p.endsWith('.pdf')));
console.log('PHASE45 verified',b.rows.size,'assets; 5 guide-only changes; sale/sample links 0; hero, data, store, upper unchanged');
