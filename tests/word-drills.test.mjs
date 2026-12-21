import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hydrateReferencePool} from '../upper/upper-candidate-pool.js';
import {wordDrills} from '../upper/word-drills.js';
import {upperScopeReport} from '../upper/upper-scope-model.js';
import {readUpperRoute,upperRouteHref} from '../upper/upper-home-model.js';

for(const grade of ['pre1','one']){
 const pool=hydrateReferencePool(JSON.parse(readFileSync(new URL('../upper/data/reference-'+grade+'.json',import.meta.url))),grade);
 const report=upperScopeReport(pool,grade);
 const words=new Set(pool.reference.map(q=>q.word));
 for(const topic of ['relations','correction'])test(grade+' '+topic,()=>{
  const items=wordDrills(pool,grade,topic);
  assert.equal(items.length,24);
  assert.equal(new Set(items.map(q=>q.word)).size,24);
  assert.equal(report.rows.find(r=>r.id===topic).questions,24);
  assert.equal(wordDrills(pool,grade==='one'?'pre1':'one',topic).length,0);
  assert.deepEqual(readUpperRoute(upperRouteHref('https://example.org/learn.html',grade,topic)),{grade,view:topic});
  if(topic==='relations'){
   for(const kind of ['対義語','類義語'])assert.equal(items.filter(q=>q.kind===kind).length,12);
   assert.equal(new Set(items.map(q=>q.prompt)).size,24);
  }
  for(const q of items){
   assert.equal(q.card.word,q.word);
   assert.ok(q.note && q.card.answer && q.card.sourceIds.length);
   assert.equal(q.card.sourceEvidence,'jmdict');
   assert.equal(new Set(q.choices).size,q.choices.length);
   if(topic==='relations'){
    assert.equal(q.choices.length,4);
    assert.ok(q.choices.includes(q.word) && !q.choices.includes(q.prompt));
    assert.ok(q.choices.every(w=>words.has(w)));
   }else{
    assert.equal(q.line.split('＿').length,2);
    assert.equal(q.word.length,2);
    assert.equal(q.wrong.length,2);
    assert.equal(new Set(q.wrong).size,2);
    assert.equal([...q.word].filter((c,i)=>c!==q.wrong[i]).length,1);
    assert.ok(!words.has(q.wrong));
    assert.equal(q.choices.length,3);
    assert.ok(!q.choices.includes(q.wrong[q.position]));
    assert.ok(q.choices.includes(q.word[q.position]));
    for(const c of q.choices){
     const candidate=q.wrong.replace(q.wrong[q.position],c);
     assert.ok(candidate===q.word||!words.has(candidate),candidate);
    }
   }
  }
 });
}
