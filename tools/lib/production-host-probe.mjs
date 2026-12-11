// 公開ホストの読み取り専用照合。公開・更新・認証・リダイレクト追従は行わない。
import {createHash} from 'node:crypto';
export const PRODUCTION_BASE='https://manabitane.jp/kanken/';
export const PRODUCTION_COMMIT='4b2b0c304d06f51306657317bab6cbb1aabc5fc6';
export const SAMPLE_PATHS=['index.html','sw.js','manifest.json','data/grades.json','js/views/grades.js','js/store.js','data/kanji4.json','data/grades/10/kanji.json','data/grades/2/questions/q_yomi.json','data/strokes/manifest.json','ATTRIBUTION.md'];
export const EXCLUDED_PATHS=['upper/learn.html','tools/extended-preview/index.html','gas/Code.gs'];
const hash=b=>createHash('sha256').update(b).digest('hex');
const safe=p=>typeof p==='string'&&p.length<=250&&p.split('/').every(s=>/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(s));
export function pinnedManifest(bytes){
 if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>512*1024)throw Error('固定台帳のサイズ不正');
 const m=JSON.parse(bytes.toString('utf8'));
 if(m.version!==1||m.cache!=='29'||!Array.isArray(m.files)||!m.files.length||!Number.isSafeInteger(m.totalBytes)||m.totalBytes<0)throw Error('固定v29台帳の形式不正');
 const rows=new Map();
 for(const f of m.files){
  if(!safe(f.path)||f.path==='release-manifest.json'||rows.has(f.path)||f.path.startsWith('upper/')||!Number.isSafeInteger(f.bytes)||f.bytes<0||f.bytes>32*1024*1024||!/^[a-f0-9]{64}$/.test(f.sha256))throw Error('固定台帳のファイル不正');
  rows.set(f.path,f);
 }
 if([...rows.values()].reduce((n,r)=>n+r.bytes,0)!==m.totalBytes)throw Error('固定台帳の容量不一致');
 return {manifest:m,rows,sha256:hash(bytes)};
}
async function request(path,fetcher,inspect){
 if(!safe(path))throw Error('不正な配信パス');
 const url=new URL(path,PRODUCTION_BASE);
 if(url.origin!==new URL(PRODUCTION_BASE).origin||!url.href.startsWith(PRODUCTION_BASE))throw Error('配信先の境界不正');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const r=await fetcher(url.href,{method:'GET',redirect:'manual',credentials:'omit',cache:'no-store',headers:{'Cache-Control':'no-cache'},signal:controller.signal});
  return await inspect(r);
 }finally{clearTimeout(timer);}
}
async function boundedBytes(r,max){
 const reader=r.body?.getReader();if(!reader)return Buffer.alloc(0);
 const chunks=[];let length=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>max){await reader.cancel();throw Error('応答サイズが固定台帳を超過');}chunks.push(Buffer.from(value));}
 }finally{reader.releaseLock();}
 return Buffer.concat(chunks,length);
}
async function verifyFile(path,expected,fetcher){
 const row={path,expectedBytes:expected.bytes,expectedSha256:expected.sha256};
 try{return await request(path,fetcher,async r=>{
  if(r.status!==200){await r.body?.cancel();return {...row,httpStatus:r.status,status:'blocked',reason:'HTTP 200でない（リダイレクトも拒否）'};}
  const bytes=await boundedBytes(r,expected.bytes+1),actual=hash(bytes);
  return {...row,httpStatus:r.status,actualBytes:bytes.length,actualSha256:actual,status:bytes.length===expected.bytes&&actual===expected.sha256?'match':'mismatch'};
 });}catch(e){return {...row,status:'blocked',reason:e?.name==='AbortError'?'応答タイムアウト':'通信または応答検証に失敗'};}
}
async function verifyExcluded(path,fetcher){
 try{return await request(path,fetcher,async r=>{await r.body?.cancel();return {path,httpStatus:r.status,status:[404,410].includes(r.status)?'absent':r.status===200?'unexpected-present':'blocked'};});}
 catch{return {path,status:'blocked',reason:'除外パスの確認に失敗'};}
}
export async function probeProduction({manifestBytes,mode='sample',samplePaths=SAMPLE_PATHS,fetcher=fetch,now=()=>new Date().toISOString()}){
 const {rows,sha256}=pinnedManifest(manifestBytes);
 if(!['sample','all'].includes(mode)||!Array.isArray(samplePaths)||!samplePaths.length||new Set(samplePaths).size!==samplePaths.length||samplePaths.some(p=>!rows.has(p)))throw Error('確認対象の指定不正');
 const paths=mode==='all'?[...rows.keys()]:samplePaths;
 const report={version:1,releaseAllowed:false,sourceCommit:PRODUCTION_COMMIT,host:PRODUCTION_BASE,mode,checkedAt:now(),expectedManifestSha256:sha256,expectedFiles:rows.size,selectedFiles:paths.length,manifest:null,files:[],excluded:[],status:'blocked'};
 report.manifest=await verifyFile('release-manifest.json',{bytes:manifestBytes.length,sha256},fetcher);
 // 異なる版やアクセス不能のホストには、以後の大量リクエストを送らない。
 if(report.manifest.status!=='match'){report.reason='固定公開台帳を確認できない';return report;}
 for(const path of paths){
  const r=await verifyFile(path,rows.get(path),fetcher);report.files.push(r);
  if(r.status!=='match'){report.reason='配信ファイルの不一致または取得不能';break;}
 }
 if(report.files.length!==paths.length||report.files.some(r=>r.status!=='match'))return report;
 for(const path of EXCLUDED_PATHS)report.excluded.push(await verifyExcluded(path,fetcher));
 if(report.excluded.some(r=>r.status!=='absent')){report.reason='非配信パスを確認できない';return report;}
 report.status=mode==='all'?'full-match':'sample-match';
 return report;
}
