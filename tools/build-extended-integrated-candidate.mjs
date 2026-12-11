// 二つの配信候補から独立した統合検証用ツリーを作る。公開・元ツリー変更はしない。
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,readdir,lstat} from 'node:fs/promises';
import {resolve,dirname,posix,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,'tools/out'),target=resolve(out,'integrated-candidate');
if(process.argv.length!==3||process.argv[2]!=='--build')throw Error('usage: node tools/build-extended-integrated-candidate.mjs --build');
const hash=b=>createHash('sha256').update(b).digest('hex');
const safe=p=>typeof p==='string'&&p===posix.normalize(p)&&!p.startsWith('/')&&!p.includes('\\')&&p.split('/').every(s=>s&&!s.startsWith('.'));
async function walk(dir,base=dir){
 const files=[];
 for(const e of await readdir(dir,{withFileTypes:true})){
  const p=resolve(dir,e.name);
  if(e.isDirectory())files.push(...await walk(p,base));
  else{assert.ok(e.isFile(),'通常ファイルのみ');files.push(p.slice(base.length+1).split(sep).join('/'));}
 }
 return files;
}
async function readTree(dir,manifestName,extras){
 const dirStat=await lstat(dir);assert.ok(dirStat.isDirectory()&&!dirStat.isSymbolicLink());
 const manifestBytes=await readFile(resolve(dir,manifestName)),manifest=JSON.parse(manifestBytes),files=new Map();
 assert.ok(Array.isArray(manifest.files)&&manifest.files.length);
 for(const e of manifest.files){
  assert.ok(safe(e.path)&&!files.has(e.path),'配信台帳のパス重複・不正 '+e.path);
  const p=resolve(dir,e.path),st=await lstat(p);assert.ok(st.isFile()&&!st.isSymbolicLink());
  const bytes=await readFile(p);assert.equal(bytes.length,e.bytes);assert.equal(hash(bytes),e.sha256,e.path);
  files.set(e.path,bytes);
 }
 assert.equal([...files.values()].reduce((n,b)=>n+b.length,0),manifest.totalBytes);
 assert.deepEqual((await walk(dir)).sort(),[...files.keys(),manifestName,...extras].sort());
 return {files,manifest,manifestSha256:hash(manifestBytes)};
}
const normal=await readTree(resolve(out,'release-site'),'release-manifest.json',['.nojekyll']);
const upper=await readTree(resolve(out,'upper-reference-candidate'),'candidate-manifest.json',[]);
assert.equal(normal.manifest.cache,'30');assert.equal(normal.manifest.files.length,323);
assert.equal(upper.manifest.metadata.releaseAllowed,false);
assert.equal(upper.manifest.metadata.serviceWorker,false);
assert.deepEqual(upper.manifest.metadata.referenceCounts,{pre1:10510,one:19649});
assert.ok(!upper.files.has('sw.js')&&!normal.files.has('robots.txt'));
const grades=JSON.parse(normal.files.get('data/grades.json').toString('utf8'));
assert.equal(grades.grades.length,10);assert.deepEqual(grades.plannedGrades.map(p=>p.grade),[1.5,1]);
const files=new Map(normal.files),changed=[];
for(const [name,bytes] of upper.files){const path='upper/'+name;assert.ok(!files.has(path));files.set(path,bytes);}
function patch(path,from,to){
 const bytes=files.get(path);assert.ok(bytes,'変換対象なし '+path);
 const content=bytes.toString('utf8');assert.equal(content.split(from).length,2,'変換箇所不一致 '+path);
 const updated=Buffer.from(content.replace(from,to));files.set(path,updated);
 changed.push({path,before:hash(bytes),after:hash(updated)});
}
patch('js/views/grades.js',"results.append(el('h2','教材整備中の級'));","results.append(el('h2','準1級・1級（自己確認版・公開前）'),el('p','出典付き教材の試用候補。通常級の学習・採点とは別の仕組みです。上位級はオンラインで利用してください。','source-note'));");
patch('js/views/grades.js',"const card=el('article',undefined,'card grade-card is-planned'),seal=el('span',p.mark,'grade-seal'),d=el('div');","const card=el('a',undefined,'card grade-card'),seal=el('span',p.mark,'grade-seal'),d=el('div');\n    const key=p.grade===1.5?'pre1':'one';card.href='./upper/learn.html?grade='+key;card.dataset.upperGradeChoice=key;");
patch('js/views/grades.js',"el('small','通常学習・採点は準備中')","el('small','出典付き自己確認・公式範囲は未確認')");
patch('js/views/grades.js',"card.append(seal,d,el('strong','準備中'));","card.append(seal,d,el('strong','試用版へ ›'));");
patch('js/views/grades.js','let mode=initialChoiceMode(current,initial);',"let mode=location.hash==='#/grades?mode=exam'?'exam':initialChoiceMode(current,initial);");
patch('index.html','<meta charset="utf-8">','<meta charset="utf-8">\n    <meta name="robots" content="noindex,nofollow">');
for(const path of ['upper/index.html','upper/learn.html','upper/mock.html','upper/sources.html']){
 patch(path,'</nav>','<a data-normal-grades href="../index.html#/grades?mode=exam">10級〜2級・級選択へ</a></nav>');
}
patch('sw.js','v30','v31');
patch('sw.js','const existing = clients.find((client) => client.url && client.url.startsWith(self.registration.scope));',[
 'const scope = new URL(self.registration.scope);',
 '      // 上位級の別画面を通常級の通知で置き換えない。',
 '      const existing = clients.find((client) => {',
 '        try {',
 '          const url = new URL(client.url);',
 "          return url.origin === scope.origin && (url.pathname === scope.pathname || url.pathname === scope.pathname + 'index.html');",
 '        } catch (_error) { return false; }',
 '      });'
].join('\n'));
// 通知の遷移先は通常級の復習ルートだけに限定する。失敗時も上位級の画面は置換しない。
patch('sw.js',"const route = event.notification.data?.route || '#/review';",[
 "const suppliedRoute = event.notification.data?.route;",
 "  const route = typeof suppliedRoute === 'string' && /^(?:\\?grade=(?:10|[2-9]|2\\.5))?#\\/review$/.test(suppliedRoute) ? suppliedRoute : '#/review';"
].join('\n'));
patch('sw.js','if (existing) return existing.navigate(targetUrl).then(() => existing.focus());',[
 'if (existing) return existing.navigate(targetUrl).then(',
 '        (navigated) => navigated ? navigated.focus() : self.clients.openWindow(targetUrl),',
 '        () => self.clients.openWindow(targetUrl)',
 '      );'
].join('\n'));
files.set('robots.txt',Buffer.from('User-agent: *\nDisallow: /\n'));
files.set('.nojekyll',Buffer.from(''));
const patched=new Set(changed.map(r=>r.path));
for(const [path,bytes] of normal.files)if(!patched.has(path))assert.equal(hash(files.get(path)),hash(bytes),path);
for(const [path,bytes] of upper.files)if(!patched.has('upper/'+path))assert.equal(hash(files.get('upper/'+path)),hash(bytes),path);
for(const path of files.keys())assert.ok(path==='.nojekyll'||safe(path));
const sw=files.get('sw.js').toString('utf8');
const shell=sw.match(/const APP_SHELL\s*=\s*\[([\s\S]*?)\];/);assert.ok(shell&&!shell[1].includes('upper/'));
assert.ok(!files.has('upper/sw.js')&&!files.has('upper/review.html')&&!files.has('upper/format.html'));
// 同じファイルの複数変換を一行に集約。入力と最終出力のハッシュを保持する。
const finalChanges=[...patched].sort().map(path=>({path,before:changed.find(r=>r.path===path).before,after:hash(files.get(path))}));
const entries=[...files].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([path,b])=>({path,bytes:b.length,sha256:hash(b)}));
const manifest={version:1,releaseAllowed:false,releaseStatus:'integration-staging-only',normalGrades:grades.grades.map(p=>p.grade),upperGrades:['pre1','one'],referenceCounts:upper.manifest.metadata.referenceCounts,normalCache:'31',upperServiceWorker:false,normalSourceManifestSha256:normal.manifestSha256,upperSourceManifestSha256:upper.manifestSha256,normalSourceFiles:normal.files.size,upperSourceFiles:upper.files.size,changes:finalChanges,files:entries,totalBytes:entries.reduce((n,e)=>n+e.bytes,0)};
await mkdir(target);
for(const [path,bytes] of files){const p=resolve(target,path);await mkdir(dirname(p),{recursive:true});await writeFile(p,bytes,{flag:'wx'});}
await writeFile(resolve(target,'integrated-manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
assert.deepEqual((await walk(target)).sort(),[...files.keys(),'integrated-manifest.json'].sort());
for(const e of entries)assert.equal(hash(await readFile(resolve(target,e.path))),e.sha256);
console.log('INTEGRATED CANDIDATE '+JSON.stringify({files:entries.length,bytes:manifest.totalBytes,normal:10,upper:2,counts:manifest.referenceCounts,normalCache:manifest.normalCache,releaseAllowed:false}));
