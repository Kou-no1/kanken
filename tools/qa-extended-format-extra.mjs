// 新大問をChromeで開き、音訓ペア・語群・解答非表示を検査する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const click=async k=>{const s='[data-format-action="'+k+'"]';await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
async function start(g,n){await send('Page.navigate',{url:base+'tools/extended-preview/format.html?grade='+g});await wait("document.querySelectorAll('[data-section]').length==="+(g==='pre1'?10:9));await click('start-'+n);await wait("!!document.querySelector('[data-format-answer]')");assert.equal(await ev("document.querySelector('.format-answer')===null"),true);}
try{
 await start('pre1',2);assert.ok(await ev("document.querySelector('mark')?.textContent.length>0"));
 for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
 await start('pre1',3);assert.ok(await ev("document.querySelector('.format-question').textContent.includes('音読み')"));await click('next');assert.ok(await ev("document.querySelector('.format-question').textContent.includes('送り仮名')"));
 await start('pre1',4);assert.ok(await ev("document.querySelector('.format-question').textContent.includes('共通する漢字')&&document.querySelector('.format-question').textContent.includes('語群')"));
 await start('one',3);assert.ok(await ev("document.querySelector('.format-question').textContent.includes('意味：')&&document.querySelector('.format-question').textContent.includes('読みの語群')"));
 await click('submit');await click('confirm-submit');await wait("!!document.querySelector('.format-answer')");assert.equal(await ev('localStorage.length'),0);assert.deepEqual(errors,[]);
 console.log('FORMAT EXTRA BROWSER PASS: outside, paired readings, common kanji, word bank, 4 widths, no records');
}finally{await b.close();}
