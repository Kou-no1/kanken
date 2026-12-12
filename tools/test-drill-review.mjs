// 誤答の振り返りは初回採点・自己評価・即時リトライを混同しない。
import assert from 'node:assert/strict';
import {buildDrillReview,summarizeDrillReview,filterDrillReview} from '../js/drill-review.js';
const questions=[
  {id:'a',prompt:'青空',answer:['あおぞら','あおそら'],explanation:'読みの例',sourceEvidence:'original-reading-draft'},
  {id:'b',prompt:'学校',answer:'がっこう'},
  {id:'c',prompt:'雨',answer:'あめ',context:'雨が降る',needsReview:true},
  {id:'d',prompt:'山',answer:'やま'},
  {id:'a',prompt:'青空',answer:'あおぞら',immediateAttempt:1}
];
const results=[
  {itemId:'a',given:'あお',correct:false,rating:'wrong'},
  {itemId:'b',given:'がっこう',correct:true,rating:'good'},
  {itemId:'c',given:'あま',correct:false,rating:'again'},
  {itemId:'a',given:'あおぞら',correct:true,rating:'good',isImmediateRetry:true},
  {itemId:'b',given:'がこ',correct:false,rating:'wrong',isImmediateRetry:true}
];
const session={fieldId:'yomi',questions,baseCount:4,results,readingScopeUnverified:true};
const before=JSON.stringify(session),rows=buildDrillReview(session);
assert.deepEqual(rows.map(r=>r.id),['a','c']);
assert.deepEqual(rows.map(r=>r.number),[1,3]);
assert.deepEqual(rows[0].answers,['あおぞら','あおそら']);
assert.equal(rows[0].given,'あお');
assert.equal(rows[0].retryLabel,'解き直し：正解');
assert.equal(rows[0].draft,true);
assert.equal(rows[0].readingScopeUnverified,true);
assert.equal(rows[1].retryLabel,'解き直し：未実施');
assert.equal(rows[1].firstLabel,'惜しい');
assert.equal(rows[1].context,'雨が降る');
assert.equal(rows[1].explanation,'');
assert.equal(rows[1].needsReview,true);
assert.equal(JSON.stringify(session),before);
assert.deepEqual(buildDrillReview({...session,results:[]}),[]);
assert.deepEqual(buildDrillReview({...session,results:[results[1]]}),[]);
const writing={fieldId:'kakitori',baseCount:1,questions:[{id:'w',prompt:'書こう',answer:'漢字'}],results:[{itemId:'w',given:'wrong',correct:false,rating:'wrong'},{itemId:'w',given:'good',correct:true,rating:'good',isImmediateRetry:true}]};
const w=buildDrillReview(writing)[0];
assert.equal(w.writing,true);
assert.equal(w.given,'× まだ');
assert.equal(w.retryLabel,'解き直し：自己評価○');
const choice={...writing,fieldId:'bushu',questions:[{id:'w',prompt:'部首は？',answer:'木',choices:['木','水']}],results:[{itemId:'w',given:'水',correct:false,rating:'wrong'},{itemId:'w',given:'水',correct:false,rating:'wrong',isImmediateRetry:true}]};
const ch=buildDrillReview(choice)[0];
assert.equal(ch.writing,false);
assert.equal(ch.given,'水');
assert.equal(ch.retryLabel,'解き直し：もう一度');
assert.deepEqual(buildDrillReview({...session,baseCount:0}),[]);
assert.deepEqual(buildDrillReview({...session,questions:[questions[0],questions[0]],baseCount:2}).map(r=>r.id),['a']);
assert.equal(rows[0].retryState,'resolved');
assert.equal(rows[1].retryState,'not-attempted');
assert.equal(ch.retryState,'incorrect');
assert.equal(w.retryState,'resolved');
const mixed=[rows[0],rows[1],ch,w];
const mixedBefore=JSON.stringify(mixed);
assert.deepEqual(summarizeDrillReview(mixed),{all:4,pending:2,resolved:2});
assert.deepEqual(filterDrillReview(mixed,'pending'),[rows[1],ch]);
assert.deepEqual(filterDrillReview(mixed,'resolved'),[rows[0],w]);
assert.deepEqual(filterDrillReview(mixed,'all'),mixed);
assert.notEqual(filterDrillReview(mixed,'all'),mixed);
assert.deepEqual(filterDrillReview(mixed,'unknown'),mixed);
assert.deepEqual(summarizeDrillReview([]),{all:0,pending:0,resolved:0});
assert.deepEqual(filterDrillReview([],'pending'),[]);
assert.equal(JSON.stringify(mixed),mixedBefore);
assert.equal(JSON.stringify(session),before);
process.stdout.write('drill review and filter checks passed\n');
