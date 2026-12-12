// 上位級の出典付き公開候補を別ツリーに生成。通常級の配信許可リストは変更しない。
import {readFile,writeFile,mkdir,readdir,lstat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,posix} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {serializeReferencePool,hydrateReferencePool,CANDIDATE_COUNTS} from './extended-preview/upper-candidate-pool.js';
import {VERSION,storageKey,newState,rateStudyCard,parseState} from './extended-preview/learn-state.js';
import {selectMock,mockKey,newBook,startMock,parseBook} from './extended-preview/mock-model.js';
const root=fileURLToPath(new URL('../',import.meta.url)),src='tools/extended-preview/',target=resolve(root,'tools/out/upper-reference-candidate');
const args=process.argv.slice(2);if(args.length!==1||!['--check','--build'].includes(args[0]))throw Error('usage: node tools/build-extended-reference-candidate.mjs --check|--build');
const sourceFiles=['preview.css','learn.css','mock.css','learn-state.js','upper-home-model.js','upper-home-view.js','upper-progress-model.js','upper-progress-view.js','upper-candidate-pool.js','upper-unicode-note.js','upper-reading-context.js','upper-idiom-context.js','upper-idiom-practice.js','upper-idiom-origins.js','upper-appendix-corrections.js','upper-appendix-review.js','upper-scope-model.js','upper-scope-view.js','upper-evidence-model.js','upper-evidence-view.js','upper-candidate-learn.js','upper-candidate-mock.js','mock-ui.js','mock-model.js','mock-analysis-model.js','mock-analysis-view.js','diagnostic-view.js','diagnostic-model.js','domain-focus.js','final-review-view.js','final-review-model.js','final-review-print.js','study-paper-view.js','study-paper-model.js','study-paper-print.js','study-booklet-view.js','study-booklet-model.js','pocket-card-view.js','pocket-card-model.js','pocket-card-print.js','study-pack-view.js','study-pack-model.js','study-pack-print.js'];
const files=new Map();
async function copy(out,source){const stat=await lstat(resolve(root,source));if(!stat.isFile()||stat.isSymbolicLink())throw Error('通常ファイルのみ '+source);files.set(out,await readFile(resolve(root,source)));}
for(const name of sourceFiles)await copy(name,src+name);
for(const [out,source] of [['index.html','candidate-learn.html'],['learn.html','candidate-learn.html'],['mock.html','candidate-mock.html'],['sources.html','candidate-sources.html']])await copy(out,src+source);
const data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(resolve(root,src+'data/'+n+'.json'),'utf8'))])));
const {pools}=assembleReview(data);
for(const grade of ['pre1','one']){
 const original=pools[grade],payload=serializeReferencePool(original,grade),bytes=Buffer.from(JSON.stringify(payload)+'\n'),p=hydrateReferencePool(JSON.parse(bytes),grade);
 assert.equal(p.reference.length,CANDIDATE_COUNTS[grade]);assert.deepEqual(p.reference,original.reference);assert.deepEqual(p.specialGroups,original.specialGroups);assert.deepEqual(p.specialNotes,original.specialNotes);assert.equal(p.drafts.length,0);
 const old=rateStudyCard(newState(grade),original.byId,original.reference[0].id,'again',1700000000000);assert.deepEqual(parseState(JSON.stringify(old),grade,p.byId),old);
 for(const seed of ['candidate-0','candidate-1','candidate-2'])assert.deepEqual(selectMock(p,seed),selectMock(original,seed));
 const book=startMock(newBook(grade),original,1700000000000,'candidate-0');assert.deepEqual(parseBook(JSON.stringify(book),grade,p),book);
 files.set('data/reference-'+grade+'.json',bytes);
}
files.set('robots.txt',Buffer.from('User-agent: *\nDisallow: /\n'));
for(const [name,bytes] of files){
 const content=bytes.toString('utf8');
 if(name.endsWith('.js'))for(const m of content.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"](\.{1,2}\/[^'"]+\.js)['"]/g)){const path=posix.normalize(posix.join(posix.dirname(name),m[1]));assert.ok(files.has(path),'依存モジュール未収録 '+name+' '+path);}
 if(name.endsWith('.html')){
  assert.ok(content.includes('noindex,nofollow'));
  for(const m of content.matchAll(/(?:href|src)="([^"]+)"/g)){if(/^https:\/\//.test(m[1]))continue;const local=m[1].match(/^([A-Za-z0-9_-]+\.[A-Za-z0-9]+)(?:\?[A-Za-z0-9_=&.-]+)?(?:#[A-Za-z0-9_-]+)?$/);assert.ok(local&&files.has(local[1]),'リンク未収録 '+name+' '+m[1]);}
 }
}
const entries=[...files].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([path,bytes])=>({path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}));
const manifest={metadata:{version:1,releaseStatus:'candidate-not-approved',releaseAllowed:false,revision:VERSION,officialScopeVerified:false,acceptedAnswerVerified:false,referenceCounts:CANDIDATE_COUNTS,storageKeys:['pre1','one'].flatMap(g=>[storageKey(g),mockKey(g),'kanken_extended_'+g+'_plan_v1']),serviceWorker:false},files:entries,totalBytes:entries.reduce((n,e)=>n+e.bytes,0)};
if(args[0]==='--build'){
 await mkdir(dirname(target),{recursive:true});await mkdir(target);
 for(const [name,bytes] of files){const path=resolve(target,name);await mkdir(dirname(path),{recursive:true});await writeFile(path,bytes,{flag:'wx'});}
 await writeFile(resolve(target,'candidate-manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 for(const f of entries){const bytes=await readFile(resolve(target,f.path));assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);}
 async function walk(path){const out=[];for(const e of await readdir(path,{withFileTypes:true})){const p=resolve(path,e.name);if(e.isDirectory())out.push(...await walk(p));else out.push(p.slice(target.length+1).replace(/\\/g,'/'));}return out;}
 assert.deepEqual((await walk(target)).sort(),[...files.keys(),'candidate-manifest.json'].sort());
}
console.log('UPPER REFERENCE CANDIDATE '+JSON.stringify({files:entries.length,bytes:manifest.totalBytes,counts:CANDIDATE_COUNTS,revision:VERSION,build:args[0]==='--build',releaseAllowed:false}));
