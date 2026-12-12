// 上級の可視UIを操作する共通補助。閉じた領域のボタンを直接起動しない。
import assert from 'node:assert/strict';
const quote=value=>JSON.stringify(value);
const visible='e=>!!e&&e.getClientRects().length>0&&!e.closest("[hidden]")&&!e.disabled';
export function upperNavigation(browser){
 const {send,evaluate:ev,wait}=browser;
 const element=selector=>'Array.from(document.querySelectorAll('+quote(selector)+')).find('+visible+')';
 const shown=selector=>'!!('+element(selector)+')';
 async function click(selector){
  await wait(shown(selector));
  await ev('(()=>{const e='+element(selector)+';e.scrollIntoView({block:"center",behavior:"instant"});e.click();})()');
 }
 async function clickText(text){
  const expression='Array.from(document.querySelectorAll("button")).filter('+visible+').find(e=>e.textContent.trim()==='+quote(text)+')';
  await wait('!!('+expression+')');await ev('('+expression+').click()');
 }
 async function showDetails(selector){
  await wait('!!document.querySelector('+quote(selector)+')');
  if(!await ev('document.querySelector('+quote(selector)+').open'))await click(selector+' > summary');
  await wait('document.querySelector('+quote(selector)+').open');
 }
 async function navigate(url){
  const before=await ev('performance.timeOrigin').catch(()=>null),result=await send('Page.navigate',{url});
  if(result.errorText)throw Error(result.errorText);
  if(result.loaderId&&before!==null)await wait('performance.timeOrigin!=='+before,60000);
  await wait('location.href==='+quote(url)+'&&document.readyState==="complete"',60000);
 }
 async function reload(){
  const before=await ev('performance.timeOrigin');await send('Page.reload');
  await wait('performance.timeOrigin!=='+before+'&&document.readyState==="complete"',60000);
 }
 async function expectView(view,{focus=true}={}){
  const selector='[data-upper-view="'+view+'"]',hash=view==='home'?'["","#home"].includes(location.hash)':'location.hash==='+quote('#'+view);
  await wait(hash+'&&'+shown(selector),60000);
  assert.equal(await ev('document.querySelectorAll("[data-upper-view]").length'),1,'目的領域を1つだけ表示する');
  if(focus){
   const focused='document.activeElement?.tagName==="H2"&&!!document.activeElement.closest('+quote(selector)+')';
   try{
    await wait(focused);
    // 瞬間的な成功だけでは、後続のfragment処理でフォーカスを失う競合を見逃す。
    assert.equal(await ev('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve('+focused+'))))'),true,'描画後も目的画面のH2へフォーカスする');
   }catch(error){
    // 保存値や答案を含めず、現在のDOMとURLのナビ条件だけをCIログへ残す。
    const detail=await ev('(()=>{const a=document.activeElement,v=document.querySelector('+quote(selector)+'),h=v?.querySelector("h2"),t=document.getElementById(location.hash.slice(1));return {grade:new URLSearchParams(location.search).get("grade"),hash:location.hash,ready:document.readyState,documentFocused:document.hasFocus(),viewCount:document.querySelectorAll("[data-upper-view]").length,active:{tag:a?.tagName,id:a?.id,view:a?.closest("[data-upper-view]")?.dataset.upperView,tabIndex:a?.tabIndex},heading:{exists:!!h,id:h?.id,tabIndex:h?.tabIndex,connected:h?.isConnected},fragment:{tag:t?.tagName,id:t?.id},current:Array.from(document.querySelectorAll("[data-upper-nav][aria-current=page]")).map(e=>e.dataset.upperNav)};})()').catch(()=>({unavailable:true}));
    throw Error(error.message+'\nUPPER FOCUS DIAGNOSTIC '+JSON.stringify(detail));
   }
  }
  if(view!=='home')assert.ok(await ev('Array.from(document.querySelectorAll("[data-upper-nav]")).some(e=>e.dataset.upperNav==='+quote(view)+'&&e.getAttribute("aria-current")==="page")'));
 }
 async function go(view){
  if(await ev(shown('[data-upper-view="'+view+'"]'))){await expectView(view,{focus:false});return;}
  const selector=view==='home'?'[data-upper-home-link]':'[data-upper-nav="'+view+'"]';
  // メニューや説明内の入口は、そのsummaryを実際に開いてから選ぶ。
  for(let attempt=0;attempt<4&&!await ev(shown(selector));attempt++){
   const opened=await ev('(()=>{const visible='+visible+';for(const e of document.querySelectorAll('+quote(selector)+')){const parents=[];for(let p=e.parentElement;p;p=p.parentElement)if(p.tagName==="DETAILS"&&!p.open)parents.unshift(p);for(const p of parents){const s=Array.from(p.children).find(c=>c.tagName==="SUMMARY");if(visible(s)){s.scrollIntoView({block:"center",behavior:"instant"});s.click();return true;}}}return false;})()');
   assert.ok(opened,'可視メニューから目的へ進める: '+view);
  }
  await click(selector);await expectView(view);
 }
 return {click,clickText,showDetails,navigate,reload,expectView,go,shown};
}

