// 生成した独立配信ツリーを /kanken/upper/ に置き、保存・紙教材・検定・境界を検証する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome',{siteRoot:'tools/out/upper-reference-candidate',mount:'/kanken/upper/'}),{base,send,evaluate:ev,wait,errors}=b;
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const clickText=async text=>ev('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+').click()');
try{
 for(const [grade,count] of [['pre1','10,510'],['one','19,649']]){
  await send('Page.navigate',{url:base+'learn.html?grade='+grade});await wait('!!document.querySelector("[data-study-pack] details")');
  assert.ok(await ev('document.querySelector("#learning").textContent.includes("'+count+'")'));
  assert.equal(await ev('document.querySelector("[data-pack-nav=format]")'),null);assert.equal(await ev('document.querySelector("[data-pack-nav=yoji]")'),null);
  assert.ok(await ev('document.querySelector("[data-candidate-mock]").href.endsWith("grade='+grade+'")'));
  for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
  const sentinel='normal-grade-untouched';await ev('localStorage.setItem("candidate-qa-normal-sentinel",'+JSON.stringify(sentinel)+')');
  await ev('document.querySelector("[data-study-pack] details").open=true');await wait('document.querySelector("[data-pack-result]").textContent.includes("35 / 35問")');
  await click('[data-field=yoji-dict-read]');await click('[data-start]');assert.ok(await ev('document.querySelector(".learn-answer").hidden'));await click('[data-reveal]');await clickText('もう一度（復習へ）');await clickText('学習内容を選び直す');
  assert.equal(await ev('Object.keys(JSON.parse(localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")).ratings).length'),1);
  await ev('document.querySelector("[data-pocket-cards] details").open=true');await wait('!!document.querySelector("[data-cards-result] strong")');await click('[data-cards-mode=again]');assert.ok(await ev('document.querySelector("[data-cards-result]").textContent.includes("1 / 12枚")'));
  await send('Page.navigate',{url:base+'mock.html?grade='+grade});await wait('!!document.querySelector("[data-mock-action=start]")');await click('[data-mock-action=start]');await wait('!!localStorage.getItem("kanken_extended_'+grade+'_mock_v1")');
  await send('Page.navigate',{url:base+'mock.html?grade='+grade});await wait('!!document.querySelector("[data-mock-action=resume]")');assert.ok(await ev('document.querySelector("[data-back-to-learn]").href.endsWith("grade='+grade+'")'));
  assert.equal(await ev('localStorage.getItem("candidate-qa-normal-sentinel")'),sentinel);
 }
 for(const path of ['review.html','format.html','data/yoji-context-drafts.json','data/format-extra-pre1.json','learn-model.js','format-reserve-model.js','sw.js','../../index.html'])assert.equal((await fetch(base+path)).status,404,path);
 assert.deepEqual(errors,[]);
 console.log('UPPER REFERENCE CANDIDATE BROWSER PASS: isolated mount, both grades, widths, study and mock storage, pack, draft files 404');
}finally{await b.close();}
