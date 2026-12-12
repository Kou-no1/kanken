// Verify the complete candidate and the pinned live package without changing either.
import assert from 'node:assert/strict';
import {readFile,readdir,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,relative} from 'node:path';
const old=resolve('tools/out/phase38-live'),next=resolve('tools/out/phase38-candidate'),hash=b=>createHash('sha256').update(b).digest('hex');
const expected=['upper/upper-evidence-model.js','upper/upper-evidence-view.js','upper/upper-candidate-learn.js','upper/upper-home-view.js','upper/learn.css','upper/sources.html'].sort();
async function walk(root,dir=root){
 const out=[];for(const e of await readdir(dir,{withFileTypes:true})){if(e.name==='.git')continue;const p=resolve(dir,e.name);if(e.isDirectory())out.push(...await walk(root,p));else{assert.ok(e.isFile()&&!e.isSymbolicLink());out.push(relative(root,p).replaceAll('\\','/'));}}return out;
}
async function inspect(root){
 const raw=await readFile(resolve(root,'release-manifest.json')),m=JSON.parse(raw),rows=new Map();
 for(const f of m.files){assert.ok(!rows.has(f.path)&&!f.path.includes('..')&&!f.path.startsWith('/'));const p=resolve(root,f.path),st=await lstat(p);assert.ok(st.isFile()&&!st.isSymbolicLink());const b=await readFile(p);assert.equal(b.length,f.bytes,f.path);assert.equal(hash(b),f.sha256,f.path);rows.set(f.path,f);}
 assert.equal(m.totalBytes,m.files.reduce((s,r)=>s+r.bytes,0));assert.deepEqual((await walk(root)).sort(),[...rows.keys(),'release-manifest.json'].sort());return {raw,m,rows};
}
const a=await inspect(old),b=await inspect(next);
assert.equal(b.m.previousProductionCommit,'53a7ecb6501e56dabd0aee0a4f717b28f942a46a');assert.equal(b.m.sourceCommit,'7a62a267ed9c42891b5aaa082d4603223c71dc1a');assert.equal(b.m.previousReleaseManifestSha256,hash(a.raw));
assert.equal(a.m.cache,'39');assert.equal(b.m.cache,'39');assert.equal(b.m.releaseAllowed,false);
assert.deepEqual(b.m.hero,a.m.hero);assert.deepEqual(b.m.referenceCounts,a.m.referenceCounts);
assert.deepEqual([...a.rows.keys()].filter(x=>!b.rows.has(x)),[]);
const changes=[...b.rows].filter(([p,r])=>a.rows.get(p)?.sha256!==r.sha256).map(([p])=>p).sort();
assert.deepEqual(changes,expected);assert.deepEqual(b.m.changes.map(r=>r.path).sort(),expected);
for(const x of b.m.changes){assert.equal(x.before,a.rows.get(x.path)?.sha256??null);assert.equal(x.after,b.rows.get(x.path).sha256);}
assert.equal(b.rows.size,393);
assert.equal(b.m.upperServiceWorker,false);
const prev=async p=>readFile(resolve(old,p),'utf8'),nextFile=async p=>readFile(resolve(next,p),'utf8'),sourceFile=async p=>readFile(resolve('tools/extended-preview',p),'utf8');
for(const name of ['upper-evidence-model.js','upper-evidence-view.js'])assert.equal(await nextFile('upper/'+name),await sourceFile(name));
const oldLearn=await prev('upper/upper-candidate-learn.js');
const expectedLearn=oldLearn.replace("import {upperScopePanel} from './upper-scope-view.js';","import {upperScopePanel} from './upper-scope-view.js';\nimport {upperEvidencePanel,upperEvidenceNote} from './upper-evidence-view.js';").replace("  const details=scope.querySelector('details');if(details)details.open=true;","  const details=scope.querySelector('details');if(details)details.open=true;\n  area.append(upperEvidencePanel({pool,grade}));").replace(" const idiomNote=idiomContextNote(q,grade);if(idiomNote)answer.append(idiomNote);"," const idiomNote=idiomContextNote(q,grade);if(idiomNote)answer.append(idiomNote);\n answer.append(upperEvidenceNote(q,pool,grade));");
assert.equal(await nextFile('upper/upper-candidate-learn.js'),expectedLearn);
assert.equal(await nextFile('upper/upper-home-view.js'),(await prev('upper/upper-home-view.js')).replace("'収録分野と出典を確認する','練習できる内容と未収録の分野'","'収録分野・出典・読み分けを確認する','収録状況、複数の読み、意味・用例の補足'"));
const css=await sourceFile('learn.css'),marker='\n/* Phase38：上位級の出典・複数読みの確認。 */';
assert.ok(css.includes(marker));assert.equal(await nextFile('upper/learn.css'),(await prev('upper/learn.css'))+css.slice(css.indexOf(marker)));
assert.equal(await nextFile('upper/sources.html'),(await prev('upper/sources.html')).replace('<p>収録分野の詳細を確認：</p>',' <p>上位級の「教材の出典・読み分けを確認する」では、収録された語の読み・複数読み・意味と用例の補足状況を検索できます。公式の許容解答ではなく、学習・検定記録も変更しません。</p><p>収録分野の詳細を確認：</p>'));
console.log('PHASE38 verified',b.rows.size,'assets;',changes.length,'allowlisted presentation changes; reference data, normal grades, hero, scoring and store unchanged');
