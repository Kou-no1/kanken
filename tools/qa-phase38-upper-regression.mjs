// 生成した独立配信ツリーを /kanken/upper/ に置き、保存・紙教材・検定・境界を検証する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
import {upperNavigation,checkUpperNavigation} from './lib/upper-navigation-qa.mjs';
const b=await openHarness(process.argv[2]||'google-chrome',{siteRoot:'tools/out/phase38-candidate/upper',mount:'/kanken/upper/'}),{base,send,evaluate:ev,wait,errors}=b;
const {click,clickText,showDetails,navigate,expectView,go}=upperNavigation(b);
try{
 await checkUpperNavigation(b,base+'learn.html');
 for(const [grade,count] of [['pre1','10,510'],['one','19,649']]){
  await navigate(base+'learn.html?grade='+grade);await expectView('home',{focus:false});
  assert.deepEqual(await ev('Array.from(document.querySelectorAll("[data-home-action]")).map(e=>e.dataset.homeAction).sort()'),['today','review','diagnostic','fields','final','mock','paper','words','progress'].sort());
  await go('progress');
  assert.ok(await ev('document.querySelector("#learning").textContent.includes("'+count+'")'));
  await go('words');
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
  await expectView('words');
  assert.equal(await ev('localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")'),null);
  assert.equal(await ev('document.querySelectorAll("[data-reading-context-word]").length'),grade==='pre1'?11:8);
  await click('[data-reading-context-choices] summary');
  const contextWord=grade==='pre1'?'慧眼':'閾値';
  await click('[data-reading-context-word="'+contextWord+'"]');assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("1 / 1枚")'));
  assert.equal(await ev('document.querySelector(".learn-answer").hidden'),true);await click('[data-reveal]');
  assert.ok(await ev('document.querySelector("[data-reading-context]").textContent.includes('+JSON.stringify(grade==='pre1'?'えげん':'いきち')+')'));
  await clickText('学習内容を選び直す');
  await expectView('words');
  assert.equal(await ev('localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")'),null);

  await go('corrected-appendix');assert.ok(await ev('!!document.querySelector("[data-appendix-review]")'));
  await click('[data-appendix-details] summary');assert.ok(await ev('document.querySelector("[data-appendix-details]").textContent.includes("かぐら")&&document.querySelector("[data-appendix-details]").textContent.includes("鍛冶")&&document.querySelector("[data-appendix-details]").textContent.includes("くろうと")&&document.querySelector("[data-appendix-details]").textContent.includes("ことし")'));
  await click('[data-appendix-start]');assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("1 / 4枚")'));
  assert.equal(await ev('document.querySelector(".learn-answer").hidden'),true);await click('[data-reveal]');assert.equal(await ev('document.querySelector(".learn-answer strong").textContent'),'かぐら');
  await clickText('学習内容を選び直す');assert.equal(await ev('localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")'),null);
  await expectView('corrected-appendix');await go('home');
  await click('[data-candidate-guide] summary');assert.equal(await ev('document.querySelector("[data-candidate-guide]").open'),true);
  assert.ok(await ev('document.querySelector("[data-candidate-guide]").textContent.includes("オンライン")&&document.querySelector("[data-candidate-guide]").textContent.includes("未収録")'));
  assert.equal(await ev('localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")'),null);
  await click('[data-candidate-guide] summary');
  await go('progress');
  assert.equal(await ev('document.querySelector("[data-again-start]").disabled'),true);
  assert.equal(await ev('document.querySelector("[data-progress-metric=seen] strong").textContent'),'0枚');
  assert.equal(await ev('document.querySelector("[data-daily-count]").textContent'),'0 / 20枚');
  assert.equal(await ev('document.querySelectorAll("[data-milestone][data-earned=true]").length'),0);
  await click('[data-daily-start]');assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("1 / 20枚")'));
  await clickText('学習内容を選び直す');
  await expectView('progress');
  assert.equal(await ev('localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")'),null);
  await click('[data-daily-settings]');await expectView('plan',{focus:false});await click('[data-plan-budget="10"]');await click('[data-plan-save]');
  assert.ok(await ev('document.querySelector("[data-plan-status]").textContent.includes("保存しました")'));await go('progress');
  await wait('document.querySelector("[data-daily-count]").textContent==="0 / 10枚"');
  await go('plan');await click('[data-plan-budget="20"]');await click('[data-plan-save]');await go('progress');
  await wait('document.querySelector("[data-daily-count]").textContent==="0 / 20枚"');
  await showDetails('[data-upper-progress] details:not([data-study-milestones])');
  assert.equal(await ev('document.querySelectorAll("[data-progress-domain]").length'),6);
  assert.equal(await ev('document.querySelectorAll("[data-progress-date]").length'),7);
  await go('home');assert.equal(await ev('document.querySelector("[data-home-action=review]").disabled'),true);
  assert.ok(await ev('document.querySelector("[data-home-action=mock]").href.endsWith("grade='+grade+'")'));
  await click('[data-home-action=fields]');assert.equal(await ev('document.activeElement.closest("[data-home-fields]")!==null'),true);
  await expectView('fields');await go('home');await click('[data-home-action=diagnostic]');assert.equal(await ev('document.activeElement.closest("[data-diagnostic]")!==null'),true);
  await expectView('plan');await go('home');await click('[data-home-action=paper]');await wait('document.querySelector("[data-study-pack] details").open');
  await expectView('paper');
  assert.equal(await ev('document.querySelector("[data-pack-nav=format]")'),null);assert.equal(await ev('document.querySelector("[data-pack-nav=yoji]")'),null);
  await click('[data-pack-nav=plan]');await expectView('plan');
  await go('paper');await click('[data-pack-nav=review]');await expectView('final-review');
  await go('home');await click('[data-home-action=today]');assert.equal(await ev('document.querySelector(".learn-answer").hidden'),true);
  assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("1 / 10枚")'));
  await clickText('学習内容を選び直す');
  await expectView('home');
  assert.equal(await ev('localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")'),null);
  assert.ok(await ev('document.querySelector("[data-candidate-mock]").href.endsWith("grade='+grade+'")'));
  for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
  await go('upper-scope');await showDetails('[data-upper-scope] details');
  await wait('!!document.querySelector("[data-scope-id=idioms]")');
  assert.equal(await ev('document.querySelector("[data-scope-id=proverbs]").dataset.scopeStatus'),'not-included');
  assert.equal(await ev('document.querySelector("[data-scope-id=proverbs] button")'),null);
  assert.equal(await ev('document.querySelector("[data-scope-id=idioms]").dataset.scopeStatus'),'reference-practice');
  assert.equal(await ev('!!document.querySelector("[data-scope-id=geo]")'),grade==='one');
  for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
  await click('[data-scope-field=yoji-dict-read]');
  await expectView('fields',{focus:false});assert.equal(await ev('document.activeElement===document.querySelector("[data-field=yoji-dict-read]")'),true);
  assert.equal(await ev('document.querySelector("[data-field=yoji-dict-read]").getAttribute("aria-pressed")'),'true');
  const sentinel='normal-grade-untouched';await ev('localStorage.setItem("candidate-qa-normal-sentinel",'+JSON.stringify(sentinel)+')');
  await go('paper');await showDetails('[data-study-pack] details');await wait('document.querySelector("[data-pack-result]").textContent.includes("35 / 35問")');
  await go('fields');await click('[data-field=yoji-dict-read]');await click('[data-start]');assert.ok(await ev('document.querySelector(".learn-answer").hidden'));await click('[data-reveal]');await clickText('もう一度（復習へ）');await clickText('学習内容を選び直す');
  assert.equal(await ev('Object.keys(JSON.parse(localStorage.getItem("kanken_extended_'+grade+'_selfcheck_v1")).ratings).length'),1);
  await expectView('fields');await go('home');assert.equal(await ev('document.querySelector("[data-home-action=review]").disabled'),false);
  await go('progress');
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
  await expectView('progress');await go('home');await click('[data-home-action=review]');assert.ok(await ev('document.querySelector("#learning h2").textContent.includes("1 / 1枚")'));
  await clickText('学習内容を選び直す');
  await expectView('home');await go('paper');await showDetails('[data-pocket-cards] details');await wait('!!document.querySelector("[data-cards-result] strong")');await click('[data-cards-mode=again]');assert.ok(await ev('document.querySelector("[data-cards-result]").textContent.includes("1 / 12枚")'));
  await navigate(base+'mock.html?grade='+grade);await wait('!!document.querySelector("[data-mock-action=start]")');assert.ok(await ev('document.querySelector("[data-guide-scope]").href.endsWith("grade='+grade+'#upper-scope")'));await click('[data-mock-action=start]');await wait('!!localStorage.getItem("kanken_extended_'+grade+'_mock_v1")');
  await navigate(base+'mock.html?grade='+grade);await wait('!!document.querySelector("[data-mock-action=resume]")');assert.ok(await ev('document.querySelector("[data-back-to-learn]").href.endsWith("grade='+grade+'")'));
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
   await navigate(base+'learn.html?grade='+grade);await expectView('home',{focus:false});
   await wait('document.querySelector("#learning").textContent.includes("保存済み記録を安全に読み込めない")');
   await go('fields');
   assert.equal(await ev('document.querySelector("[data-mode=recommended]")'),null);
   await go('progress');
   assert.equal(await ev('document.querySelector("[data-again-start]")'),null);
   assert.equal(await ev('document.querySelector("[data-daily-goal]")'),null);
   assert.equal(await ev('document.querySelector("[data-study-milestones]")'),null);
   assert.ok(await ev('document.querySelector("[data-upper-progress]").textContent.includes("記録を安全に読み込めない")'));
   await go('home');
   for(const action of ['review','diagnostic','final'])assert.equal(await ev('document.querySelector("[data-home-action='+action+']").disabled'),true);
   await click('[data-home-action=today]');await click('[data-reveal]');await clickText('学習内容を選び直す');
   await expectView('home');
   assert.equal(await readKey(key),invalid);
   await go('fields');await click('[data-field=yoji-dict-read]');await click('[data-start]');await click('[data-reveal]');await clickText('見本を確認した');
   assert.equal(await readKey(key),invalid);assert.equal(await readKey(otherKey),originals[1]);
  }
  await setKey(key,originals[0]);
  await navigate(base+'learn.html?grade='+grade);await expectView('home',{focus:false});await go('progress');
  assert.equal(await ev('["new","seen"].reduce((n,k)=>n+Number(document.querySelector("[data-progress-metric="+k+"] strong").textContent.replace(/[^0-9]/g,"")),0)'),Number(count.replace(/,/g,'')));
  await go('fields');await wait('!!document.querySelector("[data-mode=recommended]")');
  // 画面上の級切替でも別級の記録は変化しない。
  await click('[data-grade='+other+']');
  await wait('location.search==="?grade='+other+'"&&document.querySelector("[data-candidate-mock]").href.endsWith("grade='+other+'") && !!document.querySelector("[data-mode=recommended]")');await expectView('fields');
  await click('[data-grade='+grade+']');
  await wait('location.search==="?grade='+grade+'"&&document.querySelector("[data-candidate-mock]").href.endsWith("grade='+grade+'") && !!document.querySelector("[data-mode=recommended]")');await expectView('fields');
  assert.equal(await readKey(key),originals[0]);assert.equal(await readKey(otherKey),originals[1]);
  for(const invalid of ['{broken-json',originals[3]]){
   await setKey(mock,invalid);
   await navigate(base+'mock.html?grade='+grade);
   await wait('!!document.querySelector("[data-mock-action=reload]")');
   assert.equal(await ev('document.querySelector("[data-mock-action=start]")'),null);
   assert.equal(await ev('document.querySelector("[data-mock-action=resume]")'),null);
   assert.equal(await readKey(mock),invalid);assert.equal(await readKey(otherMock),originals[3]);
  }
  await setKey(mock,originals[2]);
  await navigate(base+'mock.html?grade='+grade);await wait('!!document.querySelector("[data-mock-action=resume]")');
  assert.deepEqual(await Promise.all([key,otherKey,mock,otherMock].map(readKey)),originals);
 }
 // 配信候補でも完了検定から分野別の復習へ遷移できる。
 const targetGrade='pre1',mockStorage='kanken_extended_pre1_mock_v1';
 await navigate(base+'mock.html?grade='+targetGrade);await wait('!!document.querySelector("[data-mock-action=resume]")');
 await click('[data-mock-action=resume]');await wait('!!document.querySelector("[data-mock-answer]")');
 await ev('(()=>{const e=document.querySelector("[data-mock-answer]");e.value="ためし";e.dispatchEvent(new Event("input"));})()');
 await click('[data-mock-action=submit]');await click('[data-mock-action=confirm-submit]');await click('[data-mock-action=mark-again]');await click('[data-mock-action=complete]');
 await wait('!!document.querySelector("[data-mock-analysis]")');assert.equal(await ev('document.querySelectorAll("[data-mock-analysis-section]").length'),8);
 const completedRaw=await ev('localStorage.getItem('+JSON.stringify(mockStorage)+')');
 await click('[data-mock-section-link=read]');await wait('!!document.querySelector("[data-mock-target-start]")');
 await expectView('final-review');
 assert.equal(await ev('document.querySelector("[data-mock-target-details]").open'),true);
 await click('[data-mock-target-reason=wrong]');assert.ok(await ev('document.querySelector("[data-mock-target-count]").textContent.includes("未解消 1問")'));
 await click('[data-mock-target-start]');await click('[data-reveal]');await clickText('思い出せた');
 assert.equal(await ev('localStorage.getItem('+JSON.stringify(mockStorage)+')'),completedRaw);
 await click('[data-mock-review-return]');
 await expectView('final-review');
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
  await navigate(base+'learn.html?grade='+grade);await wait('document.readyState==="complete"&&!!document.querySelector("[data-home-action=review]")&&document.querySelector("[data-grade='+grade+']")?.getAttribute("aria-pressed")==="true"');
  await click('[data-home-action=review]');assert.equal(await ev('document.querySelector(".learn-answer").hidden'),true);
  await click('[data-reveal]');assert.ok(await ev('document.querySelector("[data-reading-context]")?.textContent.includes('+JSON.stringify(word)+')'));
  assert.equal(await ev('document.querySelectorAll("[data-reading-context] a").length'),2);
  assert.equal(await ev('localStorage.getItem('+JSON.stringify(key)+')'),raw);
  await ev(old===null?'localStorage.removeItem('+JSON.stringify(key)+')':'localStorage.setItem('+JSON.stringify(key)+','+JSON.stringify(old)+')');
 }
 await navigate(base+'sources.html');await wait('document.title.includes("出典・利用条件")');
 assert.ok(await ev('document.querySelector("[data-candidate-guide-faq]").textContent.includes("10,510枚")&&document.querySelector("[data-candidate-guide-faq]").textContent.includes("19,649枚")'));
 for(const grade of ['pre1','one']){
  await navigate(base+'sources.html');await wait('!!document.querySelector("[data-source-scope='+grade+']")');
  const before=await ev('JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))');
  await click('[data-source-scope='+grade+']');await wait('location.search==="?grade='+grade+'"&&location.hash==="#upper-scope"&&!!document.querySelector("#upper-scope [data-scope-id=idioms]")');
  await expectView('upper-scope');
  assert.equal(await ev('document.querySelector("#upper-scope details").open'),true);
  assert.equal(await ev('!!document.querySelector("#upper-scope [data-scope-id=geo]")'),grade==='one');
  assert.equal(await ev('JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))'),before);
 }
 await navigate(base+'sources.html');await wait('document.title.includes("出典・利用条件")');
 assert.ok(await ev('document.body.textContent.includes("CC BY-SA 4.0") && document.body.textContent.includes("未確認")'));
 // 配信準備ツリーは承認済み公開HTMLを維持する。独立した未承認試用版のnoindexとは区別する。
 assert.equal(await ev('document.querySelector("meta[name=robots]")?.content??null'),null);
 assert.ok(await ev('!!document.querySelector("[data-normal-grades]")'));
 assert.equal(await ev('navigator.serviceWorker.getRegistrations().then(r=>r.length)'),0);
 for(const path of ['review.html','format.html','data/yoji-context-drafts.json','data/format-extra-pre1.json','learn-model.js','format-reserve-model.js','sw.js','../../index.html'])assert.equal((await fetch(base+path)).status,404,path);
 assert.deepEqual(errors,[]);
 console.log('UPPER REFERENCE CANDIDATE BROWSER PASS: visible purpose navigation, grade/view URL, reload/back/deep links, focus and 600px columns, both grades, study/mock storage, pack, corruption/recovery, sources, no SW, draft files 404');
}finally{await b.close();}
