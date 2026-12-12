// 公開用台帳と固定HTTPSホストを読み取り専用で照合する。認証・公開操作は行わない。
import {readFile,lstat,mkdir,open} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

export const PRODUCTION_BASE='https://manabitane.jp/kanken/';
export const SAMPLE_PATHS=Object.freeze([
 'index.html','sw.js','manifest.json','js/views/grades.js','js/store.js',
 'data/grades.json','data/kanji4.json','data/grades/10/kanji.json',
 'data/grades/2/questions/q_yomi.json','data/strokes/manifest.json','ATTRIBUTION.md',
 'upper/index.html','upper/learn.html','upper/mock.html','upper/sources.html',
 'upper/upper-candidate-pool.js','upper/upper-candidate-learn.js','upper/upper-candidate-mock.js',
 'upper/learn-state.js','upper/mock-ui.js','upper/mock-model.js',
 'upper/upper-reading-context.js','upper/upper-idiom-context.js','upper/upper-idiom-practice.js',
 'upper/upper-idiom-origins.js',
 'upper/data/reference-pre1.json','upper/data/reference-one.json'
]);
// 通常級に以前から含まれる data/source/ の参考教材は、この除外対象にしない。
export const EXCLUDED_PATHS=Object.freeze([
 'tools/extended-preview/index.html','tools/extended-preview/review.html','gas/Code.gs',
 'upper/review.html','upper/format.html','upper/learn-model.js','upper/format-reserve-model.js',
 'upper/data/yoji-context-drafts.json','upper/data/format-extra-pre1.json',
 'upper/data/format-extra-one.json','upper/sw.js'
]);
const MANIFEST_PATH='release-manifest.json',TIMEOUT_MS=15000,CONCURRENCY=4;
const MAX_MANIFEST_BYTES=512*1024,MAX_FILE_BYTES=32*1024*1024,MAX_TOTAL_BYTES=512*1024*1024;
const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,'tools/out');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const fail=code=>{const error=new Error(code);error.code=code;throw error;};
const safePath=path=>typeof path==='string'&&path.length>0&&path.length<=250&&
 (path==='.nojekyll'||path.split('/').every(part=>/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(part)));

function targetUrl(path){
 if(!safePath(path))fail('invalid-path');
 const base=new URL(PRODUCTION_BASE),url=new URL(path,base);
 if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname)||url.search||url.hash)fail('outside-production-root');
 return url.href;
}

export function parseReleaseManifest(bytes,{expectedCache='32'}={}){
 if(!['31','32'].includes(expectedCache))fail('invalid-expected-cache');
 if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>MAX_MANIFEST_BYTES)fail('invalid-manifest-size');
 let manifest;try{manifest=JSON.parse(bytes.toString('utf8'));}catch{fail('invalid-manifest-json');}
 if(!manifest||manifest.version!==1||manifest.cache!==expectedCache||manifest.releaseStatus!=='public-self-check'||
  manifest.releaseAllowed!==true||typeof manifest.sourceCommit!=='string'||!/^[a-f0-9]{40}$/.test(manifest.sourceCommit)||
  !Array.isArray(manifest.files)||!manifest.files.length||manifest.files.length>5000||
  !Number.isSafeInteger(manifest.totalBytes)||manifest.totalBytes<0||manifest.totalBytes>MAX_TOTAL_BYTES)fail('invalid-release-manifest');
 const rows=new Map();let total=0;
 for(const row of manifest.files){
  if(!row||!safePath(row.path)||row.path===MANIFEST_PATH||rows.has(row.path)||
   /^(?:tools|gas)\//.test(row.path)||EXCLUDED_PATHS.includes(row.path)||
   !Number.isSafeInteger(row.bytes)||row.bytes<0||row.bytes>MAX_FILE_BYTES||
   typeof row.sha256!=='string'||!/^[a-f0-9]{64}$/.test(row.sha256))fail('invalid-manifest-file');
  targetUrl(row.path);rows.set(row.path,{path:row.path,bytes:row.bytes,sha256:row.sha256});total+=row.bytes;
 }
 if(total!==manifest.totalBytes)fail('manifest-total-mismatch');
 if(SAMPLE_PATHS.some(path=>!rows.has(path)))fail('required-release-file-missing');
 return {manifest,rows,sha256:hash(bytes)};
}

async function discard(response){try{if(response.body)await response.body.cancel();}catch{}}

