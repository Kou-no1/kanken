// Chromeで追加校閲項目・公式分野の表示・メモ入力・幅の確認を行う。学習記録は触らない。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome');
const {base,send,evaluate:ev,wait,errors}=b;
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
try{
 await send('Page.navigate',{url:base+'tools/extended-preview/review.html'});
 await wait("document.querySelector('#coverage')?.hidden===false");
 assert.ok(await ev("Number(document.querySelector('#load-state').textContent.match(/\\d+/)[0])>33139"));
 await click('[data-audit-run]');
 await wait('document.querySelectorAll("[data-audit-grade]").length===2',60000);
 assert.equal(await ev('document.querySelector("[data-audit-download]").disabled'),false);
 assert.ok(await ev('document.querySelector("[data-upper-audit]").textContent.includes("公開判定：未承認")'));
 await click('[data-audit-grade=one] summary');
 assert.ok(await ev('!!document.querySelector("[data-audit-grade=one] [data-audit-unit=pair]")'));
 await click('[data-relation-run]');
 await wait('document.querySelectorAll("[data-relation-pair]").length===80');
 assert.ok(await ev('document.querySelector("[data-relation-audit]").textContent.includes("全344枚")'));
 assert.equal(await ev('document.querySelector("[data-relation-download]").disabled'),false);
 await click('[data-relation-grade=one]');await click('[data-relation-kind=hom]');
 assert.equal(await ev('document.querySelectorAll("[data-relation-pair]").length'),14);
 await click('[data-relation-pair="one:context-selection-flash"] summary');
 await wait('document.querySelector(\'[data-relation-pair="one:context-selection-flash"]\').textContent.includes("もう一方の語を入れた文")');
 assert.ok(await ev('document.querySelector(\'[data-relation-pair="one:context-selection-flash"]\').textContent.includes("JMdict ID")'));
 await click('[data-relation-priority=flagged]');
 assert.ok(await ev('document.querySelectorAll("[data-relation-pair]").length<=14'));
 await click('[data-relation-grade=all]');await click('[data-relation-kind=all]');await click('[data-relation-priority=all]');
 assert.equal(await ev('document.querySelectorAll("[data-relation-pair]").length'),80);
 await click('[data-coverage-grade="one"] summary');
 assert.ok(await ev("document.querySelector('[data-coverage-grade=\"one\"] [data-coverage-field=\"same-kun\"]').textContent.includes('校閲前 18枚')"));
 await click('#grade-options [data-filter="one"]');
 await click('#category-options [data-filter="extended-content"]');
 await ev("(()=>{const e=document.querySelector('#query');e.value='誤字訂正';document.querySelector('#search-form').dispatchEvent(new Event('submit',{cancelable:true}));})()");
 await wait("document.querySelector('#result-count').textContent.includes('該当 16件')");
 await click('#list .review-open');
 assert.ok(await ev("document.querySelector('#detail').textContent.includes('JMdict ID')"));
 await ev("(()=>{const e=document.querySelector('#review-note');e.value='校閲メモ';e.dispatchEvent(new Event('input'));})()");
 await click('[data-decision="fix"]');
 assert.ok(await ev("document.querySelector('#record-count').textContent.includes('1件')"));
 for(const width of [320,390,768,1440]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);
  assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));
 }
 assert.equal(await ev('localStorage.length'),0);assert.deepEqual(errors,[]);
 console.log('EXPANDED REVIEW BROWSER PASS: coverage, filter, content evidence, notes, no storage, 4 widths');
}finally{await b.close();}
