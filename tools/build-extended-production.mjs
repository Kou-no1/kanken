// 承認済み自己確認版の配信ツリーを生成する。入力候補・保存形式・教材・公開先は変更しない。
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,readdir,lstat} from 'node:fs/promises';
import {resolve,dirname,posix,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,'tools/out');
const input=resolve(out,'integrated-candidate'),target=resolve(out,'production-release');
const usage='usage: node tools/build-extended-production.mjs --build --source-commit <40hex>';
const args=process.argv.slice(2);let build=false,sourceCommit=null;
for(let i=0;i<args.length;i++){
 if(args[i]==='--build'&&!build)build=true;
 else if(args[i]==='--source-commit'&&sourceCommit===null&&/^[a-f0-9]{40}$/i.test(args[i+1]||''))sourceCommit=args[++i].toLowerCase();
 else throw Error(usage);
}
if(!build||sourceCommit===null)throw Error(usage);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const digest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const safe=path=>typeof path==='string'&&(path==='.nojekyll'||path===posix.normalize(path)&&!path.startsWith('/')&&!path.includes('\\')&&path.split('/').every(s=>/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(s)));
const upperPaths=new Set([
 'preview.css','learn.css','mock.css','learn-state.js','upper-home-model.js','upper-home-view.js',
 'upper-progress-model.js','upper-progress-view.js','upper-candidate-pool.js','upper-unicode-note.js',
 'upper-reading-context.js','upper-idiom-context.js','upper-idiom-practice.js','upper-idiom-origins.js',
 'upper-appendix-corrections.js','upper-appendix-review.js','upper-scope-model.js','upper-scope-view.js','upper-evidence-model.js','upper-evidence-view.js',
 'upper-candidate-learn.js','upper-candidate-mock.js','mock-ui.js','mock-model.js','mock-analysis-model.js',
 'mock-analysis-view.js','diagnostic-view.js','diagnostic-model.js','domain-focus.js','final-review-view.js',
 'final-review-model.js','final-review-print.js','study-paper-view.js','study-paper-model.js',
 'study-paper-print.js','study-booklet-view.js','study-booklet-model.js','pocket-card-view.js',
 'pocket-card-model.js','pocket-card-print.js','study-pack-view.js','study-pack-model.js','study-pack-print.js',
 'index.html','learn.html','mock.html','sources.html','data/reference-pre1.json','data/reference-one.json','robots.txt'
].map(path=>'upper/'+path));
const normalSources=new Set(['upper-context-drafts.json','upper-usage-drafts.json','supplemental-vocab-drafts.json','supplemental-context-drafts.json','upper-reference-readings.json','manifest.json','school_manifest.json','README.md']);
function allowed(path){
 if(!safe(path))return false;
 if(path.startsWith('upper/'))return upperPaths.has(path);
 if(['.nojekyll','robots.txt','index.html','manifest.json','sw.js','ATTRIBUTION.md'].includes(path))return true;
 if(/^css\/[a-z0-9-]+\.css$/.test(path)||/^js\/(?:views\/)?[a-z0-9-]+\.js$/.test(path))return true;
 if(/^data\/(?:kanji4|steps|exam_config|exceptions|config|grades|titles)\.json$/.test(path)||/^data\/questions\/q_[A-Za-z0-9_]+\.json$/.test(path))return true;
 if(/^data\/grades\/(?:10|[2-9]|2\.5)\/(?:kanji|base|steps|config|titles|coverage|exam_config|questions\/q_[A-Za-z0-9_]+)\.json$/.test(path))return true;
 if(/^data\/strokes\/(?:README\.md|manifest\.json|grade(?:10|[5-9])-\d{2}\.json)$/.test(path))return true;
 return path.startsWith('data/source/')&&normalSources.has(path.slice('data/source/'.length));
}
async function directory(path){const s=await lstat(path);assert.ok(s.isDirectory()&&!s.isSymbolicLink(),'通常ディレクトリのみ '+path);}
async function walk(dir,base=dir){
 const paths=[];
 for(const e of await readdir(dir,{withFileTypes:true})){
  const path=resolve(dir,e.name);
  if(e.isDirectory())paths.push(...await walk(path,base));
  else{assert.ok(e.isFile(),'シンボリックリンク等は配信しない '+path);paths.push(path.slice(base.length+1).split(sep).join('/'));}
 }
 return paths;
}
// 読む前にツリー全体を確認し、親ディレクトリのリンク経由で範囲外を参照しない。
await directory(resolve(root,'tools'));await directory(out);await directory(input);
const actual=await walk(input),manifestPath=resolve(input,'integrated-manifest.json');
assert.ok(actual.includes('integrated-manifest.json'),'統合台帳なし');
const candidateBytes=await readFile(manifestPath),candidate=JSON.parse(candidateBytes);
assert.equal(candidate.version,1);assert.equal(candidate.releaseAllowed,false);
assert.equal(candidate.releaseStatus,'integration-staging-only');assert.equal(candidate.normalCache,'32');
assert.equal(candidate.upperServiceWorker,false);
assert.deepEqual(candidate.referenceCounts,{pre1:10510,one:19649});
assert.deepEqual(candidate.upperGrades,['pre1','one']);
assert.ok(Array.isArray(candidate.normalGrades));
assert.deepEqual([...candidate.normalGrades].sort((a,b)=>b-a),[10,9,8,7,6,5,4,3,2.5,2]);
assert.equal(candidate.normalSourceFiles,323);assert.equal(candidate.upperSourceFiles,upperPaths.size);
assert.ok(digest(candidate.normalSourceManifestSha256)&&digest(candidate.upperSourceManifestSha256));
assert.ok(Array.isArray(candidate.files)&&candidate.files.length===323+upperPaths.size+2);
const original=new Map();
for(const row of candidate.files){
 assert.ok(allowed(row.path)&&!original.has(row.path),'配信許可リスト外・重複 '+row.path);
 assert.ok(Number.isSafeInteger(row.bytes)&&row.bytes>=0&&digest(row.sha256),'台帳のサイズ・ハッシュ不正 '+row.path);
 const bytes=await readFile(resolve(input,row.path));
 assert.equal(bytes.length,row.bytes,row.path);assert.equal(hash(bytes),row.sha256,row.path);original.set(row.path,bytes);
}
assert.deepEqual(actual.sort(),[...original.keys(),'integrated-manifest.json'].sort(),'統合候補のファイル集合不一致');
assert.equal([...original.values()].reduce((n,b)=>n+b.length,0),candidate.totalBytes,'統合候補の容量不一致');
assert.deepEqual([...original.keys()].filter(path=>path.startsWith('upper/')).sort(),[...upperPaths].sort());
assert.equal(original.get('.nojekyll')?.length,0);
const integratedChanges=['index.html','js/views/grades.js','sw.js','upper/index.html','upper/learn.html','upper/mock.html','upper/sources.html'].sort();
assert.ok(Array.isArray(candidate.changes));
assert.deepEqual(candidate.changes.map(row=>row.path).sort(),integratedChanges);
for(const row of candidate.changes)assert.ok(digest(row.before)&&row.before!==row.after&&row.after===hash(original.get(row.path)),'統合変更台帳不一致 '+row.path);

