// 合成HTTP応答だけで固定URL・台帳照合・失敗時の安全停止を検証。実ホストへの通信はしない。
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PRODUCTION_BASE,PRODUCTION_COMMIT,EXCLUDED_PATHS,pinnedManifest,probeProduction} from './lib/production-host-probe.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const entries=new Map([['index.html',Buffer.from('synthetic html')],['sw.js',Buffer.from('synthetic worker')]]);
const manifest={version:1,cache:'29',files:[...entries].map(([path,b])=>({path,bytes:b.length,sha256:hash(b)})),totalBytes:[...entries.values()].reduce((n,b)=>n+b.length,0)};
const manifestBytes=Buffer.from(JSON.stringify(manifest)),options={manifestBytes,samplePaths:['index.html'],now:()=> '2026-12-11T00:00:00.000Z'};
function fixture(overrides={}){
 const calls=[];
 const fetcher=async (url,opts)=>{
  assert.ok(url.startsWith(PRODUCTION_BASE));assert.equal(opts.method,'GET');assert.equal(opts.redirect,'manual');assert.equal(opts.credentials,'omit');assert.equal(opts.cache,'no-store');assert.ok(opts.signal);
  const path=url.slice(PRODUCTION_BASE.length);calls.push(path);
  if(Object.prototype.hasOwnProperty.call(overrides,path)){
   const response=overrides[path];if(response instanceof Error)throw response;return response;
  }
  if(path==='release-manifest.json')return new Response(manifestBytes);
  if(entries.has(path))return new Response(entries.get(path));
  assert.ok(EXCLUDED_PATHS.includes(path));return new Response(null,{status:404});
 };
 return {calls,fetcher};
}
let f=fixture(),r=await probeProduction({...options,fetcher:f.fetcher});
assert.equal(r.status,'sample-match');assert.equal(r.releaseAllowed,false);assert.equal(r.sourceCommit,PRODUCTION_COMMIT);assert.deepEqual(f.calls,['release-manifest.json','index.html',...EXCLUDED_PATHS]);assert.equal(r.files.length,1);
f=fixture();r=await probeProduction({...options,mode:'all',fetcher:f.fetcher});assert.equal(r.status,'full-match');assert.deepEqual(f.calls,['release-manifest.json','index.html','sw.js',...EXCLUDED_PATHS]);
for(const bad of [new Response('different'),new Response(null,{status:301,headers:{location:'https://other.example/'}}),new Response(null,{status:403}),new Error('synthetic network error')]){
 f=fixture({'release-manifest.json':bad});r=await probeProduction({...options,mode:'all',fetcher:f.fetcher});assert.equal(r.status,'blocked');assert.deepEqual(f.calls,['release-manifest.json']);
}
for(const bad of [new Response('wrong bytes'),new Response('x'.repeat(30000)),new Response(null,{status:404})]){
 f=fixture({'index.html':bad});r=await probeProduction({...options,mode:'all',fetcher:f.fetcher});assert.equal(r.status,'blocked');assert.deepEqual(f.calls,['release-manifest.json','index.html']);
}
for(const bad of [new Response('unexpected page'),new Response(null,{status:302,headers:{location:'https://other.example/'}}),new Response(null,{status:403})]){
 f=fixture({[EXCLUDED_PATHS[0]]:bad});r=await probeProduction({...options,fetcher:f.fetcher});assert.equal(r.status,'blocked');assert.ok(r.excluded.some(x=>x.status!=='absent'));
}
for(const bad of ['../other','/root','https://other.example/a','upper/learn.html','data/%2e%2e/a','a?x=1']){
 const broken={...manifest,files:[{...manifest.files[0],path:bad},manifest.files[1]]};assert.throws(()=>pinnedManifest(Buffer.from(JSON.stringify(broken))));
}
assert.throws(()=>pinnedManifest(Buffer.from(JSON.stringify({...manifest,totalBytes:1}))));
await assert.rejects(()=>probeProduction({...options,samplePaths:['../other'],fetcher:fixture().fetcher}));
console.log('PRODUCTION HOST PROBE PASS: synthetic HTTP only; exact bytes, sample/full distinction, redirect and access failure, excluded paths, fail-closed; actual host pending');
