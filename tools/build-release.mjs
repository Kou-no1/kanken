// 許可リスト方式の静的配信候補を作成。公開・push・本番ファイル操作はしない。
import {readFile,writeFile,mkdir,stat,readdir,lstat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,posix,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {validateStrokeManifest} from '../js/stroke-reference.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const target=resolve(root,'tools/out/release-site');
const json=async p=>JSON.parse(await readFile(resolve(root,p),'utf8'));
const allowedSource=new Set(['upper-context-drafts.json','upper-usage-drafts.json','supplemental-vocab-drafts.json','supplemental-context-drafts.json','upper-reference-readings.json','manifest.json','school_manifest.json','README.md']);
function allowed(p){
 if(typeof p!=='string'||p!==posix.normalize(p)||p.startsWith('/')||p.split('/').some(x=>x.startsWith('.')))return false;
 if(['index.html','manifest.json','sw.js','ATTRIBUTION.md'].includes(p))return true;
 if(/^css\/[a-z0-9-]+\.css$/.test(p)||/^js\/(?:views\/)?[a-z0-9-]+\.js$/.test(p))return true;
 if(/^data\/(?:kanji4|steps|exam_config|exceptions|config|grades|titles)\.json$/.test(p)||/^data\/questions\/q_[A-Za-z0-9_]+\.json$/.test(p))return true;
 if(/^data\/grades\/(?:10|[2-9]|2\.5)\/(?:kanji|base|steps|config|titles|coverage|exam_config|questions\/q_[A-Za-z0-9_]+)\.json$/.test(p))return true;
 if(/^data\/strokes\/(?:README\.md|manifest\.json|grade(?:10|[5-9])-\d{2}\.json)$/.test(p))return true;
 return p.startsWith('data/source/')&&allowedSource.has(p.slice('data/source/'.length));
}
const paths=new Set(['index.html','sw.js']);
function add(p){if(!allowed(p))throw Error('配信許可リスト外: '+p);paths.add(p);}
const sw=await readFile(resolve(root,'sw.js'),'utf8'),shell=sw.match(/const APP_SHELL\s*=\s*\[([\s\S]*?)\];/);
if(!shell)throw Error('APP_SHELL未検出');
for(const m of shell[1].matchAll(/['"](\.\/[^'"]*)['"]/g))add(m[1]==='./'?'index.html':m[1].slice(2));
const registry=await json('data/grades.json'),grades=registry.grades;
if(grades.length!==10||grades.some(g=>g.grade<2)||new Set(grades.map(g=>g.grade)).size!==10)throw Error('通常級の台帳が不正');
for(const g of grades){
 const dir=g.dataRoot.slice(2);
 if(dir!==(g.grade===4?'data':'data/grades/'+g.grade))throw Error('級の配信先が不正');
 const config=await json(dir+'/config.json');
 if(config.gasUrl!==''||config.syncToken!=='')throw Error('既定同期設定に値が含まれています: '+dir);
 const exam=await json(dir+'/exam_config.json');
 if(g.grade!==4){
  for(const name of [g.masterFile,'base.json','steps.json','config.json','titles.json','coverage.json','exam_config.json'])add(dir+'/'+name);
  for(const field of [...exam.fields,...(exam.supplementalFields||[])])add(dir+'/questions/q_'+field.id+'.json');
  if(g.diagnostic.enabled)add(dir+'/questions/q_yomi_base.json');
 }
}
const strokeManifest=validateStrokeManifest(await json('data/strokes/manifest.json'));
if(strokeManifest.grades.reduce((n,g)=>n+g.characters,0)!==1026)throw Error('筆順未収録');
for(const g of strokeManifest.grades)for(const path of g.paths)add(path);
for(const p of ['data/source/manifest.json','data/source/school_manifest.json','data/source/README.md','data/source/upper-reference-readings.json'])add(p);
// 相対JS/CSS/HTMLの参照先と帰属表示の相対リンクを静的検査する。
for(const p of [...paths]){
 const s=await lstat(resolve(root,p));if(!s.isFile()||s.isSymbolicLink())throw Error('通常ファイルではありません: '+p);
 if(p.endsWith('.js')){
  const code=await readFile(resolve(root,p),'utf8');
  for(const m of code.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"](\.{1,2}\/[^'"]+\.js)['"]/g)){
   const dep=posix.normalize(posix.join(posix.dirname(p),m[1]));
   if(!paths.has(dep))throw Error('未収録モジュール: '+p+' -> '+dep);
  }
 }
}
const html=await readFile(resolve(root,'index.html'),'utf8');
for(const m of html.matchAll(/(?:href|src)="(\.\/[^"]+)"/g))if(!paths.has(m[1].slice(2)))throw Error('未収録HTML参照: '+m[1]);
const attribution=await readFile(resolve(root,'ATTRIBUTION.md'),'utf8');
for(const m of attribution.matchAll(/\]\((data\/[^)]+)\)/g))if(!paths.has(m[1]))throw Error('出典リンク欠損: '+m[1]);
const entries=[];
for(const p of [...paths].sort()){
 const bytes=await readFile(resolve(root,p));entries.push({path:p,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
const manifest={_comment:'配信候補のファイル台帳。開発用ソース・校閲画面を含まない。',version:1,cache:sw.match(/CACHE_NAME = .*?v(\d+)/)?.[1],files:entries,totalBytes:entries.reduce((n,e)=>n+e.bytes,0)};
if(process.argv.slice(2).some(a=>a!=='--build'&&a!=='--check'))throw Error('usage: node tools/build-release.mjs [--check|--build]');
if(process.argv.includes('--build')){
 await mkdir(dirname(target),{recursive:true});
 // 既存出力は上書き・削除しない。
 await mkdir(target);
 for(const e of entries){const file=resolve(target,e.path);await mkdir(dirname(file),{recursive:true});await writeFile(file,await readFile(resolve(root,e.path)),{flag:'wx'});}
 await writeFile(resolve(target,'release-manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 await writeFile(resolve(target,'.nojekyll'),'');
 for(const e of entries){const b=await readFile(resolve(target,e.path));if(createHash('sha256').update(b).digest('hex')!==e.sha256)throw Error('コピー不一致: '+e.path);}
 async function walk(dir){let results=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=resolve(dir,e.name);if(e.isDirectory())results.push(...await walk(p));else results.push(p.slice(target.length+1).split(sep).join('/'));}return results;}
 const actual=(await walk(target)).sort(),expected=[...paths,'release-manifest.json','.nojekyll'].sort();
 if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('配信ファイル集合不一致');
}
process.stdout.write('RELEASE ASSETS '+JSON.stringify({files:entries.length,bytes:manifest.totalBytes,grades:grades.length,strokes:1026,cache:manifest.cache,build:process.argv.includes('--build')})+'\n');
