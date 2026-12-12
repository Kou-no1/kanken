// 配信版と旧公開版の取り違え、未一致のままの走査、内部ファイル混入を合成応答で検証する。
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PRODUCTION_BASE,SAMPLE_PATHS,EXCLUDED_PATHS,parseReleaseManifest,probeProductionRelease} from './qa-extended-production-release-host.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const assets=new Map([...SAMPLE_PATHS,'.nojekyll'].map(path=>[path,Buffer.from(path==='.nojekyll'?'':path)]));
const files=[...assets].map(([path,bytes])=>({path,bytes:bytes.length,sha256:hash(bytes)}));
const manifest={version:1,cache:'32',releaseStatus:'public-self-check',releaseAllowed:true,sourceCommit:'a'.repeat(40),files,totalBytes:files.reduce((n,f)=>n+f.bytes,0)};
const encode=m=>Buffer.from(JSON.stringify(m));
const bytes=encode(manifest),baseline=encode({...manifest,cache:'31'});
assert.equal(parseReleaseManifest(bytes).manifest.cache,'32');
assert.throws(()=>parseReleaseManifest(baseline),/invalid-release-manifest/);
assert.equal(parseReleaseManifest(baseline,{expectedCache:'31'}).manifest.cache,'31');
assert.throws(()=>parseReleaseManifest(bytes,{expectedCache:'31'}),/invalid-release-manifest/);
assert.throws(()=>parseReleaseManifest(bytes,{expectedCache:'99'}),/invalid-expected-cache/);
assert.throws(()=>parseReleaseManifest(encode({...manifest,releaseAllowed:false})),/invalid-release-manifest/);
for(const path of ['tools/private.js','gas/Code.gs','../outside','https://example.com/x','upper/review.html']){
 const extra={path,bytes:0,sha256:hash(Buffer.alloc(0))};
 assert.throws(()=>parseReleaseManifest(encode({...manifest,files:[...files,extra]})),/invalid-manifest-file/);
}
const calls=[];
const fetcher=async(url,options)=>{
 calls.push(url);
 assert.ok(url.startsWith(PRODUCTION_BASE));
 assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
 const path=url.slice(PRODUCTION_BASE.length);
 if(path==='release-manifest.json')return new Response(bytes);
 if(EXCLUDED_PATHS.includes(path))return new Response('',{status:404});
 assert.ok(assets.has(path));return new Response(assets.get(path));
};
const complete=await probeProductionRelease({manifestBytes:bytes,mode:'all',fetcher});
assert.equal(complete.status,'full-match');assert.equal(complete.files.length,files.length);
assert.equal(complete.excluded.length,EXCLUDED_PATHS.length);
assert.equal(calls.length,1+files.length+EXCLUDED_PATHS.length);
const stopped=[];
const mismatch=await probeProductionRelease({manifestBytes:bytes,mode:'all',fetcher:async url=>{stopped.push(url);return new Response(baseline);}});
assert.equal(mismatch.status,'blocked');assert.equal(mismatch.reason,'release-manifest-not-matched');
assert.deepEqual(stopped,[PRODUCTION_BASE+'release-manifest.json']);
const old=await probeProductionRelease({manifestBytes:baseline,expectedCache:'31',mode:'sample',fetcher:async(url,options)=>url.endsWith('release-manifest.json')?new Response(baseline):fetcher(url,options)});
assert.equal(old.status,'sample-match');assert.equal(old.cache,'31');
const exposed=await probeProductionRelease({manifestBytes:bytes,mode:'sample',fetcher:async(url,options)=>url.endsWith('gas/Code.gs')?new Response('private'):fetcher(url,options)});
assert.equal(exposed.status,'blocked');assert.equal(exposed.reason,'private-path-not-404');
console.log('PRODUCTION RELEASE HOST TEST PASS: v31/v32 guards, manifest-first requests, hashes and excluded paths');
