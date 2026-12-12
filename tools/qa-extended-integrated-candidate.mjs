// 同じサブパス・同じオリジンで通常級と上位級を検証する。実端末・公開サイトは使わない。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {openHarness} from './lib/chrome-harness.mjs';
import {openVisualGroup,keepScreenEvidence} from './lib/visual-evidence.mjs';
import {upperNavigation,checkUpperNavigation} from './lib/upper-navigation-qa.mjs';
const args=process.argv.slice(2),production=args.includes('--production'),siteRoot=production?'tools/out/production-release':'tools/out/integrated-candidate';
const executable=args.find(a=>a!=='--production')||'google-chrome';
const site=new URL(production?'./out/production-release/':'./out/integrated-candidate/',import.meta.url),manifest=JSON.parse(await readFile(new URL(production?'release-manifest.json':'integrated-manifest.json',site),'utf8'));
assert.equal(manifest.releaseAllowed,production);assert.equal(manifest.normalGrades.length,10);assert.equal(manifest.upperGrades.length,2);
if(production)assert.equal(manifest.releaseStatus,'public-self-check');
const handlers={},scope='https://example.test/kanken/';let opened='',navigated='';
const clients={
 matchAll:async()=>[{url:scope+'upper/learn.html?grade=one',navigate:()=>{throw Error('上位級画面の置換禁止');}}],
 openWindow:async url=>{opened=url;}
};
vm.runInNewContext(await readFile(new URL('sw.js',site),'utf8'),{self:{registration:{scope},clients,addEventListener:(type,handler)=>handlers[type]=handler},URL,Response,Promise,Set},{filename:'integrated-sw.js'});
for(const relative of ['upper/','upper/learn.html','upper/data/reference-pre1.json','upper/upper-candidate-learn.js']){
 for(const mode of ['navigate','same-origin']){
  let intercepted=false;handlers.fetch({request:{method:'GET',url:scope+relative,mode},respondWith:()=>intercepted=true});assert.equal(intercepted,false,relative);
 }
}
let work,focused=0;
const notification=(route='?grade=10#/review')=>handlers.notificationclick({notification:{close:()=>{},data:{route}},waitUntil:p=>work=p});
notification();await work;assert.equal(opened,scope+'?grade=10#/review');
const upperClient={url:scope+'upper/mock.html',navigate:()=>{throw Error('上位級画面の置換禁止');}};
const normalClient={url:scope+'index.html?grade=10',focus:()=>{throw Error('遷移前のClientをフォーカスしない');}};
const setNormal=navigate=>{clients.matchAll=async()=>[upperClient,{...normalClient,navigate}];opened='';navigated='';};
setNormal(async url=>{navigated=url;return {focus:async()=>{focused++;}};});
notification();await work;assert.equal(navigated,scope+'?grade=10#/review');assert.equal(focused,1);assert.equal(opened,'');
setNormal(async()=>null);notification();await work;assert.equal(opened,scope+'?grade=10#/review');
setNormal(async()=>{throw Error('遷移失敗の合成ケース');});notification('?grade=2.5#/review');await work;assert.equal(opened,scope+'?grade=2.5#/review');
clients.matchAll=async()=>[upperClient,{url:scope+'other-app/index.html',navigate:()=>{throw Error('他アプリ画面の置換禁止');}}];
for(const route of ['../other-app/','upper/learn.html?grade=one','?grade=1#/review','?grade=2.5#/settings']){
 opened='';notification(route);await work;assert.equal(opened,scope+'#/review');
}
console.log('INTEGRATED SW VM PASS: scope, navigation result, null/rejection fallback, allowed routes');
const b=await openHarness(executable,{siteRoot,mount:'/kanken/'}),{base,send,evaluate:ev,wait,errors}=b;
const {click,expectView}=upperNavigation(b);
const read=k=>ev('localStorage.getItem('+JSON.stringify(k)+')');
const gradeReady=async(grade,selector='#home-title')=>wait('document.readyState==="complete"&&!!document.querySelector('+JSON.stringify(selector)+')&&!document.querySelector("#app-main[aria-busy]")&&document.querySelector("[data-grade-label]")?.textContent==='+JSON.stringify('漢検'+(grade===2.5?'準2':grade)+'級'),60000);
const returnToGrades=async()=>{
 await click('[data-normal-grades]');
 await wait('location.hash==="#/grades?mode=exam"&&!!document.querySelector(".grade-guide")&&document.querySelector("[data-grade-mode=exam]")?.getAttribute("aria-pressed")==="true"&&!document.querySelector("#app-main[aria-busy]")',60000);
};
const normalKey='kanken10_progress_v2',pre1Key='kanken_extended_pre1_selfcheck_v1',oneKey='kanken_extended_one_selfcheck_v1';
let evidence=null;
const widths=async(label,lowerSelector=null)=>{
 for(const width of [320,390,768,1440]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);
  assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));
  if(evidence&&label){
   await ev('window.scrollTo(0,0)');
   await keepScreenEvidence(evidence,label+'-'+width+'.png',send,ev,width,844);
   if(lowerSelector){
    await ev('document.querySelector('+JSON.stringify(lowerSelector)+').scrollIntoView({block:"start",behavior:"instant"})');
    await keepScreenEvidence(evidence,label+'-upper-'+width+'.png',send,ev,width,844);
    await ev('window.scrollTo(0,0)');
   }
  }
 }
};
try{
 evidence=await openVisualGroup('integrated-ui');
 await checkUpperNavigation(b,base+'upper/learn.html');
 assert.equal(await ev('localStorage.length'),0,'上級の目的・級ナビは初回保存を発生させない');
 // 通常級SWの初回登録前に合成キャッシュを用意。旧版だけを削除し、別アプリを保護する。
 const legacyCache='kanken-manabicho-'+new URL(base).pathname+'-v29',foreignCache='kanken-manabicho-/other-app/-v29',otherCache='unrelated-app-test';
 await send('Page.navigate',{url:base+'upper/sources.html'});await wait('document.title.includes("出典・利用条件")');
 await ev('Promise.all('+JSON.stringify([legacyCache,foreignCache,otherCache])+'.map(k=>caches.open(k).then(()=>true)))');
 await send('Page.navigate',{url:base});await wait('!!document.querySelector(".grade-guide")');
 assert.equal(await ev('localStorage.length'),0);assert.equal(await ev('document.querySelectorAll("[data-grade-choice]").length'),6);
 await click('[data-grade-mode=exam]');assert.equal(await ev('document.querySelectorAll("[data-grade-choice]").length'),10);assert.equal(await ev('document.querySelectorAll("[data-upper-grade-choice]").length'),2);
 await widths('grade-menu','[data-upper-grade-choice=pre1]');
 // 初回の端末で上位級へ直接入っても、通常級の選択・記録を初期化しない。
 await click('[data-upper-grade-choice=one]');await wait('location.search==="?grade=one"&&!!document.querySelector("[data-upper-home]")');
 await expectView('home',{focus:false});
 assert.equal(await ev('localStorage.length'),0);
 await returnToGrades();assert.equal(await ev('localStorage.length'),0);
 assert.equal(await ev('document.querySelectorAll("[data-grade-choice]").length'),10);
 await click('[data-grade-choice="10"]');await gradeReady(10);assert.equal(await read('kanken_selected_grade'),'10');
 await wait('!!navigator.serviceWorker.controller',90000);
 assert.ok(await ev('caches.keys().then(keys=>!keys.includes('+JSON.stringify(legacyCache)+')&&keys.includes('+JSON.stringify(foreignCache)+')&&keys.includes('+JSON.stringify(otherCache)+'))'));
 await ev('import("./js/store.js").then(m=>m.saveState(m.loadState()))');
 await send('Page.navigate',{url:base+'?grade=10#/grades?mode=exam'});await gradeReady(10,'.grade-guide');
 await wait('document.querySelector("[data-grade-mode=exam]").getAttribute("aria-pressed")==="true"');
 const normalRaw=await read(normalKey);assert.ok(normalRaw);
 await click('[data-upper-grade-choice=pre1]');await wait('!!document.querySelector("[data-upper-home]")');
 await expectView('home',{focus:false});
 assert.ok(await ev('location.pathname.endsWith("/upper/learn.html")&&location.search==="?grade=pre1"'));
 assert.equal(await read('kanken_selected_grade'),'10');assert.equal(await read(normalKey),normalRaw);assert.equal(await read(pre1Key),null);
 await widths('pre1-home');
 await click('[data-home-action=today]');await click('[data-reveal]');await click('.learn-ratings button:first-child');
 const pre1Raw=await read(pre1Key);assert.equal(Object.keys(JSON.parse(pre1Raw).ratings).length,1);
 assert.equal(await read(normalKey),normalRaw);assert.equal(await read(oneKey),null);
 await returnToGrades();
 const normalRaw2=await read(normalKey);assert.ok(normalRaw2);
 await click('[data-upper-grade-choice=one]');await wait('!!document.querySelector("[data-upper-home]")');
 await expectView('home',{focus:false});
 assert.ok(await ev('location.search==="?grade=one"'));assert.equal(await read(pre1Key),pre1Raw);
 await widths('one-home');
 await click('[data-home-action=today]');await click('[data-reveal]');await click('.learn-ratings button:nth-child(2)');
 const oneRaw=await read(oneKey);assert.equal(Object.keys(JSON.parse(oneRaw).ratings).length,1);assert.equal(await read(pre1Key),pre1Raw);assert.equal(await read(normalKey),normalRaw2);
 assert.equal(await ev('navigator.serviceWorker.controller?.scriptURL'),base+'sw.js');
 const registrations=await ev('navigator.serviceWorker.getRegistrations().then(rs=>rs.map(r=>r.scope))');assert.deepEqual(registrations,[base]);
 const cached=await ev('caches.keys().then(keys=>Promise.all(keys.map(k=>caches.open(k).then(c=>c.keys().then(reqs=>reqs.map(r=>r.url)))))).then(xs=>xs.flat())');
 assert.ok(cached.some(url=>url.endsWith('/js/main.js')));assert.ok(cached.every(url=>!new URL(url).pathname.includes('/upper/')));
 for(const path of ['upper/review.html','upper/format.html','upper/data/yoji-context-drafts.json','upper/sw.js','tools/extended-preview/index.html','gas/Code.gs'])assert.equal((await fetch(base+path)).status,404,path);
 await returnToGrades();
 assert.equal(await read(pre1Key),pre1Raw);assert.equal(await read(oneKey),oneRaw);
 await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 try{
  for(const grade of [10,9,8,7,6,5,4,3,2.5,2]){
   await send('Page.navigate',{url:base+'?grade='+grade+'#/home'});await gradeReady(grade);
  }
  assert.equal(await ev('fetch("./upper/data/reference-pre1.json",{cache:"no-store"}).then(r=>r.ok).catch(()=>false)'),false);
 }finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
 assert.equal(await read(pre1Key),pre1Raw);assert.equal(await read(oneKey),oneRaw);
 assert.ok(await ev('caches.keys().then(keys=>keys.includes('+JSON.stringify(foreignCache)+')&&keys.includes('+JSON.stringify(otherCache)+'))'));
 assert.deepEqual(errors,[]);
 console.log((production?'PRODUCTION RELEASE':'INTEGRATED CANDIDATE')+' BROWSER PASS: 12 grade entry, upper purpose/grade URL, reload/back/deep links, focus/600px columns, ordinary records, scoped SW, notification protection, offline normal, 4 evidence widths, draft exclusion');
}finally{await b.close();}
