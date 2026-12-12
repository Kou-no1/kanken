// 家庭学習パックの期間・重複・記録保護を検証する。
import assert from 'node:assert/strict';
import {packItemId,buildFamilyPack,familyPackFingerprint} from '../js/family-pack.js';
function packTests(ok){
 const make=(id,field='yomi',extra={})=>({id,field,sourceConfidence:'high',prompt:'問題'+id,answer:field==='yomi'?'かん':'漢',...extra});
 const a=make('a'),b=make('b','kakitori'),c=make('c'),d=make('d','kakitori'),x=make('x','yomi',{sourceEvidence:'original-draft'}),r=make('r'),z=make('z');
 const state={srs:{'question:a':{level:1,seen:2,wrong:2},'question:b':{level:1,seen:2,wrong:1},'question:r':{level:1,wrong:2}},retryQueue:[{itemId:'question:r'}],requireRelearn:[{itemId:'question:z'}]};
 const focus=[{...a,itemId:'question:a'},{...b,itemId:'question:b'},r],basics=[a,b,c,d,x,r,z,make('dup','yomi',{prompt:c.prompt})],now=new Date(2026,11,29,12);
 const before=JSON.stringify([focus,basics,state]);
 const p=buildFamilyPack(focus,basics,state,{now,days:7,perDay:5});
 ok(p.total===4&&p.weakCount===2&&p.basicCount===2,'mixed source and no duplicates');
 ok(p.blocked===2&&p.emptyDays===6&&p.partialDays===1,'shortage and reservations');
 ok(p.schedule[0].rows[0].kind==='focus'&&p.schedule[0].rows[1].kind==='basic','mix');
 ok(p.schedule[3].date==='2027-01-01','calendar rollover');
 ok(new Set(p.schedule.flatMap(d=>d.rows.map(q=>q.id))).size===p.total,'unique');
 ok(buildFamilyPack(focus,basics,state,{now,mode:'focus'}).total===2,'no fallback');
 ok(buildFamilyPack(focus,basics,state,{now,mode:'basic'}).weakCount===0,'basic mode');
 ok(buildFamilyPack(focus,basics,state,{now,field:'kakitori'}).total===2,'field filter');
 const long=buildFamilyPack([],Array.from({length:305},(_,i)=>make('m'+i)),{}, {days:30,perDay:10,now});
 ok(long.total===300&&long.emptyDays===0&&long.schedule.length===30,'30 day pack');
 ok(buildFamilyPack([],[],{}, {now}).total===0,'empty');
 ok(familyPackFingerprint(p)!==familyPackFingerprint(buildFamilyPack(focus,basics,{...state,retryQueue:[{itemId:'question:a'}]},{now})),'changed queue');
 ok(JSON.stringify([focus,basics,state])===before,'read only');
 ok(packItemId({id:'a',itemId:'question:a'})==='question:a','canonical id');
}
packTests(assert.ok);console.log('family pack checks passed');
