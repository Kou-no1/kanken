// 復習プリントと出題選択の検査。
import assert from 'node:assert/strict';
import {eligibleQuestion,prepareWorksheet,splitWorksheet,dailyPracticeOrder,worksheetAnswerStyle,schoolWorksheetEvidence} from '../js/worksheet.js';
const q=(id,field='yomi',extra={})=>({id,field,prompt:'問題 '+id,answer:'こたえ',sourceConfidence:'high',...extra});
const input=Object.freeze([q('a'),q('b','kakitori'),q('c','yomi',{sourceEvidence:'original-reading-draft'}),q('d','yomi',{needsReview:true}),q('e','yomi',{sourceConfidence:'check'}),q('f','yomi',{answer:['あ','い']}),q('a'),q('g','yomi',{prompt:'問題 a'}),q('h','bushu'),q('i','yomi',{answer:[]})]);
const before=JSON.stringify(input);
assert.deepEqual(prepareWorksheet(input).map(x=>x.id),['a','b','f']);
assert.equal(prepareWorksheet(input,{field:'kakitori'}).length,1);
assert.equal(prepareWorksheet(input,{field:'yomi'}).length,2);
assert.deepEqual(prepareWorksheet(input)[2].answers,['あ','い']);
assert.equal(prepareWorksheet(input,{limit:20}).length,3);
assert.equal(prepareWorksheet([]).length,0);
for(const limit of [5,10,20])assert.equal(prepareWorksheet(Array.from({length:24},(_,i)=>q('n'+i)),{limit}).length,limit);
assert.deepEqual(splitWorksheet(Array.from({length:12},(_,i)=>i)).map(x=>x.length),[5,5,2]);
assert.throws(()=>splitWorksheet([1],0),RangeError);
assert.equal(eligibleQuestion(q('x','yomi',{choices:['a','b']})),false);
assert.equal(eligibleQuestion(q('x','yomi',{answer:null})),false);
assert.equal(eligibleQuestion(q('x','yomi',{prompt:'x'.repeat(161)})),false);
assert.equal(eligibleQuestion(q('x','yomi',{sourceConfidence:undefined})),false);
assert.equal(dailyPracticeOrder(input,'2026-12-08')[1].field,'kakitori');
assert.deepEqual(dailyPracticeOrder(input,'2026-12-08'),dailyPracticeOrder(input,'2026-12-08'));
assert.equal(JSON.stringify(input),before);
process.stdout.write('worksheet tests passed\n');

assert.equal(worksheetAnswerStyle({field:'yomi',prompt:'【海】の読み',answers:['うみ']}),'reading');
assert.equal(worksheetAnswerStyle({field:'kakitori',prompt:'「□つ」の□に入る漢字を書きなさい。',answers:['一']}),'single');
assert.equal(worksheetAnswerStyle({field:'kakitori',prompt:'漢字と送りがなで書きなさい。',answers:['漢']}),'writing');
assert.equal(worksheetAnswerStyle({field:'kakitori',prompt:'漢字と送りがなで書きなさい。',answers:['漢字','かんじ']}),'writing');

const legacy={"id":"g10-kakitori-0002","field":"kakitori","mode":"handwrite","answerType":"targetChar","answer":"下","targetChar":"下","word":"下車","reading":"げしゃ","prompt":"「□車」（げしゃ）の□に入る漢字を書きなさい。部首：一、画数：3画"};
const master={"char":"下","bushu":"一","bushuConfidence":"high","strokes":3,"words":[{"w":"下車","reading":"げしゃ","confidence":"high","usableForQuestions":true}]};
const original=JSON.stringify(legacy);
assert.equal(eligibleQuestion(schoolWorksheetEvidence([legacy],10,[master])[0]),true);
assert.equal(JSON.stringify(legacy),original);
for(const candidate of [{...legacy,id:'g9-kakitori-0002'},{...legacy,prompt:'改変'},{...legacy,answer:'上'},{...legacy,needsReview:true},{...legacy,sourceEvidence:'unverified'}]){
 assert.equal(eligibleQuestion(schoolWorksheetEvidence([candidate],10,[master])[0]),false);
}
assert.equal(eligibleQuestion(schoolWorksheetEvidence([legacy],10,[{...master,bushuConfidence:'check'}])[0]),false);
assert.equal(eligibleQuestion(schoolWorksheetEvidence([legacy],10,[{...master,words:[{...master.words[0],usableForQuestions:false}]}])[0]),false);
assert.equal(eligibleQuestion(schoolWorksheetEvidence([legacy],10,[{...master,bushu:'下'}])[0]),false);
