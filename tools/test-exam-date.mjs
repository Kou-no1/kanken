// 受検日の未設定・期限切れ・本人設定の維持、固定辞書の型検査。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {dateOrdinal,examDateStatus,chooseExamDate,buildExamPlan} from '../js/exam-plan.js';
import {validateRawSourceShape} from './lib/raw-source-shapes.mjs';
const now=new Date(2026,11,9,12);
assert.equal(dateOrdinal('2026-02-29'),null);
assert.notEqual(dateOrdinal('2028-02-29'),null);
assert.deepEqual(examDateStatus('',now),{status:'unset',days:null,date:''});
assert.equal(examDateStatus('2026-10-24',now).status,'past');
assert.equal(examDateStatus('2026-12-09',now).status,'today');
assert.equal(examDateStatus('2026-12-10',now).days,1);
assert.equal(chooseExamDate({},'2026-10-24',now),'');
assert.equal(chooseExamDate({},'2027-02-14',now),'2027-02-14');
assert.equal(chooseExamDate({settings:{examDateCustomized:true},examDate:'2026-10-24'},'2027-02-14',now),'2026-10-24');
assert.equal(chooseExamDate({settings:{examDateCustomized:true},examDate:''},'2027-02-14',now),'');
assert.equal(buildExamPlan([],{examDate:''},{now}).status,'unset');
assert.equal(buildExamPlan([],{examDate:'2026-10-24'},{now}).status,'past');
const root=new URL('../',import.meta.url);
for(const path of ['data/source/upper-reading-drafts.json','tools/extended-preview/data/dictionary-pre1.json','tools/extended-preview/data/dictionary-one.json','tools/extended-preview/data/dictionary-variants.json','tools/extended-preview/data/variants.json']){
 const data=JSON.parse(await readFile(new URL(path,root),'utf8'));
 assert.equal(validateRawSourceShape(path,data),true,path);
 assert.equal(validateRawSourceShape(path,{}),false);
}
assert.equal(validateRawSourceShape('unlisted.json',{}),null);
assert.equal(validateRawSourceShape('data/source/upper-reading-drafts.json',{学校:42}),false);
assert.equal(validateRawSourceShape('tools/extended-preview/data/dictionary-one.json',{'字':{char:'文',on:[],kun:[],strokes:4,alternateStrokes:[],radical:null}}),false);
assert.equal(validateRawSourceShape('tools/extended-preview/data/variants.json',[{id:'x',parentId:'x',char:'字',answerEquivalence:'verified'}]),false);
process.stdout.write('exam date and raw source checks passed\n');