// URL・履歴・初期入口・キーボード・狭幅を保存なしで往復する。実ブラウザはCIで実行。
export async function checkUpperNavigation(browser,learnUrl){
 const {send,evaluate:ev,wait}=browser,{click,go,navigate,reload,expectView}=upperNavigation(browser);
 const snapshot=()=>ev('JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))');
 await navigate(learnUrl+'?grade=pre1');await expectView('home',{focus:false});
 const before=await snapshot();
 await go('fields');
 for(const selector of ['[data-field=yoji-dict-read]','[data-mode=free]','[data-size="5"]']){
  await click(selector);assert.equal(await ev('document.activeElement===document.querySelector('+quote(selector)+')'),true,'条件変更後のフォーカス');
  assert.equal(await ev('document.querySelector('+quote(selector)+').getAttribute("aria-pressed")'),'true');
 }
 await go('home');await ev('history.back()');await expectView('fields');
 assert.equal(await ev('document.querySelector("[data-field=yoji-dict-read]").getAttribute("aria-pressed")'),'true');
 await click('[data-grade=one]');
 await wait('location.search==="?grade=one"&&document.querySelector("[data-grade=one]")?.getAttribute("aria-pressed")==="true"');await expectView('fields');
 assert.ok(await ev('document.querySelector("[data-candidate-mock]").href.endsWith("?grade=one")'));
 await reload();await expectView('fields');
 assert.equal(await ev('location.search'),'?grade=one');
 assert.equal(await ev('document.querySelector("[data-grade=one]").getAttribute("aria-pressed")'),'true');
 await ev('history.back()');
 await wait('location.search==="?grade=pre1"&&document.querySelector("[data-grade=pre1]")?.getAttribute("aria-pressed")==="true"');await expectView('fields');
 // 各画面へ直接入れる既存URLは、級の初期化やカードの自己評価を発生させない。
 for(const grade of ['pre1','one'])for(const view of ['final-review','corrected-appendix','upper-scope']){
  await navigate(learnUrl+'?grade='+grade+'#'+view);await expectView(view);
  await reload();await expectView(view);
  assert.equal(await ev('document.querySelector("[data-grade='+grade+']").getAttribute("aria-pressed")'),'true');
  if(view==='upper-scope')assert.equal(await ev('document.querySelector("#upper-scope details").open'),true);
 }
 await go('home');
 for(const width of [320,390,600]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);
  for(const [view,selector] of [['home','.upper-home-grid'],['fields','[data-home-fields] .learn-grid']]){
   await go(view);
   assert.equal(await ev('getComputedStyle(document.querySelector('+quote(selector)+')).gridTemplateColumns.trim().split(/\\s+/).length'),1,view+' '+width+'pxは1列');
   assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),view+' '+width+'pxの横溢れ');
  }
 }
 await go('words');
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,nativeVirtualKeyCode:9});
 await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,nativeVirtualKeyCode:9});
 assert.ok(await ev('(()=>{const e=document.activeElement;return e.matches("button,a[href],summary,input")&&e.getClientRects().length>0&&!e.closest("[hidden]")&&!e.disabled;})()'),'見出しから可視操作へTab移動できる');
 assert.equal(await snapshot(),before,'画面・級・履歴の移動は記録を書き換えない');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
}
