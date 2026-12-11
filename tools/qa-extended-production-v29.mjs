// 固定公開コミットから取り出した実ファイルを、当時の配信台帳と照合する。
import assert from 'node:assert/strict';
import {readFile,readdir,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,sep,posix} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url)),site=resolve(root,'tools/out/production-v29'),checkout=resolve(root,'tools/.cache/production-v29-checkout');
const expectedCommit='4b2b0c304d06f51306657317bab6cbb1aabc5fc6';
assert.equal(execFileSync('git',['-C',checkout,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),expectedCommit);
const manifest=JSON.parse(await readFile(resolve(site,'release-manifest.json'),'utf8'));
assert.equal(manifest.cache,'29');assert.equal(manifest.files.length,323);assert.equal(manifest.totalBytes,21156550);
const paths=new Set();let total=0;
for(const f of manifest.files){
 assert.ok(typeof f.path==='string'&&f.path===posix.normalize(f.path)&&!f.path.startsWith('/')&&!f.path.includes('\\')&&f.path.split('/').every(p=>p&&!p.startsWith('.'))&&!paths.has(f.path));
 const p=resolve(site,f.path),stat=await lstat(p);assert.ok(stat.isFile()&&!stat.isSymbolicLink());
 const bytes=await readFile(p);assert.equal(bytes.length,f.bytes,f.path);assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256,f.path);
 total+=bytes.length;paths.add(f.path);
}
assert.equal(total,manifest.totalBytes);
async function walk(dir){
 const out=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=resolve(dir,e.name);if(e.isDirectory())out.push(...await walk(p));else{assert.ok(e.isFile());out.push(p.slice(site.length+1).split(sep).join('/'));}}
 return out;
}
assert.deepEqual((await walk(site)).sort(),[...paths,'release-manifest.json','.nojekyll'].sort());
assert.ok((await readFile(resolve(site,'sw.js'),'utf8')).includes('v29'));
assert.ok(![...paths].some(p=>p.startsWith('upper/')));
console.log('PINNED PRODUCTION V29 VERIFIED '+JSON.stringify({commit:expectedCommit,files:paths.size,bytes:total,cache:manifest.cache}));
