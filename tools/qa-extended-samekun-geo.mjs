// 同訓異字の文脈選択と地名の共用カードのブラウザ検査。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const back=async()=>{await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='学習内容を選び直す').click()");await wait("!!document.querySelector('[data-start]')");};
try{
 await send('Page.navigate',{url:base+'tools/extended-preview/learn.html'});
 await wait("!!document.querySelector('[data-samekun]')");
 for(const grade of ['pre1','one']){
  if(grade==='one'){await click('[data-grade="one"]');await wait("!!document.querySelector('[data-samekun]')");}
  await click('[data-samekun]');await click('[data-size="5"]');await click('[data-start]');await click('[data-reveal]');await click('.learn-ratings button');
  await wait("document.querySelector('[data-reveal]')?.disabled===true");await click('.learn-review .learn-grid button:first-child');await click('[data-reveal]');
  assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('JMdict ID')"));await click('.learn-ratings button');await back();
  assert.equal(await ev("localStorage.getItem('kanken_extended_"+grade+"_selfcheck_v1')"),null);
  await click('[data-draft]');await click('[data-field="geo-name"]');await click('[data-start]');await click('[data-reveal]');
  assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('旧称・歴史的表記')"));
  for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
  await click('.learn-ratings button:nth-child(2)');await back();
  const r=JSON.parse(await ev("localStorage.getItem('kanken_extended_"+grade+"_selfcheck_v1')"));assert.equal(Object.keys(r.ratings).length,1);assert.ok(Object.keys(r.ratings).every(id=>id.includes('-vocab-read-')||id.includes('-special-read-')));
 }
 assert.deepEqual(errors,[]);
 console.log('SAMEKUN GEO BROWSER PASS: both grades, choices, existing IDs, 4 widths');
}finally{await b.close();}
