// 字体照合室の実画面検査。隔離Chromeで確認し、学習記録は変更しない。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome');
const {base,send,evaluate:ev,wait,errors}=b;
const v=s=>`(()=>{const e=document.querySelector(${JSON.stringify(s)});return !!e&&e.getClientRects().length>0&&!e.closest('[hidden]')})()`;
async function click(s){await wait(v(s));await ev(`document.querySelector(${JSON.stringify(s)}).click()`);}
async function query(s){await ev(`(()=>{const i=document.querySelector('.audit-search input');i.value=${JSON.stringify(s)};document.querySelector('.audit-search').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));})()`);}
try{
 await send('Page.navigate',{url:base+'tools/extended-preview/glyph-audit.html'});await wait(v('[data-reveal]'));
 assert.ok(await ev("document.querySelector('.audit-metrics').textContent.includes('363')"));
 assert.equal(await ev("document.querySelectorAll('.audit-cell .audit-char')[1].textContent"),'？');
 await click('[data-reveal]');assert.equal(await ev("document.querySelectorAll('.audit-cell .audit-char')[1].textContent"),'亞');
 for(const w of [320,390,768,1440]){
  await send('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:1,mobile:false});
  await wait('innerWidth==='+w);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'横はみ出し '+w);
 }
 await query('弁');assert.ok(await ev("document.querySelector('#glyph-audit').textContent.includes('1 / 2組')"));
 await click('[data-mode="audit"]');await click('[data-grade="準1級"]');await click('[data-category="parent"]');
 assert.equal(await ev("document.querySelectorAll('.audit-entry').length"),5);
 await query('CE-003670');assert.equal(await ev("document.querySelectorAll('.audit-entry').length"),1);
 await click('.audit-entry button');
 assert.ok(await ev("document.querySelector('#audit-detail').textContent.includes('鱈')&&document.querySelector('#audit-detail').textContent.includes('22画')&&document.querySelector('#audit-detail').textContent.includes('未確定')"));
 assert.equal(await ev("document.querySelectorAll('img').length"),0);
 assert.equal(await ev('localStorage.length'),0);
 await click('[data-grade="all"]');await query('');await click('[data-category="dictionaryMissing"]');
 assert.equal(await ev("document.querySelectorAll('.audit-entry').length"),12);
 await click('[data-category="collision"]');assert.equal(await ev("document.querySelectorAll('.audit-entry').length"),24);
 await ev("Array.from(document.querySelectorAll('.audit-pager button')).find(b=>b.textContent==='次のページ').click()");
 assert.ok(await ev("document.querySelector('#glyph-audit').textContent.includes('2 / 12ページ')"));
 await click('[data-mode="triage"]');
 await wait(v('[data-glyph-triage]'));
 assert.ok(await ev("document.querySelector('[data-triage-status]').textContent.includes('383件')"));
 await click('[data-triage-category=joyo]');
 assert.ok(await ev("document.querySelector('[data-triage-status]').textContent.includes('26件')"));
 await ev("(()=>{const i=document.querySelector('[data-triage-search]');i.value='CE-001034';i.form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));})()");
 assert.equal(await ev("document.querySelectorAll('[data-triage-row]').length"),1);
 await click('[data-triage-row] summary');
 assert.ok(await ev("document.querySelector('[data-triage-row]').textContent.includes('聢')&&document.querySelector('[data-triage-row]').textContent.includes('未確定')"));
 assert.ok(await ev("document.querySelector('[data-triage-row] a[href^=\"review.html?q=\"]').getAttribute('href').includes('CE-001034')"));
 for(const w of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+w);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
 assert.equal(await ev('localStorage.length'),0);
 assert.deepEqual(errors,[]);
 console.log('GLYPH BROWSER PASS: reference pairs, unresolved details, grade and category filtering, pagination, no image copy or stored data');
}finally{await b.close();}
