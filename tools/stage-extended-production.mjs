// 承認済み公開準備ブランチの検証後、配信専用ブランチだけを作成する。mainは変更しない。
import assert from 'node:assert/strict';
import {readFile,readdir,lstat,mkdir} from 'node:fs/promises';
import {resolve,dirname,posix} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url)),site=resolve(root,'tools/out/production-release');
const preparedRef='refs/heads/release/prepare-kanken-master-v281-2026-12-12',releaseBranch='release/kanken-master-v281-2026-12-12';
const previous='340c348b79b339292496ea1ed9f98807f0a3e46e';
assert.deepEqual(process.argv.slice(2),['--stage']);
assert.equal(process.env.GITHUB_REPOSITORY,'Kou-no1/kanken');
assert.equal(process.env.GITHUB_REF,preparedRef);
assert.match(process.env.GITHUB_SHA||'',/^[a-f0-9]{40}$/);
const git=(args,options={})=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024,...options}).trim();
const hash=b=>createHash('sha256').update(b).digest('hex');
const bytes=await readFile(resolve(site,'release-manifest.json')),manifest=JSON.parse(bytes);
assert.equal(manifest.version,1);assert.equal(manifest.releaseAllowed,true);assert.equal(manifest.releaseStatus,'public-self-check');
assert.equal(manifest.sourceCommit,process.env.GITHUB_SHA);assert.equal(git(['rev-parse','HEAD']),manifest.sourceCommit);
assert.equal(manifest.previousProductionCommit,previous);assert.equal(manifest.cache,'32');
assert.deepEqual(manifest.referenceCounts,{pre1:10510,one:19649});
assert.equal(manifest.officialScopeVerified,false);assert.equal(manifest.acceptedAnswerVerified,false);
assert.equal(manifest.approvalDate,'2026-12-12');
const safe=p=>p==='.nojekyll'||(typeof p==='string'&&/^[A-Za-z0-9_./-]+$/.test(p)&&p===posix.normalize(p)&&!p.startsWith('/')&&p.split('/').every(s=>s&&!s.startsWith('.')));
const paths=new Set(),assets=[];
for(const row of manifest.files){
 assert.ok(safe(row.path)&&row.path!=='release-manifest.json'&&!paths.has(row.path));paths.add(row.path);
 const path=resolve(site,row.path),stat=await lstat(path);assert.ok(stat.isFile()&&!stat.isSymbolicLink());
 const content=await readFile(path);assert.equal(content.length,row.bytes);assert.equal(hash(content),row.sha256,row.path);
 assets.push({path:row.path,content});
}
assert.equal(assets.reduce((n,e)=>n+e.content.length,0),manifest.totalBytes);
async function walk(path,prefix=''){
 const names=[];
 for(const e of await readdir(path,{withFileTypes:true})){const p=prefix+e.name;if(e.isDirectory())names.push(...await walk(resolve(path,e.name),p+'/'));else{assert.ok(e.isFile());names.push(p);}}
 return names;
}
assert.deepEqual((await walk(site)).sort(),[...paths,'release-manifest.json'].sort());
assets.push({path:'release-manifest.json',content:bytes});
// 公開元の更新を検出した場合は、別の本番変更を上書きする前に停止する。
git(['fetch','--no-tags','--depth=1','origin','main']);
assert.equal(git(['rev-parse','FETCH_HEAD']),previous,'公開元mainが変更されています');
assert.equal(git(['ls-remote','--heads','origin','refs/heads/'+releaseBranch]),'','公開用ブランチは既に存在します');
const index=resolve(root,'tools/.cache/production-release-index');await mkdir(dirname(index),{recursive:true});
try{await lstat(index);throw Error('配信用インデックスは既に存在します');}catch(e){if(e.code!=='ENOENT')throw e;}
const env={...process.env,GIT_INDEX_FILE:index};
git(['read-tree','--empty'],{env});
const records=[];
for(const asset of assets){const sha=git(['hash-object','-w','--stdin'],{input:asset.content});assert.match(sha,/^[a-f0-9]{40}$/);records.push('100644 '+sha+'\t'+asset.path+'\0');}
git(['update-index','-z','--index-info'],{env,input:records.join('')});
const tree=git(['write-tree'],{env});
const identity={...process.env,GIT_AUTHOR_NAME:'github-actions[bot]',GIT_AUTHOR_EMAIL:'41898282+github-actions[bot]@users.noreply.github.com',GIT_COMMITTER_NAME:'github-actions[bot]',GIT_COMMITTER_EMAIL:'41898282+github-actions[bot]@users.noreply.github.com'};
const message='release: apply master v2.8.1 learning navigation and recovery (2026-12-12)\n\nSource: '+manifest.sourceCommit+'\nManifest SHA-256: '+hash(bytes)+'\nUser authorized production publication on 2026-12-12.\n';
const commit=git(['commit-tree',tree,'-p',previous,'-F','-'],{env:identity,input:message});
assert.match(commit,/^[a-f0-9]{40}$/);
git(['push','origin',commit+':refs/heads/'+releaseBranch]);
console.log('PRODUCTION RELEASE STAGED '+JSON.stringify({branch:releaseBranch,commit,tree,sourceCommit:manifest.sourceCommit,previousProductionCommit:previous,files:assets.length,manifestSha256:hash(bytes)}));
