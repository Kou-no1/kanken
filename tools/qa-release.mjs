// 公開候補をサブパスに配置したブラウザ検査。利用者の実データや公開サイトを使わない。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const browser=await openHarness(process.argv[2]||'google-chrome',{siteRoot:'tools/out/release-site',mount:'/kanken/'});
const {base,send,evaluate:ev,wait,errors}=browser;
const q=s=>JSON.stringify(s),visible=s=>`(()=>{const e=document.querySelector(${q(s)});return !!e&&e.getClientRects().length>0&&!e.closest('[hidden]')})()`;
const text=s=>ev(`document.querySelector(${q(s)})?.textContent||''`);
async function click(s){await wait(visible(s));await ev(`(()=>{const e=document.querySelector(${q(s)});if(e.disabled)throw Error('disabled '+${q(s)});e.click()})()`);}
async function ready(s){await wait(`document.readyState==='complete'&&!document.querySelector('#app-main[aria-busy],#app-main .loading-card')&&${visible(s)}`);}
async function nav(g,route,selector){
 const url=base+'?grade='+g+'#/'+route,prev=await ev('performance.timeOrigin').catch(()=>null);
 if(await ev('location.href')===url){await send('Page.reload');await wait('performance.timeOrigin!=='+prev);}
 else{const r=await send('Page.navigate',{url});if(r.errorText)throw Error(r.errorText);if(r.loaderId&&prev!==null)await wait('performance.timeOrigin!=='+prev);}
 await wait('location.href==='+q(url));await ready(selector);
 assert.equal(await text('[data-grade-label]'),'漢検'+(g===2.5?'準2':g)+'級');
 for(let n=0;n<10&&await ev("!!document.querySelector('[data-close-celebration]')");n++)await click('[data-close-celebration]');
}
const saved=g=>ev("JSON.parse(localStorage.getItem('kanken"+g+"_progress_v2'))");
const raw=g=>ev("localStorage.getItem('kanken"+g+"_progress_v2')");
async function edit(g,js){await ev("(()=>{const key='kanken"+g+"_progress_v2',s=JSON.parse(localStorage.getItem(key));"+js+";localStorage.setItem(key,JSON.stringify(s));})()");}
async function noOverflow(){assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'横はみ出し');}
let passed=0,failed=0;
async function check(name,fn){try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+' '+e.message.slice(0,1000));}}
async function fileImport(value,confirm=true){
 // 隔離ブラウザのFile APIで選択を再現し、実際のchangeハンドラーと確認分岐を通る。
 await ev(`(()=>{window.confirm=()=>${confirm};const input=document.querySelector('[data-import]'),dt=new DataTransfer();dt.items.add(new File([JSON.stringify(${JSON.stringify(value)})],'qa-backup.json',{type:'application/json'}));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
}
try{
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await check('release subpath, first visit and no hidden developer files',async()=>{
  await send('Page.navigate',{url:base});await ready('.grade-guide');
  assert.equal(await ev('localStorage.length'),0);assert.equal(await ev("document.querySelectorAll('[data-grade-choice]').length"),6);
  for(const path of ['tools/extended-preview/index.html','gas/Code.gs','data/source/常用漢字表本表.json','../other-app/index.html']){
   assert.equal(await ev("fetch("+q(path)+").then(r=>r.status)"),404,path);
  }
  await click('[data-grade-choice="10"]');await ready('#home-title');assert.equal(await ev("localStorage.getItem('kanken_selected_grade')"),'10');
 });
 await check('40-minute exam pause/reload/resume without duplicate answer',async()=>{
  await nav(10,'mock','#mock-title');await click('[data-new]');await wait(visible('[data-mock-timer]'));
  assert.match(await text('[data-mock-timer]'),/^(40:00|39:5\d)$/);
  await click('.kana-grid button');await click('.mock-confirm');await wait(visible('[data-mock-next]'));
  await click('[data-pause]');await ready('#mock-title');
  let s=(await saved(10)).mockInProgress;assert.equal(s.results.length,1);assert.equal(s.answered,true);assert.equal(s.index,0);
  const refs=JSON.stringify(s.questionRefs),result=JSON.stringify(s.results);
  await nav(10,'mock','#mock-title');await click('[data-resume]');await wait(visible('[data-mock-next]'));
  assert.equal(await ev("document.querySelectorAll('.mock-confirm').length"),0);
  await click('[data-mock-next]');await wait(visible('.kana-grid button'));await noOverflow();await click('[data-pause]');await ready('#mock-title');
  s=(await saved(10)).mockInProgress;assert.equal(s.index,1);assert.equal(s.answered,false);assert.equal(JSON.stringify(s.questionRefs),refs);assert.equal(JSON.stringify(s.results),result);
 });
 await check('time expiry records one incomplete exam and no extra wrong items',async()=>{
  await nav(10,'mock','#mock-title');let before=await saved(10);
  await edit(10,'s.mockInProgress.remainingSeconds=1');
  await click('[data-resume]');await wait(visible('.mock-results'));
  assert.equal(await text('.practice-label'),'練習検定');assert.match(await text('.pass-label'),/合否を判定しません/);
  const after=await saved(10),score=after.mockScores[after.mockScores.length-1];
  assert.equal(after.mockScores.length,before.mockScores.length+1);assert.equal(score.complete,false);assert.equal(score.seconds,2400);
  assert.equal(after.mockInProgress,undefined);assert.equal(JSON.stringify(after.retryQueue),JSON.stringify(before.retryQueue));
  assert.ok(await ev("document.querySelector('.mock-review-list')?.textContent.includes('未解答')"));
  await nav(10,'mock','#mock-title');assert.equal((await saved(10)).mockScores.length,after.mockScores.length);
 });
 await check('60-minute exam, leave route, recover unchanged question set',async()=>{
  await nav(5,'mock','#mock-title');await click('[data-new]');await wait(visible('[data-mock-timer]'));
  assert.match(await text('[data-mock-timer]'),/^(60:00|59:5\d)$/);
  const refs=JSON.stringify((await saved(5)).mockInProgress.questionRefs);
  await click('.bottom-nav [data-route="home"]');await ready('#home-title');
  assert.equal((await saved(5)).mockInProgress.status,'paused');
  await nav(5,'mock','#mock-title');await click('[data-resume]');await wait(visible('[data-mock-timer]'));await click('[data-pause]');
  assert.equal(JSON.stringify((await saved(5)).mockInProgress.questionRefs),refs);
 });
 await check('broken saved question references remain unchanged',async()=>{
  await nav(5,'mock','#mock-title');
  await edit(5,"s.mockInProgress.questionRefs[0].id='nonexistent-qa-id'");
  const before=JSON.stringify((await saved(5)).mockInProgress);
  await click('[data-resume]');await wait(visible('[data-mock-retry]'));
  assert.equal(JSON.stringify((await saved(5)).mockInProgress),before);
  assert.ok((await text('#app-main')).includes('削除していません'));
 });
 await check('legacy 4th grade import and cross-grade, cancel, malformed backup preservation',async()=>{
  await nav(4,'settings','#settings-title');
  const other=await raw(10),old=await raw(4);
  await fileImport({format:'kanken-grade-backup',version:1,grade:10,state:{grade:10,version:3,srs:{}}});
  await wait("document.querySelector('[data-settings-message]').dataset.type==='error'");
  assert.equal(await raw(4),old);assert.equal(await raw(10),other);
  await fileImport({format:'kanken-grade-backup',version:1,grade:4,state:{version:3,srs:{},stats:{sessions:null}}});
  await wait("document.querySelector('[data-settings-message]').textContent.includes('読み込めません')");
  assert.equal(await raw(4),old);
  await fileImport({version:2,learning:{completedSteps:7},srs:{'kanji:震':{level:5,due:'2026-12-10'}}},true);
  await wait("document.querySelector('[data-settings-message]')?.textContent.includes('バックアップを読み込みました')");
  assert.equal((await saved(4)).learning.completedSteps,7);assert.equal((await saved(4)).srs['kanji:震'].level,5);assert.equal(await raw(10),other);
  const imported=await raw(4);
  await fileImport({version:2,learning:{completedSteps:1},srs:{}},false);
  await new Promise(r=>setTimeout(r,500));assert.equal(await raw(4),imported);
  await nav(4,'home','#home-title');assert.equal((await saved(4)).learning.completedSteps,7);
 });
 await check('all ten grades and reference lessons offline on packaged site',async()=>{
  await wait("!!navigator.serviceWorker?.controller",90000);
  await ev("caches.open('unrelated-app-test')");
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  try{
   for(const g of [10,9,8,7,6,5,4,3,2.5,2])await nav(g,'home','#home-title');
   await nav(5,'strokes?grade=5','.stroke-model');
   await nav(2,'catalog','#atlas-title');
   await nav(9,'supplement','.supplement-settings');
   assert.ok(await ev("caches.keys().then(keys=>keys.includes('unrelated-app-test'))"));
  }finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
 });
 console.log('RELEASE BROWSER RESULTS PASS='+passed+' FAIL='+failed+' UNCAUGHT='+errors.length);
 if(errors.length)console.log('ERRORS '+JSON.stringify(errors).slice(0,3000));
 if(failed||errors.length)process.exitCode=1;
}finally{await browser.close();}
