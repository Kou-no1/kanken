// Chromeで受検・提出・自己採点・復習・再開と級別保存を検査する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome');
const {base,send,evaluate:ev,wait,errors}=b;
const click=async k=>{const selector='[data-mock-action="'+k+'"]';await wait('!!document.querySelector('+JSON.stringify(selector)+')');await ev('document.querySelector('+JSON.stringify(selector)+').click()');};
const active=async()=>await wait("!!document.querySelector('[data-mock-answer]')");
const key='kanken_extended_pre1_mock_v1',state=()=>ev("JSON.parse(localStorage.getItem('"+key+"'))");
try{
 await send('Page.navigate',{url:base+'tools/extended-preview/mock.html'});await wait("!!document.querySelector('[data-mock-action=start]')");
 await ev("localStorage.setItem('kanken_extended_pre1_selfcheck_v1','existing-sentinel')");
 await click('start');await active();assert.equal(await ev("document.querySelector('.learn-answer')===null"),true);assert.ok(await ev("document.querySelector('[data-mock-timer]').textContent.includes(':')"));
 for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
 await ev("(()=>{const e=document.querySelector('[data-mock-answer]');e.value='ためし';e.dispatchEvent(new Event('input'));})()");
 await ev("document.querySelector('[data-mock-flag]').click()");await click('next');await ev("document.querySelector('[data-mock-paper]').click()");
 await send('Page.reload');await wait("!!document.querySelector('[data-mock-action=resume]')");await click('resume');await active();
 assert.equal(await ev("document.querySelector('[data-mock-paper]').checked"),true);assert.equal((await state()).active.position,1);
 await click('prev');assert.equal(await ev("document.querySelector('[data-mock-answer]').value"),'ためし');assert.equal(await ev("document.querySelector('[data-mock-flag]').checked"),true);
 await click('submit');await click('cancel-submit');await active();await click('submit');await click('confirm-submit');await wait("!!document.querySelector('.learn-answer')");
 assert.equal(await ev("document.querySelector('[data-mock-action=complete]').disabled"),true);await click('mark-good');await click('mark-again');await click('complete');
 await wait("!!document.querySelector('[data-mock-review]')");assert.ok(await ev("document.querySelector('#mock').textContent.includes('2 / 200')"));
 const done=await state();assert.equal(done.history.length,1);assert.equal(done.active,null);assert.equal(await ev("localStorage.getItem('kanken_extended_pre1_selfcheck_v1')"),'existing-sentinel');
 await click('home');await click('grade-one');await wait("!!document.querySelector('[data-mock-action=start]')");assert.equal(await ev("localStorage.getItem('kanken_extended_one_mock_v1')"),null);
 await click('start');await active();await ev("(()=>{const b=JSON.parse(localStorage.getItem('kanken_extended_one_mock_v1'));window.Date.now=()=>b.active.deadline+1;})()");
 await wait("!!document.querySelector('[data-mock-action=complete]')");assert.equal(await ev("JSON.parse(localStorage.getItem('kanken_extended_one_mock_v1')).active.phase"),'marking');
 await click('complete');await click('home');await click('grade-pre1');await wait("!!document.querySelector('[data-mock-action=history]')");assert.deepEqual(await state(),done);
 await ev("localStorage.setItem('"+key+"','broken')");await send('Page.reload');await wait("document.querySelector('#mock').textContent.includes('安全に読み込めません')");assert.equal(await ev("localStorage.getItem('"+key+"')"),'broken');
 assert.deepEqual(errors,[]);
 console.log('MOCK BROWSER PASS: answer hiding, resume, self-mark, deadline, history and grade isolation, 4 widths');
}finally{await b.close();}
