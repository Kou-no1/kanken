// 固定公開v29または通常級候補v30の実SW・中断答案を保持したまま統合候補v31へ更新する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const args=process.argv.slice(2),fromProduction=args.includes('--from-production-v29'),oldVersion=fromProduction?'29':'30';
const roundTrip=args.includes('--rollback'),production=args.includes('--production');
if(roundTrip&&!fromProduction)throw Error('--rollback requires --from-production-v29');
const executable=args.find(a=>!['--from-production-v29','--rollback','--production'].includes(a))||'google-chrome';
const b=await openHarness(executable,{siteRoot:fromProduction?'tools/out/production-v29':'tools/out/release-site',alternateSiteRoot:production?'tools/out/production-release':'tools/out/integrated-candidate',mount:'/kanken/'}),{base,send,evaluate:ev,wait,errors,activateAlternateSite,activatePrimarySite}=b;
const quote=s=>JSON.stringify(s);
const visible=s=>'(()=>{const e=document.querySelector('+quote(s)+');return !!e&&e.getClientRects().length>0&&!e.closest("[hidden]")})()';
const click=async s=>{await wait(visible(s));await ev('document.querySelector('+quote(s)+').click()');};
const raw=k=>ev('localStorage.getItem('+quote(k)+')');
const gradeKey=g=>'kanken'+g+'_progress_v2';
const ready=async(g,s)=>wait('document.readyState==="complete"&&!document.querySelector("#app-main[aria-busy],#app-main .loading-card")&&'+visible(s)+'&&document.querySelector("[data-grade-label]")?.textContent==='+quote('漢検'+g+'級'),60000);
const nav=async(g,route,s)=>{const url=base+'?grade='+g+'#/'+route,prior=await ev('performance.timeOrigin').catch(()=>null);const result=await send('Page.navigate',{url});if(result.errorText)throw Error(result.errorText);if(result.loaderId&&prior!==null)await wait('performance.timeOrigin!=='+prior);await wait('location.href==='+quote(url));await ready(g,s);};
const scopePath=new URL(base).pathname,cachePrefix='kanken-manabicho-'+scopePath+'-',oldCache=cachePrefix+'v'+oldVersion,newCache=cachePrefix+'v31',foreign='kanken-manabicho-/another-app/-v99';
const upperKeys=['kanken_extended_pre1_selfcheck_v1','kanken_extended_one_selfcheck_v1'];
function preserved(before,after){
 for(const k of ['srs','learning','retryQueue','mockScores'])assert.deepEqual(after[k],before[k],k);
 assert.ok(after.mockInProgress);
 for(const k of ['questionRefs','results','index','answered','status'])assert.deepEqual(after.mockInProgress[k],before.mockInProgress[k],k);
}
try{
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await send('Page.navigate',{url:base+'?grade=4#/home'});await ready(4,'#home-title');
 await wait('!!navigator.serviceWorker.controller',90000);
 await wait('caches.keys().then(keys=>keys.includes('+quote(oldCache)+'))',90000);
 // 合成した4級の学習記録。実利用者の記録は使わない。
 await ev('import("./js/store.js").then(m=>{const s=m.loadState();s.learning.completedSteps=7;m.saveState(s);return true;})');
 const four=await raw(gradeKey(4));assert.equal(JSON.parse(four).learning.completedSteps,7);
 await ev('caches.open('+quote(foreign)+').then(()=>true)');
 await nav(10,'mock','#mock-title');await click('[data-new]');await wait(visible('[data-mock-timer]'));
 await click('.kana-grid button');await click('.mock-confirm');await wait(visible('[data-mock-next]'));
 await click('[data-pause]');await ready(10,'#mock-title');
 const beforeRaw=await raw(gradeKey(10)),before=JSON.parse(beforeRaw);
 assert.equal(before.mockInProgress.results.length,1);assert.equal(before.mockInProgress.answered,true);assert.equal(before.mockInProgress.status,'paused');
 assert.equal(await raw(gradeKey(4)),four);assert.equal(await raw('kanken_selected_grade'),'10');
 for(const k of upperKeys)assert.equal(await raw(k),null);
 assert.equal((await fetch(base+'upper/learn.html')).status,404);
 console.log('UPGRADE OLD VERSION PASS: actual v'+oldVersion+' service worker, grade 4 record and paused grade 10 exam');
 // HTTP配信先だけを切替。ブラウザ・オリジン・URL・localStorage・CacheStorageは同じ。
 activateAlternateSite();
 assert.equal((await fetch(base+'upper/learn.html')).status,200);
 await ev('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)');
 await wait('navigator.serviceWorker.getRegistration().then(r=>!!r.active&&r.active.state==="activated"&&!r.installing&&!r.waiting)',90000);
 await wait('caches.keys().then(keys=>keys.includes('+quote(newCache)+')&&!keys.includes('+quote(oldCache)+')&&keys.includes('+quote(foreign)+'))',90000);
 assert.equal(await raw(gradeKey(4)),four);assert.equal(await raw(gradeKey(10)),beforeRaw);
 // Service Workerの更新は既に動作中のページのES Modulesを置き換えない。
 // キャッシュ内の新しい級選択モジュールを確認し、明示的な再読み込みで実行中の文書を更新する。
 await wait('caches.open('+quote(newCache)+').then(c=>c.match('+quote(base+'js/views/grades.js')+')).then(r=>r?r.text():null).then(t=>!!t&&t.includes("dataset.upperGradeChoice"))',60000);
 await nav(10,'grades?mode=exam','.grade-guide');
 // 同じパス・検索条件でのハッシュ遷移だけでは旧モジュールが残る。通常の再読み込みを再現。
 const oldDocument=await ev('performance.timeOrigin');
 await send('Page.reload',{ignoreCache:false});
 await wait('performance.timeOrigin!=='+oldDocument,60000);
 await ready(10,'.grade-guide');
 assert.ok(await ev('location.hash==="#/grades?mode=exam"'));
 await wait('document.querySelectorAll("[data-upper-grade-choice]").length===2',60000);
 assert.equal(await raw(gradeKey(4)),four);
 preserved(before,JSON.parse(await raw(gradeKey(10))));
 await click('[data-upper-grade-choice=pre1]');await wait('location.search==="?grade=pre1"&&!!document.querySelector("[data-upper-home]")',60000);
 assert.equal(await raw(gradeKey(4)),four);preserved(before,JSON.parse(await raw(gradeKey(10))));
 await click('[data-home-action=today]');await click('[data-reveal]');await click('.learn-ratings button:first-child');
 const upper=await raw(upperKeys[0]);assert.equal(Object.keys(JSON.parse(upper).ratings).length,1);assert.equal(await raw(upperKeys[1]),null);
 await click('[data-normal-grades]');await ready(10,'.grade-guide');
 assert.equal(await ev('location.hash'), '#/grades?mode=exam');
 assert.equal(await ev('document.querySelectorAll("[data-upper-grade-choice]").length'),2);
 await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 try{
  await nav(10,'mock','#mock-title');await click('[data-resume]');await wait(visible('[data-mock-next]'));
  assert.equal(await ev('document.querySelectorAll(".mock-confirm").length'),0);
  await click('[data-mock-next]');await wait(visible('.kana-grid button'));await click('[data-pause]');await ready(10,'#mock-title');
  const resumed=JSON.parse(await raw(gradeKey(10))).mockInProgress;
  assert.deepEqual(resumed.questionRefs,before.mockInProgress.questionRefs);assert.deepEqual(resumed.results,before.mockInProgress.results);
  assert.equal(resumed.index,before.mockInProgress.index+1);assert.equal(resumed.answered,false);
 }finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
 assert.equal(await raw(gradeKey(4)),four);assert.equal(await raw(upperKeys[0]),upper);assert.equal(await raw(upperKeys[1]),null);
 assert.ok(await ev('caches.keys().then(keys=>keys.includes('+quote(foreign)+')&&keys.includes('+quote(newCache)+')&&!keys.includes('+quote(oldCache)+'))'));
 assert.deepEqual(errors,[]);
 console.log('INTEGRATED UPGRADE PASS: actual v'+oldVersion+' to v31, paused exam, grade 4 and upper records, offline resume, unrelated cache retained');
 if(roundTrip){
  // v29の固定スナップショットへ戻し、同一プロファイルで再びv31を配信する。
  // 通常級の操作で更新され得る残り時間・表示時刻ではなく、学習内容・答案の同一性を検査する。
  const resumedRaw=await raw(gradeKey(10)),resumedState=JSON.parse(resumedRaw);
  const verifyRecords=async()=>{
   assert.equal(await raw(gradeKey(4)),four);
   assert.equal(await raw(upperKeys[0]),upper);
   assert.equal(await raw(upperKeys[1]),null);
   assert.equal(await raw('kanken_selected_grade'),'10');
   preserved(resumedState,JSON.parse(await raw(gradeKey(10))));
  };
  const switchWorker=async(wanted,removed,hasUpper)=>{
   await ev('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)');
   await wait('navigator.serviceWorker.getRegistration().then(r=>!!r.active&&r.active.state==="activated"&&!r.installing&&!r.waiting)',90000);
   await wait('caches.keys().then(keys=>keys.includes('+quote(wanted)+')&&!keys.includes('+quote(removed)+')&&keys.includes('+quote(foreign)+'))',90000);
   await wait('caches.open('+quote(wanted)+').then(c=>c.match('+quote(base+'js/views/grades.js')+')).then(r=>r?r.text():null).then(t=>!!t&&t.includes("dataset.upperGradeChoice")==='+String(hasUpper)+')',60000);
   await nav(10,'grades?mode=exam','.grade-guide');
   const prior=await ev('performance.timeOrigin');
   await send('Page.reload',{ignoreCache:false});await wait('performance.timeOrigin!=='+prior,60000);await ready(10,'.grade-guide');
   if(!hasUpper)await click('[data-grade-mode=exam]');
   await wait('document.querySelectorAll("[data-grade-choice]").length===10&&document.querySelectorAll("[data-upper-grade-choice]").length==='+String(hasUpper?2:0),60000);
   await verifyRecords();
  };
  activatePrimarySite();
  assert.equal((await fetch(base+'upper/learn.html')).status,404);
  await switchWorker(oldCache,newCache,false);
  // v29では上位級が提供されないが、既存の上位級記録は削除されない。
  assert.equal(await ev('fetch('+quote(base+'upper/learn.html')+',{cache:"no-store"}).then(r=>r.status)'),404);
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  try{
   await nav(10,'mock','#mock-title');await click('[data-resume]');await wait(visible('.kana-grid button'));
   assert.equal(await ev('document.querySelectorAll(".mock-confirm").length'),1);
   await click('[data-pause]');await ready(10,'#mock-title');
   await verifyRecords();
  }finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
  console.log('INTEGRATED ROLLBACK PASS: pinned v29 restored, ordinary offline exam and upper records preserved');
  activateAlternateSite();
  assert.equal((await fetch(base+'upper/learn.html')).status,200);
  await switchWorker(newCache,oldCache,true);
  await click('[data-upper-grade-choice=pre1]');await wait('location.search==="?grade=pre1"&&!!document.querySelector("[data-upper-home]")',60000);
  assert.equal(await ev('document.querySelector("[data-progress-metric=seen] strong").textContent'),'1枚');
  await verifyRecords();
  assert.deepEqual(errors,[]);
  console.log('INTEGRATED REDEPLOY PASS: v31 again, prior upper record visible, no duplicate exam answer');
 }

}finally{await b.close();}
