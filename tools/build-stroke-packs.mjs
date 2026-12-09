// KanjiVG固定版の筆順資料を級単位で安全に取り込む。Node標準機能とGitのみ。
import {readFile,mkdir,writeFile,rename,rm,stat} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {SOURCE_REVISION,SCHOOL_COUNTS,packPaths,validateStrokeManifest,createStrokeIndex,sourceStart} from '../js/stroke-reference.js';
const root=fileURLToPath(new URL('../',import.meta.url)),cache=join(root,'tools','.cache','kanjivg');
const metadata={source:'KanjiVG',copyright:'Copyright (C) 2009/2010/2011 Ulrich Apel',revision:SOURCE_REVISION,release:'r20250816',url:'https://kanjivg.tagaini.net/',license:'CC BY-SA 3.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/3.0/',viewBox:109,adaptation:'Extracted path data in original stroke order; no geometry changes.'};
const args=process.argv.slice(2);
if(args.some(a=>a!=='--fetch'&&a!=='--check'&&!/^--grades=(?:10|[5-9])(?:,(?:10|[5-9]))*$/.test(a)))throw Error('usage: node tools/build-stroke-packs.mjs [--fetch] [--grades=8,7,6,5] [--check]');
if(args.includes('--fetch')&&args.includes('--check'))throw Error('--check は通信・書込みを行いません');
const json=async path=>JSON.parse(await readFile(join(root,path),'utf8'));
const exists=async path=>stat(path).then(()=>true,()=>false);
const git=(argv,encoding)=>execFileSync('git',['-C',cache,...argv],{encoding,maxBuffer:2*1024*1024,windowsHide:true});
const manifest=validateStrokeManifest(await json('data/strokes/manifest.json'));
const masterFor=async grade=>{const data=await json('data/grades/'+grade+'/kanji.json');return Array.isArray(data)?data:data.items||data.kanji;};
const counts=index=>({characters:index.items.length,strokes:index.items.reduce((sum,x)=>sum+x.strokes.length,0)});
async function checkLocal(){
 for(const record of manifest.grades){
  const master=await masterFor(record.grade),packs=await Promise.all(record.paths.map(json));
  const index=createStrokeIndex(packs,master,record.grade),actual=counts(index);
  if(actual.characters!==record.characters||actual.strokes!==record.strokes)throw Error('台帳と集計の不一致：'+record.grade);
  process.stdout.write(record.grade+'級 '+actual.characters+'字 / '+actual.strokes+'画\n');
 }
}
function extract(char,expected){
 const hex=char.codePointAt(0).toString(16).padStart(5,'0'),sourcePath='kanji/'+hex+'.svg';
 const raw=git(['show',SOURCE_REVISION+':'+sourcePath]),xml=raw.toString('utf8');
 const sha=git(['rev-parse',SOURCE_REVISION+':'+sourcePath],'utf8').trim();
 const actual=createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
 if(actual!==sha||!xml.includes('id="kvg:StrokePaths_'+hex+'"')||!xml.includes('id="kvg:'+hex+'" kvg:element="'+char+'"')||!xml.includes('viewBox="0 0 109 109"'))throw Error('原資料不一致：'+char);
 const strokes=[...xml.matchAll(/<path\b[^>]*\/>/g)].map(m=>{const s=m[0];return {id:s.match(/\bid="([^"]+)"/)?.[1],d:s.match(/\bd="([^"]+)"/)?.[1]};});
 if(strokes.length!==expected||strokes.some((s,i)=>s.id!=='kvg:'+hex+'-s'+(i+1)))throw Error('原資料と画数が不一致：'+char);
 for(const [i,s] of strokes.entries()){
  try{sourceStart(s.d);}catch(error){throw Error(char+' '+sourcePath+' 第'+(i+1)+'画：'+error.message+' / '+JSON.stringify(s.d));}
 }
 return {char,strokes:strokes.map(s=>s.d),sourcePath,blobSha:sha};
}
async function writeAtomic(path,content){
 const target=join(root,path),tmp=target+'.tmp-'+process.pid;
 try{await writeFile(tmp,JSON.stringify(content,null,2)+'\n',{flag:'wx'});await rename(tmp,target);}
 finally{await rm(tmp,{force:true});}
}
async function build(){
 await checkLocal();
 if(args.includes('--check'))return;
 const arg=args.find(a=>a.startsWith('--grades='));
 const grades=arg?arg.slice(9).split(',').map(Number):[8,7,6,5];
 if(new Set(grades).size!==grades.length)throw Error('級が重複しています');
 const existing=new Set(manifest.grades.map(r=>r.grade));
 const pending=grades.filter(g=>!existing.has(g));
 if(!pending.length){process.stdout.write('指定級はすべて収録済みです\n');return;}
 if(!await exists(cache)){
  if(!args.includes('--fetch'))throw Error('原資料がありません。--fetch を付けて再実行してください。');
  await mkdir(join(root,'tools','.cache'),{recursive:true});
  execFileSync('git',['clone','--depth','1','--no-checkout','--branch','r20250816','https://github.com/KanjiVG/kanjivg.git',cache],{stdio:'inherit',windowsHide:true});
 }
 if(git(['rev-parse','HEAD'],'utf8').trim()!==SOURCE_REVISION)throw Error('KanjiVGの固定版が一致しません。');
 const ready=[];
 // 指定された全級をメモリ内で検証するまで、一切データを書き換えない。
 for(const grade of pending){
  const master=await masterFor(grade);
  if(master.length!==SCHOOL_COUNTS[grade])throw Error('配当字数が不一致：'+grade);
  const rows=master.map(x=>extract(x.char,x.strokes)),paths=packPaths(grade);
  const packs=paths.map((_,i)=>({metadata,items:rows.slice(i*16,(i+1)*16),missing:[]}));
  const index=createStrokeIndex(packs,master,grade),record={grade,...counts(index),paths};
  ready.push({record,packs});
 }
 const next=validateStrokeManifest({...manifest,grades:[...manifest.grades,...ready.map(x=>x.record)].sort((a,b)=>b.grade-a.grade)});
 // 既存の収録済み級は上書きしない。台帳の更新は全パック保存・再読込の後だけ。
 for(const {record,packs} of ready){
  for(let i=0;i<record.paths.length;i++){
   const path=record.paths[i];
   if(await exists(join(root,path))){
    if(JSON.stringify(await json(path))!==JSON.stringify(packs[i]))throw Error('未登録の既存パックが異なります：'+path);
   }else await writeAtomic(path,packs[i]);
  }
  const readBack=await Promise.all(record.paths.map(json)),index=createStrokeIndex(readBack,await masterFor(record.grade),record.grade);
  if(counts(index).strokes!==record.strokes)throw Error('保存後の画数が不一致：'+record.grade);
 }
 await writeAtomic('data/strokes/manifest.json',next);
 for(const {record} of ready)process.stdout.write('追加 '+record.grade+'級：'+record.characters+'字 / '+record.strokes+'画\n');
}
await build();