async function request(path,fetcher,inspect){
 const url=targetUrl(path),controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),TIMEOUT_MS);
 try{
  const response=await fetcher(url,{
   method:'GET',redirect:'error',credentials:'omit',cache:'no-store',
   headers:{'Cache-Control':'no-cache'},signal:controller.signal
  });
  if(response.redirected||(response.url&&response.url!==url)){
   await discard(response);fail('redirect-rejected');
  }
  return await inspect(response);
 }catch(error){
  if(controller.signal.aborted||error.name==='AbortError')fail('request-timeout');
  throw error;
 }finally{clearTimeout(timer);}
}

async function responseDigest(response,maxBytes){
 const digest=createHash('sha256');let bytes=0;
 const reader=response.body&&response.body.getReader();
 if(!reader)return {bytes,sha256:digest.digest('hex')};
 try{
  for(;;){
   const part=await reader.read();if(part.done)break;
   bytes+=part.value.byteLength;
   if(bytes>maxBytes){await reader.cancel();fail('response-too-large');}
   digest.update(part.value);
  }
 }finally{reader.releaseLock();}
 return {bytes,sha256:digest.digest('hex')};
}

function requestReason(error){
 return ['request-timeout','redirect-rejected','response-too-large'].includes(error&&error.code)?error.code:'request-failed';
}

async function verifyAsset(path,expected,fetcher){
 const row={path,expectedBytes:expected.bytes,expectedSha256:expected.sha256};
 try{
  return await request(path,fetcher,async response=>{
   if(response.status!==200){await discard(response);return {...row,httpStatus:response.status,status:'blocked',reason:'http-not-200'};}
   const actual=await responseDigest(response,expected.bytes);
   return {...row,httpStatus:200,actualBytes:actual.bytes,actualSha256:actual.sha256,
    status:actual.bytes===expected.bytes&&actual.sha256===expected.sha256?'match':'mismatch'};
  });
 }catch(error){return {...row,status:error.code==='response-too-large'?'mismatch':'blocked',reason:requestReason(error)};}
}

async function verifyExcluded(path,fetcher){
 try{
  return await request(path,fetcher,async response=>{
   await discard(response);
   return {path,httpStatus:response.status,status:response.status===404?'absent':response.status===200?'unexpected-present':'blocked'};
  });
 }catch(error){return {path,status:'blocked',reason:requestReason(error)};}
}

async function mapConcurrent(items,work){
 const results=new Array(items.length);let next=0;
 await Promise.all(Array.from({length:Math.min(CONCURRENCY,items.length)},async()=>{
  for(;;){const index=next++;if(index>=items.length)return;results[index]=await work(items[index]);}
 }));
 return results;
}

// fetcher の差し替えは合成応答による検証用。CLIの配信先は固定で変更できない。
export async function probeProductionRelease({manifestBytes,mode,expectedCache='32',fetcher=fetch,now=()=>new Date().toISOString()}){
 if(!['all','sample'].includes(mode))fail('invalid-mode');
 const {manifest,rows,sha256}=parseReleaseManifest(manifestBytes,{expectedCache});
 const paths=mode==='all'?[...rows.keys()]:[...SAMPLE_PATHS];
 const report={version:1,host:PRODUCTION_BASE,mode,checkedAt:now(),cache:manifest.cache,
  sourceCommit:manifest.sourceCommit,expectedManifestSha256:sha256,expectedFiles:rows.size,
  selectedFiles:paths.length,manifest:null,files:[],excluded:[],status:'blocked'};
 report.manifest=await verifyAsset(MANIFEST_PATH,{bytes:manifestBytes.length,sha256},fetcher);
 // 新版台帳が一致しない限り、他の配信ファイルや除外パスへリクエストを送らない。
 if(report.manifest.status!=='match'){report.reason='release-manifest-not-matched';return report;}
 report.files=await mapConcurrent(paths,path=>verifyAsset(path,rows.get(path),fetcher));
 report.excluded=await mapConcurrent(EXCLUDED_PATHS,path=>verifyExcluded(path,fetcher));
 if(report.files.some(row=>row.status!=='match'))report.reason='release-file-not-matched';
 else if(report.excluded.some(row=>row.status!=='absent'))report.reason='private-path-not-404';
 else report.status=mode==='all'?'full-match':'sample-match';
 return report;
}

