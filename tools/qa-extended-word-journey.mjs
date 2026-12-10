// 実教材の関連学習を両級で検査し、Chromeで学習記録の非変更を確認する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {buildWordJourneys,searchWordJourneys} from './extended-preview/word-journey.js';
import {WORD_THEMES,wordTheme} from './extended-preview/word-themes.js';
import {openHarness} from './lib/chrome-harness.mjs';
const dir=new URL('./extended-preview/data/',import.meta.url);
const data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))])));
const {pools}=assembleReview(data);
for(const grade of ['pre1','one']){
 const pool=pools[grade],rows=buildWordJourneys(pool,grade);
 assert.ok(rows.length>0);assert.ok(rows.some(r=>r.kind==='yoji'));assert.ok(rows.some(r=>r.kind==='vocab'));
 assert.ok(rows.every(r=>r.steps[0].id==='read'&&r.steps.some(s=>s.card.reviewStatus==='unreviewed')));
 assert.ok(rows.every(r=>new Set(r.steps.map(s=>s.card.id)).size===r.steps.length));
 for(const row of rows){
  const key=[...row.steps[0].card.sourceIds].sort().join(',');
  assert.ok(row.steps.every(s=>s.card.word===row.word&&[...s.card.sourceIds].sort().join(',')===key));
  assert.ok(row.steps.every(s=>s.card.gradeScopeVerified===false));
 }
 assert.equal(searchWordJourneys(rows,{kind:'all'}).total,rows.length);
 for(const [theme] of WORD_THEMES){const expected=rows.filter(r=>r.kind==='vocab'&&r.theme===theme);assert.ok(expected.length>0);assert.equal(searchWordJourneys(rows,{theme}).total,expected.length);}
 for(const p of data['format-completion-'+grade].passages){assert.ok(wordTheme(grade,p.word));assert.ok(rows.some(r=>r.word===p.word&&r.theme===wordTheme(grade,p.word)&&r.steps.some(s=>s.card.field==='voc-meaning')&&r.steps.some(s=>s.card.field==='voc-recall')));}
 assert.ok(rows.filter(r=>r.kind==='yoji').every(r=>r.theme===null));
 console.log('WORD JOURNEY DATA '+grade+' '+JSON.stringify({words:rows.length,yoji:rows.filter(r=>r.kind==='yoji').length,vocab:rows.filter(r=>r.kind==='vocab').length}));
}
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
try{
 for(const grade of ['pre1','one']){
  await send('Page.navigate',{url:base+'tools/extended-preview/learn.html?grade='+grade});
  await wait('!!document.querySelector("[data-journey-start]")');
  const saved=await ev('JSON.stringify(Object.entries(localStorage).sort())');
  await ev('document.querySelector("[data-word-journey] details").open=true');
  for(const width of [320,390,768,1440]){
   await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);
   assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));
  }
  await ev('document.querySelector("[data-journey-theme=nature]").click()');
  assert.ok(await ev('document.querySelectorAll("[data-journey-word]").length>0&&Array.from(document.querySelectorAll("[data-journey-word]")).every(x=>x.dataset.wordTheme==="nature")'));
  assert.equal(await ev('document.querySelector("[data-journey-kind=vocab]").getAttribute("aria-pressed")'),'true');
  await ev('document.querySelector("[data-journey-kind=yoji]").click()');
  assert.equal(await ev('document.querySelector("[data-journey-theme=all]").getAttribute("aria-pressed")'),'true');
  const word=await ev('document.querySelector("[data-journey-word]").dataset.journeyWord');
  await ev('(()=>{const i=document.querySelector("[data-journey-search]");i.value='+JSON.stringify(word)+';i.dispatchEvent(new Event("input"));})()');
  assert.ok(await ev('document.querySelector("[data-journey-word]").dataset.journeyWord==='+JSON.stringify(word)));
  const count=await ev('document.querySelector("[data-journey-word] .journey-steps").children.length');
  await ev('document.querySelector("[data-journey-start]").click()');
  for(let i=0;i<count;i++){
   await wait('!!document.querySelector("[data-reveal]")');
   assert.ok(await ev('document.querySelector(".learn-answer").hidden'));
   await ev('document.querySelector("[data-reveal]").click()');
   assert.equal(await ev('document.querySelectorAll(".learn-ratings button").length'),1);
   await ev('document.querySelector(".learn-ratings button").click()');
  }
  await wait('document.querySelector("#learning").textContent.includes("今回の学習は記録しません")');
  assert.equal(await ev('JSON.stringify(Object.entries(localStorage).sort())'),saved);
 }
 assert.deepEqual(errors,[]);
 console.log('WORD JOURNEY BROWSER PASS: both grades, search, all stages, no storage changes');
}finally{await b.close();}
