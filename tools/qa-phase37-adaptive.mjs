// 隔離ブラウザで総合練習の選定、3種の回答、復習予約保護と更新を検証。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const browser=await openHarness(process.argv[2]||'google-chrome',{siteRoot:'tools/out/phase37-live',alternateSiteRoot:'tools/out/phase37-candidate',mount:'/kanken/'});
const {base,send,evaluate:ev,wait,errors}=browser;
const visible=s=>`(()=>{const e=document.querySelector(${JSON.stringify(s)});return !!e&&!e.closest('[hidden]')&&e.getClientRects().length>0})()`;
async function click(s){await wait(visible(s));await ev(`(()=>{const b=document.querySelector(${JSON.stringify(s)});if(b.disabled)throw Error('disabled');b.click()})()`);}
async function route(r,s){await ev('location.hash='+JSON.stringify('#/'+r));await wait(visible(s));await wait("!document.querySelector('#app-main[aria-busy],#app-main .loading-card')");}
async function overflow(){assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'horizontal overflow');}
try{
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:740,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:base+'?grade=4#/home'});await wait(visible('.kanken-hero'));await wait('!!navigator.serviceWorker.controller',90000);
 const oldCache='kanken-manabicho-/kanken/-v38',newCache='kanken-manabicho-/kanken/-v39';
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(oldCache)+'))',90000);
 await ev("caches.open('unrelated-phase37')");
 const seeded=await ev(`(async()=>{const s=await import('./js/store.js'),d=await import('./js/data.js'),r=await import('./js/retry24.js');const ys=(await d.loadQuestions('yomi')).filter(q=>q.sourceConfidence==='high'&&q.mode==='kana'&&/^[ぁ-ゖー]+$/.test(q.answer)),ks=(await d.loadQuestions('kakitori')).filter(q=>q.sourceConfidence==='high'&&q.mode==='handwrite'&&typeof q.answer==='string'),cs=(await d.loadQuestions('doon')).filter(q=>q.sourceConfidence==='high'&&q.choices?.includes(q.answer));if(ys.length<2||!ks.length||!cs.length)throw Error('fixtures');const [a,z]=ys,b=ks[0],c=cs[0];s.updateState(x=>{for(const q of [a,b])x.srs['question:'+q.id]={level:1,wrong:2,seen:3,lastRating:'wrong',due:'2099-12-31',field:q.field};x.srs['question:'+c.id]={level:4,wrong:0,seen:3,lastRating:'good',due:'2000-01-01',field:c.field};x.stats.sessions.push({at:new Date().toISOString(),type:'drill',field:'yomi',count:10,correct:3,seconds:120});return x});r.registerRetry('question:'+z.id,z.field,Date.now());const x=s.loadState();return {srs:x.srs,sessions:x.stats.sessions,queue:x.retryQueue,ids:[a.id,b.id,c.id,z.id]};})()`);
 browser.activateAlternateSite();await ev('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)');
 await wait('caches.keys().then(x=>x.includes('+JSON.stringify(newCache)+')&&!x.includes('+JSON.stringify(oldCache)+')&&x.includes("unrelated-phase37"))',90000);
 await send('Page.reload');await wait(visible('.kanken-hero'));await wait(visible('a[href="#/adaptive"]'));await wait('!!navigator.serviceWorker.controller');
 const after=await ev("(async()=>{const s=(await import('./js/store.js')).loadState();return {srs:s.srs,sessions:s.stats.sessions,queue:s.retryQueue};})()");
 assert.deepEqual(after.srs,seeded.srs);assert.deepEqual(after.sessions,seeded.sessions);assert.deepEqual(after.queue,seeded.queue);
 console.log('PASS v38→v39, hero, existing records and unrelated cache');
 await route('adaptive?mode=review','[data-adaptive-start]');await click('[data-adaptive-size="5"]');
 assert.ok(await ev("document.querySelector('[data-adaptive-plan-status]').textContent.includes('今回 3問')"));
 assert.ok(await ev("document.querySelector('.adaptive-plan').textContent.includes('予約済み・要注意の問題 1問')"));await overflow();
 const before=await ev("localStorage.getItem('kanken4_progress_v2')");
 const expected=await ev(`(async()=>{const m=await import('./js/adaptive-practice.js'),s=await import('./js/store.js'),d=await import('./js/data.js'),c=await import('./js/scoring.js'),defs=c.DRILL_FIELD_DEFINITIONS,pools=Object.fromEntries(await Promise.all(defs.map(async f=>[f.id,await d.loadQuestions(f.id).catch(()=>null)])));return m.buildAdaptivePlan(defs,pools,s.loadState(),{mode:'review',limit:5}).cards.map(x=>({id:x.id,kind:x.kind,prompt:x.question.prompt,answer:x.question.answer,choices:x.question.choices}));})()`);
 assert.equal(expected.length,3);assert.deepEqual(new Set(expected.map(x=>x.kind)),new Set(['kana','choice','writing']));
 await click('[data-adaptive-start]');
 for(const q of expected){
  await wait(visible('.adaptive-question'));
  assert.equal(await ev("document.querySelector('.adaptive-question h2').textContent"),q.prompt);
  if(q.kind==='kana'){const answer=Array.isArray(q.answer)?q.answer[0]:q.answer;await ev('document.querySelector("[data-adaptive-kana]").value='+JSON.stringify(answer));await click('[data-adaptive-submit]');}
  else if(q.kind==='choice'){const answer=Array.isArray(q.answer)?q.answer[0]:q.answer;await ev("Array.from(document.querySelectorAll('[data-adaptive-choice]')).find(b=>b.dataset.adaptiveChoice==="+JSON.stringify(answer)+").click()");}
  else{await click('[data-adaptive-reveal]');await click('[data-adaptive-rate="again"]');}
  await wait(visible('[data-adaptive-next]'));await overflow();await click('[data-adaptive-next]');
 }
 await wait(visible('[data-adaptive-result]'));
 assert.ok(await ev("document.querySelector('[data-adaptive-result]').textContent.includes('選択・読み：2 / 2問')"));
 assert.ok(await ev("document.querySelector('[data-adaptive-result]').textContent.includes('△ 1')"));
 assert.equal(await ev("localStorage.getItem('kanken4_progress_v2')"),before);
 await click('[data-adaptive-again]');assert.equal(await ev("!!document.querySelector('[data-adaptive-start]')"),false);
 await click('[data-adaptive-reset]');await wait(visible('[data-adaptive-start]'));
 console.log('PASS personalized plan, kana/choice/writing results, no mutation and no duplicate set');
 await click('[data-adaptive-mode="fresh"]');await click('[data-adaptive-field="yomi"]');await click('[data-adaptive-size="5"]');
 const fresh=await ev(`(async()=>{const m=await import('./js/adaptive-practice.js'),d=await import('./js/data.js'),s=await import('./js/store.js');return m.buildAdaptivePlan([{id:'yomi',label:'読み'}],{yomi:await d.loadQuestions('yomi')},s.loadState(),{mode:'fresh',limit:5,field:'yomi'}).cards[0].id;})()`);
 await click('[data-adaptive-start]');await wait(visible('[data-adaptive-kana]'));
 await ev("(async()=>{const r=await import('./js/retry24.js');r.registerRetry("+JSON.stringify(fresh)+",'yomi',Date.now());})()");
 const queued=await ev("localStorage.getItem('kanken4_progress_v2')");
 await ev('document.querySelector("[data-adaptive-kana]").value="あ"');await click('[data-adaptive-submit]');await wait(visible('[data-adaptive-next]'));
 assert.ok(await ev("document.querySelector('[data-adaptive-feedback]').textContent.includes('復習予約に追加')"));
 assert.equal(await ev("localStorage.getItem('kanken4_progress_v2')"),queued);await click('[data-adaptive-next]');
 console.log('PASS recheck reserved question during practice');
 await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 try{await route('home','.kanken-hero');await route('adaptive','[data-adaptive-start]');await overflow();await route('stats','[data-weak-char]');}
 finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
 assert.deepEqual(errors,[]);console.log('PASS offline and no uncaught JS errors');
}finally{await browser.close();}
