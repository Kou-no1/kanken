import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {drillId,orderedReview,reviewPlan,reviewKey,saveDrill,reviewWarning} from '../upper/drill-review.js';
import {wordDrills} from '../upper/word-drills.js';
import {textItems} from '../upper/text-drills.js';
import {homophoneItems} from '../upper/homophones.js';

const day=86400000;
function memory(){
 const map=new Map();
 return {getItem:key=>map.get(key)??null,setItem:(key,v)=>map.set(key,v)};
}
for(const grade of ['pre1','one'])test(grade+' 全216問の識別・復元・級の分離',()=>{
 const db=memory(),pool=JSON.parse(readFileSync(new URL('../upper/data/reference-'+grade+'.json',import.meta.url)));
 const groups=['homophones','relations','correction','proverbs','classics','variants'].map(topic=>[topic,
  topic==='homophones'?homophoneItems(pool,grade):['relations','correction'].includes(topic)?wordDrills(pool,grade,topic):textItems(grade,topic)]);
 for(const [topic,items] of groups)for(const item of items)saveDrill(grade,topic,item,false,db,100);
 const plan=reviewPlan(grade,db,101);
 assert.equal(plan.due.length,216);
 for(const [topic,items] of groups){
  assert.deepEqual(orderedReview(items.slice().reverse(),topic,plan.due),items);
 }
 assert.equal(reviewPlan(grade==='one'?'pre1':'one',db).all.length,0);
});
test('期限前の正解は繰り上げない。1日、3日、7日のあと完了',()=>{
 const db=memory(),q={word:'抱負'};
 const rate=(ok,time)=>saveDrill('one','relations',q,ok,db,time);
 const plan=time=>reviewPlan('one',db,time);
 rate(true,0);
 assert.equal(plan(0).all.length,0);
 rate(false,0);
 assert.deepEqual(plan(0).due,[drillId('relations',q)]);
 let now=0;
 for(const days of [1,3,7]){
  rate(true,now);
  rate(true,now+1);
  now+=days*day;
  assert.equal(plan(now-1).next,now);
  assert.equal(plan(now).due.length,1);
 }
 rate(true,now);
 assert.equal(plan(now).all.length,0);
});
test('再度の誤答は最初に戻る。ほかの記録を保持',()=>{
 const db=memory(),q={word:'竣工'},rate=(ok,t)=>saveDrill('pre1','correction',q,ok,db,t);
 db.setItem('kanken_extended_pre1_selfcheck_v1','saved');
 rate(false,0);rate(true,0);rate(true,day);rate(false,2*day);
 assert.equal(reviewPlan('pre1',db,2*day).due.length,1);
 rate(true,2*day);
 assert.equal(reviewPlan('pre1',db,2*day).next,3*day);
 assert.equal(db.getItem('kanken_extended_pre1_selfcheck_v1'),'saved');
});
test('破損・別級・書き込み禁止の場合は記録を上書きしない',()=>{
 const db=memory(),key=reviewKey('one');
 for(const bad of ['{','null','{"version":1,"grade":"pre1","items":{}}','{"version":1,"grade":"one","items":{"relations:x":{"stage":5,"due":0}}}']){
  db.setItem(key,bad);
  assert.ok(reviewPlan('one',db).error);
  assert.equal(saveDrill('one','relations',{word:'語'},false,db),reviewWarning);
  assert.equal(db.getItem(key),bad);
 }
 assert.equal(saveDrill('one','relations',{word:'語'},false,{getItem:()=>null,setItem(){throw Error();}}),reviewWarning);
});
