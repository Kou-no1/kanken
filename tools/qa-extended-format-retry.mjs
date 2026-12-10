// 実ブラウザで初回結果→未解答だけの解き直し→初回結果の保持を確認。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const click=async k=>{const s='[data-format-action="'+k+'"]';await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const input=async text=>ev('(()=>{const e=document.querySelector("[data-format-answer]");e.value='+JSON.stringify(text)+';e.dispatchEvent(new Event("input"));})()');
try{
 for(const [grade,section,count] of [['pre1',6,5],['one',3,5]]){
  await send('Page.navigate',{url:base+'tools/extended-preview/format.html?grade='+grade});
  await wait('document.querySelectorAll("[data-section]").length==='+ (grade==='pre1'?10:9));
  await ev("localStorage.setItem('kanken_extended_"+grade+"_selfcheck_v1','retry-sentinel')");
  const saved=await ev('JSON.stringify(Object.entries(localStorage).sort())');
  await click('start-'+section);await wait('!!document.querySelector("[data-format-answer]")');
  await input('初回の答案');await click('submit');await click('confirm-submit');await click('mark-again');
  for(let i=1;i<count;i++)await click('mark-blank');
  await wait('!!document.querySelector("[data-format-action=retry-start]")');
  const initial=await ev('document.querySelector(".format-review-list").textContent');
  assert.ok(initial.includes('初回の答案'));
  for(const width of [320,390,768,1440]){
   await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);
   assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));
  }
  await click('retry-mode-blank');
  assert.equal(await ev('document.querySelector("[data-format-action=retry-start]").textContent'),(count-1)+'枚を解き直す');
  await click('retry-mode-again');await click('retry-section-'+section);
  assert.equal(await ev('document.querySelector("[data-format-action=retry-start]").textContent'),'1枚を解き直す');
  await click('retry-start');await wait('!!document.querySelector("[data-format-answer]")');
  assert.equal(await ev('document.querySelector("[data-format-answer]").value'),'');
  assert.equal(await ev('document.querySelector(".format-answer")===null&&document.querySelector("[data-format-clock]")===null'),true);
  await input('再確認の答案');await click('submit');await click('confirm-submit');await click('mark-good');
  await wait('!!document.querySelector("[data-format-action=retry-back]")');
  assert.ok(await ev('document.querySelector("#format").textContent.includes("今回思い出せた 1 / 1枚")'));
  await click('retry-back');await wait('!!document.querySelector("[data-format-action=retry-start]")');
  assert.equal(await ev('document.querySelector(".format-review-list").textContent'),initial);
  assert.equal(await ev('JSON.stringify(Object.entries(localStorage).sort())'),saved);
 }
 assert.deepEqual(errors,[]);
 console.log('FORMAT RETRY BROWSER PASS: both grades, filters, clean retry, original result and storage preservation');
}finally{await b.close();}
