// 古典原文と故事・諺を実際のChrome画面で確認する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const back=async()=>{await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='学習内容を選び直す').click()");await wait("!!document.querySelector('[data-start]')");};
try{
 await send('Page.navigate',{url:base+'tools/extended-preview/learn.html'});
 for(const grade of ['pre1','one']){
  if(grade==='one')await click('[data-grade="one"]');
  await wait("document.querySelectorAll('[data-classics]').length===6");
  assert.ok(await ev("Array.from(document.querySelectorAll('[data-classics]')).every(b=>b.querySelector('small')?.textContent.includes('枚'))"));
  await click('[data-story-atlas] summary');await wait('document.querySelectorAll("[data-story-word]").length==='+(grade==='pre1'?15:14));
  await click('[data-story-word="'+(grade==='pre1'?'漁夫の利':'邯鄲の夢')+'"]');
  assert.equal(await ev('document.querySelector("[data-story-answer]").hidden'),true);
  await click('[data-story-reveal]');assert.equal(await ev('document.querySelector("[data-story-answer]").hidden'),false);
  assert.ok(await ev('document.querySelector("[data-story-answer]").textContent.includes("原典の直接校合")'));
  assert.ok(await ev('document.querySelector("[data-story-answer] a").href.startsWith("https://www.kanjipedia.jp/kotoba/")'));
  await click('[data-story-compare=fisher] summary');
  assert.ok(await ev('document.querySelector("[data-story-compare=fisher]").textContent.includes("鷸蚌の争い")'));
  for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
  await click('[data-classics="classic-read"]');await click('[data-size="5"]');await click('[data-start]');
  assert.ok(await ev("document.querySelector('.learn-passage').textContent.includes('底本付き古典原文')"));
  assert.equal(await ev("document.querySelector('mark').textContent"),grade==='pre1'?'曙':'羈旅');
  for(const width of [320,390,768,1440]){await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
  await click('[data-reveal]');assert.ok(await ev("document.querySelector('.learn-answer a').href.includes('wikisource.org')"));
  await click('.learn-ratings button');await back();await click('[data-field="classic-write"]');await click('[data-start]');
  assert.ok(await ev("document.querySelector('mark').textContent.startsWith('〔')"));await click('[data-reveal]');assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('見本の文章')"));await click('.learn-ratings button');await back();
  await click('[data-field="classic-meaning"]');await click('[data-start]');await click('[data-reveal]');
  assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('現代語の説明')"));
  await click('.learn-ratings button');await back();
  await click('[data-field="story-origin"]');await click('[data-start]');await click('[data-reveal]');
  assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('典拠')"));assert.ok(await ev("document.querySelector('.learn-answer a').href.includes('kanjipedia.jp')"));
  await click('.learn-ratings button');await back();assert.equal(await ev('localStorage.length'),0);
 }
 assert.deepEqual(errors,[]);console.log('CLASSICS BROWSER PASS: both grades, original excerpts, attribution, writing and stories, 4 widths, no records');
}finally{await b.close();}
