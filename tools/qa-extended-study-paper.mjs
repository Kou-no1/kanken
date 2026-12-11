// Chromeによる画面・印刷ページ検証。ページ数検査には pdfinfo（Poppler）が必要。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const dir=await mkdtemp(join(tmpdir(),'kanken-paper-'));
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
try{
 for(const grade of ['pre1','one']){
  await send('Page.navigate',{url:base+'tools/extended-preview/learn.html?grade='+grade});
  await wait('!!document.querySelector("[data-study-paper]")');
  const saved=await ev('JSON.stringify(Object.entries(localStorage).sort())');
  for(const width of [320,390,768,1440]){
   await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);
   assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));
  }
  await click('[data-paper-mode=again]');assert.equal(await ev('document.querySelector("[data-paper-part=questions]").disabled'),true);
  await click('[data-paper-mode=basic]');await click('[data-paper-domain=write]');await click('[data-paper-count="20"]');
  // 開く先のHTMLを取得し、実ブラウザの同一検証タブに表示して印刷する。
  await ev('window.open=()=>({opener:window,document:{open(){},write(s){window.__paperHtml=s;},close(){},getElementById(){return {addEventListener(){}};}},focus(){},close(){},print(){}})');
  const htmls={};
  for(const part of ['questions','answers','both']){
   await click('[data-paper-part='+part+']');
   htmls[part]=await ev('window.__paperHtml');
   assert.ok(htmls[part].includes('A4 portrait'));
  }
  const code=h=>h.match(/セット ([0-9A-F]{8})/)[1];
  assert.equal(code(htmls.questions),code(htmls.answers));
  assert.equal(JSON.stringify(await ev('Object.entries(localStorage).sort()')),saved);
  const frame=(await send('Page.getFrameTree')).frameTree.frame.id;
  for(const part of ['questions','answers','both']){
   await send('Page.setDocumentContent',{frameId:frame,html:htmls[part]});
   await wait('!!document.querySelector(".paper-page")');
   assert.equal(await ev('document.querySelectorAll(".paper-page").length'),part==='both'?8:4);
   if(part==='questions')assert.equal(await ev('document.querySelectorAll(".solution").length'),0);
   if(part==='answers')assert.equal(await ev('document.querySelectorAll(".question").length'),0);
   const pdf=await send('Page.printToPDF',{preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false});
   const file=join(dir,grade+'-'+part+'.pdf');await writeFile(file,Buffer.from(pdf.data,'base64'));
   const info=execFileSync('pdfinfo',[file],{encoding:'utf8'});
   const pages=Number(info.match(/^Pages:\s+(\d+)$/m)?.[1]);
   assert.equal(pages,part==='both'?8:4,'A4 page count '+grade+' '+part);
  }
 }
 assert.deepEqual(errors,[]);
 console.log('STUDY PAPER BROWSER PASS: both grades, four widths, separate A4 printing and preserved storage');
}finally{await b.close();await rm(dir,{recursive:true,force:true});}
