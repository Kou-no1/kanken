import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hydrateReferencePool} from '../upper/upper-candidate-pool.js';
import {upperScopeReport} from '../upper/upper-scope-model.js';
import {readUpperRoute,upperRouteHref} from '../upper/upper-home-model.js';
import {topics,textItems} from '../upper/text-drills.js';

for(const grade of ['pre1','one']){
 const pool=hydrateReferencePool(JSON.parse(readFileSync(new URL('../upper/data/reference-'+grade+'.json',import.meta.url))),grade);
 const report=upperScopeReport(pool,grade);
 for(const topic of Object.keys(topics))test(grade+' '+topic,()=>{
  const items=textItems(grade,topic);
  assert.equal(items.length,12);
  assert.equal(report.rows.find(r=>r.id===topic).questions,12);
  assert.deepEqual(readUpperRoute(upperRouteHref('https://example.org/learn.html',grade,topic)),{grade,view:topic});
  assert.equal(new Set(items.map(q=>q.kind+q.prompt)).size,12);
  for(const q of items){
   assert.ok(q.note && q.source && q.kind && q.answer && q.prompt);
   assert.doesNotMatch(q.note+q.url,/undefined|null/);
   assert.match(q.url,/^https:\/\/(www\.kanjipedia\.jp|www\.bunka\.go\.jp|ja\.wikisource\.org)\//);
   assert.equal(q.choices.length,3);
   assert.equal(new Set(q.choices).size,3);
   assert.ok(q.choices.includes(q.answer));
   const other=items.find(x=>x.pair===q.pair&&x.side!==q.side);
   assert.equal(other.url,q.url);
   if(topic==='variants')assert.ok(other.prompt.includes(q.answer));
   if(topic==='classics')assert.match(q.prompt,/【.+】/);
   if(topic==='proverbs'&&!q.side)assert.equal(other.prompt,q.answer);
  }
 });
}
