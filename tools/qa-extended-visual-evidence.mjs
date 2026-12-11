// 自動検査済みのPDF・PNGを全件整理し、手作業での目視・実寸試し刷りを支援する。
import assert from 'node:assert/strict';
import {readFile,readdir,lstat,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {evidenceRoot,checkVisualBytes} from './lib/visual-evidence.mjs';
const readiness=JSON.parse(await readFile(resolve(evidenceRoot,'../integrated-readiness.json'),'utf8'));
assert.equal(readiness.releaseAllowed,false);assert.match(readiness.sourceCommit,/^[a-f0-9]{40}$/);
assert.equal(readiness.gates.packageIntegrity,'passed');
const spec={'integrated-ui':{png:16,pdf:0,pages:0},'pocket-cards':{png:54,pdf:13,pages:27},'study-pack':{png:8,pdf:4,pages:4},'worksheet':{png:40,pdf:5,pages:20}};
assert.deepEqual((await readdir(evidenceRoot)).sort(),Object.keys(spec).sort(),'検査資料の分類不一致');
const files=[],tasks=[];
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const csv=s=>'"'+String(s).replace(/"/g,'""')+'"';
for(const [group,expected] of Object.entries(spec)){
 const path=join(evidenceRoot,group),st=await lstat(path);assert.ok(st.isDirectory()&&!st.isSymbolicLink());
 const names=(await readdir(path)).sort(),records=[];let pages=0;
 for(const name of names){
  const full=join(path,name),stat=await lstat(full);assert.ok(stat.isFile()&&!stat.isSymbolicLink(),name);
  const bytes=await readFile(full);checkVisualBytes(name,bytes);
  const item={path:group+'/'+name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),kind:name.endsWith('.pdf')?'pdf':'png'};
  if(item.kind==='pdf'){
   const info=execFileSync('pdfinfo',[full],{encoding:'utf8',env:{...process.env,LC_ALL:'C'}});
   item.pages=Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);assert.ok(Number.isInteger(item.pages)&&item.pages>0);
   pages+=item.pages;
   for(const mode of ['color','gray']){
    const prefix=name.slice(0,-4)+'-'+mode+'-';
    const indices=names.filter(n=>n.startsWith(prefix)&&n.endsWith('.png')).map(n=>Number(n.slice(prefix.length,-4))).sort((a,b)=>a-b);
    assert.deepEqual(indices,Array.from({length:item.pages},(_,i)=>i+1),name+' '+mode+' page mapping');
   }
   tasks.push({category:'physical-print',path:item.path,checks:'A4・倍率100%・余白・改ページ・折り位置・文字の見え方'});
  }else{
   item.width=bytes.readUInt32BE(16);item.height=bytes.readUInt32BE(20);
   tasks.push({category:group==='integrated-ui'?'screen':'print-visual',path:item.path,checks:group==='integrated-ui'?'文字切れ・重なり・ボタン・可読性・誤解を招く表示':'文字欠け・豆腐文字・位置・罫線・白黒判読性'});
  }
  files.push(item);records.push(item);
 }
 assert.equal(records.filter(r=>r.kind==='png').length,expected.png,group+' PNG count');
 assert.equal(records.filter(r=>r.kind==='pdf').length,expected.pdf,group+' PDF count');
 assert.equal(pages,expected.pages,group+' page count');
 if(group==='integrated-ui'){
  const wanted=[320,390,768,1440].flatMap(w=>['grade-menu','grade-menu-upper','pre1-home','one-home'].map(n=>n+'-'+w+'.png')).sort();
  assert.deepEqual(names,wanted);
  for(const r of records){assert.equal(r.width,Number(r.path.match(/-(\d+)\.png$/)[1]));assert.equal(r.height,844);}
 }
}
const groupsHtml=Object.keys(spec).map(group=>{
 const rows=files.filter(f=>f.path.startsWith(group+'/'));
 return '<section><h2>'+escape(group)+'</h2><div class="grid">'+rows.map(f=>{
  const path=escape(f.path),label=escape(f.path.split('/').pop());
  return '<article>'+(f.kind==='png'?'<a href="'+path+'"><img src="'+path+'" alt="'+label+'" loading="lazy"></a>':'<a class="pdf" href="'+path+'">PDFを開く（'+f.pages+'ページ）</a>')+'<p>'+label+'</p><small>目視・実寸確認：未確認</small></article>';
 }).join('')+'</div></section>';
}).join('');
const html='<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>漢検まなび帖｜検査資料（未承認）</title><style>*{box-sizing:border-box}body{max-width:1200px;margin:auto;padding:20px;font:16px/1.65 system-ui,sans-serif;background:#f8f6ef;color:#182b3b}h1{font-size:1.6rem}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px}article{border:1px solid #aaa;border-radius:10px;background:white;padding:12px;overflow-wrap:anywhere}img{width:100%;height:220px;object-fit:contain;background:#eee}.pdf{display:block;padding:12px;background:#e8edf4}small{color:#555}a{color:#174c78}</style></head><body><h1>公開前の目視確認資料</h1><p>開発限定・未承認。実機・人的校閲・印刷の承認ではありません。合成記録を用いたChrome検査画像です。</p><p>対象コミット：'+escape(readiness.sourceCommit)+'</p><p><a href="manual-check.csv">確認結果記入用CSV</a> ｜ <a href="evidence-manifest.json">証拠台帳</a></p>'+groupsHtml+'</body></html>';
const report={version:1,releaseAllowed:false,sourceCommit:readiness.sourceCommit,integratedManifestSha256:readiness.staging.manifestSha256,status:'visual-review-pending',files,counts:{screens:16,pdfs:22,a4Pages:51,printRasters:102},manualReview:'pending',physicalDevices:'pending'};
const header=['id','category','file','checks','status','reviewer','notes'];
const body=tasks.map((r,i)=>['QA-'+String(i+1).padStart(3,'0'),r.category,r.path,r.checks,'pending','',''].map(csv).join(','));
await writeFile(join(evidenceRoot,'manual-check.csv'),'\uFEFF'+[header.map(csv).join(','),...body].join('\r\n')+'\r\n',{flag:'wx'});
await writeFile(join(evidenceRoot,'evidence-manifest.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
await writeFile(join(evidenceRoot,'index.html'),html,{flag:'wx'});
console.log('VISUAL EVIDENCE INVENTORY PASS '+JSON.stringify({sourceCommit:report.sourceCommit,counts:report.counts,manualTasks:tasks.length,releaseAllowed:false,visualReview:'pending'}));
