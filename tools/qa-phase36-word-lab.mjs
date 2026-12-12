// 隔離ブラウザで熟語構成・文脈練習・保存保持を検証する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const browser=await openHarness(process.argv[2]||'google-chrome',{siteRoot:'tools/out/phase36-live',alternateSiteRoot:'tools/out/phase36-candidate',mount:'/kanken/'});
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
 const oldCache='kanken-manabicho-/kanken/-v37',newCache='kanken-manabicho-/kanken/-v38';
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(oldCache)+'))',90000);
 await ev("caches.open('unrelated-phase36')");
 const seeded=await ev(`(async()=>{const s=await import('./js/store.js'),d=await import('./js/data.js'),q=(await d.loadQuestions('yomi')).find(x=>x.sourceConfidence==='high'&&x.targetChar);if(!q)throw Error('fixtures');const day=new Date(Date.now()+10*86400000).toISOString().slice(0,10);s.updateState(x=>{x.srs['question:'+q.id]={level:1,wrong:1,seen:2,lastRating:'wrong',due:day,field:'yomi'};x.stats.sessions.push({at:new Date().toISOString(),type:'drill',field:'yomi',count:10,correct:7,seconds:120});return x});const z=s.loadState();return {srs:z.srs,sessions:z.stats.sessions};})()`);
 browser.activateAlternateSite();await ev('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)');
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(newCache)+')&&!x.includes('+JSON.stringify(oldCache)+')&&x.includes("unrelated-phase36"))',90000);
 await send('Page.reload');await wait(visible('.kanken-hero'));await wait('!!navigator.serviceWorker.controller');
 const after=await ev("(async()=>{const s=(await import('./js/store.js')).loadState();return {srs:s.srs,sessions:s.stats.sessions};})()");
 assert.deepEqual(after.srs,seeded.srs);assert.deepEqual(after.sessions,seeded.sessions);
 const before=await ev("localStorage.getItem('kanken4_progress_v2')");
 console.log('PASS v37→v38, hero and records');
 await route('reading-lab?tab=word-study&kind=structure&q='+encodeURIComponent('道路'),'[data-word-lab-query]');
 await wait(visible('[data-word-lab-word="道路"]'));assert.equal(await ev("document.querySelectorAll('[data-word-lab-word]').length"),1);
 assert.ok(await ev("document.querySelector('[data-word-lab-word]').textContent.includes('似た意味')"));await overflow();
 await fill('[data-word-lab-query]','選択');await click('[data-word-lab-evidence="all"]');
 await wait(visible('[data-word-lab-word="選択"]'));assert.ok(await ev("document.querySelector('[data-word-lab-word]').textContent.includes('校閲前')"));await overflow();
 console.log('PASS structure reference/draft filters and exact deep link');
 await route('reading-lab?tab=word-practice&kind=homophone&q='+encodeURIComponent('保証'),'[data-word-lab-query]');
 assert.equal(await ev("!!document.querySelector('[data-word-lab-start]')"),false);
 await click('[data-word-lab-evidence="all"]');await click('[data-word-lab-start]');
 assert.ok(await ev("document.querySelector('.word-lab-question').textContent.includes('【　】')"));
 await fill('[data-word-lab-response]','保証');await click('[data-word-lab-reveal]');
 assert.ok(await ev("document.querySelector('[data-word-lab-answer]').textContent.includes('自分の考え：保証')"));
 assert.ok(await ev("document.querySelector('[data-word-lab-answer]').textContent.includes('教材の見本')"));
 await click('[data-word-lab-rate="again"]');
 await wait("document.querySelector('.word-lab')?.textContent.includes('もう一度見たいカード 1枚')");
 assert.equal(await ev("localStorage.getItem('kanken4_progress_v2')"),before);await overflow();
 console.log('PASS contextual recall, draft opt-in and self-check without mutation');
 await route('reading-lab?tab=word-practice&kind=structure&q='+encodeURIComponent('道路'),'[data-word-lab-start]');
 await click('[data-word-lab-start]');await click('[data-word-lab-choice]');
 assert.ok(await ev("document.querySelector('[data-word-lab-answer]').textContent.includes('似た意味')"));
 await click('[data-word-lab-rate="done"]');
 assert.equal(await ev("localStorage.getItem('kanken4_progress_v2')"),before);
 await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 try{await route('reading-lab?tab=word-study&q='+encodeURIComponent('道路'),'[data-word-lab-word="道路"]');await overflow();await route('stats','[data-weak-char]');}
 finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
 assert.deepEqual(errors,[]);console.log('PASS offline and no uncaught JS errors');
}finally{await browser.close();}
