// 復習支援モデルの単体検証。
import assert from 'node:assert/strict';
import {explicitStudyKeys,focusFieldCounts,selectRelatedQuestions,localDateKey,studyWeek,summarizeFamilyReport,worksheetTargets} from '../js/recovery-lab.js';
function tests(assert){
 const q=(id,word,field="yomi")=>({id,targetChar:"下",word,field,prompt:id,answer:"した",sourceConfidence:"high"});
 const a=q("a","下車"),b=q("b","下見"),c=q("c","下車","kakitori"),d={...q("d","下落"),sourceEvidence:"original-draft"},e={...q("e","上下"),targetChar:"上"};
 const pool=[a,b,c,d,e],before=JSON.stringify(pool);
 assert(JSON.stringify(selectRelatedQuestions(a,pool).map(x=>x.id))==='["b","c"]',"related");
 assert(selectRelatedQuestions({id:"x",prompt:"下"},[b]).length===0,"no inference");
 assert(focusFieldCounts([a,b,c]).get("yomi")===2,"field counts");
 assert(worksheetTargets([a,b,c,e],x=>x.field==="yomi")[0].count===2,"target counts");
 const now=new Date(2026,11,12,12),plan={status:"ready",pattern:"weekdays",examDate:"2026-12-20",firstPhaseEnd:"2026-12-17",paceSteps:1,remaining:[{id:1},{id:2}]};
 const week=studyWeek(plan,{},now);
 assert(week.length===7&&week[0].action==="rest"&&week[2].steps[0].id===1&&week[4].action==="review","week");
 assert(studyWeek({...plan,examDate:"2026-12-12"},{},now).length===0,"exam today");
 assert(studyWeek({...plan,pattern:"daily"},{learning:{today:{date:"2026-12-12",newStepDone:true}}},now)[0].action==="review","done today");
 const sessions=[{at:new Date(2026,11,12,10).toISOString(),type:"drill",field:"yomi",count:5,correct:3,seconds:60},{at:new Date(2026,11,11,10).toISOString(),type:"focus",count:3,correct:3,seconds:120},{at:new Date(2026,11,4,10).toISOString(),type:"drill",count:100,correct:100,seconds:60}];
 const report=summarizeFamilyReport(sessions,7,now);
 assert(report.activeDays===2&&report.drillCount===5&&report.drillCorrect===3&&report.minutes===3,"report");
 assert(summarizeFamilyReport([],7,now).drillCount===0,"empty report");
 assert(JSON.stringify(pool)===before&&plan.remaining.length===2,"read-only");
}
tests(assert.ok);console.log('recovery lab model checks passed');
