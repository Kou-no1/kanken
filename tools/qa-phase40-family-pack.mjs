// Phase39: 7日・30日パック、印刷ページと保存保持を隔離ブラウザで検証する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome',{siteRoot:'tools/out/phase40-live',alternateSiteRoot:'tools/out/phase40-candidate',mount:'/kanken/'}),{base,send,evaluate:ev,wait,errors}=b;
const visible=s=>`(()=>{const e=document.querySelector(${JSON.stringify(s)});return !!e&&e.getClientRects().length>0&&!e.closest('[hidden]')})()`;
async function click(s){await wait(visible(s));await ev(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(e.disabled)throw Error('disabled '+e.outerHTML);e.click()})()`);}
async function route(r,s){await ev('location.hash='+JSON.stringify('#/'+r));await wait(visible(s));await wait("!document.querySelector('#app-main[aria-busy],#app-main .loading-card')");}
async function overflow(){assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'horizontal overflow');}
const snap="localStorage.getItem('kanken4_progress_v2')";
async function output(){await ev("window.dispatchEvent(new Event('beforeprint'))");return await ev("(()=>{const o=document.querySelector('[data-pack-output]');return {pages:o.querySelectorAll('.worksheet-paper').length,cover:o.querySelectorAll('.family-cover').length,problems:o.querySelectorAll('.worksheet-problems li').length,answers:o.querySelectorAll('.worksheet-key-list li').length,prompts:Array.from(o.querySelectorAll('.worksheet-problems .worksheet-question')).map(x=>x.textContent),text:o.textContent}})()");}
async function clear(){await ev("window.dispatchEvent(new Event('afterprint'))");}
async function pdfPages(){const pdf=await send('Page.printToPDF',{preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false});const data=Buffer.from(pdf.data,'base64');assert.ok(data.subarray(0,5).toString()==='%PDF-');const n=(data.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;assert.ok(n>0,'PDF page objects missing');return n;}
try{
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:740,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:base+'?grade=4#/home'});await wait(visible('.kanken-hero'));await wait('!!navigator.serviceWorker.controller',90000);
 const oldCache='kanken-manabicho-/kanken/-v39',newCache='kanken-manabicho-/kanken/-v40';
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(oldCache)+'))',90000);await ev("caches.open('unrelated-phase40')");
 const seeded=await ev(`(async()=>{const s=await import('./js/store.js'),d=await import('./js/data.js'),r=await import('./js/retry24.js'),w=await import('./js/worksheet.js');const qs=(await d.loadQuestions('yomi')).filter(w.eligibleQuestion),a=qs[0],z=qs[1];if(!a||!z)throw Error('fixtures');s.updateState(x=>{x.srs['question:'+a.id]={level:1,wrong:2,seen:3,lastRating:'wrong',due:'2099-12-31',field:'yomi'};return x});r.registerRetry('question:'+z.id,'yomi',Date.now());return {a:{id:a.id,prompt:a.prompt},z:{id:z.id,prompt:z.prompt},srs:s.loadState().srs,queue:s.loadState().retryQueue};})()`);
 b.activateAlternateSite();await ev('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)');
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(newCache)+')&&!x.includes('+JSON.stringify(oldCache)+')&&x.includes("unrelated-phase40"))',90000);
 await send('Page.reload');await wait(visible('.kanken-hero'));await wait(visible('a[href="#/family-pack"]'));
 const after=await ev("(async()=>{const s=(await import('./js/store.js')).loadState();return {srs:s.srs,queue:s.retryQueue};})()");
 assert.deepEqual(after.srs,seeded.srs);assert.deepEqual(after.queue,seeded.queue);
 console.log('PASS v39→v40, hero, records and unrelated cache');
 await route('family-pack','[data-pack-print]');const before=await ev(snap);
 assert.equal(await ev("document.querySelectorAll('[data-pack-day]').length"),7);await overflow();
 assert.ok(await ev("document.querySelector('[data-pack-summary]').textContent.includes('35問')"));
 const full=await output();assert.equal(full.pages,15);assert.equal(full.cover,1);assert.equal(full.problems,35);assert.equal(full.answers,35);assert.equal(new Set(full.prompts).size,35);
 assert.ok(full.prompts.some(p=>p.includes(seeded.a.prompt)));assert.ok(!full.prompts.some(p=>p.includes(seeded.z.prompt)));await clear();
 await click('[data-pack-day="2"]');await click('[data-pack-print-scope="day"]');
 const one=await output();assert.equal(one.pages,2);assert.equal(one.problems,5);assert.equal(one.answers,5);assert.ok(one.text.includes('第2日'));await clear();
 await send('Emulation.setDeviceMetricsOverride',{width:1024,height:800,deviceScaleFactor:1,mobile:false});
 const pdf=await pdfPages();assert.equal(pdf,2,'day PDF page count');console.log('PASS single day actual PDF '+pdf+' pages');
 await click('[data-pack-print-scope="all"]');await click('[data-pack-days="30"]');await click('[data-pack-size="10"]');
 assert.equal(await ev("document.querySelectorAll('[data-pack-day]').length"),30);
 const long=await output();assert.equal(long.cover,1);assert.equal(long.problems,300);assert.equal(long.answers,300);assert.equal(new Set(long.prompts).size,300);assert.equal(long.pages,121);await clear();
 await click('[data-pack-answers="false"]');const only=await output();assert.equal(only.answers,0);assert.equal(only.pages,61);await clear();
 await click('[data-pack-mode="focus"]');assert.ok(await ev("document.querySelector('[data-pack-summary]').textContent.includes('1問（苦手 1問／基本 0問）')"));
 await click('[data-pack-day="30"]');await click('[data-pack-print-scope="day"]');assert.equal(await ev("document.querySelector('[data-pack-print]').disabled"),true);
 await click('[data-pack-day="1"]');const short=await output();assert.equal(short.problems,1);assert.equal(short.pages,1);await clear();
 assert.equal(await ev(snap),before);
 console.log('PASS 7 and 30 day packs, 300 unique questions, answer separation, shortage and reservations');
 await click('[data-pack-mode="mixed"]');await click('[data-pack-days="7"]');await click('[data-pack-size="5"]');await click('[data-pack-print-scope="all"]');
 await ev("(async()=>{const r=await import('./js/retry24.js');r.registerRetry("+JSON.stringify("question:"+seeded.a.id)+",'yomi',Date.now());window.print=()=>{window.__printed=(window.__printed||0)+1;};})()");
 const queued=await ev(snap);await click('[data-pack-print]');await wait("document.querySelector('[data-pack-notice]').textContent.includes('内容を更新しました')");
 assert.equal(await ev("window.__printed||0"),0);const refreshed=await output();assert.ok(!refreshed.prompts.some(p=>p.includes(seeded.a.prompt)));await clear();assert.equal(await ev(snap),queued);
 console.log('PASS fresh retry exclusion and print reconfirmation');
 await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 try{await route('home','.kanken-hero');await route('family-pack','[data-pack-print]');await overflow();}finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
 assert.deepEqual(errors,[]);console.log('PASS family pack offline and no uncaught JS errors');
}finally{await b.close();}
