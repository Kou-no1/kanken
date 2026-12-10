// Chromeで誤字訂正・字体比較の解答表示、4画面幅、学習記録の非変更を確認する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome');
const {base,send,evaluate:ev,wait,errors}=b;
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const back=async()=>{await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='学習内容を選び直す').click()");await wait("!!document.querySelector('[data-start]')");};
try{
 await send('Page.navigate',{url:base+'tools/extended-preview/learn.html'});await wait("!!document.querySelector('[data-quality=\"correction\"]')");
 for(const grade of ['pre1','one']){
  if(grade==='one'){await click('[data-grade="one"]');await wait("!!document.querySelector('[data-quality=\"correction\"]')");}
  await click('[data-quality="correction"]');await click('[data-size="5"]');await click('[data-start]');
  assert.ok(await ev("document.querySelector('mark').textContent!==document.querySelector('.learn-answer strong').textContent"));
  assert.equal(await ev("document.querySelector('.learn-answer').hidden"),true);
  await click('[data-reveal]');assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('JMdict ID')"));
  await click('.learn-ratings button');await back();await click('[data-field="glyph-compare"]');await click('[data-start]');
  assert.equal(await ev("document.querySelector('.learn-answer').hidden"),true);
  await click('[data-reveal]');assert.equal(await ev("document.querySelectorAll('.glyph-study-pair div').length"),2);
  for(const width of [320,390,768,1440]){
   await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);
   assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));
  }
  assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('許容字体は未確認')"));
  await click('.learn-ratings button');await back();
  assert.equal(await ev('localStorage.length'),0);
 }
 assert.deepEqual(errors,[]);
 console.log('QUALITY BROWSER PASS: correction, glyph pair, no records, both grades, 4 widths');
}finally{await b.close();}
