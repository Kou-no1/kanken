// Chromeで練習検定から直前対策への導線と、計画・復習・履歴保存の分離を検査する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome');
const {base,send,evaluate:ev,wait,errors}=b;
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const action=k=>click('[data-mock-action="'+k+'"]');
const key='kanken_extended_one_mock_v1';
try{
 await send('Page.navigate',{url:base+'tools/extended-preview/mock.html?grade=one'});
 await wait("!!document.querySelector('[data-mock-action=start]')");
 await action('start');await wait("!!document.querySelector('[data-mock-answer]')");
 await ev("(()=>{const e=document.querySelector('[data-mock-answer]');e.value='ためし';e.dispatchEvent(new Event('input'));})()");
 await action('submit');await action('confirm-submit');await action('mark-again');await action('complete');
 await wait("!!document.querySelector('[data-mock-final]')");
 const before=await ev("localStorage.getItem('"+key+"')");
 const wrong=JSON.parse(before).history[0].ids[0];
 assert.ok(await ev("document.querySelector('[data-mock-final]').getAttribute('href').includes('grade=one')"));
 assert.ok(await ev('document.querySelector("[data-mock-comparison]").textContent.includes("初回")'));
 assert.equal(await ev('document.querySelectorAll("[data-mock-analysis-section]").length'),8);
 await click('[data-mock-section-link=read]');await wait("!!document.querySelector('[data-mock-retry]')");
 assert.equal(await ev("document.querySelector('[data-grade=\"one\"]').getAttribute('aria-pressed')"),'true');
 assert.ok(await ev("document.querySelector('[data-mock-retry]').textContent.includes('100')"));
 assert.equal(await ev("document.querySelectorAll('[data-final-day]').length"),7);
 assert.equal(await ev('document.querySelector("[data-mock-target-details]").open'),true);
 assert.equal(await ev('document.querySelector("[data-mock-target-section=read]").getAttribute("aria-pressed")'),'true');
 await click('[data-mock-target-reason=wrong]');
 assert.ok(await ev('document.querySelector("[data-mock-target-count]").textContent.includes("未解消 1問")'));
 await click('[data-mock-target-section=character]');assert.equal(await ev('document.querySelector("[data-mock-target-start]").disabled'),true);
 await click('[data-mock-target-section=read]');await click('[data-mock-target-reason=blank]');
 assert.ok(await ev('document.querySelector("[data-mock-target-count]").textContent.includes("未解消 29問")'));
 await click('[data-mock-target-reason=wrong]');
 for(const width of [320,390,768,1440]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);
  assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));
 }
 await click('[data-plan-budget="10"]');
 await ev("(()=>{const date=new Date();date.setDate(date.getDate()+3);const s=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');const d=document.querySelector('[data-plan-date]');d.value=s;d.dispatchEvent(new Event('change'));})()");
 await click('[data-plan-save]');await wait("document.querySelectorAll('[data-final-day]').length===3");
 await click('[data-mock-target-reason=wrong]');await click('[data-mock-target-start]');await click('[data-reveal]');await click('.learn-ratings button:nth-child(2)');
 assert.ok(await ev("JSON.parse(localStorage.getItem('kanken_extended_one_selfcheck_v1')).ratings["+JSON.stringify(wrong)+"].rating==='good'"));
 assert.equal(await ev("localStorage.getItem('"+key+"')"),before);
 assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("確認を終えました")'));
 await click('[data-mock-review-return]');
 assert.equal(await ev('document.activeElement.closest("#final-review")!==null'),true);
 assert.equal(await ev('document.querySelector("[data-mock-target-details]").open'),true);
 assert.equal(await ev('document.querySelector("[data-mock-target-section=read]").getAttribute("aria-pressed")'),'true');
 assert.equal(await ev('document.querySelector("[data-mock-target-reason=wrong]").getAttribute("aria-pressed")'),'true');
 await wait("!!document.querySelector('[data-mock-retry]')");
 assert.ok(await ev("document.querySelector('[data-mock-retry]').textContent.includes('99')"));
 await click('[data-mock-target-reason=wrong]');assert.equal(await ev('document.querySelector("[data-mock-target-start]").disabled'),true); // 99件の未解答のみ
 await click('[data-grade="pre1"]');await wait("!!document.querySelector('[data-mock-retry]')");
 assert.equal(await ev("document.querySelector('[data-mock-retry]').disabled"),true);
 assert.equal(await ev("localStorage.getItem('kanken_extended_pre1_selfcheck_v1')"),null);
 await click('[data-grade="one"]');await wait("!!document.querySelector('[data-mock-retry]')");
 await ev("localStorage.setItem('"+key+"','broken')");
 await send('Page.reload');await wait("document.querySelector('#final-review')?.textContent.includes('履歴を読み込めません')");
 assert.equal(await ev("localStorage.getItem('"+key+"')"),'broken');
 assert.equal(await ev("document.querySelector('[data-mock-retry]').disabled"),true);
 assert.deepEqual(errors,[]);
 console.log('FINAL REVIEW BROWSER PASS: mock link, 7-day plan, save refresh, retry, grade separation, corrupt history preserved, 4 widths');
}finally{await b.close();}
