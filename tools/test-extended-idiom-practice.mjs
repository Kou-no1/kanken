// 既存の出典付きカードと比較資料の一致、解答例の非漏出、採点なしを検査する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {IDIOM_CONTEXT,idiomContextCards,idiomContextEvidence} from './extended-preview/upper-idiom-context.js';
import {IDIOM_STORIES,IDIOM_STRUCTURES} from './extended-preview/upper-idiom-origins.js';
import {IDIOM_PAIRS,buildIdiomPractice} from './extended-preview/upper-idiom-practice.js';
const dir=new URL('./extended-preview/data/',import.meta.url),data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))]))),{pools}=assembleReview(data);
assert.equal(IDIOM_CONTEXT.length,38);assert.equal(IDIOM_PAIRS.length,16);assert.equal(IDIOM_STORIES.length,7);assert.equal(IDIOM_STRUCTURES.length,6);
for(const grade of ['pre1','one']){
 const pool=pools[grade],rows=idiomContextCards(pool,grade).map(q=>idiomContextEvidence(q,grade)),n=19;
 const known=data['yoji-context-drafts'].grades[grade].filter(r=>r.dictionaryReview);assert.equal(known.length,n);
 for(const r of rows){const original=known.find(q=>q.word===r.word);assert.ok(original);assert.equal(r.url,original.dictionaryReview.url);assert.equal(r.checked,original.dictionaryReview.checkedAt);}
 const pairs=IDIOM_PAIRS.filter(r=>r.grade===grade);assert.deepEqual(pairs,data['yoji-deep-drafts'].grades[grade].pairs.map(r=>({grade,...r})));
 const material=buildIdiomPractice(rows,grade);assert.equal(material.recall.length,n);assert.equal(material.context.length,n);assert.equal(material.compare.length,16);assert.equal(material.story.length,grade==='pre1'?5:2);assert.equal(material.structure.length,3);
 for(const q of [...material.recall,...material.context,...material.compare,...material.story,...material.structure]){assert.ok(q.examples.some(r=>r.word===q.intended));if(q.mode!=='structure')assert.ok(!q.prompt.includes(q.intended));assert.equal(q.examples.length,q.mode==='compare'?2:1);assert.ok(q.examples.every(r=>r.grade===grade&&r.officialScope==='unverified'));}
 assert.ok(material.story.every(r=>r.origin.primaryTextVerified===false&&r.origin.url===r.examples[0].url));
 assert.ok(material.structure.every(r=>r.structure.officialStructureVerified===false&&r.structure.left+r.structure.right===r.intended));
 assert.ok(material.context.every(r=>r.prompt.split('□').length===2));assert.throws(()=>buildIdiomPractice(rows,grade==='one'?'pre1':'one'));assert.throws(()=>buildIdiomPractice(rows.slice(1),grade));
 const wrong=[{...rows[0],example:rows[0].word+'と'+rows[0].word},...rows.slice(1)];assert.throws(()=>buildIdiomPractice(wrong,grade));
}
console.log('IDIOM PRACTICE PASS: 38 words, 76 recall/context examples, 16 pairs / 32 comparison examples, 7 stories, 6 structures; no graded IDs');
