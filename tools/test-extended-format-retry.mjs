// 大問別の再挑戦と復習対象の抽出を検証する。
import {buildFormatRetry,retryRecovery} from './extended-preview/format-retry.js';
function runTests(build,recover){
 let n=0;const ok=(v,msg)=>{if(!v)throw Error(msg);n++;};const raises=(f,msg)=>{let x=false;try{f()}catch{x=true}ok(x,msg);};
 const card=(id,status='source-matched')=>({id,gradeScopeVerified:false,reviewStatus:status,word:'語'+id});
 const a=card('a'),b=card('b','unreviewed'),c=card('c'),d=card('d'),e=card('e'),f=card('f');
 const plan={grade:'one',seed:'fixture',missing:3,officialPoints:200,expected:9,rows:[{id:'r',section:1,label:'読み',cards:[a,b,c],selected:3,missing:1,count:4,points:1},{id:'w',section:2,label:'書き取り',cards:[d,e,f],selected:3,missing:2,count:5,points:2}],questions:[... [a,b,c].map(card=>({card,section:1,unit:'r',label:'読み'})),...[d,e,f].map(card=>({card,section:2,unit:'w',label:'書き取り'}))]};
 const marks=['good','again','blank','again','good','blank'],before=JSON.stringify({plan,marks});
 const p=build(plan,marks);
 ok(p.questions.map(q=>q.card.id).join(',')==='b,c,d,f','no good cards');
 ok(p.questions.map(q=>q.originalIndex).join(',')==='1,2,3,5','stable original indices');
 ok(p.questions.map(q=>q.originalMark).join(',')==='again,blank,again,blank','distinguish original states');
 ok(p.rows.map(r=>r.selected).join(',')==='2,2'&&p.rows.every(r=>r.missing===0&&r.points===0),'counts');
 ok(p.retry.originalMissing===3&&p.expected===4&&p.officialPoints===0&&p.officialEquivalent===false,'not an official exam');
 ok(p.questions[0].card===b&&p.questions[0].card.reviewStatus==='unreviewed','draft status preserved');
 ok(build(plan,marks,{mode:'again'}).questions.map(q=>q.card.id).join(',')==='b,d','again only');
 ok(build(plan,marks,{mode:'blank'}).questions.map(q=>q.card.id).join(',')==='c,f','blank only');
 ok(build(plan,marks,{section:2}).questions.map(q=>q.card.id).join(',')==='d,f','one section');
 ok(build(plan,marks,{section:1,mode:'blank'}).questions[0].card.id==='c','section and mode');
 ok(build(plan,marks.map(()=> 'good')).questions.length===0,'empty all good');
 ok(build({...plan,grade:'pre1'},marks).grade==='pre1','pre1 supported');
 ok(JSON.stringify({plan,marks})===before,'immutable original result');
 const result=recover(p,['good','again','blank','good']);
 ok(result.again.total===2&&result.again.good===1&&result.again.blank===1,'recovery again');
 ok(result.blank.total===2&&result.blank.good===1&&result.blank.again===1,'recovery blank');
 ok(!('score' in result),'no score');
 raises(()=>build(plan,marks.slice(1)),'bad length');
 raises(()=>build(plan,['good','again',null,'again','good','blank']),'not completed');
 raises(()=>build(plan,marks,{mode:'unknown'}),'invalid mode');
 raises(()=>build(plan,marks,{section:99}),'invalid section');
 raises(()=>build({...plan,questions:[...plan.questions.slice(0,5),plan.questions[0]]},marks),'duplicate id');
 raises(()=>build({...plan,questions:plan.questions.map((q,i)=>i===0?{...q,section:99}:q)},marks),'unknown section');
 raises(()=>build({...plan,questions:plan.questions.map((q,i)=>i===1?{...q,card:{...q.card,gradeScopeVerified:true}}:q)},marks),'scope guard');
 raises(()=>recover(p,['good']),'bad retry marks');
 ok(JSON.stringify({plan,marks})===before,'recovery no mutation');
 return n;
}
console.log('FORMAT RETRY PASS: '+runTests(buildFormatRetry,retryRecovery)+' checks');
