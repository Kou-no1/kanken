// Verify the complete candidate and the pinned live package without changing either.
import assert from 'node:assert/strict';
import {readFile,readdir,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,relative} from 'node:path';
const old=resolve('tools/out/level-live'),next=resolve('tools/out/level-candidate'),hash=b=>createHash('sha256').update(b).digest('hex');
const expected=['css/level-check.css','index.html','js/level-check-ui.js','js/level-check.js','js/views/grades.js','js/views/home.js','level-check.html','sw.js'].sort();
async function walk(root,dir=root){
 const out=[];for(const e of await readdir(dir,{withFileTypes:true})){if(e.name==='.git')continue;const p=resolve(dir,e.name);if(e.isDirectory())out.push(...await walk(root,p));else{assert.ok(e.isFile()&&!e.isSymbolicLink());out.push(relative(root,p).replaceAll('\\','/'));}}return out;
}
async function inspect(root){
 const raw=await readFile(resolve(root,'release-manifest.json')),m=JSON.parse(raw),rows=new Map();
 for(const f of m.files){assert.ok(!rows.has(f.path)&&!f.path.includes('..')&&!f.path.startsWith('/'));const p=resolve(root,f.path),st=await lstat(p);assert.ok(st.isFile()&&!st.isSymbolicLink());const b=await readFile(p);assert.equal(b.length,f.bytes,f.path);assert.equal(hash(b),f.sha256,f.path);rows.set(f.path,f);}
 assert.equal(m.totalBytes,m.files.reduce((s,r)=>s+r.bytes,0));assert.deepEqual((await walk(root)).sort(),[...rows.keys(),'release-manifest.json'].sort());return {raw,m,rows};
}
const a=await inspect(old),b=await inspect(next);
assert.equal(b.m.previousProductionCommit,'67ff38a427f99c9086ae173c2bb00dbdaf52fecf');assert.equal(b.m.sourceCommit,'50f1cf214deee51b32caa224a3776f54ecbc2f48');assert.equal(b.m.previousReleaseManifestSha256,hash(a.raw));
assert.equal(a.m.cache,'41');assert.equal(b.m.cache,'42');assert.equal(b.m.releaseAllowed,false);
assert.deepEqual(b.m.hero,a.m.hero);assert.deepEqual(b.m.referenceCounts,a.m.referenceCounts);
assert.deepEqual([...a.rows.keys()].filter(x=>!b.rows.has(x)),[]);
const changes=[...b.rows].filter(([p,r])=>a.rows.get(p)?.sha256!==r.sha256).map(([p])=>p).sort();
assert.deepEqual(changes,expected);assert.deepEqual(b.m.changes.map(r=>r.path).sort(),expected);
for(const x of b.m.changes){assert.equal(x.before,a.rows.get(x.path)?.sha256??null);assert.equal(x.after,b.rows.get(x.path).sha256);}
for(const p of expected.filter(x=>x!=='sw.js'&&x!=='js/views/home.js'&&x!=='index.html'))assert.equal(hash(await readFile(resolve(p))),b.rows.get(p).sha256,p+' source equivalence');
assert.equal(b.rows.size,a.rows.size+4);assert.equal(b.m.upperServiceWorker,false);assert.deepEqual(b.m.upperEvidenceAudit,a.m.upperEvidenceAudit);assert.deepEqual(b.m.familyGuide,a.m.familyGuide);assert.deepEqual(b.m.familyPackAudit,a.m.familyPackAudit);
const oldSW=await readFile(resolve(old,'sw.js'),'utf8'),newSW=await readFile(resolve(next,'sw.js'),'utf8');
assert.equal(newSW,oldSW.replace('v41`','v42`').replace("  './index.html',","  './index.html',\n  './level-check.html',\n  './css/level-check.css',\n  './js/level-check.js',\n  './js/level-check-ui.js',").replace("relative === 'index.html';","relative === 'index.html' || relative === 'level-check.html';").replace("cache.match('./index.html') : Response.error()","cache.match(new URL(event.request.url).pathname.endsWith('/level-check.html')?'./level-check.html':'./index.html') : Response.error()"));
assert.equal(b.m.levelCheck.questionBankSize,40);assert.equal(b.m.levelCheck.maxQuestions,16);assert.equal(b.m.levelCheck.storageWrites,false);assert.equal(b.m.levelCheck.explicitGradeChoice,true);
assert.ok([...b.rows.keys()].every(p=>!p.startsWith('products/')&&!p.startsWith('tools/')&&!p.endsWith('.pdf')));
console.log('LEVEL CHECK OVERLAY PASS',b.rows.size,'assets; 8 allowed changes; existing grade data, hero, store, upper and family guide unchanged');

const oldIndex=await readFile(resolve(old,'index.html'),'utf8');
assert.equal(await readFile(resolve(next,'index.html'),'utf8'),oldIndex.replace('    <link rel="stylesheet" href="./css/plan.css">','    <link rel="stylesheet" href="./css/plan.css">\n    <link rel="stylesheet" href="./css/level-check.css">'),'production index retains hero');
