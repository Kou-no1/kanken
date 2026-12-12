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
  assert.equal(await ev('document.querySelectorAll("[data-home-action]").length'),7);
  assert.equal(await ev('document.querySelectorAll("[data-idiom-context-word]").length'),19);
  const unchanged=await ev('JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))');
  await click('[data-idiom-practice-mode=recall]');
  assert.ok(await ev('document.querySelector("[data-idiom-practice-progress]").textContent.includes("1 / '+19+'問")'));
  assert.equal(await ev('!!document.querySelector("[data-idiom-practice-answer]")'),false);
  await click('[data-idiom-practice-reveal]');
  assert.ok(await ev('document.querySelector("[data-idiom-practice-answer]").textContent.includes("解答例")'));
  await click('[data-idiom-practice-next]');assert.equal(await ev('!!document.querySelector("[data-idiom-practice-answer]")'),false);
  await click('[data-idiom-practice-back]');await click('[data-idiom-practice-mode=context]');
  assert.ok(await ev('document.querySelector("[data-idiom-practice-prompt]").textContent.includes("□")'));
  await click('[data-idiom-practice-reveal]');assert.ok(await ev('!!document.querySelector("[data-idiom-practice-answer]")'));
  await click('[data-idiom-practice-back]');await click('[data-idiom-practice-mode=compare]');
  assert.equal(await ev('document.querySelectorAll("[data-idiom-practice-choice]").length'),2);
  await click('[data-idiom-practice-choice]');assert.equal(await ev('document.querySelectorAll("[data-idiom-practice-answer] a").length'),2);
  assert.ok(await ev('document.querySelector("[data-idiom-practice-answer]").textContent.includes("選んだ語")'));
  for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
  await click('[data-idiom-practice-back]');await click('[data-idiom-practice-mode=story]');
  assert.equal(await ev('!!document.querySelector("[data-idiom-practice-answer]")'),false);
  assert.equal(await ev('document.querySelector("[data-idiom-practice-progress]").textContent'),grade==='pre1'?'1 / 5問':'1 / 2問');
  await click('[data-idiom-practice-reveal]');
  assert.ok(await ev('document.querySelector("[data-idiom-origin-detail]").textContent.includes("直接照合は未実施")'));
  await click('[data-idiom-practice-back]');await click('[data-idiom-practice-mode=structure]');
  assert.equal(await ev('document.querySelector("[data-idiom-practice-progress]").textContent'),'1 / 3問');
  assert.equal(await ev('!!document.querySelector("[data-idiom-structure-detail]")'),false);
  await click('[data-idiom-practice-reveal]');
  assert.ok(await ev('document.querySelector("[data-idiom-structure-detail]").textContent.includes("公式構成分類ではありません")'));
  await click('[data-idiom-practice-back]');
  assert.equal(await ev('JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))'),unchanged);
  await click('[data-idiom-context-choices] summary');
  const idiomWord=grade==='pre1'?'捲土重来':'画竜点睛';
  await click('[data-idiom-context-word="'+idiomWord+'"]');
  assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("1 / 1枚")'));
  assert.equal(await ev('document.querySelector(".learn-answer").hidden'),true);
  await click('[data-reveal]');
  assert.ok(await ev('document.querySelector("[data-idiom-context]").textContent.includes('+JSON.stringify(idiomWord)+')'));
  assert.equal(await ev('document.querySelector("[data-idiom-context] a").href'),grade==='pre1'?'https://www.kanjipedia.jp/kotoba/0001927000':'https://www.kanjipedia.jp/kotoba/0000739900');
  await clickText('学習内容を選び直す');
  assert.equal(await ev('localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")'),null);
  assert.equal(await ev('document.querySelectorAll("[data-reading-context-word]").length'),grade==='pre1'?11:8);
  await click('[data-reading-context-choices] summary');
  const contextWord=grade==='pre1'?'慧眼':'閾値';
  await click('[data-reading-context-word="'+contextWord+'"]');assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("1 / 1枚")'));
  assert.equal(await ev('document.querySelector(".learn-answer").hidden'),true);await click('[data-reveal]');
  assert.ok(await ev('document.querySelector("[data-reading-context]").textContent.includes('+JSON.stringify(grade==='pre1'?'えげん':'いきち')+')'));
  await clickText('学習内容を選び直す');
  assert.equal(await ev('localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")'),null);

  assert.ok(await ev('!!document.querySelector("[data-appendix-review]")'));
  await click('[data-appendix-details] summary');assert.ok(await ev('document.querySelector("[data-appendix-details]").textContent.includes("かぐら")&&document.querySelector("[data-appendix-details]").textContent.includes("鍛冶")&&document.querySelector("[data-appendix-details]").textContent.includes("くろうと")&&document.querySelector("[data-appendix-details]").textContent.includes("ことし")'));
  await click('[data-appendix-start]');assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("1 / 4枚")'));
  assert.equal(await ev('document.querySelector(".learn-answer").hidden'),true);await click('[data-reveal]');assert.equal(await ev('document.querySelector(".learn-answer strong").textContent'),'かぐら');
  await clickText('学習内容を選び直す');assert.equal(await ev('localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")'),null);
  await click('[data-candidate-guide] summary');assert.equal(await ev('document.querySelector("[data-candidate-guide]").open'),true);
  assert.ok(await ev('document.querySelector("[data-candidate-guide]").textContent.includes("オンライン")&&document.querySelector("[data-candidate-guide]").textContent.includes("未収録")'));
  assert.equal(await ev('localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")'),null);
  await click('[data-candidate-guide] summary');
  assert.equal(await ev('document.querySelector("[data-again-start]").disabled'),true);
  assert.equal(await ev('document.querySelector("[data-progress-metric=seen] strong").textContent'),'0枚');
  assert.equal(await ev('document.querySelector("[data-daily-count]").textContent'),'0 / 20枚');
  assert.equal(await ev('document.querySelectorAll("[data-milestone][data-earned=true]").length'),0);
  await click('[data-daily-start]');assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("1 / 20枚")'));
  await clickText('学習内容を選び直す');
  assert.equal(await ev('localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")'),null);
  await click('[data-daily-settings]');await click('[data-plan-budget="10"]');await click('[data-plan-save]');
  await wait('document.querySelector("[data-daily-count]").textContent==="0 / 10枚"');
  await click('[data-plan-budget="20"]');await click('[data-plan-save]');
  await wait('document.querySelector("[data-daily-count]").textContent==="0 / 20枚"');
  await ev('document.querySelector("[data-upper-progress] details").open=true');
  assert.equal(await ev('document.querySelectorAll("[data-progress-domain]").length'),6);
  assert.equal(await ev('document.querySelectorAll("[data-progress-date]").length'),7);
  assert.equal(await ev('document.querySelector("[data-home-action=review]").disabled'),true);
  assert.ok(await ev('document.querySelector("[data-home-action=mock]").href.endsWith("grade='+grade+'")'));
  await click('[data-home-action=fields]');assert.equal(await ev('document.activeElement.closest("[data-home-fields]")!==null'),true);
  await click('[data-home-action=diagnostic]');assert.equal(await ev('document.activeElement.closest("[data-diagnostic]")!==null'),true);
  await click('[data-home-action=paper]');await wait('document.querySelector("[data-study-pack] details").open');
  await click('[data-home-action=today]');assert.equal(await ev('document.querySelector(".learn-answer").hidden'),true);
  assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("1 / 10枚")'));
  await clickText('学習内容を選び直す');
  assert.equal(await ev('localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")'),null);
  assert.equal(await ev('document.querySelector("[data-pack-nav=format]")'),null);assert.equal(await ev('document.querySelector("[data-pack-nav=yoji]")'),null);
  assert.ok(await ev('document.querySelector("[data-candidate-mock]").href.endsWith("grade='+grade+'")'));
  for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
  await ev('document.querySelector("[data-upper-scope] details").open=true');
  await wait('!!document.querySelector("[data-scope-id=idioms]")');
  assert.equal(await ev('document.querySelector("[data-scope-id=proverbs]").dataset.scopeStatus'),'not-included');
  assert.equal(await ev('document.querySelector("[data-scope-id=proverbs] button")'),null);
  assert.equal(await ev('document.querySelector("[data-scope-id=idioms]").dataset.scopeStatus'),'reference-practice');
  assert.equal(await ev('!!document.querySelector("[data-scope-id=geo]")'),grade==='one');
  for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
  await click('[data-scope-field=yoji-dict-read]');
  assert.equal(await ev('document.querySelector("[data-field=yoji-dict-read]").getAttribute("aria-pressed")'),'true');
  const sentinel='normal-grade-untouched';await ev('localStorage.setItem("candidate-qa-normal-sentinel",'+JSON.stringify(sentinel)+')');
  await ev('document.querySelector("[data-study-pack] details").open=true');await wait('document.querySelector("[data-pack-result]").textContent.includes("35 / 35問")');
  await click('[data-field=yoji-dict-read]');await click('[data-start]');assert.ok(await ev('document.querySelector(".learn-answer").hidden'));await click('[data-reveal]');await clickText('もう一度（復習へ）');await clickText('学習内容を選び直す');
  assert.equal(await ev('Object.keys(JSON.parse(localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")).ratings).length'),1);
  assert.equal(await ev('document.querySelector("[data-home-action=review]").disabled'),false);
  assert.equal(await ev('document.querySelector("[data-progress-metric=again] strong").textContent'),'1枚');
  assert.equal(await ev('document.querySelector("[data-daily-count]").textContent'),'1 / 20枚');
  assert.equal(await ev('document.querySelector("[data-milestone=first]").dataset.earned'),'true');
  assert.equal(await ev('document.querySelector("[data-milestone=ten]").dataset.earned'),'false');
  assert.equal(await ev('document.querySelector("[data-progress-metric=seen] strong").textContent'),'1枚');
  await click('[data-again-domain=radical]');assert.equal(await ev('document.querySelector("[data-again-start]").disabled'),true);
  await click('[data-again-domain=all]');await click('[data-again-limit="5"]');await click('[data-again-start]');
  assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("1 / 1枚")'));
  assert.equal(await ev('document.querySelector(".learn-answer").hidden'),true);
  await clickText('学習内容を選び直す');
  assert.equal(await ev('document.querySelector("[data-progress-metric=again] strong").textContent'),'1枚');
  await click('[data-home-action=review]');assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("1 / 1枚")'));
  await clickText('学習内容を選び直す');
  await ev('document.querySelector("[data-pocket-cards] details").open=true');await wait('!!document.querySelector("[data-cards-result] strong")');await click('[data-cards-mode=again]');assert.ok(await ev('document.querySelector("[data-cards-result]").textContent.includes("1 / 12枚")'));
  await send('Page.navigate',{url:base+'mock.html?grade='+grade});await wait('!!document.querySelector("[data-mock-action=start]")');assert.ok(await ev('document.querySelector("[data-guide-scope]").href.endsWith("grade='+grade+'#upper-scope")'));await click('[data-mock-action=start]');await wait('!!localStorage.getItem("kanken_extended_'+grade+'_mock_v1")');
  await send('Page.navigate',{url:base+'mock.html?grade='+grade});await wait('!!document.querySelector("[data-mock-action=resume]")');assert.ok(await ev('document.querySelector("[data-back-to-learn]").href.endsWith("grade='+grade+'")'));
  assert.equal(await ev('localStorage.getItem("candidate-qa-normal-sentinel")'),sentinel);
 }
 // 正常な保存値を退避し、破損・級違い・復旧時の挙動を実ブラウザで確認する。
 for(const [grade,other,count] of [['pre1','one','10,510'],['one','pre1','19,649']]){
  const key='kanken_extended_'+grade+'_selfcheck_v1',otherKey='kanken_extended_'+other+'_selfcheck_v1',mock='kanken_extended_'+grade+'_mock_v1',otherMock='kanken_extended_'+other+'_mock_v1';
  const readKey=k=>ev('localStorage.getItem('+JSON.stringify(k)+')');
  const setKey=(k,v)=>ev('localStorage.setItem('+JSON.stringify(k)+','+JSON.stringify(v)+')');
  const originals=await Promise.all([key,otherKey,mock,otherMock].map(readKey));
  assert.ok(originals.every(v=>typeof v==='string'&&v.length>0));
  for(const invalid of ['{broken-json',originals[1]]){
   await setKey(key,invalid);
   await send('Page.navigate',{url:base+'learn.html?grade='+grade});
   await wait('document.querySelector("#learning").textContent.includes("保存済み記録を安全に読み込めない")');
   assert.equal(await ev('document.querySelector("[data-mode=recommended]")'),null);
   assert.equal(await ev('document.querySelector("[data-again-start]")'),null);
   assert.equal(await ev('document.querySelector("[data-daily-goal]")'),null);
   assert.equal(await ev('document.querySelector("[data-study-milestones]")'),null);
   assert.ok(await ev('document.querySelector("[data-upper-progress]").textContent.includes("記録を安全に読み込めない")'));
   for(const action of ['review','diagnostic','final'])assert.equal(await ev('document.querySelector("[data-home-action='+action+']").disabled'),true);
   await click('[data-home-action=today]');await click('[data-reveal]');await clickText('学習内容を選び直す');
   assert.equal(await readKey(key),invalid);
   await click('[data-field=yoji-dict-read]');await click('[data-start]');await click('[data-reveal]');await clickText('見本を確認した');
   assert.equal(await readKey(key),invalid);assert.equal(await readKey(otherKey),originals[1]);
  }
  await setKey(key,originals[0]);
  await send('Page.navigate',{url:base+'learn.html?grade='+grade});
  await wait('!!document.querySelector("[data-mode=recommended]")');
  assert.ok(await ev('document.querySelector("#learning").textContent.includes("'+count+'")'));
  // 画面上の級切替でも別級の記録は変化しない。
  await click('[data-grade='+other+']');
  await wait('document.querySelector("[data-candidate-mock]").href.endsWith("grade='+other+'") && !!document.querySelector("[data-mode=recommended]")');
  await click('[data-grade='+grade+']');
  await wait('document.querySelector("[data-candidate-mock]").href.endsWith("grade='+grade+'") && !!document.querySelector("[data-mode=recommended]")');
  assert.equal(await readKey(key),originals[0]);assert.equal(await readKey(otherKey),originals[1]);
  for(const invalid of ['{broken-json',originals[3]]){
   await setKey(mock,invalid);
   await send('Page.navigate',{url:base+'mock.html?grade='+grade});
   await wait('!!document.querySelector("[data-mock-action=reload]")');
   assert.equal(await ev('document.querySelector("[data-mock-action=start]")'),null);
   assert.equal(await ev('document.querySelector("[data-mock-action=resume]")'),null);
   assert.equal(await readKey(mock),invalid);assert.equal(await readKey(otherMock),originals[3]);
  }
  await setKey(mock,originals[2]);
  await send('Page.navigate',{url:base+'mock.html?grade='+grade});await wait('!!document.querySelector("[data-mock-action=resume]")');
  assert.deepEqual(await Promise.all([key,otherKey,mock,otherMock].map(readKey)),originals);
 }
 // 配信候補でも完了検定から分野別の復習へ遷移できる。
 const targetGrade='pre1',mockStorage='kanken_extended_pre1_mock_v1';
 await send('Page.navigate',{url:base+'mock.html?grade='+targetGrade});await wait('!!document.querySelector("[data-mock-action=resume]")');
 await click('[data-mock-action=resume]');await wait('!!document.querySelector("[data-mock-answer]")');
 await ev('(()=>{const e=document.querySelector("[data-mock-answer]");e.value="ためし";e.dispatchEvent(new Event("input"));})()');
 await click('[data-mock-action=submit]');await click('[data-mock-action=confirm-submit]');await click('[data-mock-action=mark-again]');await click('[data-mock-action=complete]');
 await wait('!!document.querySelector("[data-mock-analysis]")');assert.equal(await ev('document.querySelectorAll("[data-mock-analysis-section]").length'),8);
 const completedRaw=await ev('localStorage.getItem('+JSON.stringify(mockStorage)+')');
 await click('[data-mock-section-link=read]');await wait('!!document.querySelector("[data-mock-target-start]")');
 assert.equal(await ev('document.querySelector("[data-mock-target-details]").open'),true);
 await click('[data-mock-target-reason=wrong]');assert.ok(await ev('document.querySelector("[data-mock-target-count]").textContent.includes("未解消 1問")'));
 await click('[data-mock-target-start]');await click('[data-reveal]');await clickText('思い出せた');
 assert.equal(await ev('localStorage.getItem('+JSON.stringify(mockStorage)+')'),completedRaw);
 await click('[data-mock-review-return]');
 assert.equal(await ev('document.activeElement.closest("#final-review")!==null'),true);
 assert.equal(await ev('document.querySelector("[data-mock-target-details]").open'),true);
 assert.equal(await ev('document.querySelector("[data-mock-target-section=read]").getAttribute("aria-pressed")'),'true');
 assert.equal(await ev('document.querySelector("[data-mock-target-reason=wrong]").getAttribute("aria-pressed")'),'true');
 assert.equal(await ev('document.querySelector("[data-mock-target-start]").disabled'),true);
 assert.ok(await ev('document.querySelector("[data-mock-retry]").textContent.includes("99")'));
 assert.equal(await ev('localStorage.getItem('+JSON.stringify(mockStorage)+')'),completedRaw);
 // 読み分けの実カードを各級の自己評価復習から開く。合成記録を保存・復元する。
 for(const [grade,word,id] of [["pre1","芥子","extended-pre1-vocab-read-82a5-5b50"],["one","躑躅","extended-one-vocab-read-8e91-8e85"]]){
  const key='kanken_extended_'+grade+'_selfcheck_v1',old=await ev('localStorage.getItem('+JSON.stringify(key)+')');
  const state={version:1,revision:'2026-12-09-fixed-1',grade,ratings:{[id]:{rating:'again',seen:1,streak:0,lastAt:1700000000000,dueAt:1700000000000}}},raw=JSON.stringify(state);
  await ev('localStorage.setItem('+JSON.stringify(key)+','+JSON.stringify(raw)+')');
  await send('Page.navigate',{url:base+'learn.html?grade='+grade});await wait('document.readyState==="complete"&&!!document.querySelector("[data-home-action=review]")&&document.querySelector("[data-grade='+grade+']")?.getAttribute("aria-pressed")==="true"');
  await click('[data-home-action=review]');assert.equal(await ev('document.querySelector(".learn-answer").hidden'),true);
  await click('[data-reveal]');assert.ok(await ev('document.querySelector("[data-reading-context]")?.textContent.includes('+JSON.stringify(word)+')'));
  assert.equal(await ev('document.querySelectorAll("[data-reading-context] a").length'),2);
  assert.equal(await ev('localStorage.getItem('+JSON.stringify(key)+')'),raw);
  await ev(old===null?'localStorage.removeItem('+JSON.stringify(key)+')':'localStorage.setItem('+JSON.stringify(key)+','+JSON.stringify(old)+')');
 }
 await send('Page.navigate',{url:base+'sources.html'});await wait('document.title.includes("出典・利用条件")');
 assert.ok(await ev('document.querySelector("[data-candidate-guide-faq]").textContent.includes("10,510枚")&&document.querySelector("[data-candidate-guide-faq]").textContent.includes("19,649枚")'));
 for(const grade of ['pre1','one']){
  await send('Page.navigate',{url:base+'sources.html'});await wait('!!document.querySelector("[data-source-scope='+grade+']")');
  const before=await ev('JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))');
  await click('[data-source-scope='+grade+']');await wait('location.search==="?grade='+grade+'"&&location.hash==="#upper-scope"&&!!document.querySelector("#upper-scope [data-scope-id=idioms]")');
  assert.equal(await ev('document.querySelector("#upper-scope details").open'),true);
  assert.equal(await ev('!!document.querySelector("#upper-scope [data-scope-id=geo]")'),grade==='one');
  assert.equal(await ev('JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))'),before);
 }
 await send('Page.navigate',{url:base+'sources.html'});await wait('document.title.includes("出典・利用条件")');
 assert.ok(await ev('document.body.textContent.includes("CC BY-SA 4.0") && document.body.textContent.includes("未確認")'));
 assert.equal(await ev('document.querySelector("meta[name=robots]").content'),'noindex,nofollow');
 assert.equal(await ev('navigator.serviceWorker.getRegistrations().then(r=>r.length)'),0);
 for(const path of ['review.html','format.html','data/yoji-context-drafts.json','data/format-extra-pre1.json','learn-model.js','format-reserve-model.js','sw.js','../../index.html'])assert.equal((await fetch(base+path)).status,404,path);
 assert.deepEqual(errors,[]);
 console.log('UPPER REFERENCE CANDIDATE BROWSER PASS: isolated mount, both grades, widths, study and mock storage, pack, corrupted and wrong-grade records, recovery, grade switching, sources, no SW, draft files 404');
}finally{await b.close();}
