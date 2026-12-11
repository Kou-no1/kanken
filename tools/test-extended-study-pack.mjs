// 攻略パックの連動、冊子と別冊の番号、履歴抽出、候補不足と出力を検証する。
import assert from 'node:assert/strict';
import {makeStudyPack,validateStudyPack} from './extended-preview/study-pack-model.js';
import {buildStudyPackGuide} from './extended-preview/study-pack-print.js';
import {buildStudyBookletHtml} from './extended-preview/study-paper-print.js';
import {buildPocketCardsHtml} from './extended-preview/pocket-card-print.js';
const make=(grade,id,word,field,answer,extra={})=>({id:'extended-'+grade+'-'+id,word,field,answer,prompt:'「'+word+'」の読みを思い出しましょう。',mode:'flashcard',reviewStatus:'source-matched',sourceEvidence:'jmdict',sourceIds:['100'],gradeScopeVerified:false,...extra});
let n=0;const ok=(v,m)=>{assert.ok(v,m);n++;},throws=(f,m)=>{assert.throws(f,undefined,m);n++;};
for(const grade of ['pre1','one']){
 const a=make(grade,'a','安堵','voc-read','あんど'),b=make(grade,'b','安堵','voc-write','安堵',{mode:'writing',prompt:'読み：あんど　「安□」の□に入る漢字を書きましょう。'}),c=make(grade,'c','琥珀','voc-read','こはく'),d=make(grade,'d','一蓮托生','yoji-dict-read','いちれんたくしょう'),e=make(grade,'e','未校閲','voc-read','みこうえつ',{reviewStatus:'unreviewed'}),f=make(grade,'f','眉','dict-strokes','9画',{sourceEvidence:'kanjidic2',reviewStatus:'dictionary-matched',sourceIds:undefined});
 const reference=[a,b,c,d,e,f],pool={reference,byId:new Map(reference.map(q=>[q.id,q]))},state={grade,ratings:{[c.id]:{rating:'again',dueAt:1},[d.id]:{rating:'good',dueAt:200}}},before=JSON.stringify([reference,state]);
 const p=makeStudyPack(pool,grade,{now:100});
 ok(p.booklet.total===4&&p.booklet.missing===31,'shortage');ok(p.cards.rows.length===3&&p.cards.missing===9,'linked reads only');
 ok(p.cards.rows.every(q=>p.booklet.schedule.flatMap(d=>d.rows).some(b=>b.word===q.word&&b.source===q.source&&JSON.stringify(b.sourceIds)===JSON.stringify(q.sourceIds))),'exact linkage');
 ok(validateStudyPack(p)===p,'pack validation');
 const h=buildStudyPackGuide(p),q=buildStudyBookletHtml(p.booklet,'questions'),r=buildStudyBookletHtml(p.booklet,'answers'),cards=buildPocketCardsHtml(p.cards);
 ok([h,q,r].every(x=>x.includes(p.bookletCode))&&h.includes(p.code)&&h.includes(p.cards.code)&&cards.includes(p.cards.code),'matching codes');
 ok((h.match(/data-day="/g)||[]).length===7,'guide days');
 ok(!h.includes('あんど')&&!h.includes('いちれんたくしょう'),'no answer leakage');
 const long=makeStudyPack(pool,grade,{days:30,perDay:10,now:100});ok(long.cards.count===24&&long.booklet.missing===296&&(buildStudyPackGuide(long).match(/data-day="/g)||[]).length===30,'30 days');
 const again=makeStudyPack(pool,grade,{mode:'again',state,now:100}),due=makeStudyPack(pool,grade,{mode:'due',state,now:100});
 ok(again.cards.rows.map(q=>q.id).join()===c.id&&due.cards.rows.map(q=>q.id).join()===c.id,'review only');
 ok(again.code!==due.code&&again.bookletCode===p.bookletCode,'distinct pack modes, same booklet');
 const empty=makeStudyPack(pool,grade,{mode:'again',state:{grade,ratings:{}},now:100});ok(empty.cards.rows.length===0&&buildStudyPackGuide(empty).includes('対象なし'),'empty review');
 ok(JSON.stringify([reference,state])===before,'no mutation');
 throws(()=>makeStudyPack(pool,grade,{mode:'again',state:null}),'missing record');throws(()=>makeStudyPack(pool,grade,{mode:'due',state:{...state,grade:grade==='pre1'?'one':'pre1'}}),'wrong grade');
 throws(()=>buildStudyPackGuide({...p,code:'INVALID'}),'invalid identity');throws(()=>validateStudyPack({...p,bookletCode:'INVALID'}),'invalid booklet ID');throws(()=>makeStudyPack(pool,grade,{days:8}),'invalid period');
}
console.log('STUDY PACK PASS: '+n+' checks');
