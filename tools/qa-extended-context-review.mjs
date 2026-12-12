// 難読語・四字熟語の補足を受検前に隠し、自己採点・結果・履歴で確認できることを検査する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openHarness} from './lib/chrome-harness.mjs';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {hydrateReferencePool} from './extended-preview/upper-candidate-pool.js';
import {READING_CONTEXT,readingContextEvidence} from './extended-preview/upper-reading-context.js';
import {IDIOM_CONTEXT,idiomContextEvidence} from './extended-preview/upper-idiom-context.js';
import {mockKey,newBook,startMock,moveMock,parseBook,resultFor} from './extended-preview/mock-model.js';

const data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL('./extended-preview/data/'+n+'.json',import.meta.url),'utf8'))])));
const {pools}=assembleReview(data),candidatePools={};
for(const grade of ['pre1','one'])candidatePools[grade]=hydrateReferencePool(JSON.parse(await readFile(new URL('./out/upper-reference-candidate/data/reference-'+grade+'.json',import.meta.url),'utf8')),grade);
const targets={
 pre1:{seed:'context-review-55',reading:'只今',idiom:'羊頭狗肉'},
 one:{seed:'context-review-7',reading:'躑躅',idiom:'侃侃諤諤'}
};
function fixture(pool,grade){
 const t=targets[grade],reading=READING_CONTEXT.find(r=>r.grade===grade&&r.word===t.reading),idiom=IDIOM_CONTEXT.find(r=>r.grade===grade&&r.word===t.idiom);
 assert.ok(reading&&idiom);assert.equal(readingContextEvidence(pool.byId.get(reading.id),grade),reading);assert.equal(idiomContextEvidence(pool.byId.get(idiom.id),grade),idiom);
 let book=startMock(newBook(grade),pool,Date.now(),t.seed);
 const ids=book.active.ids,readingIndex=ids.indexOf(reading.id),idiomIndex=ids.indexOf(idiom.id);
 assert.ok(readingIndex>=0&&idiomIndex>=0,'固定抽出に補足対象が含まれること');
 const goodIndex=ids.findIndex(id=>readingContextEvidence(pool.byId.get(id),grade)===null&&idiomContextEvidence(pool.byId.get(id),grade)===null);
 assert.ok(goodIndex>=0);book=moveMock(book,readingIndex);
 assert.deepEqual(parseBook(JSON.stringify(book),grade,pool),book);
 return {book,reading,idiom,readingIndex,idiomIndex,goodIndex,good:pool.byId.get(ids[goodIndex])};
}

