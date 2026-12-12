// Verify the complete candidate and the pinned live package without changing either.
import assert from 'node:assert/strict';
import {readFile,readdir,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,relative} from 'node:path';
const old=resolve('tools/out/phase34-live'),next=resolve('tools/out/phase34-candidate'),hash=b=>createHash('sha256').update(b).digest('hex');
const expected=['css/catalog.css','js/reading-lab.js','js/views/reading-lab.js','js/views/catalog.js','js/views/weakness-analysis.js','js/main.js','js/views/home.js','sw.js'].sort();
async function walk(root,dir=root){
 const out=[];for(const e of await readdir(dir,{withFileTypes:true})){if(e.name==='.git')continue;const p=resolve(dir,e.name);if(e.isDirectory())out.push(...await walk(root,p));else{assert.ok(e.isFile()&&!e.isSymbolicLink());out.push(relative(root,p).replaceAll('\\','/'));}}return out;
}
async function inspect(root){
 const raw=await readFile(resolve(root,'release-manifest.json')),m=JSON.parse(raw),rows=new Map();
 for(const f of m.files){assert.ok(!rows.has(f.path)&&!f.path.includes('..')&&!f.path.startsWith('/'));const p=resolve(root,f.path),st=await lstat(p);assert.ok(st.isFile()&&!st.isSymbolicLink());const b=await readFile(p);assert.equal(b.length,f.bytes,f.path);assert.equal(hash(b),f.sha256,f.path);rows.set(f.path,f);}
 assert.equal(m.totalBytes,m.files.reduce((s,r)=>s+r.bytes,0));assert.deepEqual((await walk(root)).sort(),[...rows.keys(),'release-manifest.json'].sort());return {raw,m,rows};
}
const a=await inspect(old),b=await inspect(next);
assert.equal(b.m.previousProductionCommit,'24c83e4c536936f0fe1135938b7a528e8bd40efa');assert.equal(b.m.sourceCommit,'1807ec236fabdbc9a2cc62c1d13ea0c04890739d');assert.equal(b.m.previousReleaseManifestSha256,hash(a.raw));
assert.equal(a.m.cache,'36');assert.equal(b.m.cache,'37');assert.equal(b.m.releaseAllowed,false);
assert.deepEqual(b.m.hero,a.m.hero);assert.deepEqual(b.m.referenceCounts,a.m.referenceCounts);
assert.deepEqual([...a.rows.keys()].filter(x=>!b.rows.has(x)),[]);
const changes=[...b.rows].filter(([p,r])=>a.rows.get(p)?.sha256!==r.sha256).map(([p])=>p).sort();
assert.deepEqual(changes,expected);assert.deepEqual(b.m.changes.map(r=>r.path).sort(),expected);
for(const x of b.m.changes){assert.equal(x.before,a.rows.get(x.path)?.sha256??null);assert.equal(x.after,b.rows.get(x.path).sha256);}
for(const p of expected.filter(x=>x!=='sw.js'&&x!=='js/views/home.js'))assert.equal(hash(await readFile(resolve(p))),b.rows.get(p).sha256,p+' source equivalence');
const oldSW=await readFile(resolve(old,'sw.js'),'utf8'),newSW=await readFile(resolve(next,'sw.js'),'utf8');
const merged=oldSW.replace('v36`','v37`').replace("  './js/weakness-analysis.js',","  './js/weakness-analysis.js',\n  './js/reading-lab.js',\n  './js/views/reading-lab.js',");
assert.equal(newSW,merged);
const oldHome=await readFile(resolve(old,'js/views/home.js'),'utf8'),newHome=await readFile(resolve(next,'js/views/home.js'),'utf8'),sourceHome=await readFile(resolve('js/views/home.js'),'utf8');
const marker=oldHome.split('\n').find(l=>l.includes('href="#/strokes"')&&l.includes('study-tool'));
const line=sourceHome.split('\n').find(l=>l.includes('href="#/reading-lab"')&&l.includes('study-tool'));
assert.ok(marker&&line&&oldHome.includes('mountHero'));
assert.equal(newHome,oldHome.replace(marker,marker+'\n'+line));
console.log('PHASE34 verified',b.rows.size,'assets;',changes.length,'allowlisted changes; hero, upper grades, data, scoring and store unchanged');
