// Chromeで大問配分・不足表示・解答非表示・自己確認・時間切れ・記録非変更を検査。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const click=async k=>{const s='[data-format-action="'+k+'"]';await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
try{
 await send('Page.navigate',{url:base+'tools/extended-preview/format.html'});await wait("document.querySelectorAll('[data-section]').length===10");
 assert.equal(await ev("document.querySelector('[data-format-action=start-2]').disabled"),false);
 await ev("localStorage.setItem('kanken_extended_pre1_selfcheck_v1','sentinel')");
 for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
 await click('start-6');await wait("!!document.querySelector('[data-format-answer]')");
 assert.equal(await ev("document.querySelector('.format-answer')===null"),true);
 await ev("(()=>{const e=document.querySelector('[data-format-answer]');e.value='試し';e.dispatchEvent(new Event('input'));})()");
 await ev("(()=>{const f=document.querySelector('[data-format-flag]');f.checked=true;f.dispatchEvent(new Event('change'));const d=document.querySelector('.format-navigator');d.open=true;})()");
 assert.ok(await ev("document.querySelector('[data-format-progress]').textContent.includes('解答済み 1 / 5')"));
 await click('jump-4');await click('jump-0');
 assert.equal(await ev("document.querySelector('[data-format-answer]').value"),'試し');
 assert.equal(await ev("document.querySelector('[data-format-flag]').checked"),true);
 await click('submit');await click('confirm-submit');await click('mark-again');for(let i=0;i<4;i++)await click('mark-blank');
 await wait("!!document.querySelector('[data-format-action=home]')");assert.ok(await ev("document.querySelector('#format').textContent.includes('もう一度 1枚')"));await click('home');
 await click('grade-one');await wait("document.querySelectorAll('[data-section]').length===9");assert.equal(await ev("document.querySelector('[data-format-action=start-3]').disabled"),false);
 await click('start-all');await wait("!!document.querySelector('[data-format-clock]')");assert.equal(await ev("document.querySelector('.format-answer')===null"),true);
 await ev("(()=>{const now=Date.now();Date.now=()=>now+3601000;})()");await wait("!!document.querySelector('.format-answer')");
 assert.equal(await ev("localStorage.getItem('kanken_extended_pre1_selfcheck_v1')"),'sentinel');assert.equal(await ev('localStorage.length'),1);
 assert.deepEqual(errors,[]);
 console.log('FORMAT BROWSER PASS: 10/9 sections, gap display, self-check, expiration, 4 widths, existing storage unchanged');
}finally{await b.close();}
