// 誤答分析・苦手漢字マップの回帰テスト。
import assert from 'node:assert/strict';
import {analyzeDrillTrends,mapTarget,collectMapEntries,buildWeakMap} from '../js/weakness-analysis.js';
function modelTests(ok){
 const now=new Date(2026,11,12,12),at=n=>new Date(2026,11,n,10).toISOString(),defs=[{id:'yomi',label:'読み'},{id:'kakitori',label:'書き'},{id:'bushu',label:'部首'}];
 const sessions=[{at:at(12),type:'drill',field:'yomi',count:10,correct:7},{at:at(5),type:'drill',field:'yomi',count:10,correct:4},{at:at(12),type:'drill',field:'kakitori',count:3,correct:1},{at:at(12),type:'focus',field:'yomi',count:20,correct:20},{at:at(12),type:'drill',field:'yomi',count:2,correct:3}];
 const before=JSON.stringify(sessions),r=analyzeDrillTrends(sessions,defs,7,now);
 ok(r.rows[0].delta===30&&r.rows[0].wrong===3,'period delta');
 ok(r.rows[1].evidence==='limited'&&r.rows[1].delta===null,'small sample');
 ok(r.rows[2].accuracy===null&&r.rows[2].evidence==='none','unanswered');
 ok(r.priorities.length===1&&r.priorities[0].id==='yomi','priority');
 ok(JSON.stringify(sessions)===before,'sessions unchanged');
 const state={srs:{'question:a':{wrong:2},'question:b':{wrong:1},'kanji:下':{wrong:1}}};
 const entries=collectMapEntries(state,[{itemId:'question:a'},{itemId:'question:b'},{itemId:'kanji:下'},{itemId:'question:missing'},{itemId:'title:x'}],[{itemId:'question:a',dueAt:10},{itemId:'question:b',dueAt:100}],[{itemId:'question:a'}],50);
 const map=buildWeakMap(entries,[{itemId:'question:a',targetChar:'下',field:'yomi'},{itemId:'question:b',targetChar:'下',field:'kakitori'},{itemId:'kanji:下',field:'kakitori'},{itemId:'title:x',answerChar:'下',prompt:'下'}]);
 ok(entries.length===5&&entries[0].kind==='relearn','deduplicate queue priority');
 ok(map.rows.length===1&&map.rows[0].items===3&&map.rows[0].wrong===4,'aggregate by explicit char');
 ok(map.rows[0].focus===1&&map.rows[0].waiting===1&&map.rows[0].relearn===1,'statuses');
 ok(map.unresolved===1&&map.withoutChar===1,'unknowns are separate');
 ok(mapTarget({itemId:'question:x',answerChar:'上',prompt:'上'})==='','no inferred character');
 ok(mapTarget({targetChar:'𠮷'})==='𠮷','unicode');
 ok(buildWeakMap([],[]).rows.length===0,'empty map');
}
modelTests(assert.ok);console.log('weakness analysis checks passed');
