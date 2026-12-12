// 分野横断・個別最適の参考ドリルを検証。
import assert from 'node:assert/strict';
import {adaptiveQuestionKind,confirmSchoolReadingChoice,adaptiveHistory,buildAdaptivePlan,summarizeAdaptiveResults} from '../js/adaptive-practice.js';
function tests(ok){
 const defs=[{id:'yomi',label:'読み'},{id:'kakitori',label:'書き取り'},{id:'doon',label:'同音'}],make=(id,field,extra={})=>({id,field,mode:field==='yomi'?'kana':field==='kakitori'?'handwrite':'choice',prompt:id,answer:field==='yomi'?'かん':field==='kakitori'?'漢':'漢',...(field==='doon'?{choices:['漢','感']}:{}),sourceConfidence:'high',...extra});
 const pool={yomi:[make('a','yomi'),make('b','yomi'),make('c','yomi'),make('x','yomi',{sourceEvidence:'original-draft'}),make('r','yomi'),make('r2','yomi')],kakitori:[make('d','kakitori'),make('e','kakitori')],doon:[make('f','doon'),make('g','doon')]};
 const state={srs:{'question:a':{wrong:3,level:1,seen:4,lastRating:'wrong'},'question:b':{level:4,seen:4,due:'2026-12-01'},'question:d':{level:2,seen:3,wrong:1}},retryQueue:[{itemId:'question:r'}],requireRelearn:[{itemId:'question:r2'}],stats:{sessions:[{type:'drill',field:'yomi',count:10,correct:3}]}};
 const before=JSON.stringify([pool,state]),now=new Date(2026,11,12,12),p=buildAdaptivePlan(defs,pool,state,{limit:5,now});
 ok(p.cards.length===5&&new Set(p.cards.map(x=>x.field)).size===3,'multiple fields');
 ok(p.cards[0].id==='question:a'&&p.cards[0].bucket==='weak','personal priority');
 ok(p.cards.some(x=>x.bucket==='fresh')&&p.cards.some(x=>x.bucket==='due'),'mix');
 ok(p.reserved===2&&p.sourceExcluded===1&&!p.cards.some(x=>['question:r','question:r2','question:x'].includes(x.id)),'exclude reserved and draft');
 ok(buildAdaptivePlan(defs,pool,state,{mode:'review',now}).cards.every(x=>['weak','due'].includes(x.bucket)),'review mode');
 ok(buildAdaptivePlan(defs,pool,state,{mode:'fresh',now}).cards.every(x=>x.bucket==='fresh'),'fresh mode');
 ok(buildAdaptivePlan(defs,pool,state,{field:'missing',now}).cards.length===0,'no fallback');
 ok(buildAdaptivePlan(defs,pool,state,{excludeIds:p.cards.map(x=>x.id),now}).cards.every(x=>!p.cards.some(y=>y.id===x.id)),'no repeated cards');
 ok(buildAdaptivePlan(defs,{yomi:null},state,{now}).unavailable.length===3,'missing distinct');
 ok(adaptiveQuestionKind(make('bad','doon',{choices:['漢','漢']}),'doon')==='','invalid choices');
 ok(adaptiveQuestionKind(make('bad','yomi',{answer:'漢'}),'yomi')==='','invalid kana');
 ok(adaptiveHistory([{type:'drill',field:'yomi',count:5,correct:0}],'yomi').accuracy===null,'sample guard');
 const q={id:'g10-read-choice-0001',field:'readChoice',mode:'choice',targetChar:'下',word:'下車',prompt:'「下車」の読みを選びなさい。',answer:'げしゃ',choices:['げしゃ','したみ']},k={char:'下',words:[{w:'下車',reading:'げしゃ',confidence:'high',usableForQuestions:true}]};
 ok(confirmSchoolReadingChoice([q],10,[k])[0].sourceConfidence==='high','exact school proof');
 ok(confirmSchoolReadingChoice([{...q,answer:'したみ'}],10,[k])[0].sourceConfidence===undefined,'wrong source rejected');
 ok(JSON.stringify([pool,state])===before,'no mutation');
 const sum=summarizeAdaptiveResults([{field:'yomi',label:'読み',kind:'kana',rating:'good'},{field:'kakitori',label:'書き',kind:'writing',rating:'again'},{status:'skipped'}]);
 ok(sum.automatic===1&&sum.correct===1&&sum.writing===1&&sum.again===1&&sum.skipped===1,'separate results');
}
tests(assert.ok);console.log('adaptive practice checks passed');