const files=new Map(original),changed=new Set(),removedFiles=['robots.txt','upper/robots.txt'];
function patch(path,from,to){
 const bytes=files.get(path);assert.ok(bytes,'変換対象なし '+path);
 const text=bytes.toString('utf8');assert.equal(text.split(from).length,2,'公開表記の変換箇所不一致 '+path);
 files.set(path,Buffer.from(text.replace(from,to)));changed.add(path);
}
// 検証候補だけに付けた検索抑制を外す。通常級の元のHTML配置を維持する。
const robotsMeta='<meta name="robots" content="noindex,nofollow">';
patch('index.html','\n    '+robotsMeta,'');
for(const path of ['upper/index.html','upper/learn.html','upper/mock.html','upper/sources.html'])patch(path,robotsMeta,'');
for(const path of removedFiles){assert.equal(files.get(path)?.toString('utf8'),'User-agent: *\nDisallow: /\n',path);files.delete(path);}
patch('js/views/grades.js','準1級・1級（自己確認版・公開前）','準1級・1級（自己確認版）');
patch('js/views/grades.js','出典付き教材の試用候補。','出典付き教材の自己確認版。');
patch('js/views/grades.js','試用版へ ›','自己確認版へ ›');
for(const path of ['upper/index.html','upper/learn.html','upper/mock.html']){
 patch(path,'<!-- 上位級の出典付き自己確認版・公開候補。公開承認前。 -->','<!-- 上位級の出典付き自己確認版。 -->');
 patch(path,'まなびたね｜公開候補・未承認','まなびたね｜上位級の自己確認版');
}
patch('upper/sources.html','<!-- 出典付き自己確認版の帰属と公開前の制限。 -->','<!-- 出典付き自己確認版の帰属と利用上の制限。 -->');
patch('upper/sources.html','公開候補・未承認。漢検協会の公式教材ではありません。','出典付きの自己確認版。漢検協会の公式教材ではありません。');
patch('upper/sources.html','<h2>公開前の制限</h2>','<h2>利用上の制限</h2>');
patch('upper/sources.html','出典・商用利用条件の最終確認と公開承認は別途必要です。','出典・商用利用条件の最終確認は別途必要です。');
patch('upper/sources.html','GAS同期、課金、公開、自動移行は行いません。配信先のアクセス制御は別工程です。','GAS同期、課金、自動移行は行いません。');
patch('upper/upper-candidate-learn.js','出典付きの自己確認候補','出典付きの自己確認版');
patch('upper/upper-candidate-learn.js','この試用候補は','この自己確認版は');

