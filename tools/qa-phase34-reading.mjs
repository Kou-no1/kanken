// 隔離ブラウザで音訓・同音比較の操作と、既存の記録の移行を検証する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const browser=await openHarness(process.argv[2]||'google-chrome',{siteRoot:'tools/out/phase34-live',alternateSiteRoot:'tools/out/phase34-candidate',mount:'/kanken/'});
const {base,send,evaluate:ev,wait,errors}=browser;
const visible=s=>`(()=>{const e=document.querySelector(${JSON.stringify(s)});return !!e&&!e.closest('[hidden]')&&e.getClientRects().length>0})()`;
async function click(s){await wait(visible(s));await ev(`(()=>{const b=document.querySelector(${JSON.stringify(s)});if(b.disabled)throw Error('disabled');b.click()})()`);}
async function route(r,s){await ev('location.hash='+JSON.stringify('#/'+r));await wait(visible(s));await wait("!document.querySelector('#app-main[aria-busy],#app-main .loading-card')");}
async function overflow(){assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'horizontal overflow');}
async function fill(s,v){await wait(visible(s));await ev(`(()=>{const e=document.querySelector(${JSON.stringify(s)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}))})()`);}
try{
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:740,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:base+'?grade=4#/home'});await wait(visible('.kanken-hero'));await wait('!!navigator.serviceWorker.controller',90000);
 const oldCache='kanken-manabicho-/kanken/-v36',newCache='kanken-manabicho-/kanken/-v37';
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(oldCache)+'))',90000);
 await ev("caches.open('unrelated-phase34')");
 const seeded=await ev(`(async()=>{const s=await import('./js/store.js'),d=await import('./js/data.js'),q=(await d.loadQuestions('yomi')).find(x=>x.sourceConfidence==='high'&&x.targetChar);if(!q)throw Error('fixtures');const day=new Date(Date.now()+10*86400000).toISOString().slice(0,10);s.updateState(x=>{x.srs['question:'+q.id]={level:1,wrong:1,seen:2,lastRating:'wrong',due:day,field:'yomi'};x.stats.sessions.push({at:new Date().toISOString(),type:'drill',field:'yomi',count:10,correct:7,seconds:120});return x});const z=s.loadState();return {srs:z.srs,sessions:z.stats.sessions,char:q.targetChar};})()`);
 browser.activateAlternateSite();await ev('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)');
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(newCache)+')&&!x.includes('+JSON.stringify(oldCache)+')&&x.includes("unrelated-phase34"))',90000);
 await send('Page.reload');await wait(visible('.kanken-hero'));await wait(visible('a[href="#/reading-lab"]'));await wait('!!navigator.serviceWorker.controller');
 const after=await ev("(async()=>{const s=(await import('./js/store.js')).loadState();return {srs:s.srs,sessions:s.stats.sessions};})()");
 assert.deepEqual(after.srs,seeded.srs);assert.deepEqual(after.sessions,seeded.sessions);
 const before=await ev("localStorage.getItem('kanken4_progress_v2')");
 console.log('PASS v36→v37, hero, records and unrelated cache');
 await route('reading-lab?char='+encodeURIComponent('学'),'[data-read-lab-start]');
 await click('[data-read-lab-mode="on"]');await click('[data-read-lab-start]');assert.equal(await ev("document.querySelector('.reading-lab-character').textContent"),'学');
 await click('[data-read-lab-reveal]');assert.ok(await ev("document.querySelector('[data-read-lab-answer]').textContent.includes('ガク')"));await overflow();
 await click('[data-read-lab-next]');await wait("document.querySelector('.reading-lab-body h2')?.textContent.includes('終わりました')");
 await route('reading-lab?char='+encodeURIComponent('学')+'&mode=recall','[data-read-lab-start]');
 await click('[data-read-lab-mode="kun"]');await click('[data-read-lab-start]');await click('[data-read-lab-reveal]');assert.ok(await ev("document.querySelector('[data-read-lab-answer]').textContent.includes('まな-ぶ')"));
 await route('reading-lab?char='+encodeURIComponent('学')+'&mode=mixed','[data-read-lab-start]');
 await click('[data-read-lab-start]');await click('[data-read-lab-choice="on"]');assert.ok(await ev("document.querySelector('[data-read-lab-answer]').textContent.includes('音読み')"));
 assert.equal(await ev("localStorage.getItem('kanken_selected_grade')"),'4');await overflow();
 console.log('PASS targeted on, kun and mixed classification with grade preserved');
 await route('reading-lab?tab=homophone','[data-read-lab-scope="all"]');await click('[data-read-lab-scope="all"]');
 await wait(visible('[data-read-lab-group]'));await click('[data-read-lab-group]');
 assert.ok(await ev("document.querySelectorAll('.reading-compare-card').length>=2"));
 assert.equal(await ev("document.querySelectorAll('.reading-compare-example').length"),0);await overflow();
 await click('[data-read-lab-draft="yes"]');await fill('[data-read-lab-query]','ほしょう');
 await wait(visible('[data-read-lab-group="ほしょう"]'));await click('[data-read-lab-group="ほしょう"]');
 assert.ok(await ev("document.querySelector('.reading-lab-detail').textContent.includes('保障')&&document.querySelector('.reading-lab-detail').textContent.includes('保証')"));
 assert.ok(await ev("document.querySelector('.reading-lab-detail').textContent.includes('校閲前')"));await overflow();
 assert.equal(await ev("localStorage.getItem('kanken4_progress_v2')"),before);
 console.log('PASS confirmed and draft comparisons, search, no storage mutation');
 await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 try{await route('reading-lab?char='+encodeURIComponent('学'),'[data-read-lab-start]');await overflow();await route('stats','[data-weak-char]');}
 finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
 assert.deepEqual(errors,[]);console.log('PASS offline and no uncaught JS errors');
}finally{await browser.close();}
