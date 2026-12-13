// Chromeによる画面・操作・オフライン実動作検査。実機固有機能の代替ではない。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const browser=await openHarness(process.argv[2]||'google-chrome',process.env.KANKEN_SITE_ROOT?{siteRoot:process.env.KANKEN_SITE_ROOT}:{});
const {base,send,evaluate:ev,wait,errors}=browser;
const grades=[10,9,8,7,6,5,4,3,2.5,2];
const routes={home:'#home-title',grades:'.grade-guide',step:'.learn-page,.attention-before-step,.empty-state',drill:'#drill-title',mock:'#mock-title',catalog:'#atlas-title',quality:'.catalog-page h1',focus:'#focus-title',plan:'#plan-title',stats:'#stats-title',settings:'#settings-title',worksheet:'#worksheet-title','family-pack':'#family-pack-title',adaptive:'#adaptive-title','reading-lab':'#reading-lab-title',review:'.review-empty,.review-session',diagnostic:'.diagnostic-landing,.empty-state',supplement:'.supplement-settings',strokes:'.stroke-model'};
let passed=0,failed=0,width=0,grade=10;
async function check(name,fn){try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+' '+e.message.slice(0,850));}}
const sel=s=>JSON.stringify(s),visible=s=>`(()=>{const e=document.querySelector(${sel(s)});return !!e&&e.getClientRects().length>0&&!e.closest('[hidden]')})()`;
const text=s=>ev(`document.querySelector(${sel(s)})?.textContent||''`);
async function click(s){await wait(visible(s));await ev(`(()=>{const e=document.querySelector(${sel(s)});if(e.disabled)throw Error('disabled');e.click()})()`);}
async function fill(s,value){await wait(visible(s));await ev(`(()=>{const e=document.querySelector(${sel(s)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()`);}
async function viewport(w,h){width=w;await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});}
async function routeReady(r){await wait(`document.readyState==='complete'&&!document.querySelector('#app-main[aria-busy],#app-main .loading-card')&&(${visible(routes[r])})`);assert.equal(await ev("document.querySelectorAll('#app-main [role=alert]').length"),0);}
async function navigate(g,r,extra=''){
 grade=g;const url=base+'?grade='+g+'#/'+r+extra;
 const prev=await ev('performance.timeOrigin').catch(()=>null);
 const current=await ev('location.href').catch(()=>null);
 if(current===url){
  await send('Page.reload');
  if(prev!==null)await wait('performance.timeOrigin!=='+prev);
 }else{
  const result=await send('Page.navigate',{url});if(result.errorText)throw Error(result.errorText);
  if(result.loaderId&&prev!==null)await wait('performance.timeOrigin!=='+prev);
 }
 await wait('location.href==='+JSON.stringify(url));
 await routeReady(r);
 // 称号の演出はテスト用に閉じる。学習データは隔離プロファイルのみ。
 for(let i=0;i<20&&await ev("!!document.querySelector('[data-close-celebration]')");i++)await click('[data-close-celebration]');
 assert.equal(await text('[data-grade-label]'),'漢検'+(g===2.5?'準2':g)+'級');
}
async function noOverflow(){
 const result=await ev(`(()=>{const w=document.documentElement.clientWidth,full=document.documentElement.scrollWidth;return {w,full,off:[...document.querySelectorAll('#app-main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>w+2&&!e.closest('[hidden]')&&!e.closest('.rule-panel')}).slice(0,5).map(e=>e.tagName+'.'+String(e.className).slice(0,85))}})()`);
 assert.ok(result.full<=result.w+1,'横幅 '+JSON.stringify(result));
}
try{
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await viewport(390,844);
 await check('first launch: selection before any progress write',async()=>{
  await send('Page.navigate',{url:base});
  await wait(visible('.grade-guide'));
  assert.equal(await ev("localStorage.length"),0);
  assert.equal(await ev("document.querySelectorAll('[data-grade-choice]').length"),6);
  assert.equal(await ev("document.querySelector('.bottom-nav').hidden"),true);
  await click('[data-grade-mode="exam"]');assert.equal(await ev("document.querySelectorAll('[data-grade-choice]').length"),10);
  await click('[data-grade-mode="school"]');await noOverflow();
  await click('[data-grade-choice="7"]');
  await wait(visible('#home-title'));await routeReady('home');
  assert.equal(await ev("localStorage.getItem('kanken_selected_grade')"),'7');
  assert.equal(await ev("localStorage.getItem('kanken4_progress_v2')"),null);
 });
 // 全級の代表画面を三つの画面幅で検証。狭いスマホは主要画面を追加検査。
 for(const [w,h] of [[390,844],[768,1024],[1440,900]]){
  await viewport(w,h);
  for(const g of grades){
   for(const r of ['home','grades','step','drill','mock','catalog','quality','focus','plan','stats','settings','worksheet','review','diagnostic']){
    await check(w+' '+g+' '+r,async()=>{await navigate(g,r);await noOverflow();if(r==='home'){assert.equal(await ev("document.querySelectorAll('.study-action.is-primary').length"),1);assert.equal(await ev("document.querySelectorAll('[data-study-action]').length"),g===10?5:6);}});
   }
  }
 }
 await viewport(320,740);
 for(const r of ['home','grades','step','drill','mock','catalog','plan','settings','supplement','strokes'])await check('320 '+r,async()=>{await navigate(10,r);await noOverflow();});
 for(const w of [320,390,768,1024,1440]){
  await viewport(w,w<600?740:900);
  await check(w+' kana drill',async()=>{
   await navigate(10,'drill');await click('[data-field="yomi"]');await wait(visible('.kana-grid button'));await click('.kana-grid button');
   assert.ok(await ev("document.querySelector('.kana-answer input').value"));
   await noOverflow();
   assert.ok(await ev("Array.from(document.querySelectorAll('.kana-grid button')).every(b=>{const r=b.getBoundingClientRect();return r.width>=47.9&&r.height>=47.9})"),'48pxのかなキー');
   await click('.answer-submit');await wait(visible('.feedback'));
  });
 }
 await viewport(390,844);
 await check('catalog cross-grade and contextual vocabulary',async()=>{
  await navigate(10,'catalog');
  await click('[data-scope="all"]');await wait("document.querySelector('[data-count]').textContent.includes('2136')");
  await fill('[data-query]','森');await wait("Array.from(document.querySelectorAll('[data-item] strong')).some(e=>e.textContent==='森')");
  await ev("Array.from(document.querySelectorAll('[data-item]')).find(e=>e.querySelector('strong').textContent==='森').click()");
  await wait("document.querySelector('[data-detail] h2')?.textContent==='森'");
  await click('[data-open-context]');await wait("document.querySelectorAll('.atlas-context-card').length>0");
  await click('[data-context-mode="all"]');await fill('[data-context-query]','保証');await wait("document.querySelector('[data-context-list]').textContent.includes('保証')");
  await noOverflow();
 });
 await check('supplement self-check does not modify progress',async()=>{
  await navigate(9,'supplement');const before=await ev("localStorage.getItem('kanken9_progress_v2')");
  await click('[data-toggle]');await click('[data-mode="goji"]');
  await ev("Array.from(document.querySelectorAll('.supplement-settings button')).find(b=>b.textContent.includes('問をはじめる')).click()");
  await wait(visible('.supplement-question'));
  await ev("Array.from(document.querySelectorAll('.supplement-question button')).find(b=>b.textContent.includes('見本と説明')).click()");
  assert.equal(await ev("document.querySelector('.supplement-answer').hidden"),false);
  assert.equal(await ev("localStorage.getItem('kanken9_progress_v2')"),before);
 });
 for(const g of [10,9,8,7,6,5])await check('stroke '+g+' first glyph and picker',async()=>{
  await navigate(g,'strokes','?grade='+g);assert.equal(await ev("document.querySelectorAll('.stroke-grade-button:disabled').length"),0);
  assert.equal(await ev("document.querySelectorAll('.stroke-grade-button[aria-pressed=true]').length"),1);
  await noOverflow();assert.ok(await ev("document.querySelector('.stroke-model').toDataURL().length>100"));
 });
 await check('stroke canvas input, undo, model toggle, next stroke',async()=>{
  await navigate(10,'strokes','?grade=10&char='+encodeURIComponent('森'));
  assert.ok((await text('[data-stroke-panel] h2')).includes('森'));
  const old=await ev("document.querySelector('.stroke-model').toDataURL()");
  await ev("Array.from(document.querySelectorAll('.stroke-buttons button')).find(b=>b.textContent==='一画すすむ').click()");
  assert.ok((await text('.stroke-status')).startsWith('1 / 12'));
  assert.notEqual(await ev("document.querySelector('.stroke-model').toDataURL()"),old);
  await ev("document.querySelector('.stroke-ink').scrollIntoView({block:'center',behavior:'instant'})");
  await wait("(()=>{const c=document.querySelector('.stroke-ink'),r=c.getBoundingClientRect();return document.elementFromPoint(r.x+r.width*.25,r.y+r.height*.35)===c})()");
  const box=await ev("(()=>{const r=document.querySelector('.stroke-ink').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()");
  const before=await ev("document.querySelector('.stroke-ink').toDataURL()");
  const x=box.x+box.w*.25,y=box.y+box.h*.35;
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+55,y:y+30,button:'left',buttons:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:x+55,y:y+30,button:'left',buttons:0,clickCount:1});
  assert.ok(await ev("document.querySelector('.stroke-ink').toDataURL()")!==before,'マウスで筆跡を描画');
  await ev("Array.from(document.querySelectorAll('.stroke-card')).find(c=>c.querySelector('.stroke-ink')).querySelector('.stroke-buttons button').click()");
  assert.ok(await ev("document.querySelector('.stroke-ink').toDataURL()")===before,'一画取り消し');
  // 実機ではなくCDPのタッチ・ペン入力を使ったイベント経路の確認。
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
  await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+45,y:y+20,id:1}]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.ok(await ev("document.querySelector('.stroke-ink').toDataURL()")!==before,'タッチで筆跡を描画');
  await ev("Array.from(document.querySelectorAll('.stroke-card')).find(c=>c.querySelector('.stroke-ink')).querySelector('.stroke-buttons button').click()");
  assert.ok(await ev("document.querySelector('.stroke-ink').toDataURL()")===before,'タッチの取り消し');
  await send('Emulation.setTouchEmulationEnabled',{enabled:false});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1,pointerType:'pen',force:.5});
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+35,y:y+20,button:'left',buttons:1,pointerType:'pen',force:.5});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:x+35,y:y+20,button:'left',buttons:0,clickCount:1,pointerType:'pen'});
  assert.ok(await ev("document.querySelector('.stroke-ink').toDataURL()")!==before,'ペンイベントで筆跡を描画');
  await ev("Array.from(document.querySelectorAll('.stroke-card button')).find(b=>b.textContent==='見本を隠して書く').click()");
  assert.ok(await ev("Array.from(document.querySelectorAll('.stroke-card button')).some(b=>b.textContent==='なぞり書きに戻す')"));
 });
 await check('offline installed assets and all grade navigation',async()=>{
  await navigate(10,'home');
  await wait("!!navigator.serviceWorker?.controller",90000);
  await ev("caches.open('unrelated-app-test')");
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  try{
   for(const g of grades){await navigate(g,'home');await navigate(g,'step');}
   await navigate(5,'strokes','?grade=5');await navigate(2,'catalog');await navigate(9,'supplement');
   assert.ok(await ev("caches.keys().then(keys=>keys.includes('unrelated-app-test'))"));
  }finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
 });
 console.log('UNCAUGHT '+JSON.stringify(errors).slice(0,5000));
 console.log('BROWSER RESULTS PASS='+passed+' FAIL='+failed+' UNCAUGHT='+errors.length);
 if(failed||errors.length)process.exitCode=1;
}finally{await browser.close();}
