// 既存の固定異表記・常用漢字表・故事典拠を実データで再照合する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {OUTSIDE_ROWS,literacyCards} from './extended-preview/format-literacy-model.js';
import {formatInventory,buildFormatPlan} from './extended-preview/format-model.js';
import {auditUpperGrade} from './extended-preview/upper-audit-model.js';
import {selectMock} from './extended-preview/mock-model.js';
import {SOURCE,GLYPH_REVISION} from './extended-preview/vocab-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8'));
const data=Object.fromEntries(await Promise.all(names.map(async n=>[n,await json(n+'.json')])));
const sp=await json('spellings-pre1.json'),joyo=JSON.parse(await readFile(new URL('../data/source/常用漢字表本表.json',import.meta.url),'utf8')),official=new Map(joyo.map(r=>[r.漢字.通用字体,r.音訓.map(x=>x.読み)]));
assert.equal(sp.metadata.source.sha256,SOURCE.sha256);assert.equal(sp.metadata.glyphRevision,GLYPH_REVISION);assert.equal(official.size,2136);
for(const r of OUTSIDE_ROWS){
 const g=sp.groups.find(g=>g.id===r.groupId);
 assert.ok(g&&g.reading===r.reading&&g.forms.some(f=>f.word===r.word));assert.deepEqual(r.sourceIds,[g.entryId]);assert.deepEqual(r.officialReadings,official.get(Array.from(r.word)[0]));assert.ok(!r.officialReadings.includes(r.reading));
 assert.ok(!data['format-extra-pre1'].items.outside.some(q=>q.word===r.word));
}
const {pools,model}=assembleReview(data),p=pools.pre1,out=literacyCards('pre1',data['yoji-pre1'],data['yoji-deep-drafts'],data['dictionary-pre1']);
assert.deepEqual(out.metrics,{outside:9,stories:3,cards:12});assert.deepEqual(p.formatLiteracy,out.metrics);assert.equal(pools.one.formatLiteracy.cards,0);
const ids=new Set(out.cards.map(q=>q.id));assert.equal(ids.size,12);
const old={...p,drafts:p.drafts.filter(q=>!ids.has(q.id))};
const before=formatInventory(old,'pre1'),after=formatInventory(p,'pre1'),find=(a,id)=>a.find(u=>u.id===id);
assert.equal(find(before,'outside').uniqueWords,13);assert.equal(find(after,'outside').uniqueWords,22);
assert.equal(find(before,'story').uniqueWords,17);assert.equal(find(after,'story').uniqueWords,20);
for(const q of out.cards){
 assert.ok(!p.byId.has(q.id)&&q.reviewStatus==='unreviewed'&&q.gradeScopeVerified===false);
 assert.deepEqual(p.drafts.find(x=>x.id===q.id),q);assert.ok(model.rows.some(r=>r.id===q.id&&r.category==='extended-content'));
 if(q.field==='story-write'){assert.ok(![q.passage.before,q.passage.focus,q.passage.after,q.prompt].join('').includes(q.answer));assert.ok(q.completedPassage.includes(q.answer));assert.ok(data['yoji-deep-drafts'].grades.pre1.stories.some(r=>r.word===q.word&&r.url===q.referenceUrl));}
}
assert.deepEqual(selectMock(p,'fixed'),selectMock(old,'fixed'));
for(const seed of ['fixed','initial',...Array.from({length:16},(_,i)=>'literacy-'+i)]){
 const plan=buildFormatPlan(p,'pre1',seed);assert.equal(plan.questions.length,130);assert.equal(plan.missing,0);assert.equal(new Set(plan.questions.map(q=>q.card.word)).size,130);
}
const a=auditUpperGrade(p,'pre1');assert.equal(a.gaps.lowReserveUnits,0);assert.equal(a.gaps.missingUnits,0);assert.equal(a.releaseAllowed,false);
console.log('FORMAT LITERACY PASS '+JSON.stringify({metrics:out.metrics,oldOutside:find(before,'outside').uniqueWords,outside:find(after,'outside').uniqueWords,oldStory:find(before,'story').uniqueWords,story:find(after,'story').uniqueWords,gaps:a.gaps}));
