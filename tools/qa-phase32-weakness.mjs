// 隔離ブラウザで合成の学習記録を使用し、Phase32と旧版移行を検証。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const browser=await openHarness(process.argv[2]||'google-chrome',{siteRoot:'tools/out/phase32-live',alternateSiteRoot:'tools/out/phase32-candidate',mount:'/kanken/'});
const {base,send,evaluate:ev,wait,errors}=browser;
const visible=s=>`(()=>{const e=document.querySelector(${JSON.stringify(s)});return !!e&&!e.closest('[hidden]')&&e.getClientRects().length>0})()`;
async function click(s){await wait(visible(s));await ev(`(()=>{const b=document.querySelector(${JSON.stringify(s)});if(b.disabled)throw Error('disabled');b.click()})()`);}
async function route(r,s){await ev('location.hash='+JSON.stringify('#/'+r));await wait(visible(s));await wait("!document.querySelector('#app-main[aria-busy],#app-main .loading-card')");}
async function overflow(){assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'horizontal overflow');}
try{
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:740,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:base+'?grade=4#/home'});await wait(visible('.kanken-hero'));await wait('!!navigator.serviceWorker.controller',90000);
 const oldCache='kanken-manabicho-/kanken/-v35',newCache='kanken-manabicho-/kanken/-v36';
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(oldCache)+'))',90000);
 await ev("caches.open('unrelated-phase32')");
 const seeded=await ev(`(async()=>{const s=await import('./js/store.js'),d=await import('./js/data.js'),qs=await d.loadQuestions('yomi');const a=qs.find(q=>q.sourceConfidence==='high'&&q.targetChar),b=qs.find(q=>q.sourceConfidence==='high'&&q.targetChar!==a.targetChar),c=qs.find(q=>q.sourceConfidence==='high'&&q.targetChar!==a.targetChar&&q.targetChar!==b.targetChar);if(!a||!b||!c)throw Error('fixtures');const now=Date.now(),due=new Date(now+10*86400000).toISOString().slice(0,10);s.updateState(x=>{for(const q of [a,b,c])x.srs['question:'+q.id]={level:1,wrong:1,seen:2,lastRating:'wrong',due,field:'yomi'};x.retryQueue=[{itemId:'question:'+b.id,field:'yomi',dueAt:now+86400000,createdAt:now,lastWrongAt:now,attempts:0},{itemId:'question:'+c.id,field:'yomi',dueAt:now-1000,createdAt:now-86400000,lastWrongAt:now-86400000,attempts:0}];x.stats.sessions.push({at:new Date().toISOString(),type:'drill',field:'yomi',count:10,correct:7,seconds:120},{at:new Date(now-7*86400000).toISOString(),type:'drill',field:'yomi',count:10,correct:4,seconds:120});return x});const z=s.loadState();return {srs:z.srs,sessions:z.stats.sessions,queue:z.retryQueue,chars:[a.targetChar,b.targetChar,c.targetChar]};})()`);
 browser.activateAlternateSite();await ev('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)');
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(newCache)+')&&!x.includes('+JSON.stringify(oldCache)+')&&x.includes("unrelated-phase32"))',90000);
 await send('Page.reload');await wait(visible('.kanken-hero'));await wait('!!navigator.serviceWorker.controller');
 const after=await ev("(async()=>{const s=(await import('./js/store.js')).loadState();return {srs:s.srs,sessions:s.stats.sessions,queue:s.retryQueue};})()");
 assert.deepEqual(after.srs,seeded.srs);assert.deepEqual(after.sessions,seeded.sessions);assert.deepEqual(after.queue,seeded.queue);
 console.log('PASS v35→v36, hero, records and unrelated cache');
 await route('stats','[data-weak-days="7"]');await wait(visible('[data-weak-char]'));
 const before=await ev("localStorage.getItem('kanken4_progress_v2')");
 await click('[data-weak-days="7"]');
 assert.ok(await ev("document.querySelector('[data-weak-field=yomi]').textContent.includes('+30ポイント')"));
 assert.ok(await ev("document.querySelector('[data-weak-field=kakitori]').textContent.includes('まだ練習記録がありません')"));
 await click('[data-weak-filter="waiting"]');assert.equal(await ev("document.querySelectorAll('[data-weak-char]').length"),1);
 assert.equal(await ev("document.querySelector('[data-weak-char]').dataset.weakChar"),seeded.chars[1]);
 await click('[data-weak-filter="due"]');assert.equal(await ev("document.querySelector('[data-weak-char]').dataset.weakChar"),seeded.chars[2]);
 await click('[data-weak-filter="focus"]');await click('[data-weak-char]');await overflow();
 assert.equal(await ev("document.querySelector('[data-weak-char]').dataset.weakChar"),seeded.chars[0]);
 assert.equal(await ev("localStorage.getItem('kanken4_progress_v2')"),before);
 console.log('PASS trends, sample-size guards, queued and focus map filters');
 await route('focus?char='+encodeURIComponent(seeded.chars[0]),'[data-focus-size]');
 assert.ok(await ev("document.querySelector('.plan-overview h2').textContent.includes('1問')"));await overflow();
 await route('focus?char='+encodeURIComponent(seeded.chars[1]),'[data-focus-sets]');
 assert.equal(await ev("document.querySelectorAll('[data-focus-size]').length"),0);
 await route('worksheet?char='+encodeURIComponent(seeded.chars[0]),'[data-sheet-print]');
 assert.equal(await ev("document.querySelector('[data-sheet-target][aria-pressed=true]').dataset.sheetTarget"),seeded.chars[0]);
 assert.ok(await ev("!document.querySelector('[data-sheet-print]').disabled"));await overflow();
 await route('worksheet?char='+encodeURIComponent(seeded.chars[1]),'[data-sheet-print]');
 assert.equal(await ev("document.querySelector('[data-sheet-target][aria-pressed=true]').dataset.sheetTarget"),seeded.chars[1]);
 assert.equal(await ev("document.querySelector('[data-sheet-print]').disabled"),true);
 await route('catalog?scope=all&q='+encodeURIComponent(seeded.chars[0]),'[data-query]');
 await wait("document.querySelector('[data-scope=all]')?.getAttribute('aria-pressed')==='true'");
 assert.equal(await ev("document.querySelector('[data-query]').value"),seeded.chars[0]);await overflow();
 console.log('PASS targeted practice, print, atlas and no silent fallback');
 await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 try{await route('stats','[data-weak-char]');await overflow();}finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
 assert.deepEqual(errors,[]);console.log('PASS offline and no uncaught JS errors');
}finally{await browser.close();}
