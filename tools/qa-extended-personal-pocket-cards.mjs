// 実ブラウザーで自己評価から苦手カードを出力し、級別記録と読み取り専用を検証する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const clickText=async text=>ev('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+').click()');
const open=async grade=>{await send('Page.navigate',{url:base+'tools/extended-preview/learn.html?grade='+grade});await wait('!!document.querySelector("[data-pocket-cards] details")');await ev('document.querySelector("[data-pocket-cards] details").open=true');await wait('!!document.querySelector("[data-cards-result] strong")');};
const mode=async m=>click('[data-cards-mode='+m+']');
const result=()=>ev('document.querySelector("[data-cards-result]").textContent');
try{
 await open('pre1');await mode('again');assert.ok((await result()).includes('収録 0 / 12枚'));assert.equal(await ev('document.querySelector("[data-cards-print]").disabled'),true);
 // 実在する四字熟語の読みを1件評価し、途中で学習室へ戻る。
 await click('[data-field=yoji-dict-read]');await click('[data-start]');await click('[data-reveal]');
 await clickText('もう一度（復習へ）');await clickText('学習内容を選び直す');
 const snapshot=await ev('JSON.stringify(Object.entries(localStorage).sort())');
 await ev('document.querySelector("[data-pocket-cards] details").open=true');await wait('!!document.querySelector("[data-cards-result] strong")');
 await mode('again');assert.ok((await result()).includes('収録 1 / 12枚'));
 await click('[data-cards-domain=word]');assert.ok((await result()).includes('収録 0 / 12枚'));await click('[data-cards-domain=idiom]');assert.ok((await result()).includes('収録 1 / 12枚'));
 await mode('due');assert.ok((await result()).includes('収録 1 / 12枚'));
 await ev('window.open=()=>({opener:window,document:{open(){},write(s){window.__cardsHtml=s;},close(){},getElementById(){return {addEventListener(){}};}},focus(){},close(){},print(){}})');
 await click('[data-cards-print]');assert.ok(await ev('window.__cardsHtml.includes("期限が来た復習")'));
 assert.equal(await ev('JSON.stringify(Object.entries(localStorage).sort())'),snapshot);
 await open('one');await mode('again');assert.ok((await result()).includes('収録 0 / 12枚'));assert.equal(await ev('JSON.stringify(Object.entries(localStorage).sort())'),snapshot);
 // 破損記録は上書きせず復習モードを無効化し、基本モードを維持する。
 await ev('localStorage.setItem("kanken_extended_one_selfcheck_v1","invalid-json")');await open('one');
 assert.equal(await ev('document.querySelector("[data-cards-mode=again]").disabled'),true);assert.equal(await ev('document.querySelector("[data-cards-mode=due]").disabled'),true);assert.equal(await ev('document.querySelector("[data-cards-print]").disabled'),false);
 assert.equal(await ev('localStorage.getItem("kanken_extended_one_selfcheck_v1")'),'invalid-json');
 assert.deepEqual(errors,[]);
 console.log('PERSONAL POCKET CARDS BROWSER PASS: empty, actual rating, due, domain, print, grade isolation, corrupt state preserved');
}finally{await b.close();}
