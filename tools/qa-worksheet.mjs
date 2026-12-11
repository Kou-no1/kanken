// 印刷用PDFの全ページを検査・ラスタライズ。出力は一時ディレクトリだけに保持する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
import {keepPrintEvidence} from './lib/visual-evidence.mjs';
import {mkdtemp,writeFile,readdir,stat,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const dir=await mkdtemp(join(tmpdir(),'kanken-worksheet-'));
const click=async(k,v)=>ev('document.querySelector('+JSON.stringify('[data-sheet-'+k+'="'+v+'"]')+').click()');
const size=async(width,height=850)=>{await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);};
const openGrade=async grade=>{
 await send('Emulation.setEmulatedMedia',{media:''});
 await send('Page.navigate',{url:base+'?grade='+grade+'#/worksheet'});
 await wait("!!document.querySelector('[data-sheet-mode=basic]')");
 await click('mode','basic');
};
async function printCheck(name,expected){
 await ev("(()=>{const d=document.querySelector('.worksheet-answers');if(d)d.open=true;})()");
 await send('Emulation.setEmulatedMedia',{media:'print'});
 await size(794,1123);
 await ev('document.fonts.ready.then(()=>true)');
 const result=await send('Page.printToPDF',{preferCSSPageSize:true,printBackground:false,displayHeaderFooter:false,scale:1});
 const file=join(dir,name+'.pdf');await writeFile(file,Buffer.from(result.data,'base64'));
 const info=execFileSync('pdfinfo',[file],{encoding:'utf8',env:{...process.env,LC_ALL:'C'}});
 const pages=Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);
 assert.equal(pages,expected,name+'：余分なページや欠落がない');
 const m=info.match(/^Page size:\s+([\d.]+) x ([\d.]+) pts/m);
 assert.ok(m&&Math.abs(Number(m[1])-595.28)<3&&Math.abs(Number(m[2])-841.89)<3,name+'：A4縦');
 for(let i=1;i<=pages;i++){
   const text=execFileSync('pdftotext',['-f',String(i),'-l',String(i),'-layout',file,'-'],{encoding:'utf8'});
   assert.ok(text.replace(/\s/g,'').length>30,name+'：空白ページ '+i);
 }
 for(const mode of ['color','gray']){
   const prefix=join(dir,name+'-'+mode);
   execFileSync('pdftoppm',['-r','100','-png',...(mode==='gray'?['-gray']:[]),file,prefix],{stdio:'pipe'});
   const rasters=(await readdir(dir)).filter(x=>x.startsWith(name+'-'+mode+'-')&&x.endsWith('.png'));
   assert.equal(rasters.length,pages);
   for(const p of rasters)assert.ok((await stat(join(dir,p))).size>1000,p+'：画像生成');
 }
 console.log('PRINT CHECK',name,pages,'A4 pages; text present; color/grayscale rendered; visual inspection pending');
 await send('Emulation.setEmulatedMedia',{media:''});
}
try{
 await size(1024);
 await openGrade(4);
 for(const limit of [5,10,20]){
  await click('limit',String(limit));
  await wait("document.querySelectorAll('.worksheet-problems li').length==="+limit);
  assert.equal(await ev("document.querySelectorAll('.worksheet-key-list li').length"),limit);
  assert.equal(await ev("document.querySelectorAll('.worksheet-paper').length"),2*Math.ceil(limit/5));
  assert.ok(await ev("Array.from(document.querySelectorAll('.worksheet-problems .worksheet-answer-space')).every(e=>!e.textContent.trim())"));
  assert.deepEqual(await ev("Array.from(document.querySelectorAll('.worksheet-problems .worksheet-number'),x=>x.textContent)"),await ev("Array.from(document.querySelectorAll('.worksheet-key-list .worksheet-number'),x=>x.textContent)"));
  await printCheck('grade4-mixed-'+limit,2*Math.ceil(limit/5));
 }
 for(const width of [320,390,768,1024]){
  await size(width);assert.ok(await ev("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"));
 }
 await click('answers','no');assert.equal(await ev("document.querySelectorAll('.worksheet-key').length"),0);
 await printCheck('grade4-questions-only-20',4);
 await openGrade(10);await click('field','kakitori');await click('limit','5');
 await wait("document.querySelectorAll('.worksheet-problems .worksheet-space-single').length===5");
 await printCheck('grade10-writing-5',2);
 assert.deepEqual(errors,[]);
 await keepPrintEvidence('worksheet',dir);
 console.log('WORKSHEET QA PASS: 5/10/20, grade 4 and 10, 4 widths, A4 and no blank pages, all PDF pages rendered');
}finally{await b.close();await rm(dir,{recursive:true,force:true});}
