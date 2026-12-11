// 目視確認用の証拠をリポジトリ内・配信ツリー外にのみ保存。既定は保存しない。
import assert from 'node:assert/strict';
import {mkdir,readdir,lstat,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
export const evidenceRoot=fileURLToPath(new URL('../out/visual-evidence/',import.meta.url));
const groups=new Set(['integrated-ui','pocket-cards','study-pack','worksheet']);
const filename=/^[a-z0-9][a-z0-9-]*\.(?:pdf|png)$/;
const pngMagic=Buffer.from([137,80,78,71,13,10,26,10]);
export async function openVisualGroup(group){
 if(process.env.KANKEN_VISUAL_EVIDENCE!=='1')return null;
 if(!groups.has(group))throw Error('検査資料の分類不正');
 await mkdir(evidenceRoot,{recursive:true});
 const root=await lstat(evidenceRoot);assert.ok(root.isDirectory()&&!root.isSymbolicLink());
 const path=resolve(evidenceRoot,group);
 await mkdir(path); // 既存の検査資料を上書きしない。
 return path;
}
export function checkVisualBytes(name,bytes){
 assert.ok(filename.test(name)&&Buffer.isBuffer(bytes)&&bytes.length>1000,'検査資料の名前・内容不正 '+name);
 if(name.endsWith('.png')){
  assert.ok(bytes.subarray(0,8).equals(pngMagic)&&bytes.toString('ascii',12,16)==='IHDR',name);
  assert.ok(bytes.readUInt32BE(16)>0&&bytes.readUInt32BE(20)>0,name);
 }else assert.ok(bytes.subarray(0,5).toString('ascii')==='%PDF-',name);
}
export async function keepPrintEvidence(group,dir){
 const target=await openVisualGroup(group);if(!target)return;
 const files=(await readdir(dir)).sort();assert.ok(files.length);
 for(const name of files){
  assert.ok(filename.test(name),name);
  const source=join(dir,name),st=await lstat(source);assert.ok(st.isFile()&&!st.isSymbolicLink(),name);
  const bytes=await readFile(source);checkVisualBytes(name,bytes);
  await writeFile(join(target,name),bytes,{flag:'wx'});
 }
 console.log('VISUAL PRINT EVIDENCE '+group+' '+files.length+' files; visual and physical review pending');
}
export async function keepScreenEvidence(target,name,send,evaluate,width,height){
 if(!target)return;
 assert.ok(filename.test(name)&&name.endsWith('.png'));
 await evaluate('document.fonts.ready.then(()=>true)');
 await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
 const result=await send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
 const bytes=Buffer.from(result.data,'base64');checkVisualBytes(name,bytes);
 assert.equal(bytes.readUInt32BE(16),width,name+' width');assert.equal(bytes.readUInt32BE(20),height,name+' height');
 await writeFile(join(target,name),bytes,{flag:'wx'});
}