const allowedChanges=['index.html','js/views/grades.js','upper/index.html','upper/learn.html','upper/mock.html','upper/sources.html','upper/upper-candidate-learn.js'].sort();
assert.deepEqual([...changed].sort(),allowedChanges);
assert.deepEqual([...original.keys()].filter(path=>!files.has(path)).sort(),removedFiles);
for(const [path,bytes] of files){
 assert.ok(original.has(path),'未申告の配信ファイル追加 '+path);
 if(!changed.has(path))assert.deepEqual(bytes,original.get(path),'教材・保存・採点等の未申告変更 '+path);
 else assert.notEqual(hash(bytes),hash(original.get(path)),path);
}
// 公開承認と公式範囲の検証を混同せず、案内・帰属・参照先を保持する。
for(const path of ['upper/index.html','upper/learn.html','upper/mock.html','upper/sources.html']){
 const text=files.get(path).toString('utf8'),before=original.get(path).toString('utf8');
 for(const token of ['未確認','オンライン','CC BY-SA 4.0','EDRDG','data-normal-grades'])assert.ok(text.includes(token),path+' '+token);
 const links=value=>[...value.matchAll(/(?:href|src)="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(links(text),links(before),'参照先・画面リンクは保持 '+path);
}
const sources=files.get('upper/sources.html').toString('utf8');
assert.ok(sources.includes('全教材の人的校閲が完了したことを意味しません。'));
assert.ok(sources.includes('出典・商用利用条件の最終確認は別途必要です。'));
for(const path of allowedChanges)assert.ok(!/noindex|未承認|公開承認前|公開候補|自己確認候補|試用候補|試用版へ|公開前の制限/.test(files.get(path).toString('utf8')),'候補限定の表記が残っています '+path);
for(const grade of candidate.upperGrades){
 const path='upper/data/reference-'+grade+'.json',payload=JSON.parse(files.get(path));
 assert.deepEqual(files.get(path),original.get(path),'参照データのバイト不変 '+path);
 assert.equal(payload.metadata.grade,grade);assert.equal(payload.metadata.releaseStatus,'reference-only-candidate');
 assert.equal(payload.metadata.officialScopeVerified,false);assert.equal(payload.metadata.acceptedAnswerVerified,false);
 assert.equal(payload.metadata.referenceCount,candidate.referenceCounts[grade]);assert.equal(payload.reference.length,candidate.referenceCounts[grade]);
}
const entries=[...files].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([path,bytes])=>({path,bytes:bytes.length,sha256:hash(bytes)}));
const manifest={
 version:1,cache:'32',releaseStatus:'public-self-check',releaseAllowed:true,sourceCommit,
 previousProductionCommit:'340c348b79b339292496ea1ed9f98807f0a3e46e',
 referenceCounts:candidate.referenceCounts,normalGrades:candidate.normalGrades,upperGrades:candidate.upperGrades,
 officialScopeVerified:false,acceptedAnswerVerified:false,approvalDate:'2026-12-12',upperServiceWorker:false,
 candidateManifestSha256:hash(candidateBytes),
 changes:allowedChanges.map(path=>({path,before:hash(original.get(path)),after:hash(files.get(path))})),
 removedFiles,files:entries,totalBytes:entries.reduce((n,row)=>n+row.bytes,0)
};
// 全検証後に新規出力だけを作る。既存の配信物・途中生成物を上書きしない。
await mkdir(target);
for(const [path,bytes] of files){const dest=resolve(target,path);await mkdir(dirname(dest),{recursive:true});await writeFile(dest,bytes,{flag:'wx'});}
await writeFile(resolve(target,'release-manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
assert.deepEqual((await walk(target)).sort(),[...files.keys(),'release-manifest.json'].sort(),'公開ツリーのファイル集合不一致');
for(const row of entries){const bytes=await readFile(resolve(target,row.path));assert.equal(bytes.length,row.bytes,row.path);assert.equal(hash(bytes),row.sha256,row.path);}
console.log('PRODUCTION RELEASE '+JSON.stringify({files:entries.length,bytes:manifest.totalBytes,cache:manifest.cache,sourceCommit,releaseAllowed:true,candidateManifestSha256:manifest.candidateManifestSha256}));
