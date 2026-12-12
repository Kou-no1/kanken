// 納品動画・実際の公開候補の検証。隔離したChromiumプロファイルのみを操作する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const b=await openHarness(process.argv[2]||'google-chrome',{mount:'/kanken/'}),{base,send,evaluate:ev,wait,errors}=b;
const q=s=>JSON.stringify(s),click=async s=>{await wait('!!document.querySelector('+q(s)+')');await ev('document.querySelector('+q(s)+').click()');};
const viewport=async(w,h)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
const motion=async value=>send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value}]});
const nav=async suffix=>{const url=base+suffix;await send('Page.navigate',{url});await wait('location.href==='+q(url)+'&&document.readyState==="complete"&&!document.querySelector("#app-main[aria-busy],#app-main .loading-card")');};
const ready=async()=>wait('!!document.querySelector(".kanken-hero")&&document.querySelector(".kanken-hero-poster img").complete&&document.querySelector(".kanken-hero-poster img").naturalWidth>0');
let count=0;
async function checkLayout(w){
 const r=await ev(`(()=>{const a=document.querySelector('.kanken-hero'),c=a.querySelector('.kanken-hero-copy'),t=a.querySelector('[data-hero-toggle]'),s=a.querySelector('[data-hero-start]'),h=a.getBoundingClientRect(),cr=c.getBoundingClientRect(),tr=t.getBoundingClientRect(),sr=s.getBoundingClientRect();return {view:document.documentElement.clientWidth,full:document.documentElement.scrollWidth,hero:{top:h.top,bottom:h.bottom,left:h.left,right:h.right},copyBottom:cr.bottom,buttonBottom:sr.bottom,toggleTop:tr.top,buttonH:sr.height,toggleH:tr.height,poster:a.querySelector('img').currentSrc}})()`);
 assert.ok(r.full<=r.view+1,JSON.stringify(r));
 assert.ok(r.copyBottom<=r.hero.bottom+1,JSON.stringify(r));
 assert.ok(r.buttonBottom<=r.toggleTop+1,JSON.stringify(r));
 assert.ok(r.buttonH>=47.9&&r.toggleH>=47.9,JSON.stringify(r));
 assert.ok(r.poster.includes(w<=640?'mobile-poster.webp':'desktop-poster.webp'),JSON.stringify(r));count++;
}
const hash=b=>createHash('sha256').update(b).digest('hex');
const media={
 'desktop-web.mp4':'10e51597936526367b6759b8abdd30dadaf8fd9a83fd84cd86f5216fa4000c99',
 'mobile-web.mp4':'73bd04a10b02d34752d7f446f5518be01a43f02f55f79eb19a6fc07104d5da07',
 'desktop.webm':'a57f6157f2cd6c0cce5bfcbe8fdf9d17b827d66b784937a4ba7f7cbba2549607',
 'mobile.webm':'87965654a2765fb38ea030b9473b44e8f10223b1365fc3c800ce85375b8ca82c',
 'desktop-poster.webp':'50070a3d569acb79f433f8e5c61a4ac11cc70fec91d6bffb91c0b4aa9bf2bc4f',
 'mobile-poster.webp':'831e7f00517a006e6a295b2c76e35eabdbc7ac1cff728e1cd9207160e30e36da'
};
try{
 for(const [name,digest] of Object.entries(media)){assert.equal(hash(await readFile(new URL('../assets/hero/kanken-v2-'+name,import.meta.url))),digest);count++;}
 await viewport(390,844);await motion('reduce');await nav('');await ready();
 assert.equal(await ev('localStorage.length'),0);assert.equal(await ev('document.querySelectorAll(".kanken-hero video source").length'),0);count+=2;
 await click('[data-hero-start]');assert.equal(await ev('document.activeElement.dataset.gradeMode'),'school');count++;
 for(const w of [320,360,390,640,641,768,1024,1440]){await viewport(w,w<=640?844:900);await wait('document.querySelector(".kanken-hero-poster img").currentSrc.includes('+q(w<=640?'mobile-poster':'desktop-poster')+')');await checkLayout(w);}
 await click('[data-grade-mode="exam"]');assert.equal(await ev('document.querySelectorAll("[data-grade-choice]").length'),10);assert.equal(await ev('document.querySelectorAll("[data-upper-grade-choice]").length'),2);count+=2;
 await click('[data-grade-choice="4"]');await wait('!!document.querySelector("#home-title")');await ready();
 assert.equal(await ev('document.querySelectorAll(".study-action.is-primary").length'),1);count++;
 const before=await ev('localStorage.getItem("kanken4_progress_v2")');
 await click('[data-hero-start]');assert.ok(await ev('document.activeElement.classList.contains("is-primary")'));count++;
 assert.equal(await ev('localStorage.getItem("kanken4_progress_v2")'),before);count++;
 for(const w of [320,390,640,641,768,1024,1440]){await viewport(w,w<=640?844:900);await wait('document.querySelector(".kanken-hero-poster img").currentSrc.includes('+q(w<=640?'mobile-poster':'desktop-poster')+')');await checkLayout(w);}
 await ev('window.scrollTo({top:0,behavior:"instant"})');await motion('no-preference');
 await wait('document.querySelector(".kanken-hero").dataset.videoReady==="true"&&!document.querySelector(".kanken-hero video").paused',30000);
 assert.ok(await ev('document.querySelector(".kanken-hero video").currentSrc.includes("desktop")'));count++;
 await click('[data-hero-toggle]');assert.ok(await ev('document.querySelector(".kanken-hero video").paused'));count++;
 await click('[data-hero-toggle]');await wait('!document.querySelector(".kanken-hero video").paused');count++;
 await viewport(390,844);await wait('document.querySelector(".kanken-hero video").currentSrc.includes("mobile")&&document.querySelector(".kanken-hero").dataset.videoReady==="true"',30000);count++;
 await motion('reduce');await wait('document.querySelectorAll(".kanken-hero video source").length===0');count++;
 await wait('!!navigator.serviceWorker?.controller',90000);
 const key='kanken-manabicho-/kanken/-v34';
 await wait('caches.keys().then(k=>k.includes('+q(key)+'))',90000);
 const cached=await ev('caches.open('+q(key)+').then(c=>c.keys()).then(a=>a.map(r=>r.url))');
 assert.ok(cached.some(u=>u.endsWith('desktop-poster.webp'))&&cached.some(u=>u.endsWith('mobile-poster.webp')));
 assert.ok(!cached.some(u=>/\.(mp4|webm)$/.test(u)));count+=2;
 await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 try{await nav('?grade=4#/grades');await ready();await click('[data-hero-start]');assert.ok(await ev('!!document.activeElement.dataset.gradeMode'));count++;
 await nav('?grade=4#/home');await ready();assert.ok(await ev('document.querySelector(".study-action.is-primary")!==null'));count++;}
 finally{await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});}
 assert.deepEqual(errors,[]);
 console.log('HERO QA PASS '+count+' checks');
}finally{await b.close();}
