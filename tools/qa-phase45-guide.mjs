// 成人向け案内と通常級のPWA更新・記録保持・外部リンク制限を検証する。
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {openHarness} from './lib/chrome-harness.mjs';
const handlers={},scope='https://example.invalid/kanken/';
vm.runInNewContext(await readFile('tools/out/phase45-candidate/sw.js','utf8'),{self:{registration:{scope},addEventListener:(type,fn)=>handlers[type]=fn},URL,Response,Promise,Set});
for(const path of ['family-guide.html','css/family-guide.css','products/catalog.json','products/launch-gates.json','upper/learn.html']){
 for(const mode of ['navigate','same-origin']){
  let intercepted=false;handlers.fetch({request:{method:'GET',url:scope+path,mode},respondWith:()=>intercepted=true});assert.equal(intercepted,false,path);
 }
}
const b=await openHarness(process.argv[2]||'google-chrome',{siteRoot:'tools/out/phase45-live',alternateSiteRoot:'tools/out/phase45-candidate',mount:'/kanken/'}),{base,send,evaluate:ev,wait,errors}=b;
const visible=s=>`(()=>{const e=document.querySelector(${JSON.stringify(s)});return !!e&&e.getClientRects().length>0&&!e.closest('[hidden]')})()`;
async function click(s){await wait(visible(s));await ev(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(e.disabled)throw Error('disabled');e.click()})()`);}
async function route(name,s){await ev('location.hash='+JSON.stringify('#/'+name));await wait(visible(s));await wait("!document.querySelector('#app-main[aria-busy],#app-main .loading-card')");}
const snapshot="localStorage.getItem('kanken4_progress_v2')";
try{
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:base+'?grade=4#/home'});await wait(visible('.kanken-hero'));await wait('!!navigator.serviceWorker.controller',90000);
 const oldCache='kanken-manabicho-/kanken/-v40',newCache='kanken-manabicho-/kanken/-v41';
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(oldCache)+'))',90000);await ev("caches.open('unrelated-phase45')");
 const seeded=await ev(`(async()=>{const s=await import('./js/store.js'),d=await import('./js/data.js'),r=await import('./js/retry24.js');const qs=await d.loadQuestions('yomi'),a=qs[0],z=qs[1];s.updateState(x=>{x.srs['question:'+a.id]={level:1,wrong:2,seen:3,lastRating:'wrong',due:'2099-12-31',field:'yomi'};return x});r.registerRetry('question:'+z.id,'yomi',Date.now());return {srs:s.loadState().srs,queue:s.loadState().retryQueue,sessions:s.loadState().stats.sessions};})()`);
 b.activateAlternateSite();await ev('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)');
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(newCache)+')&&!x.includes('+JSON.stringify(oldCache)+')&&x.includes("unrelated-phase45"))',90000);
 await send('Page.reload');await wait(visible('.kanken-hero'));await wait('!!navigator.serviceWorker.controller');
 const after=await ev("(async()=>{const s=(await import('./js/store.js')).loadState();return {srs:s.srs,queue:s.retryQueue,sessions:s.stats.sessions};})()");
 assert.deepEqual(after,seeded);
 assert.equal(await ev("!!document.querySelector('[data-family-guide]')"),false);
 console.log('PASS v40→v41: hero and existing records, no purchase link on home');
 await route('stats','[data-family-guide]');await route('settings','[data-family-guide]');const before=await ev(snapshot);
 await click('[data-family-guide]');await wait('location.pathname.endsWith("/family-guide.html")');await wait(visible('.product-grid'));
 for(const width of [320,390,600,768,1024,1440]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);
  assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'width '+width);
 }
 assert.equal(await ev("document.querySelectorAll('[data-product-status=preparing]').length"),2);
 assert.equal(await ev("document.querySelectorAll('[data-sample],[data-sale],script,form,iframe').length"),0);
 assert.ok(await ev("document.body.textContent.includes('35課題')&&document.body.textContent.includes('150課題')&&!document.body.textContent.includes('500円')&&!document.body.textContent.includes('980円')"));
 assert.equal(await ev(snapshot),before);
 assert.ok(await ev("!performance.getEntriesByType('resource').some(r=>new URL(r.name).origin!==location.origin)"));
 assert.ok(await ev("caches.keys().then(async ks=>{for(const k of ks){const c=await caches.open(k);if((await c.keys()).some(r=>/family-guide/.test(r.url)))return false;}return true;})"));
 for(const path of ['products/catalog.json','products/launch-gates.json','products/kanken-g5-mini-7d-01/content.json','tools/render-note-pdfs.py'])assert.equal((await fetch(base+path)).status,404,path);
 console.log('PASS guide 6 widths, 2 preparing products, zero purchase or sample links, no storage mutation or tracking, private source excluded');
 await click('a[href="./index.html?grade=5#/family-pack"]');await wait(visible('#family-pack-title'));await wait(visible('[data-pack-print]'));assert.ok(await ev("document.querySelector('[data-grade-label]').textContent.includes('5級')"));
 assert.equal(await ev(snapshot),before);
 await route('settings','[data-family-guide]');
 await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 try{await route('home','.kanken-hero');await route('family-pack','#family-pack-title');await route('settings','[data-family-guide]');}finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
 assert.deepEqual(errors,[]);console.log('PASS free family pack deep link and existing offline app');
}finally{await b.close();}
