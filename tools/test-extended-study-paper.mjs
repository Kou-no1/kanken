// 学習プリントの出典条件と問題選択を検証する。
import {paperCandidates,makeStudyPaper} from './extended-preview/study-paper-model.js';
function paperModelTests(candidates,make){
 let n=0;const ok=(x,m)=>{if(!x)throw Error(m);n++},throws=(f,m)=>{let b=false;try{f()}catch{b=true}ok(b,m)};
 const makeQ=(id,word,field,answer,prompt,extra={})=>({id:'extended-pre1-'+id,word,field,answer,prompt,mode:field.endsWith('-write')?'writing':'flashcard',reviewStatus:'source-matched',sourceEvidence:'jmdict',sourceIds:['100'],gradeScopeVerified:false,...extra});
 const a=makeQ('a','安堵','voc-read','あんど','「安堵」の読みを思い出しましょう。');
 const b=makeQ('b','安堵','voc-write','安堵','読み：あんど　「安□」の□に入る漢字を一字書きましょう。');
 const c=makeQ('c','琥珀','voc-read','こはく','「琥珀」の読みを思い出しましょう。');
 const d=makeQ('d','眉','dict-strokes','9画','「眉」の基本画数は何画でしょう。',{sourceEvidence:'kanjidic2',reviewStatus:'dictionary-matched',sourceIds:undefined});
 const e=makeQ('e','一蓮托生','yoji-dict-read','いちれんたくしょう','「一蓮托生」の読みを思い出しましょう。');
 const f=makeQ('f','桜','kokuji-read','さくら','読みを答えましょう。',{sourceEvidence:'kanjipedia'});
 const g=makeQ('g','未校閲','voc-read','みこうえつ','読みを答えましょう。',{reviewStatus:'unreviewed'});
 const h=makeQ('h','間違','voc-write','間違','「□」を書きましょう。');
 const j=makeQ('j','明日','jukujikun','あす','付表で示される「明日」の読みを答えましょう。',{id:'extended-1.5-appendix-1',mode:'kana',sourceEvidence:'joyo-appendix',sourceIds:undefined});
 const q=[a,b,c,d,e,f,g,h,j],pool={reference:q,byId:new Map(q.map(x=>[x.id,x])),specialGroups:new Map([['special-gikun',new Set([c.id])]])};
 const before=JSON.stringify(q),all=candidates(pool,'pre1');
 ok(all.length===6,'allowed only');ok(all.find(x=>x.id===b.id).solution==='堵'&&all.find(x=>x.id===b.id).fullAnswer==='安堵','one-character answer');
 ok(all.find(x=>x.id===c.id).domain==='special','special reuse');ok(!all.some(x=>x.id===f.id||x.id===g.id||x.id===h.id),'draft, context and malformed excluded');
 ok(make(pool,'pre1',null,{domain:'write',count:5}).rows[0].solution==='堵','write subset');
 const basic=make(pool,'pre1',null,{count:10,seed:'x',now:100});
 ok(basic.available===5&&basic.rows.length===5&&basic.missing===5,'unique word and shortage');
 ok(JSON.stringify(basic)===JSON.stringify(make(pool,'pre1',null,{count:10,seed:'x',now:100})),'deterministic');
 const state={grade:'pre1',ratings:{[a.id]:{rating:'good',dueAt:50},[b.id]:{rating:'again',dueAt:80},[c.id]:{rating:'good',dueAt:101},[d.id]:{rating:'again',dueAt:90}}};
 const due=make(pool,'pre1',state,{mode:'due',count:5,now:100});
 ok(due.rows.map(x=>x.id).join(',')===[b.id,d.id].join(','),'again priority and no duplicate word');
 ok(make(pool,'pre1',state,{mode:'again',domain:'radical',count:5,now:100}).rows[0].id===d.id,'again and domain');
 ok(make(pool,'pre1',state,{mode:'due',domain:'special',count:5,now:100}).rows.length===0,'future excluded');
 throws(()=>make(pool,'pre1',null,{mode:'due'}),'missing state');
 throws(()=>make(pool,'pre1',{...state,grade:'one'},{mode:'due'}),'wrong grade state');
 throws(()=>make(pool,'pre1',state,{count:30}),'invalid count');
 throws(()=>make(pool,'pre1',state,{domain:'other'}),'invalid domain');
 throws(()=>candidates({...pool,reference:[...q,a]},'pre1'),'duplicate id');
 throws(()=>candidates({...pool,byId:new Map()},'pre1'),'not in byId');
 ok(JSON.stringify(q)===before,'no mutation');
 ok(JSON.stringify(state.ratings[a.id])==='{"rating":"good","dueAt":50}','no record mutation');
 return n;
}
console.log('STUDY PAPER MODEL PASS: '+paperModelTests(paperCandidates,makeStudyPaper)+' checks');
