// 実Chromeの表示とPDFページ数を検査。pdfinfo（Poppler）を使用する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const dir=await mkdtemp(join(tmpdir(),'kanken-booklet-'));
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
try{
 for(const grade of ['pre1','one']){
  await send('Page.navigate',{url:base+'tools/extended-preview/learn.html?grade='+grade});
  await wait('!!document.querySelector("[data-study-booklet] details")');
  const saved=await ev('JSON.stringify(Object.entries(localStorage).sort())');
  await ev('document.querySelector("[data-study-booklet] details").open=true');
  await wait('document.querySelector("[data-booklet-result]").textContent.includes("35 / 35問")');
  for(const width of [320,390,768,1440]){
   await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);
   assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));
  }
  await click('[data-booklet-days="30"]');await click('[data-booklet-per-day="10"]');
  assert.ok(await ev('document.querySelector("[data-booklet-result]").textContent.includes("300 / 300問")'));
  await click('[data-booklet-domain="idiom"]');
  assert.ok(await ev('document.querySelector("[data-booklet-result]").textContent.includes("候補不足")'));
  await click('[data-booklet-days="7"]');await click('[data-booklet-per-day="5"]');await click('[data-booklet-domain="write"]');
  await ev('window.open=()=>({opener:window,document:{open(){},write(s){window.__bookletHtml=s;},close(){},getElementById(){return {addEventListener(){}};}},focus(){},close(){},print(){}})');
  const htmls={};
  for(const part of ['questions','answers','both']){
   await click('[data-booklet-part='+part+']');htmls[part]=await ev('window.__bookletHtml');
   assert.ok(htmls[part].includes('7日間集中学習'));
  }
  const code=h=>h.match(/セット ([0-9A-F]{8})/)[1];
  assert.equal(code(htmls.questions),code(htmls.answers));assert.equal(code(htmls.questions),code(htmls.both));
  await click('[data-booklet-days="30"]');await click('[data-booklet-per-day="10"]');
  await click('[data-booklet-part=questions]');const long=await ev('window.__bookletHtml');
  assert.ok(long.includes('全300問'));
  assert.equal(await ev('JSON.stringify(Object.entries(localStorage).sort())'),saved);
  const frame=(await send('Page.getFrameTree')).frameTree.frame.id;
  for(const [part,html,expected] of [['questions',htmls.questions,8],['answers',htmls.answers,8],['both',htmls.both,16],['long',long,61]]){
   await send('Page.setDocumentContent',{frameId:frame,html});
   await wait('!!document.querySelector("[data-booklet-cover]")');
   assert.equal(await ev('document.querySelectorAll(".paper-page").length'),expected);
   if(part==='questions'||part==='long')assert.equal(await ev('document.querySelectorAll(".solution").length'),0);
   if(part==='answers')assert.equal(await ev('document.querySelectorAll(".question").length'),0);
   const pdf=await send('Page.printToPDF',{preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false});
   const file=join(dir,grade+'-'+part+'.pdf');await writeFile(file,Buffer.from(pdf.data,'base64'));
   const info=execFileSync('pdfinfo',[file],{encoding:'utf8'});
   assert.equal(Number(info.match(/^Pages:\s+(\d+)$/m)?.[1]),expected,'A4 page count '+grade+' '+part);
  }
 }
 assert.deepEqual(errors,[]);
 console.log('BOOKLET BROWSER PASS: both grades, four widths, 7/30 days, shortage, actual PDF page counts, no storage changes');
}finally{await b.close();await rm(dir,{recursive:true,force:true});}
