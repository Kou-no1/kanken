// Chromeで診断・分野表示・計画保存・級切替を確認する。既存記録は隔離されたテスト端末のみ。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome');
const {base,send,evaluate:ev,wait,errors}=b;
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const back=async()=>{await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='学習内容を選び直す').click()");await wait("!!document.querySelector('[data-start]')");};
try{
 await send('Page.navigate',{url:base+'tools/extended-preview/learn.html'});
 await wait("!!document.querySelector('[data-diagnostic-start]')");
 assert.equal(await ev('localStorage.length'),0);
 await click('.diagnostic-details summary');
 assert.equal(await ev("document.querySelectorAll('[data-domain]').length"),6);
 assert.equal(await ev("document.querySelectorAll('.diagnostic-radar circle').length"),0);
 for(const width of [320,390,768,1440]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));
 }
 await click('[data-plan-budget="10"]');await click('[data-plan-goal="100"]');
 await ev("(()=>{const d=document.querySelector('[data-plan-date]');d.value='2027-02-10';d.dispatchEvent(new Event('change'));})()");
 assert.ok(await ev("document.querySelector('[data-plan-summary]').textContent.includes('受検日まで')"));
 await click('[data-plan-save]');
 assert.equal(await ev("JSON.parse(localStorage.getItem('kanken_extended_pre1_plan_v1')).budget"),10);
 await click('[data-diagnostic-start]');
 for(let i=0;i<30;i++){await click('[data-reveal]');await click('.learn-ratings button:nth-child('+(i%2?2:1)+')');}
 await wait("document.querySelectorAll('[data-result-domain]').length===6");
 const pre=await ev("localStorage.getItem('kanken_extended_pre1_selfcheck_v1')");
 assert.equal(Object.keys(JSON.parse(pre).ratings).length,30);
 await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='次の練習を選ぶ').click()");
 await wait("!!document.querySelector('[data-plan-start]')");
 await click('.diagnostic-details summary');
 assert.equal(await ev("document.querySelectorAll('.diagnostic-radar circle').length"),6);
 assert.ok(await ev("document.querySelector('[data-plan-summary]').textContent.includes('復習 10枚')"));
 await click('[data-plan-start]');await click('[data-reveal]');await click('.learn-ratings button:nth-child(2)');await back();
 const updated=await ev("localStorage.getItem('kanken_extended_pre1_selfcheck_v1')");
 assert.notEqual(updated,pre);
 await click('[data-grade="one"]');await wait("!!document.querySelector('[data-diagnostic-start]')");
 assert.equal(await ev("localStorage.getItem('kanken_extended_one_plan_v1')"),null);
 assert.equal(await ev("localStorage.getItem('kanken_extended_one_selfcheck_v1')"),null);
 assert.equal(await ev("document.querySelector('[data-plan-budget=\"20\"]').getAttribute('aria-pressed')"),'true');
 await click('[data-grade="pre1"]');await wait("!!document.querySelector('[data-diagnostic-start]')");
 assert.equal(await ev("document.querySelector('[data-plan-budget=\"10\"]').getAttribute('aria-pressed')"),'true');
 assert.equal(await ev("localStorage.getItem('kanken_extended_pre1_selfcheck_v1')"),updated);
 await ev("localStorage.setItem('kanken_extended_pre1_plan_v1','broken')");
 await send('Page.reload');await wait("document.querySelector('[data-plan-save]')?.disabled===true");
 assert.equal(await ev("localStorage.getItem('kanken_extended_pre1_plan_v1')"),'broken');
 assert.deepEqual(errors,[]);
 console.log('DIAGNOSTIC BROWSER PASS: 30-card session, six-axis results, plan, grade separation, corrupt settings preserved, 4 widths');
}finally{await b.close();}
