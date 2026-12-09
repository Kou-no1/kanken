// 目的別学習カードの回帰検査。
import assert from 'node:assert/strict';
import {getHomeActions,renderHomeActions,fieldAvailability,fieldPreview} from '../js/action-cards.js';
const p={grade:3,newKanjiCount:284,baseKanjiCount:1339,diagnostic:{enabled:true,durationMinutes:15}};
const base={nextStepCount:8,stepNumber:1,dueCount:0,urgentCount:0,durationMinutes:60,totalPoints:200};
const cases=[
 [base,'step'],[{...base,urgentCount:2,dueCount:3},'review'],[{...base,stepDone:true,dueCount:2},'review'],
 [{...base,nextStepCount:0,diagnosticDone:true},'drill'],[{...base,nextStepCount:0,mockInProgress:true},'mock'],
 [{...base,nextStepCount:0},'diagnostic']
];
for(const [opts,id] of cases){const a=getHomeActions(p,opts);assert.equal(a[0].id,id);assert.equal(a.filter(x=>x.primary).length,1);assert.equal(new Set(a.map(x=>x.id)).size,a.length);assert.ok(a.length<=6);}
const low=getHomeActions({...p,grade:10,baseKanjiCount:0,diagnostic:{enabled:false}},base);assert.equal(low.length,5);assert.ok(!low.some(x=>x.id==='diagnostic'));assert.ok(low[0].title.includes('かんじ'));
assert.ok(getHomeActions(p,{...base,nextStepCount:0}).find(a=>a.id==='step').title.includes('学習状況'));
assert.match(renderHomeActions(p,base),/href="#\/mock"/);
assert.equal(fieldAvailability(0).disabled,true);assert.equal(fieldAvailability(4).label,'4問ずつ・全4問');assert.equal(fieldAvailability(undefined).disabled,false);assert.equal(fieldPreview({id:'yojiMeaning'}).example,'一石二鳥 → 意味');
process.stdout.write('CTA logic checks passed\n');
