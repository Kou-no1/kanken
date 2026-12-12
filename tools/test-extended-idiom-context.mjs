// 四字熟語補足の実カード・辞書参照・級別分離を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {IDIOM_CONTEXT,idiomContextEvidence,idiomContextCards} from './extended-preview/upper-idiom-context.js';
const dir=new URL('./extended-preview/data/',import.meta.url),data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))]))),{pools}=assembleReview(data);
assert.equal(IDIOM_CONTEXT.length,35);assert.equal(new Set(IDIOM_CONTEXT.map(r=>r.id)).size,35);
for(const grade of ['pre1','one']){
 const p=pools[grade],cards=idiomContextCards(p,grade);assert.equal(cards.length,grade==='pre1'?17:18);
 for(const q of cards){const r=idiomContextEvidence(q,grade);assert.ok(r&&p.byId.get(q.id)===q&&q.reviewStatus==='source-matched');assert.match(r.url,/^https:\/\/www\.kanjipedia\.jp\/kotoba\/\d+$/);assert.ok(r.meaning&&r.example.includes(q.word)&&r.note);assert.equal(r.officialScope,'unverified');assert.equal(r.acceptedForms,'unverified');assert.equal(idiomContextEvidence(q,grade==='pre1'?'one':'pre1'),null);assert.throws(()=>idiomContextEvidence({...q,answer:'不一致'},grade));assert.throws(()=>idiomContextEvidence({...q,sourceIds:[]},grade));}
 assert.ok(p.drafts.every(q=>idiomContextEvidence(q,grade)===null));
}
assert.throws(()=>idiomContextCards({byId:new Map()},'pre1'));
console.log('IDIOM CONTEXT PASS: 35 existing reading cards, sources, grade separation, no draft or scoring changes');
