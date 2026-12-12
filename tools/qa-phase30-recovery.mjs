// Isolated browser only; synthetic records, no account or real learner data.
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const browser=await openHarness(process.argv[2]||'google-chrome',{siteRoot:'tools/out/phase30-live',alternateSiteRoot:'tools/out/phase30-candidate',mount:'/kanken/'});
const {base,send,evaluate:ev,wait,errors}=browser;
const visible=s=>`(()=>{const e=document.querySelector(${JSON.stringify(s)});return !!e&&!e.closest('[hidden]')&&e.getClientRects().length>0})()`;
async function click(s){await wait(visible(s));await ev(`(()=>{const b=document.querySelector(${JSON.stringify(s)});if(b.disabled)throw Error('disabled');b.click()})()`);}
async function route(r,s){await ev('location.hash='+JSON.stringify('#/'+r));await wait(visible(s));await wait("!document.querySelector('#app-main[aria-busy],#app-main .loading-card')");}
async function overflow(){assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'horizontal overflow');}
try{
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:740,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:base+'?grade=4#/home'});await wait(visible('.kanken-hero'));await wait('!!navigator.serviceWorker.controller',90000);
 const oldCache='kanken-manabicho-/kanken/-v34',newCache='kanken-manabicho-/kanken/-v35';
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(oldCache)+'))',90000);
 await ev("caches.open('unrelated-phase30')");
 const seeded=await ev(`(async()=>{const s=await import('./js/store.js'),d=await import('./js/data.js');const qs=await d.loadQuestions('yomi'),ws=await d.loadQuestions('kakitori');const a=qs.find(q=>q.sourceConfidence==='high'&&q.targetChar),b=ws.find(q=>q.sourceConfidence==='high'&&q.targetChar&&q.targetChar!==a.targetChar);if(!a||!b)throw Error('fixtures');const due=new Date();due.setDate(due.getDate()+10);const day=due.toISOString().slice(0,10);s.updateState(x=>{x.srs['question:'+a.id]={level:1,wrong:1,seen:1,lastRating:'wrong',due:day,field:'yomi'};x.srs['question:'+b.id]={level:1,wrong:1,seen:1,lastRating:'wrong',due:day,field:'kakitori'};x.stats.sessions.push({at:new Date().toISOString(),type:'drill',field:'yomi',count:5,correct:3,seconds:120});x.examDate=day;x.settings.examDateCustomized=true;return x});return {srs:s.loadState().srs,sessions:s.loadState().stats.sessions,chars:[a.targetChar,b.targetChar]};})()`);
 browser.activateAlternateSite();await ev('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)');
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(newCache)+')&&!x.includes('+JSON.stringify(oldCache)+')&&x.includes("unrelated-phase30"))',90000);
 await send('Page.reload');await wait(visible('.kanken-hero'));await wait("!!navigator.serviceWorker.controller");
 const after=await ev("(async()=>{const s=(await import('./js/store.js')).loadState();return {srs:s.srs,sessions:s.stats.sessions};})()");
 assert.deepEqual(after.srs,seeded.srs);assert.deepEqual(after.sessions,seeded.sessions);
 console.log('PASS v34→v35 and hero, saved progress, unrelated cache');
 await route('focus?field=yomi','[data-focus-field="yomi"]');assert.equal(await ev("document.querySelector('[data-focus-field=yomi]').getAttribute('aria-pressed')"),'true');await overflow();
 await click('[data-focus-field="kakitori"]');assert.equal(await ev("document.querySelector('[data-focus-field=kakitori]').getAttribute('aria-pressed')"),'true');
 await route('worksheet','[data-sheet-mode=focus]');await click('[data-sheet-mode=focus]');
 await wait(visible('[data-sheet-target]:not([data-sheet-target=all])'));await click('[data-sheet-target]:not([data-sheet-target=all])');await overflow();
 assert.ok(await ev("document.querySelectorAll('.worksheet-problems li').length>0"));
 await route('stats','[data-family-report]');assert.ok(await ev("document.querySelector('[data-family-report]').textContent.includes('3 / 5問')"));await click('[data-family-days="14"]');assert.equal(await ev("document.querySelector('[data-family-days=\"14\"]').getAttribute('aria-pressed')"),'true');await overflow();
 await route('plan','.recovery-week');await overflow();
 await route('catalog?q='+encodeURIComponent(seeded.chars[0]),'[data-query]');assert.equal(await ev("document.querySelector('[data-query]').value"),seeded.chars[0]);await overflow();
 console.log('PASS focus filters, targeted worksheet, family report, seven-day plan, atlas entry');
 await route('drill','[data-training-limit="5"]');await click('[data-training-limit="5"]');await click('[data-field="yomi"]');
 let firstAnswer='';
 for(let i=0;i<10;i++){
  await wait(visible('.kana-answer input'));
  await ev('document.querySelector(".kana-answer input").value='+JSON.stringify(i===5&&firstAnswer?firstAnswer:'ああああああああああああああああああああ'));
  await click('.answer-submit');await wait(visible('.feedback'));
  if(i===0)firstAnswer=await ev("document.querySelector('.feedback p').textContent.replace(/^答え：/,'')");
  await click('[data-next]');
 }
 await wait(visible('[data-show-drill-review]'));const before=await ev("localStorage.getItem('kanken4_progress_v2')");
 await click('[data-show-drill-review]');await click('[data-review-filter="all"]');
 assert.equal(await ev("document.querySelectorAll('#drill-review-panel details:not([hidden])').length"),5);
 const related=await ev("Array.from(document.querySelectorAll('#drill-review-panel details')).findIndex(x=>x.querySelector('.recovery-related button'))");
 assert.ok(related>=0,'review contains explicit target character');
 await ev("document.querySelectorAll('#drill-review-panel details')["+related+"].open=true");
 await ev("document.querySelectorAll('#drill-review-panel details')["+related+"].querySelector('.recovery-related button').click()");
 await wait("!document.querySelector('.recovery-related-panel:not([hidden])')?.textContent.includes('類題を探しています')");
 if(await ev("!!document.querySelector('.recovery-related-panel:not([hidden]) .primary-button')"))await click('.recovery-related-panel:not([hidden]) .primary-button');
 assert.equal(await ev("localStorage.getItem('kanken4_progress_v2')"),before);await overflow();
 console.log('PASS drill review, related self-check and no record changes');
 await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 try{await route('home','.kanken-hero');await route('stats','[data-family-report]');await route('plan','.recovery-week');}finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
 assert.deepEqual(errors,[]);console.log('PASS offline and no uncaught JS errors');
}finally{await browser.close();}