async function assertDirectories(base,relative){
 let path=base;
 for(const part of relative.split('/')){
  path=resolve(path,part);const stat=await lstat(path);
  if(!stat.isDirectory()||stat.isSymbolicLink())fail('unsafe-local-directory');
 }
}

async function regularFile(base,path){
 if(!safePath(path))fail('invalid-local-path');
 const absolute=resolve(base,path);
 if(!absolute.startsWith(base+sep))fail('outside-local-root');
 const parts=path.split('/');if(parts.length>1)await assertDirectories(base,parts.slice(0,-1).join('/'));
 const stat=await lstat(absolute);
 if(!stat.isFile()||stat.isSymbolicLink())fail('unsafe-local-file');
 return {absolute,stat};
}

async function verifyLocalPackage(site,rows){
 for(const row of rows.values()){
  const {absolute,stat}=await regularFile(site,row.path);
  if(stat.size!==row.bytes)fail('local-package-mismatch');
  const bytes=await readFile(absolute);
  if(bytes.length!==row.bytes||hash(bytes)!==row.sha256)fail('local-package-mismatch');
 }
}

async function run(){
 const args=process.argv.slice(2);
 if(!['--sample','--all'].includes(args[0])||args.length>2||(args.length===2&&args[1]!=='--baseline-v31')){
  console.error('usage: node tools/qa-extended-production-release-host.mjs --sample|--all [--baseline-v31]');process.exitCode=1;return;
 }
 const baseline=args[1]==='--baseline-v31',expectedCache=baseline?'31':'32';
 const directory=baseline?'production-v31':'production-release',site=resolve(out,directory);
 const mode=args[0].slice(2),relative='tools/out/production-release-host-'+(baseline?'baseline-v31-':'')+mode+'.json';
 let output;
 try{
  await assertDirectories(root,'tools');
  try{await mkdir(out);}catch(error){if(error.code!=='EEXIST')throw error;}
  await assertDirectories(root,'tools/out');
  // 既存結果があればネットワーク照合前に停止する。新規ファイルだけを確保する。
  output=await open(resolve(root,relative),'wx');
  let report={version:1,host:PRODUCTION_BASE,mode,checkedAt:new Date().toISOString(),
   status:'blocked',expectedFiles:0,selectedFiles:0,manifest:null,files:[],excluded:[]};
  try{
   await assertDirectories(root,'tools/out/'+directory);
   const {absolute,stat}=await regularFile(site,MANIFEST_PATH);
   if(stat.size>MAX_MANIFEST_BYTES)fail('invalid-manifest-size');
   const manifestBytes=await readFile(absolute),{manifest,rows}=parseReleaseManifest(manifestBytes,{expectedCache});
   if(baseline&&manifest.sourceCommit!=='78b2f71f7831ffdbdf8aaa9eace16c9b144452bf')fail('invalid-baseline-source');
   report.sourceCommit=manifest.sourceCommit;report.cache=manifest.cache;report.expectedFiles=rows.size;
   await verifyLocalPackage(site,rows);
   report=await probeProductionRelease({manifestBytes,mode,expectedCache});report.localFilesVerified=rows.size;
  }catch(error){
   const known=['invalid-manifest-size','invalid-manifest-json','invalid-release-manifest','invalid-baseline-source',
    'invalid-manifest-file','manifest-total-mismatch','required-release-file-missing',
    'unsafe-local-directory','unsafe-local-file','invalid-local-path','outside-local-root','local-package-mismatch'];
   report.reason=known.includes(error.code)?error.code:'local-package-unavailable';
  }
  report.finishedAt=new Date().toISOString();
  await output.writeFile(JSON.stringify(report,null,2)+'\n');
  console.log('PRODUCTION RELEASE HOST '+JSON.stringify({status:report.status,mode,
   checkedFiles:report.files.length,matchedFiles:report.files.filter(row=>row.status==='match').length,
   expectedFiles:report.expectedFiles,manifest:report.manifest?report.manifest.status:'not-checked',
   excluded404:report.excluded.filter(row=>row.status==='absent').length,
   reason:report.reason||null,report:relative}));
  if(report.status==='blocked')process.exitCode=1;
 }catch(error){
  console.error('PRODUCTION RELEASE HOST '+JSON.stringify({status:'blocked',mode,checkedFiles:0,
   reason:error.code==='EEXIST'?'report-already-exists':'report-unavailable'}));process.exitCode=1;
 }finally{if(output)await output.close();}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await run();
