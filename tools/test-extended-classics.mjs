// 古典抜粋・故事成語の辞書照合、根拠、旧カードと校閲引き継ぎの互換性。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {classicsCards,safeClassicSource} from './extended-preview/classics-model.js';
import {rowSnapshot,makeHandoff,mergeHandoff} from './extended-preview/review-handoff.js';
import {newState,rateStudyCard,parseState} from './extended-preview/learn-model.js';
import {selectMock} from './extended-preview/mock-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))])));
const before=assembleReview({...data,'classics-drafts':null}),after=assembleReview(data),original=data['classics-drafts'];
const byKey=new Map(after.model.rows.map(r=>[r.key,r]));
assert.ok(before.model.rows.every(r=>rowSnapshot(byKey.get(r.key))===rowSnapshot(r)));
assert.equal(after.model.rows.length,before.model.rows.length+120);
for(const grade of ['pre1','one']){
 const old=before.pools[grade],next=after.pools[grade],out=classicsCards(original,data[grade],data['dictionary-'+grade],data['vocab-'+grade],grade);
 assert.deepEqual(out.metrics,{classical:8,proverbs:12,cards:60});
 assert.deepEqual(next.reference,old.reference);assert.deepEqual(next.byId,old.byId);
 assert.deepEqual(next.drafts.filter(q=>!q.id.includes('-classics-')),old.drafts);assert.equal(next.drafts.length,old.drafts.length+60);
 assert.deepEqual(selectMock(old,'fixed'),selectMock(next,'fixed'));
 const state=rateStudyCard(newState(grade),old.byId,old.reference[0].id,'good',1700000000000);
 assert.deepEqual(parseState(JSON.stringify(state),grade,next.byId),state);
 for(const q of out.cards){
  assert.ok(q.reviewStatus==='unreviewed'&&!next.byId.has(q.id));
  if(q.field==='classic-write'){assert.ok(!(q.passage.before+q.passage.focus+q.passage.after).includes(q.answer));assert.ok(q.completedPassage.includes(q.answer));}
  if(q.classicSource){assert.ok(safeClassicSource(q.sourceUrl));assert.ok(q.explanation.includes('底本'));}
 }
 const first=original.classical[grade][0],bad={...original,classical:{...original.classical,[grade]:[{...first,reading:'ちがう'}]}};
 assert.throws(()=>classicsCards(bad,data[grade],data['dictionary-'+grade],data['vocab-'+grade],grade));
 assert.equal(after.coverage.grades[grade].fields.find(r=>r.id==='classical').drafts,before.coverage.grades[grade].fields.find(r=>r.id==='classical').drafts+24);
 assert.equal(after.coverage.grades[grade].fields.find(r=>r.id==='proverb').drafts,before.coverage.grades[grade].fields.find(r=>r.id==='proverb').drafts+36);
}
assert.equal(safeClassicSource('https://ja.wikisource.org.evil.example/wiki/おくのほそ道'),'');
console.log('CLASSICS PASS: 16 classical excerpts, 24 proverbs, 120 isolated draft cards; existing records and mock selection unchanged');
