// 読み分け補足の固定ID・読み・出典・級別の回帰検証。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {READING_CONTEXT,readingContextEvidence,readingContextCards} from './extended-preview/upper-reading-context.js';
const dir=new URL('./extended-preview/data/',import.meta.url),data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))]))),{pools}=assembleReview(data);
assert.equal(READING_CONTEXT.length,19);assert.equal(new Set(READING_CONTEXT.map(r=>r.id)).size,19);
for(const [grade,count] of [['pre1',11],['one',8]]){const cards=readingContextCards(pools[grade],grade);assert.equal(cards.length,count);assert.ok(cards.every(q=>pools[grade].byId.get(q.id)===q));}
assert.throws(()=>readingContextCards({byId:new Map()},'pre1'));
for(const r of READING_CONTEXT){const q=pools[r.grade].byId.get(r.id);assert.ok(q,r.id);assert.equal(readingContextEvidence(q,r.grade),r);assert.equal(readingContextEvidence(q,r.grade==='one'?'pre1':'one'),null);assert.ok(r.readings.every(x=>x.meaning&&x.example&&x.url.startsWith('https://')&&x.source));assert.equal(r.officialScope,'unverified');assert.equal(r.acceptedForms,'unverified');assert.throws(()=>readingContextEvidence({...q,answer:'不一致'},r.grade));assert.throws(()=>readingContextEvidence({...q,sourceIds:[]},r.grade));}
assert.equal(readingContextEvidence({id:'unknown'},'one'),null);
console.log('READING CONTEXT PASS: 19 cards, fixed dictionary readings and IDs, representative contexts and cited sources, no scoring change');
