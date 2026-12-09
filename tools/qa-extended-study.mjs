// 上位級専用学習室のブラウザ実動作検査。隔離したテスト記録のみを使用する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const vocab=JSON.parse(await readFile(new URL('./extended-preview/data/vocab-summary.json',import.meta.url),'utf8'));
const totals={pre1:3376+vocab.grades.pre1.cards,one:9667+vocab.grades.one.cards};
import {openHarness} from './lib/chrome-harness.mjs';
const b=await openHarness(process.argv[2]||'google-chrome');
const {base:origin,send,evaluate:ev,wait,errors}=b;
const url=origin+'tools/extended-preview/learn.html';
const visible=s=>`(()=>{const e=document.querySelector(${JSON.stringify(s)});return !!e&&e.getClientRects().length>0&&!e.closest('[hidden]')})()`;
async function click(s){await wait(visible(s));await ev(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(e.disabled)throw Error('disabled');e.click()})()`);}
const key=g=>'kanken_extended_'+g+'_selfcheck_v1';
const record=g=>ev('JSON.parse(localStorage.getItem('+JSON.stringify(key(g))+'))');
async function counts(n){await wait("document.querySelector('.learn-metrics')?.textContent.includes("+JSON.stringify(n.toLocaleString('ja-JP'))+")");}
async function rate(index){await click('[data-reveal]');await click('.learn-ratings button:nth-child('+index+')');}
async function returnPicker(){await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='学習内容を選び直す').click()");await wait(visible('[data-start]'));}
async function width(w){await send('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+w);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));}
try{
 await send('Page.navigate',{url});await counts(totals.pre1);
 assert.equal(await ev('localStorage.length'),0);
 await width(320);await width(390);await width(768);await width(1440);
 await click('[data-size="5"]');await click('[data-start]');
 assert.equal(await ev("document.querySelector('.learn-answer').hidden"),true);
 await rate(1);assert.equal(Object.keys((await record('pre1')).ratings).length,1);
 assert.equal(Object.values((await record('pre1')).ratings)[0].rating,'again');
 await rate(2);assert.equal(Object.keys((await record('pre1')).ratings).length,2);
 await returnPicker();
 await click('[data-mode="review"]');await wait(visible('[data-start]'));
 assert.equal(await ev("document.querySelector('[data-start]').disabled"),false);
 await click('[data-start]');await rate(2);
 assert.equal(await ev("document.querySelector('#learning h2').textContent"),'確認を終えました');
 await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='次の練習を選ぶ').click()");
 const pre=JSON.stringify(await record('pre1'));
 await click('[data-grade="one"]');await counts(totals.one);
 assert.equal(await record('one'),null);
 await click('[data-start]');await rate(2);await returnPicker();
 assert.equal(Object.keys((await record('one')).ratings).length,1);assert.equal(JSON.stringify(await record('pre1')),pre);
 // 既存カードの保存を維持したまま、追加した難読語と書き取りを学習する。
 await click('[data-field="voc-read"]');await click('[data-start]');
 assert.ok(await ev("document.querySelector('.learn-review').textContent.includes('JMdict参照')"));
 await rate(2);await returnPicker();
 await click('[data-field="voc-write"]');await click('[data-start]');
 assert.ok(await ev("document.querySelector('.learn-review').textContent.includes('□')"));
 await click('[data-reveal]');assert.ok(await ev("document.querySelector('.learn-answer').textContent.includes('空欄は')"));
 await click('.learn-ratings button:nth-child(2)');await returnPicker();
 assert.equal(Object.keys((await record('one')).ratings).length,3);
 assert.equal(JSON.stringify(await record('pre1')),pre);
 const one=JSON.stringify(await record('one'));
 await click('[data-draft]');await click('[data-start]');await rate(1);await returnPicker();
 assert.equal(JSON.stringify(await record('one')),one);
 await click('[data-grade="pre1"]');await counts(totals.pre1);
 assert.equal(JSON.stringify(await record('pre1')),pre);
 assert.ok(await ev("Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).every(k=>k.startsWith('kanken_extended_'))"));
 await ev("localStorage.setItem('"+key('pre1')+"','invalid JSON')");
 await send('Page.reload');await wait("document.querySelector('.learn-metrics')&&document.querySelector('.error')?.textContent.includes('確認できません')");
 await click('[data-start]');await rate(1);await returnPicker();
 assert.equal(await ev("localStorage.getItem('"+key('pre1')+"')"),'invalid JSON');
 assert.deepEqual(errors,[]);
 console.log('EXTENDED BROWSER PASS: widths 320/390/768/1440, grade isolation, review priority, draft separation, corrupt-record preservation');
}finally{await b.close();}
