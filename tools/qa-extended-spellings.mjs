// Chromeで異表記検索・分類・級切替・出典展開を確認。記録の書き込みがないことも確認する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const search=async q=>{await ev("(()=>{document.querySelector('#spelling-query').value="+JSON.stringify(q)+";document.querySelector('#spelling-form').dispatchEvent(new Event('submit',{cancelable:true}));})()");};
try{
 await send('Page.navigate',{url:base+'tools/extended-preview/spellings.html?grade=one'});await wait("document.querySelectorAll('[data-spelling-id]').length>0");
 assert.equal(await ev("document.querySelector('#spelling-grades [data-spelling-filter=one]').getAttribute('aria-pressed')"),'true');
 const word=await ev("document.querySelector('.spelling-word').textContent");await search(word);
 await ev("document.querySelector('#spelling-exact').click()");
 assert.ok(await ev("document.querySelectorAll('[data-spelling-id]').length>0"));
 await click('.spelling-row details summary');assert.ok(await ev("document.querySelector('.spelling-row details').textContent.includes('JMdict ID')"));
 for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
 await search('___no-such-word___');assert.equal(await ev("document.querySelectorAll('[data-spelling-id]').length"),0);
 await click('#spelling-clear');await click('#spelling-kinds [data-spelling-filter=yoji]');assert.ok(await ev("document.querySelectorAll('[data-spelling-id]').length>0"));
 await click('#spelling-grades [data-spelling-filter=pre1]');await wait("document.querySelectorAll('[data-spelling-id]').length>0");
 assert.equal(await ev("document.querySelector('#spelling-grades [data-spelling-filter=pre1]').getAttribute('aria-pressed')"),'true');
 assert.equal(await ev('localStorage.length'),0);assert.deepEqual(errors,[]);
 console.log('SPELLINGS BROWSER PASS: search, exact matching, source details, grade switch, 4 widths, no records');
}finally{await b.close();}