const args=process.argv.slice(2),production=args.includes('--production'),executable=args.find(a=>!['--production','--fixtures-only'].includes(a))||'google-chrome';
const sites=production?[
 {name:'production-release',options:{siteRoot:'tools/out/production-release',mount:'/kanken/'},page:'upper/mock.html',pools:candidatePools}
]:[
 {name:'development',options:{},page:'tools/extended-preview/mock.html',pools},
 {name:'reference-candidate',options:{siteRoot:'tools/out/upper-reference-candidate',mount:'/kanken/upper/'},page:'mock.html',pools:candidatePools}
];
// 事前検査でも実際の抽出・配分・保存形式を使い、任意の問題IDへの置換は行わない。
for(const site of sites)for(const grade of ['pre1','one'])fixture(site.pools[grade],grade);
if(process.argv.includes('--fixtures-only')){
 console.log('CONTEXT REVIEW FIXTURES PASS: real selection, both grades, development and candidate pools');
}else for(const site of sites){
 const b=await openHarness(executable,site.options),{base,send,evaluate:ev,wait,errors}=b;
 const click=async selector=>{await wait('!!document.querySelector('+JSON.stringify(selector)+')');await ev('document.querySelector('+JSON.stringify(selector)+').click()');};
 // 同じボタンが旧画面にもある場合に備え、再読込後のDocumentへ切り替わったことも待つ。
 const reload=async selector=>{const origin=await ev('performance.timeOrigin');await send('Page.reload');await wait('performance.timeOrigin !== '+JSON.stringify(origin)+' && !!document.querySelector('+JSON.stringify(selector)+')');};
 const action=key=>click('[data-mock-action="'+key+'"]');
 const jump=async index=>{await click('details.mock-detail > summary');await action('jump-'+index);};
 const readKey=key=>ev('localStorage.getItem('+JSON.stringify(key)+')');
 const snapshot=()=>ev('JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))');
 const answer=async text=>ev('(()=>{const e=document.querySelector("[data-mock-answer]");e.value='+JSON.stringify(text)+';e.dispatchEvent(new Event("input"));})()');
 const hidden=async()=>assert.equal(await ev('document.querySelectorAll("#mock .learn-answer, #mock [data-reading-context], #mock [data-idiom-context]").length'),0);
 async function checkReading(container,row){
  const selector=container+' [data-reading-context]';
  await wait('!!document.querySelector('+JSON.stringify(selector)+')');
  const actual=await ev('(()=>{const s=document.querySelector('+JSON.stringify(selector)+');return {count:document.querySelectorAll('+JSON.stringify(selector)+').length,items:Array.from(s.children).filter(e=>e.tagName==="DIV").map(e=>({reading:e.querySelector("strong").textContent,paragraphs:Array.from(e.querySelectorAll("p")).map(p=>p.textContent),source:e.querySelector("a").textContent,url:e.querySelector("a").getAttribute("href"),target:e.querySelector("a").target,rel:e.querySelector("a").rel})),note:s.lastElementChild.textContent};})()');
  assert.equal(actual.count,1);assert.deepEqual(actual.items,row.readings.map(r=>({reading:r.reading,paragraphs:[r.meaning,'独自例文：'+r.example],source:r.source,url:r.url,target:'_blank',rel:'noopener noreferrer'})));assert.ok(actual.note.startsWith(row.note));
 }
 async function checkIdiom(container,row){
  const selector=container+' [data-idiom-context]';
  await wait('!!document.querySelector('+JSON.stringify(selector)+')');
  const actual=await ev('(()=>{const s=document.querySelector('+JSON.stringify(selector)+'),a=s.querySelector("a");return {count:document.querySelectorAll('+JSON.stringify(selector)+').length,paragraphs:Array.from(s.querySelectorAll("p")).slice(0,3).map(p=>p.textContent),url:a.getAttribute("href"),target:a.target,rel:a.rel};})()');
  assert.deepEqual(actual,{count:1,paragraphs:[row.meaning,'独自例文：'+row.example,row.note],url:row.url,target:'_blank',rel:'noopener noreferrer'});
 }
 async function checkResult(f){
  await wait('!!document.querySelector("[data-mock-review]")');
  await click('[data-mock-review] > summary');
  const row=id=>'[data-mock-review-id="'+id+'"]';
  assert.ok(await ev('document.querySelector('+JSON.stringify(row(f.reading.id))+').querySelector("h3").textContent.includes("要復習")'));
  assert.ok(await ev('document.querySelector('+JSON.stringify(row(f.idiom.id))+').querySelector("h3").textContent.includes("未解答")'));
  assert.equal(await ev('document.querySelector('+JSON.stringify(row(f.good.id))+')===null'),true);
  await checkReading(row(f.reading.id),f.reading);await checkIdiom(row(f.idiom.id),f.idiom);
 }
 try{
  for(const grade of ['pre1','one']){
   const other=grade==='pre1'?'one':'pre1',pool=site.pools[grade],f=fixture(pool,grade),key=mockKey(grade),otherKey=mockKey(other),otherRaw=JSON.stringify(fixture(site.pools[other],other).book);
   const selfKeys=['pre1','one'].map(g=>'kanken_extended_'+g+'_selfcheck_v1'),sentinels=selfKeys.map(k=>'context-review-untouched-'+k);
   await send('Page.navigate',{url:base+site.page+'?grade='+grade});
   await wait('!!document.querySelector("[data-mock-action=start], [data-mock-action=resume]")');
   const initial=[[key,JSON.stringify(f.book)],[otherKey,otherRaw],...selfKeys.map((k,i)=>[k,sentinels[i]])];
   await ev('for(const [k,v] of '+JSON.stringify(initial)+')localStorage.setItem(k,v)');
   // 再読込で画面内の保存比較値も読み直し、別タブ更新の保護を迂回しない。
   await reload('[data-mock-action=resume]');await action('resume');
   await wait('!!document.querySelector("[data-mock-answer]")');await hidden();
   const wrongAnswer='確認用の答案：'+f.reading.word;
   await answer(wrongAnswer);await jump(f.idiomIndex);await hidden();
   await jump(f.goodIndex);await hidden();await answer(f.good.answer);
   await action('submit');await action('confirm-submit');
   await wait('!!document.querySelector("[data-mock-action=complete]")');
   await jump(f.readingIndex);await checkReading('.learn-answer',f.reading);await action('mark-again');
   await jump(f.idiomIndex);await checkIdiom('.learn-answer',f.idiom);
   assert.equal(await ev('document.querySelector("[data-mock-action=mark-good], [data-mock-action=mark-again]")===null'),true);
   await jump(f.goodIndex);await action('mark-good');await action('complete');
   await wait('!!document.querySelector("[data-mock-review]")');
   const completedRaw=await readKey(key),book=parseBook(completedRaw,grade,pool),run=book.history[0],result=resultFor(run);
   assert.equal(book.active,null);assert.equal(book.history.length,1);assert.deepEqual(run.ids,f.book.active.ids);
   assert.deepEqual(run.responses,{[f.reading.id]:{text:wrongAnswer,paper:false,flag:false},[f.good.id]:{text:f.good.answer,paper:false,flag:false}});
   assert.deepEqual(run.marks,{[f.reading.id]:'again',[f.good.id]:'good'});
   assert.deepEqual({score:result.score,good:result.good,again:result.again,blank:result.blank,pending:result.pending},{score:2,good:1,again:1,blank:98,pending:0});
   const before=await snapshot();await checkResult(f);assert.equal(await snapshot(),before);
   await action('home');await action('history');await checkResult(f);assert.equal(await snapshot(),before);
   await reload('[data-mock-action=history]');await action('history');await checkResult(f);
   assert.equal(await snapshot(),before);assert.equal(await readKey(key),completedRaw);assert.equal(await readKey(otherKey),otherRaw);
   for(let i=0;i<selfKeys.length;i++)assert.equal(await readKey(selfKeys[i]),sentinels[i]);
  }
  assert.deepEqual(errors,[]);
  console.log('CONTEXT REVIEW BROWSER PASS: '+site.name+', both grades, taking hides notes, marking/results/history keep context and sources, saved records unchanged');
 }finally{await b.close();}
}
