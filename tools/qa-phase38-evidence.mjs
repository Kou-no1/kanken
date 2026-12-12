// 実際の上位級の両級・出典画面・旧版保存保持を隔離ブラウザで確認。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const browser=await openHarness(process.argv[2]||'google-chrome',{siteRoot:'tools/out/phase38-live',alternateSiteRoot:'tools/out/phase38-candidate',mount:'/kanken/'});
const {base,send,evaluate:ev,wait,errors}=browser;
const visible=s=>`(()=>{const e=document.querySelector(${JSON.stringify(s)});return !!e&&!e.closest('[hidden]')&&e.getClientRects().length>0})()`;
async function click(s){await wait(visible(s));await ev(`(()=>{const b=document.querySelector(${JSON.stringify(s)});if(b.disabled)throw Error('disabled');b.click()})()`);}
async function fill(s,v){await wait(visible(s));await ev(`(()=>{const e=document.querySelector(${JSON.stringify(s)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}))})()`);}
async function overflow(){assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'horizontal overflow');}
async function navigate(url,selector){await send('Page.navigate',{url});await wait('location.href==='+JSON.stringify(url));await wait(visible(selector),90000);}
const snapshot="JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))";
try{
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
 const seeded={};
 for(const grade of ['pre1','one']){
  await navigate(base+'upper/learn.html?grade='+grade,'[data-home-action=today]');
  seeded[grade]=await ev(`(async()=>{const p=await import('./upper-candidate-pool.js'),s=await import('./learn-state.js'),pool=await p.loadReferenceCandidate(${JSON.stringify(grade)}),q=pool.reference[0],state=s.rateStudyCard(s.newState(${JSON.stringify(grade)}),pool.byId,q.id,'again',1700000000000);localStorage.setItem(s.storageKey(${JSON.stringify(grade)}),JSON.stringify(state));return {key:s.storageKey(${JSON.stringify(grade)}),raw:JSON.stringify(state)};})()`);
  await navigate(base+'upper/mock.html?grade='+grade,'[data-mock-action=start]');await click('[data-mock-action=start]');
  await wait('!!localStorage.getItem("kanken_extended_'+grade+'_mock_v1")');
 }
 const before=await ev(snapshot);
 browser.activateAlternateSite();
 for(const [grade,count,word] of [['pre1','10,510','只今'],['one','19,649','閾値']]){
  await navigate(base+'upper/learn.html?grade='+grade+'#upper-scope','[data-upper-evidence]');
  assert.equal(await ev("document.querySelector('[data-evidence-metric=total] strong').textContent"),count);
  assert.ok(await ev("Number(document.querySelector('[data-evidence-metric=multiple] strong').textContent.replaceAll(',',''))>0"));
  await click('[data-evidence-filter=context]');await fill('[data-evidence-query]',word);
  const wordSelector='[data-evidence-word='+JSON.stringify(word)+']';await click(wordSelector);
  assert.ok(await ev("document.querySelector('.upper-evidence-detail').textContent.includes('JMdict項目ID')"));
  assert.ok(await ev("document.querySelector('.upper-evidence-detail').textContent.includes('公式の別解')"));
  assert.ok(await ev("document.querySelector('.upper-evidence-detail').textContent.includes('独自例文')"));
  for(const width of [320,390,768,1440]){
   await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});
   await wait('innerWidth==='+width);await overflow();
  }
  await fill('[data-evidence-query]','存在しない教材zzzz');assert.ok(await ev("document.querySelector('[data-evidence-status]').textContent.includes('0表記')"));
  await click('[data-evidence-filter=needs-context]');await fill('[data-evidence-query]','');await wait(visible('[data-evidence-word]'));
  await click('[data-evidence-word]');assert.ok(await ev("document.querySelector('.upper-evidence-detail').textContent.includes('補足は未収録')"));
  assert.equal(await ev(snapshot),before);
  await navigate(base+'upper/learn.html?grade='+grade+'#fields','[data-field=all]');
  await click('[data-field=voc-read]');await click('[data-start]');await click('[data-reveal]');
  await click('[data-upper-evidence-note] summary');
  await wait("document.querySelector('[data-upper-evidence-note]').textContent.includes('カードID')");
  assert.equal(await ev(snapshot),before);
  await navigate(base+'upper/mock.html?grade='+grade,'[data-mock-action=resume]');
  assert.equal(await ev(snapshot),before);
  console.log('PASS '+grade+' evidence filters, responsive layout, card sources, preserved progress and mock resume');
 }
 assert.deepEqual(errors,[]);console.log('PASS Phase38 upper evidence browser; no uncaught JS errors');
}finally{await browser.close();}
