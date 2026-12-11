// 四字熟語研究室の実ブラウザー操作。両級・検索・比較・記録不変・4画面幅。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const open=async()=>{await wait('!!document.querySelector("[data-yoji-studio] details")');await ev('document.querySelector("[data-yoji-studio] details").open=true');};
const search=async value=>ev('(()=>{const i=document.querySelector("[data-yoji-studio-search]");i.value='+JSON.stringify(value)+';i.dispatchEvent(new Event("input",{bubbles:true}));})()');
const clickText=async text=>ev('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+').click()');
try{
 for(const [grade,count] of [['pre1',208],['one',263]]){
  await send('Page.navigate',{url:base+'tools/extended-preview/learn.html?grade='+grade});await open();
  const saved=await ev('JSON.stringify(Object.entries(localStorage).sort())');
  assert.ok(await ev('document.querySelector("[data-yoji-studio-status]").textContent.startsWith("'+count+'語")'));
  for(const width of [320,390,768,1440]){
   await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);
   assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),grade+' overflow '+width);
   assert.ok(await ev('Array.from(document.querySelectorAll("[data-yoji-studio-filter]")).every(e=>e.getBoundingClientRect().height>=44)'));
  }
  const reviewed=grade==='pre1'?'捲土重来':'一攫千金';await search(reviewed);
  await click('[data-yoji-studio-word="'+reviewed+'"] details summary');
  assert.ok(await ev('document.querySelector("[data-yoji-dictionary-note]").textContent.includes("公式の許容解答は未確認")'));
  assert.ok(await ev('document.querySelector("[data-yoji-dictionary-link]").href.startsWith("https://www.kanjipedia.jp/kotoba/")'));
  await search('');
  const word=await ev('document.querySelector("[data-yoji-studio-word]").dataset.yojiStudioWord');await search(word);
  assert.ok(await ev('Array.from(document.querySelectorAll("[data-yoji-studio-word]")).some(e=>e.dataset.yojiStudioWord==='+JSON.stringify(word)+')'));
  await search('NO_SUCH_WORD');assert.ok(await ev('document.querySelector("[data-yoji-studio-status]").textContent.includes("該当する語はありません")'));await search('');
  await click('[data-yoji-studio-filter=story]');assert.ok(await ev('!!document.querySelector("[data-yoji-studio-route=story]")'));
  await click('[data-yoji-studio-filter=structure]');assert.ok(await ev('!!document.querySelector("[data-yoji-studio-route=structure]")'));
  await click('[data-yoji-studio-filter=compare]');await click('[data-yoji-studio-route=compare]');
  await wait('!!document.querySelector("[data-reveal]")');
  assert.equal(await ev('document.querySelector("[data-reveal]").disabled'),true);
  assert.ok(await ev('document.querySelector(".learn-answer").hidden'));
  await click('.learn-review .learn-choice');await click('[data-reveal]');await clickText('見本を確認した');
  await clickText('学習内容を選び直す');await open();
  assert.equal(await ev('JSON.stringify(Object.entries(localStorage).sort())'),saved);
  await click('[data-yoji-studio-route=basic]');await click('[data-reveal]');await clickText('見本を確認した');await clickText('学習内容を選び直す');
  assert.equal(await ev('JSON.stringify(Object.entries(localStorage).sort())'),saved);
 }
 assert.deepEqual(errors,[]);
 console.log('YOJI STUDIO BROWSER PASS: both grades, four widths, search, purpose filters, hidden examples, study routes, no storage changes');
}finally{await b.close();}
