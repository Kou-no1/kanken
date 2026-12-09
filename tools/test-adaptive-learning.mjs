// 学習記録を利用した出題選択の回帰検査。
import assert from 'node:assert/strict';
import {getFocusCandidates,chooseFocusSet,focusAnswerPolicy,markFocusPractice} from '../js/focus-training.js';
import {dateOrdinal,countStudyDays,buildExamPlan} from '../js/exam-plan.js';
const now=new Date(2026,11,8,12), state={srs:{
 'kanji:甲':{level:1,wrong:3,due:'2026-12-10',lastRating:'good'},
 'question:a':{level:0,wrong:1,due:'2026-12-08',lastRating:'wrong'},
 'question:b':{level:4,wrong:1,due:'2026-12-10',lastRating:'again',lastFocusDay:'2026-12-08'},
 'kanji:乙':{level:5,wrong:5},'question:retry':{level:0,wrong:9},'question:attention':{level:0,wrong:8},
 'kanji:丙':{level:0,wrong:0,lastRating:'again'}
 },retryQueue:[{itemId:'question:retry'}],requireRelearn:[{itemId:'question:attention'}]};
const candidates=getFocusCandidates(state,now);assert.deepEqual(candidates.map(x=>x.itemId),['question:a','kanji:丙','kanji:甲','question:b']);
assert.equal(focusAnswerPolicy(state,'question:retry','good',now),'blocked');
assert.equal(focusAnswerPolicy(state,'kanji:甲','good',now),'practice-only');
assert.equal(focusAnswerPolicy(state,'kanji:甲','wrong',now),'record');
assert.equal(focusAnswerPolicy(state,'question:a','good',now),'record');
const before=JSON.stringify(state.srs['kanji:甲']);markFocusPractice(state,'kanji:甲','good',now);
assert.equal(state.srs['kanji:甲'].due,JSON.parse(before).due);assert.equal(state.srs['kanji:甲'].level,1);
assert.equal(state.srs['kanji:甲'].focusSeen,1);assert.equal(chooseFocusSet([...candidates,...candidates],5).length,4);
assert.equal(dateOrdinal('2027-02-29'),null);assert.notEqual(dateOrdinal('2028-02-29'),null);
assert.equal(countStudyDays(dateOrdinal('2026-12-07'),dateOrdinal('2026-12-14'),'weekdays'),5);
assert.equal(countStudyDays(dateOrdinal('2026-12-07'),dateOrdinal('2026-12-14'),'six'),6);
const items=[{step:1},{step:1},{step:2},{step:2},{step:2},{step:3}];
const settings={examDate:'2026-12-18',learning:{completedSteps:1,today:{}}};
const plan=buildExamPlan(items,settings,{now,reserve:7,pattern:'daily'});
assert.equal(plan.daysUntil,10);assert.equal(plan.remainingSteps,2);assert.equal(plan.remainingChars,4);assert.equal(plan.newStudyDays,3);assert.equal(plan.paceSteps,1);
assert.equal(buildExamPlan(items,{...settings,learning:{completedSteps:1,today:{date:'2026-12-08',newStepDone:true}}},{now,reserve:7}).newStudyDays,2);
assert.equal(buildExamPlan(items,settings,{now,reserve:14}).status,'no-study-days');
assert.equal(buildExamPlan(items,{...settings,examDate:'2026-12-07'},{now}).status,'past');
assert.equal(buildExamPlan(items,{...settings,examDate:'2026-12-08'},{now}).status,'today');
assert.equal(buildExamPlan(items,{...settings,learning:{completedSteps:3}},{now}).status,'review-only');
assert.equal(buildExamPlan([...items,{char:'甲'}],settings,{now}).status,'unassigned');
process.stdout.write('adaptive learning tests passed\n');
