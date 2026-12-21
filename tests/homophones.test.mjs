import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hydrateReferencePool} from '../upper/upper-candidate-pool.js';
import {homophoneItems} from '../upper/homophones.js';
import {upperScopeReport} from '../upper/upper-scope-model.js';
import {readUpperRoute} from '../upper/upper-home-model.js';

for(const grade of ['pre1','one'])test(grade+' 同音・同訓異字の出典と出題範囲',()=>{
 const pool=hydrateReferencePool(JSON.parse(readFileSync(new URL('../upper/data/reference-'+grade+'.json',import.meta.url))),grade);
 const items=homophoneItems(pool,grade);
 assert.equal(items.length,48);
 assert.equal(new Set(items.map(q=>q.word)).size,48);
 assert.equal(new Set(items.map(q=>q.reading)).size,24);
 for(const q of items){
  assert.equal(q.line.split('＿').length,2);
  assert.ok(q.note && !q.line.includes(q.word) && !q.line.includes(q.other.word));
  assert.equal(q.card.answer,q.reading);
  assert.equal(q.card.sourceEvidence,'jmdict');
  assert.equal(q.other.card.answer,q.reading);
  assert.notEqual(q.word,q.other.word);
  assert.equal(items.find(x=>x.word===q.other.word).other.word,q.word);
 }
 const report=upperScopeReport(pool,grade);
 assert.equal(report.rows.find(x=>x.id==='homophones').questions,48);
 assert.equal(report.totalCards,pool.reference.length);
 assert.deepEqual(readUpperRoute('https://example.org/learn.html?grade='+grade+'#homophones'),{grade,view:'homophones'});
});
