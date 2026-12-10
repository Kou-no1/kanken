// 復習プリントの画面・印刷ページ構成を開発環境で検証。外部送信しない。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
try{
 await send('Page.navigate',{url:base+'?grade=4#/worksheet'});
 await wait("!!document.querySelector('[data-sheet-mode=basic]')");
 await ev("document.querySelector('[data-sheet-mode=basic]').click()");
 for(const limit of [5,10,20]){
  await ev("document.querySelector('[data-sheet-limit="+limit+"]').click()");
  await wait("document.querySelectorAll('.worksheet-problems li').length==="+limit);
  assert.equal(await ev("document.querySelectorAll('.worksheet-key-list li').length"),limit);
  assert.equal(await ev("document.querySelectorAll('.worksheet-paper').length"),2*Math.ceil(limit/5));
  assert.ok(await ev("Array.from(document.querySelectorAll('.worksheet-problems .worksheet-answer-space')).every(e=>!e.textContent.trim())"));
  assert.ok(await ev("Array.from(document.querySelectorAll('.worksheet-key .worksheet-answer-space')).every(e=>!e.textContent.trim())"));
  assert.deepEqual(await ev("Array.from(document.querySelectorAll('.worksheet-problems .worksheet-number'),x=>x.textContent)"),await ev("Array.from(document.querySelectorAll('.worksheet-key-list .worksheet-number'),x=>x.textContent)"));
 }
 for(const width of [320,390,768,1024]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:850,deviceScaleFactor:1,mobile:false});
  await wait('innerWidth==='+width);
  assert.ok(await ev("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1"));
 }
 await ev("document.querySelector('[data-sheet-answers=no]').click()");
 assert.equal(await ev("document.querySelectorAll('.worksheet-key').length"),0);
 await ev("document.querySelector('[data-sheet-answers=yes]').click()");
 await ev("document.querySelector('.worksheet-answers').open=true");
 await send('Emulation.setEmulatedMedia',{media:'print'});
 await send('Emulation.setDeviceMetricsOverride',{width:794,height:1123,deviceScaleFactor:1,mobile:false});
 const pdf=await send('Page.printToPDF',{preferCSSPageSize:true,printBackground:false,displayHeaderFooter:false});
 assert.ok(pdf.data.length>1000,'PDF出力');
 assert.deepEqual(errors,[]);
 console.log('WORKSHEET QA PASS: 5/10/20, answer linkage, 4 widths, print PDF generated (visual review pending)');
}finally{await b.close();}
