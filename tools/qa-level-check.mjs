// 級横断チェックを実ブラウザで検証する。利用者の実データは使用しない。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome',{siteRoot:'tools/out/level-live',alternateSiteRoot:'tools/out/level-candidate',mount:'/kanken/'}),{base,send,evaluate:ev,wait,errors}=b;
const visible=s=>"(()=>{const e=document.querySelector("+JSON.stringify(s)+");return !!e&&e.getClientRects().length>0&&!e.closest('[hidden]')})()";
const snapshot="JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))";
async function click(s){await wait(visible(s));await ev("document.querySelector("+JSON.stringify(s)+").click()");}
async function chooseText(text){await ev("(()=>{const b=[...document.querySelectorAll('.lc-options button')].find(x=>x.textContent==="+JSON.stringify(text)+");if(!b)throw Error('missing option');b.click()})()");}
async function width(w){await send('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+w);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'width '+w);}
async function start(){await click('.lc-primary');await wait(visible('.lc-question'));}
async function answerAll(mode){
 for(let n=0;n<16;n++){
  if(await ev("!!document.querySelector('.lc-recommend')"))return n;
  await wait(visible('.lc-question'));
  assert.equal(await ev("document.querySelectorAll('.lc-option').length"),4);
  assert.equal(await ev("document.activeElement.id"),'lc-title');
  if(mode==='unknown')await click('.lc-unknown');
  else{
   const q=await ev("(async()=>{const m=await import('./js/level-check.js');return m.LEVEL_BANK.flatMap(x=>x.items).find(x=>x.prompt===document.querySelector('.lc-prompt').textContent)})()");
   assert.ok(q);const answer=mode==='correct'||q.grade>=9?q.answer:q.options.find(x=>x!==q.answer);await chooseText(answer);
  }
 }
 await wait(visible('.lc-recommend'));return 16;
}
try{
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:base+'?grade=4#/home'});await wait(visible('.kanken-hero'));await wait('!!navigator.serviceWorker.controller',90000);
 const oldCache='kanken-manabicho-/kanken/-v41',newCache='kanken-manabicho-/kanken/-v42';
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(oldCache)+'))',90000);await ev("caches.open('unrelated-level-check')");
 const seeded=await ev("(async()=>{const s=await import('./js/store.js'),d=await import('./js/data.js'),r=await import('./js/retry24.js');const qs=await d.loadQuestions('yomi');s.updateState(x=>{x.srs['question:'+qs[0].id]={level:1,wrong:2,seen:3,lastRating:'wrong',due:'2099-12-31',field:'yomi'};return x});r.registerRetry('question:'+qs[1].id,'yomi',Date.now());return {srs:s.loadState().srs,queue:s.loadState().retryQueue,sessions:s.loadState().stats.sessions};})()");
 b.activateAlternateSite();await ev('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)');
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(newCache)+')&&!x.includes('+JSON.stringify(oldCache)+')&&x.includes("unrelated-level-check"))',90000);
 await send('Page.reload');await wait(visible('[data-level-check-link]'));await wait(visible('.kanken-hero'));
 assert.deepEqual(await ev("(async()=>{const s=(await import('./js/store.js')).loadState();return {srs:s.srs,queue:s.retryQueue,sessions:s.stats.sessions};})()"),seeded);
 const original=await ev(snapshot);
 await click('[data-level-check-link]');await wait(visible('.lc-facts'));assert.equal(await ev('location.search'),'?from=4');
 for(const w of [320,390,600,768,1024,1440])await width(w);
 await width(320);await start();assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));
 await ev("[...document.querySelectorAll('button')].find(x=>x.textContent==='ここまでで 結果を見る').click()");
 await wait(visible('.lc-title'));assert.equal(await ev("!!document.querySelector('.lc-recommend')"),false);
 assert.equal(await ev(snapshot),original);
 await ev("[...document.querySelectorAll('button')].find(x=>x.textContent==='もう一度チェックする').click()");
 await start();let count=await answerAll('unknown');assert.ok(count>=12&&count<=16);assert.equal(await ev("document.querySelector('.lc-grade').textContent"),'10級');assert.equal(await ev(snapshot),original);
 await ev("[...document.querySelectorAll('button')].find(x=>x.textContent==='もう一度チェックする').click()");await start();count=await answerAll('correct');assert.ok(count<=16);assert.equal(await ev("document.querySelector('.lc-grade').textContent"),'2級');assert.equal(await ev(snapshot),original);
 await ev("[...document.querySelectorAll('button')].find(x=>x.textContent==='もう一度チェックする').click()");await start();count=await answerAll('boundary');assert.ok(count<=16);assert.equal(await ev("document.querySelector('.lc-grade').textContent"),'8級');assert.equal(await ev(snapshot),original);
 assert.equal(await ev("localStorage.getItem('kanken_selected_grade')"),'4');
 await click('.lc-recommend a');await wait(visible('#home-title'));await wait("localStorage.getItem('kanken_selected_grade')==='8'");
 assert.equal(await ev("document.querySelector('[data-grade-label]').textContent"),'漢検8級');
 assert.equal(await ev("localStorage.getItem('kanken4_progress_v2')"),JSON.parse(original).kanken4_progress_v2);
 console.log('PASS adaptive paths 10/8/2, partial stop, 6 responsive widths, explicit selection, existing records untouched');
 await ev("location.hash='#/grades'");await wait(visible('.grade-guide'));await wait(visible('[data-level-check-link]'));
 await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 try{await click('[data-level-check-link]');await wait(visible('.lc-facts'));assert.equal(await ev('location.search'),'?from=8');await start();await answerAll('unknown');assert.equal(await ev("document.querySelector('.lc-grade').textContent"),'10級');}
 finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
 console.log('PASS offline level check, v41 to v42 and unrelated cache preserved');
 await ev('localStorage.clear()');await send('Page.navigate',{url:base+'index.html#/grades'});await wait(visible('.grade-guide'));assert.equal(await ev('localStorage.length'),0);await click('[data-level-check-link]');await wait(visible('.lc-facts'));assert.equal(await ev('localStorage.length'),0);await start();await answerAll('unknown');assert.equal(await ev('localStorage.length'),0);
 assert.deepEqual(errors,[]);console.log('PASS first visit before selecting any grade, no storage writes, no uncaught errors');
}finally{await b.close();}
