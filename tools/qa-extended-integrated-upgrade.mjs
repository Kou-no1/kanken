// 固定公開v29・v31または通常級候補v30の実SW・中断答案を保持したままv32へ更新する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const args=process.argv.slice(2),fromV29=args.includes('--from-production-v29'),fromV31=args.includes('--from-production-v31');
if(fromV29&&fromV31)throw Error('公開版の移行元は1つだけ指定してください');
const fromProduction=fromV29||fromV31,oldVersion=fromV31?'31':fromV29?'29':'30';
const roundTrip=args.includes('--rollback'),production=args.includes('--production');
if(roundTrip&&!fromProduction)throw Error('--rollback requires --from-production-v29 or --from-production-v31');
const executable=args.find(a=>!['--from-production-v29','--from-production-v31','--rollback','--production'].includes(a))||'google-chrome';
const b=await openHarness(executable,{siteRoot:fromProduction?'tools/out/production-v'+oldVersion:'tools/out/release-site',alternateSiteRoot:production?'tools/out/production-release':'tools/out/integrated-candidate',mount:'/kanken/'}),{base,send,evaluate:ev,wait,errors,activateAlternateSite,activatePrimarySite}=b;
const quote=s=>JSON.stringify(s);
const visible=s=>'(()=>{const e=document.querySelector('+quote(s)+');return !!e&&e.getClientRects().length>0&&!e.closest("[hidden]")})()';
const click=async s=>{await wait(visible(s));await ev('document.querySelector('+quote(s)+').click()');};
const raw=k=>ev('localStorage.getItem('+quote(k)+')');
const gradeKey=g=>'kanken'+g+'_progress_v2';
const ready=async(g,s)=>wait('document.readyState==="complete"&&!document.querySelector("#app-main[aria-busy],#app-main .loading-card")&&'+visible(s)+'&&document.querySelector("[data-grade-label]")?.textContent==='+quote('漢検'+g+'級'),60000);
const nav=async(g,route,s)=>{const url=base+'?grade='+g+'#/'+route,prior=await ev('performance.timeOrigin').catch(()=>null);const result=await send('Page.navigate',{url});if(result.errorText)throw Error(result.errorText);if(result.loaderId&&prior!==null)await wait('performance.timeOrigin!=='+prior);await wait('location.href==='+quote(url));await ready(g,s);};
const scopePath=new URL(base).pathname,cachePrefix='kanken-manabicho-'+scopePath+'-',oldCache=cachePrefix+'v'+oldVersion,newCache=cachePrefix+'v32',foreign='kanken-manabicho-/another-app/-v99';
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
 assert.equal((await fetch(base+'upper/learn.html')).status,fromV31?200:404);
 if(fromV31){
  // 公開v31自身のモデルと教材から両級の有効な合成記録を作る。旧版の保存形式も検証する。
  await ev('(async()=>{const [m,l]=await Promise.all([import("./upper/learn-state.js"),import("./upper/upper-candidate-pool.js")]);for(const grade of ["pre1","one"]){const response=await fetch("./upper/data/reference-"+grade+".json",{cache:"no-store"});if(!response.ok)throw Error("旧版教材を取得できません");const pool=l.hydrateReferencePool(await response.json(),grade),q=pool.reference[pool.reference.length-1],state=m.rateStudyCard(m.newState(grade),pool.byId,q.id,"good",Date.now()),raw=JSON.stringify(state);m.parseState(raw,grade,pool.byId);localStorage.setItem(m.storageKey(grade),raw);}return true;})()');
 }
 const priorUpper=await Promise.all(upperKeys.map(raw));
 for(const value of priorUpper)if(fromV31)assert.equal(Object.keys(JSON.parse(value).ratings).length,1);else assert.equal(value,null);
 console.log('UPGRADE OLD VERSION PASS: actual v'+oldVersion+' service worker, grade 4 record, paused grade 10 exam'+(fromV31?', both upper records seeded':''));
 // HTTP配信先だけを切替。ブラウザ・オリジン・URL・localStorage・CacheStorageは同じ。
 activateAlternateSite();
 assert.equal((await fetch(base+'upper/learn.html')).status,200);
 await ev('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)');
 await wait('navigator.serviceWorker.getRegistration().then(r=>!!r.active&&r.active.state==="activated"&&!r.installing&&!r.waiting)',90000);
 await wait('caches.keys().then(keys=>keys.includes('+quote(newCache)+')&&!keys.includes('+quote(oldCache)+')&&keys.includes('+quote(foreign)+'))',90000);
 assert.equal(await raw(gradeKey(4)),four);assert.equal(await raw(gradeKey(10)),beforeRaw);
 assert.deepEqual(await Promise.all(upperKeys.map(raw)),priorUpper);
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
 assert.deepEqual(await Promise.all(upperKeys.map(raw)),priorUpper);
 await click('[data-home-action=today]');await click('[data-reveal]');await click('.learn-ratings button:first-child');
 const upper=await raw(upperKeys[0]),upperCount=fromV31?2:1;assert.equal(Object.keys(JSON.parse(upper).ratings).length,upperCount);assert.equal(await raw(upperKeys[1]),priorUpper[1]);
 if(fromV31)for(const [id,rating] of Object.entries(JSON.parse(priorUpper[0]).ratings))assert.deepEqual(JSON.parse(upper).ratings[id],rating);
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
 assert.equal(await raw(gradeKey(4)),four);assert.equal(await raw(upperKeys[0]),upper);assert.equal(await raw(upperKeys[1]),priorUpper[1]);
 assert.ok(await ev('caches.keys().then(keys=>keys.includes('+quote(foreign)+')&&keys.includes('+quote(newCache)+')&&!keys.includes('+quote(oldCache)+'))'));
 assert.deepEqual(errors,[]);
 console.log('INTEGRATED UPGRADE PASS: actual v'+oldVersion+' to v32, paused exam, grade 4 and upper records, offline resume, unrelated cache retained');
 if(roundTrip){
  // 移行元の固定スナップショットへ戻し、同一プロファイルで再びv32を配信する。
  // 通常級の操作で更新され得る残り時間・表示時刻ではなく、学習内容・答案の同一性を検査する。
  const resumedRaw=await raw(gradeKey(10)),resumedState=JSON.parse(resumedRaw);
  const verifyRecords=async()=>{
   assert.equal(await raw(gradeKey(4)),four);
   assert.equal(await raw(upperKeys[0]),upper);
   assert.equal(await raw(upperKeys[1]),priorUpper[1]);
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
  assert.equal((await fetch(base+'upper/learn.html')).status,fromV31?200:404);
  await switchWorker(oldCache,newCache,fromV31);
  // v29には上位級がなく、v31には上位級がある。どちらも記録を削除・置換しない。
  assert.equal(await ev('fetch('+quote(base+'upper/learn.html')+',{cache:"no-store"}).then(r=>r.status)'),fromV31?200:404);
  if(fromV31){
   await click('[data-upper-grade-choice=pre1]');await wait('location.search==="?grade=pre1"&&!!document.querySelector("[data-upper-home]")',60000);
   assert.equal(await ev('document.querySelector("[data-progress-metric=seen] strong").textContent'),upperCount+'枚');
   await verifyRecords();await click('[data-normal-grades]');await ready(10,'.grade-guide');
  }
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  try{
   await nav(10,'mock','#mock-title');await click('[data-resume]');await wait(visible('.kana-grid button'));
   assert.equal(await ev('document.querySelectorAll(".mock-confirm").length'),1);
   await click('[data-pause]');await ready(10,'#mock-title');
   await verifyRecords();
  }finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
  console.log('INTEGRATED ROLLBACK PASS: pinned v'+oldVersion+' restored, ordinary offline exam and upper records preserved');
  activateAlternateSite();
  assert.equal((await fetch(base+'upper/learn.html')).status,200);
  await switchWorker(newCache,oldCache,true);
  await click('[data-upper-grade-choice=pre1]');await wait('location.search==="?grade=pre1"&&!!document.querySelector("[data-upper-home]")',60000);
  await click('[data-home-action=progress]');await wait('!!document.querySelector("[data-upper-view=progress]")');
  assert.equal(await ev('document.querySelector("[data-progress-metric=seen] strong").textContent'),upperCount+'枚');
  await verifyRecords();
  assert.deepEqual(errors,[]);
  console.log('INTEGRATED REDEPLOY PASS: v32 again, prior upper record visible, no duplicate exam answer');
 }

}finally{await b.close();}
