// Chromeの実画面で語彙関係カード、選択操作、級切替、記録非保存を検査する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome');
const {base,send,evaluate:ev,wait,errors}=b;
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const back=async()=>{await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='学習内容を選び直す').click()");await wait("!!document.querySelector('[data-start]')");};
try{
 await send('Page.navigate',{url:base+'tools/extended-preview/learn.html'});
 await wait("!!document.querySelector('[data-relations]')");
 assert.equal(await ev('localStorage.length'),0);
 await click('[data-size="5"]');await click('[data-start]');await click('[data-reveal]');await click('.learn-ratings button:nth-child(2)');await back();
 const before=await ev("localStorage.getItem('kanken_extended_pre1_selfcheck_v1')");
 assert.ok(before);
 for(const grade of ['pre1','one']){
  if(grade==='one'){await click('[data-grade="one"]');await wait("!!document.querySelector('[data-relations]')");}
  await click('[data-relations]');await click('[data-size="5"]');await click('[data-start]');
  assert.ok(await ev("document.querySelector('#learning').textContent.includes('同音異義語')"));
  // 初問は比較カード。その次は実際の二択。
  await click('[data-reveal]');await click('.learn-ratings button');await wait("document.querySelector('[data-reveal]')?.disabled===true");
  for(const width of [320,390,768,1440]){
   await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});
   await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));
  }
  await click('.learn-review .learn-grid button:first-child');
  assert.equal(await ev("document.querySelector('[data-reveal]').disabled"),false);
  await click('[data-reveal]');
  assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('編集案の想定例')"));
  assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('JMdict ID')"));
  await click('.learn-ratings button');await back();
  await click('[data-field="rel-ant"]');await click('[data-start]');await click('[data-reveal]');await click('.learn-ratings button');await back();
  await click('[data-field="rel-syn"]');await click('[data-start]');await click('[data-reveal]');await click('.learn-ratings button');await back();
  await click('[data-field="rel-context"]');await click('[data-start]');
  assert.ok(await ev("document.querySelector('#learning').textContent.includes('読みの手掛かり')"));
  await click('[data-reveal]');assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('別の適切な語')"));
  await click('.learn-ratings button');await back();
  assert.equal(await ev("localStorage.getItem('kanken_extended_pre1_selfcheck_v1')"),before);
  assert.equal(await ev("localStorage.getItem('kanken_extended_one_selfcheck_v1')"),null);
 }
 assert.deepEqual(errors,[]);
 console.log('RELATIONS BROWSER PASS: both grades, choice, explanation, draft isolation, 4 widths');
}finally{await b.close();}
