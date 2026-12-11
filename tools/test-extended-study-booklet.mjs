// 集中学習冊子の日別配分と重複防止を検証する。
import {makeStudyBooklet} from './extended-preview/study-booklet-model.js';
function bookletTests(make){
 let n=0;const ok=(x,m)=>{if(!x)throw Error(m);n++},throws=(f,m)=>{let b=false;try{f()}catch{b=true}ok(b,m)};
 const makeQ=(id,word,field,answer,prompt,extra={})=>({id:'extended-pre1-'+id,word,field,answer,prompt,mode:field.endsWith('-write')?'writing':'flashcard',reviewStatus:'source-matched',sourceEvidence:'jmdict',sourceIds:['100'],gradeScopeVerified:false,...extra});
 const q=[];
 for(let i=0;i<50;i++){
  const w='語'+i;
  q.push(makeQ('word-'+i,w,'voc-read','よみ'+i,'「'+w+'」の読みを思い出しましょう。'));
  q.push(makeQ('idiom-'+i,'熟'+i,'yoji-dict-read','じゅく'+i,'「熟'+i+'」の読みを思い出しましょう。'));
  q.push(makeQ('radical-'+i,'字'+i,'dict-strokes',i+'画','「字'+i+'」の基本画数は何画でしょう。',{sourceEvidence:'kanjidic2',reviewStatus:'dictionary-matched',sourceIds:undefined}));
 }
 q.push(makeQ('same','語0','special-gikun','べつよみ','「語0」の読みを思い出しましょう。'));
 q.push(makeQ('draft','校閲前','voc-read','こうえつまえ','読みを思い出しましょう。',{reviewStatus:'unreviewed'}));
 const pool={reference:q,byId:new Map(q.map(x=>[x.id,x]))},before=JSON.stringify(q);
 const seven=make(pool,'pre1',{days:7,perDay:5,seed:'x'});
 const flat=p=>p.schedule.flatMap(d=>d.rows);
 ok(seven.total===35&&seven.missing===0&&seven.available===150,'seven-day totals');
 ok(seven.schedule.length===7&&seven.schedule.every((d,i)=>d.day===i+1&&d.rows.length===5&&d.missing===0),'daily allocation');
 ok(new Set(flat(seven).map(q=>q.word)).size===35,'no duplicate across all days');
 ok(new Set(flat(seven).map(q=>q.id)).size===35,'no repeated ID');
 ok(seven.questionPages===8&&seven.answerPages===8,'page estimate includes covers');
 ok(flat(seven).every(q=>q.word!=='校閲前'),'no unreviewed');
 ok(JSON.stringify(seven)===JSON.stringify(make(pool,'pre1',{days:7,perDay:5,seed:'x'})),'deterministic');
 ok(JSON.stringify(flat(seven))!==JSON.stringify(flat(make(pool,'pre1',{days:7,perDay:5,seed:'y'}))),'shuffle');
 const mix=Object.fromEntries(['word','idiom','radical'].map(d=>[d,flat(seven).filter(q=>q.domain===d).length]));
 ok(Math.max(...Object.values(mix))-Math.min(...Object.values(mix))<=1,'balanced populated fields');
 const thirty=make(pool,'pre1',{days:30,perDay:10});
 ok(thirty.total===150&&thirty.missing===150&&thirty.schedule.every(d=>d.rows.length===5&&d.missing===5),'shortage spread evenly');
 ok(thirty.questionPages===31,'shortage pages');
 const one=make(pool,'pre1',{domain:'word',days:30,perDay:5});
 ok(one.total===50&&one.missing===100&&flat(one).every(q=>q.domain==='word'),'field only');
 ok(Math.max(...one.schedule.map(d=>d.rows.length))-Math.min(...one.schedule.map(d=>d.rows.length))<=1,'shortage balanced');
 const empty=make(pool,'pre1',{domain:'write'});
 ok(empty.total===0&&empty.missing===35&&empty.schedule.every(d=>d.rows.length===0),'empty domain');
 ok(JSON.stringify(q)===before,'no mutation');
 throws(()=>make(pool,'one',{days:8}),'invalid days');
 throws(()=>make(pool,'pre1',{perDay:20}),'invalid budget');
 throws(()=>make(pool,'pre1',{domain:'other'}),'invalid domain');
 throws(()=>make(pool,'pre1',{seed:''}),'invalid seed');
 throws(()=>make(pool,'wrong'),'invalid grade');
 return n;
}
console.log('STUDY BOOKLET MODEL PASS: '+bookletTests(makeStudyBooklet)+' checks');
