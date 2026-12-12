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
  assert.deepEqual(await ev('Array.from(document.querySelectorAll("[data-home-action]")).map(e=>e.dataset.homeAction).sort()'),['today','review','diagnostic','fields','final','mock','paper','words','progress'].sort());
  // 開発用学習室では同じ入口が既存の領域まで移動し、級別記録を書き換えない。
  await click('[data-home-action=words]');assert.ok(await ev('document.activeElement.closest("[data-reading-context-panel]")!==null'));
  assert.ok(await ev('document.querySelector("[data-reading-context-start]").getClientRects().length>0'));
  await click('[data-home-action=progress]');assert.ok(await ev('document.activeElement.closest("[data-upper-progress]")!==null'));
  assert.equal(await ev('document.querySelector("[data-progress-metric=seen] strong").textContent'),'0枚');
  assert.equal(await ev('localStorage.length'),0);
  await click('[data-home-action=fields]');assert.ok(await ev('document.activeElement.closest("[data-home-fields]")!==null'));
  await click('[data-home-action=today]');assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("1 / 10枚")'));
  await back();assert.equal(await ev('localStorage.length'),0);
  await click('[data-glyph-finder] summary');await wait('!!document.querySelector("[data-glyph-query]")');
  assert.ok(await ev('document.querySelector("[data-glyph-result]").textContent.includes("'+(grade==='pre1'?360:363)+'組")'));
  await ev('document.querySelector("[data-glyph-query]").value="U+4E9E"');await click('[data-glyph-search]');
  assert.ok(await ev('Array.from(document.querySelectorAll("[data-glyph-pair-id]")).some(b=>b.textContent.includes("亞 → 亜"))'));
  await ev('document.querySelector("[data-glyph-query]").value="亜亞"');await click('[data-glyph-search]');
  assert.equal(await ev('document.querySelector("[data-glyph-start]").disabled'),true);
  await ev('document.querySelector("[data-glyph-query]").value="亞"');await click('[data-glyph-search]');await click('[data-glyph-pair-id]');
  assert.equal(await ev('document.querySelector(".learn-answer").hidden'),true);
  await click('[data-reveal]');assert.ok(await ev('document.querySelector(".learn-answer").textContent.includes("許容字体は未確認")'));
  assert.equal(await ev('localStorage.length'),0);
  await send('Page.navigate',{url:base+'tools/extended-preview/learn.html?grade='+grade});await wait('!!document.querySelector("[data-quality=correction]")');
  await click('[data-quality="correction"]');await click('[data-size="5"]');await click('[data-start]');
  assert.ok(await ev("document.querySelector('mark').textContent!==document.querySelector('.learn-answer strong').textContent"));
  assert.equal(await ev("document.querySelector('.learn-answer').hidden"),true);
  await click('[data-reveal]');assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('JMdict ID')"));
  assert.equal(await ev('document.querySelectorAll("[data-correction-compare] [data-changed]").length'),2);
  assert.ok(await ev('document.querySelector("[data-correction-side=wrong] [data-changed]").textContent!==document.querySelector("[data-correction-side=expected] [data-changed]").textContent'));
  assert.ok(await ev('document.querySelector("[data-correction-compare] a").href.includes("exact=1")'));
  for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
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
 console.log('QUALITY BROWSER PASS: correction, glyph pair, shared nine-action home and words/progress fallback, no records, both grades, 4 widths');
}finally{await b.close();}
