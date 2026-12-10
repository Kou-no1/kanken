// 新しい文章・故事教材、全枠の割当、過去の学習・模試・校閲記録の互換性を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {completionCards} from './extended-preview/format-completion-model.js';
import {buildFormatPlan} from './extended-preview/format-model.js';
import {rowSnapshot} from './extended-preview/review-handoff.js';
import {selectMock} from './extended-preview/mock-model.js';
import {newState,rateStudyCard,parseState} from './extended-preview/learn-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))])));
const before=assembleReview({...data,'format-completion-pre1':null,'format-completion-one':null}),after=assembleReview(data);
const current=new Map(after.model.rows.map(r=>[r.key,r]));assert.ok(before.model.rows.every(r=>rowSnapshot(current.get(r.key))===rowSnapshot(r)));
for(const g of ['pre1','one']){
 const old=before.pools[g],next=after.pools[g],pack=data['format-completion-'+g],out=completionCards(pack,data['vocab-'+g],g);
 assert.equal(out.metrics.passages,88);assert.equal(out.cards.filter(q=>q.field==='voc-meaning').length,88);assert.equal(out.cards.filter(q=>q.field==='voc-recall').length,88);assert.ok(out.metrics.stories>=4);
 assert.deepEqual(next.reference,old.reference);assert.deepEqual(next.byId,old.byId);
 assert.deepEqual(next.drafts.slice(0,old.drafts.length),old.drafts);
 assert.equal(next.drafts.length,old.drafts.length+out.cards.length);
 assert.deepEqual(selectMock(next,'fixed'),selectMock(old,'fixed'));
 const state=rateStudyCard(newState(g),old.byId,old.reference[0].id,'good',1700000000000);assert.deepEqual(parseState(JSON.stringify(state),g,next.byId),state);
 for(const q of out.cards){
  assert.ok(q.reviewStatus==='unreviewed'&&!next.byId.has(q.id));
  if(q.field==='voc-recall')assert.ok(!q.prompt.includes(q.word));
  if(q.mode==='writing'){assert.ok(!(q.passage.before+q.passage.focus+q.passage.after).includes(q.answer));assert.ok(q.completedPassage.includes(q.answer));}
 }
 const fixed=buildFormatPlan(next,g,'fixed'),initial=buildFormatPlan(next,g,'initial');
 const samples=['fixed','initial',...Array.from({length:24},(_,i)=>'completion-'+i)];
 let min=130;for(const seed of samples){
  const p=buildFormatPlan(next,g,seed);min=Math.min(min,p.questions.length);
  assert.equal(new Set(p.questions.map(q=>q.card.word)).size,p.questions.length);
  const passages=p.questions.filter(q=>q.unit==='pass-read'||q.unit==='pass-write');
  assert.equal(new Set(passages.map(q=>q.card.passageTitle)).size,passages.length);
  assert.equal(p.officialEquivalent,false);
 }
 assert.equal(fixed.questions.length,130);assert.equal(initial.questions.length,130);assert.equal(min,130);
 console.log('FORMAT COMPLETION PASS '+g+' '+JSON.stringify({...out.metrics,fixed:fixed.questions.length,min,seeds:samples.length}));
}
