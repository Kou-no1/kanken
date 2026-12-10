// Chromeで両級130枠、故事の部分書き取りと解答非表示、記録非変更を確認する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const click=async k=>{const s='[data-format-action="'+k+'"]';await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
try{
 for(const g of ['pre1','one']){
  await send('Page.navigate',{url:base+'tools/extended-preview/format.html?grade='+g});await wait("document.querySelectorAll('[data-section]').length==="+(g==='pre1'?10:9));
  assert.ok(await ev("document.querySelector('[data-format-action=start-all]').textContent.includes('130枚')"));
  await click(g==='pre1'?'start-9':'start-8');await wait("!!document.querySelector('[data-format-answer]')");
  let found=false;
  for(let i=0;i<10;i++){
   assert.equal(await ev("document.querySelector('.format-answer')===null"),true);
   if(await ev("!!document.querySelector('mark')")){found=true;break;}
   if(i<9)await click('next');
  }
  assert.ok(found);assert.ok(await ev("document.querySelector('mark').textContent.startsWith('〔')"));
  for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
  await click('submit');await click('confirm-submit');await wait("!!document.querySelector('.format-answer')");
  assert.equal(await ev('localStorage.length'),0);
 }
 assert.deepEqual(errors,[]);console.log('FORMAT COMPLETION BROWSER PASS: both grades 130-card plan, partial writing, answer hiding, 4 widths, no storage');
}finally{await b.close();}
