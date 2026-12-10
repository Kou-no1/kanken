// Chromeで文章の強調表示、書き取り時の解答非表示、読解の二択と記録分離を検査する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome');
const {base,send,evaluate:ev,wait,errors}=b;
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const back=async()=>{await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='学習内容を選び直す').click()");await wait("!!document.querySelector('[data-start]')");};
try{
 await send('Page.navigate',{url:base+'tools/extended-preview/learn.html'});
 await wait("!!document.querySelector('[data-passages]')");
 await click('[data-size="5"]');await click('[data-start]');await click('[data-reveal]');await click('.learn-ratings button:nth-child(2)');await back();
 const before=await ev("localStorage.getItem('kanken_extended_pre1_selfcheck_v1')");assert.ok(before);
 for(const grade of ['pre1','one']){
  if(grade==='one'){await click('[data-grade="one"]');await wait("!!document.querySelector('[data-passages]')");}
  await click('[data-passages]');await click('[data-size="5"]');await click('[data-start]');
  assert.equal(await ev("document.querySelector('mark').textContent"),grade==='pre1'?'山嶺':'黎明');
  assert.equal(await ev("document.querySelector('.learn-answer').hidden"),true);
  for(const width of [320,390,768,1440]){
   await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});
   await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));
  }
  await click('[data-reveal]');assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('JMdict ID')"));await click('.learn-ratings button');await back();
  await click('[data-field="passage-write"]');await click('[data-start]');
  assert.ok(await ev("document.querySelector('mark').textContent.startsWith('〔')"));
  assert.ok(await ev("!document.querySelector('.learn-passage').textContent.includes(document.querySelector('.learn-answer strong').textContent)"));
  await click('[data-reveal]');assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('見本の文章')"));await click('.learn-ratings button');await back();
  await click('[data-field="passage-comprehension"]');await click('[data-start]');
  assert.equal(await ev("document.querySelector('[data-reveal]').disabled"),true);
  assert.equal(await ev("document.querySelector('mark')===null"),true);
  await click('.learn-review .learn-grid button:first-child');await click('[data-reveal]');
  assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('語彙の確認')"));
  await click('.learn-ratings button');await back();
  assert.equal(await ev("localStorage.getItem('kanken_extended_pre1_selfcheck_v1')"),before);
  assert.equal(await ev("localStorage.getItem('kanken_extended_one_selfcheck_v1')"),null);
 }
 assert.deepEqual(errors,[]);
 console.log('PASSAGES BROWSER PASS: both grades, highlight, hidden answers, comprehension choices, draft isolation, 4 widths');
}finally{await b.close();}
