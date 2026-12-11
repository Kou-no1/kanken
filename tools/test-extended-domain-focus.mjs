// 分野別の学習提案と対象カードの選択を検証する。
import {focusAdvice,selectDomainFocus} from './extended-preview/domain-focus.js';
function focusTests(advice,select){
 let n=0;const ok=(v,msg)=>{if(!v)throw Error(msg);n++;};const throws=(f,msg)=>{let error=false;try{f();}catch{error=true;}ok(error,msg);};
 const q=id=>({id,reviewStatus:'source-matched',sourceEvidence:'jmdict',gradeScopeVerified:false});
 const cards=['h','c','g','a','b','d','f','e','i'].map(q);
 const ratings={a:{rating:'good',dueAt:20},b:{rating:'again',dueAt:90},c:{rating:'again',dueAt:70},d:{rating:'good',dueAt:10},e:{rating:'good',dueAt:101},i:{rating:'again',dueAt:120}};
 const before=JSON.stringify({cards,ratings}), opts={now:100,limit:5};
 const p=select(cards,ratings,opts);
 ok(p.cards.map(q=>q.id).join(',')==='c,b,d,a','again priority, old due order');
 ok(p.available===4&&p.reviewCount===4&&p.newCount===3,'actual counts');
 ok(select(cards,ratings,{...opts,mode:'new'}).cards.map(q=>q.id).join(',')==='f,g,h','new only');
 ok(select(cards,ratings,{...opts,now:101}).cards.some(q=>q.id==='e'),'boundary due');
 ok(select(cards,ratings,{...opts,now:0}).cards.length===0,'future excluded');
 ok(select(cards,{},opts).cards.length===0,'no fabricated reviews');
 ok(select(cards,{}, {...opts,mode:'new'}).cards.length===5,'limit');
 ok(select(cards,{}, {...opts,mode:'new',limit:20}).cards.length===9,'no duplication');
 ok(JSON.stringify({cards,ratings})===before,'immutable');
 throws(()=>select([...cards,cards[0]],ratings,opts),'duplicate rejected');
 throws(()=>select([{...q('x'),reviewStatus:'unreviewed'}],ratings,opts),'draft rejected');
 throws(()=>select([{...q('x'),sourceEvidence:'unknown'}],ratings,opts),'source rejected');
 throws(()=>select([{...q('x'),gradeScopeVerified:true}],ratings,opts),'scope rejected');
 throws(()=>select(cards,ratings,{...opts,limit:1}),'limit rejected');
 throws(()=>select(cards,{a:{rating:'unknown',dueAt:10}},opts),'invalid rating');
 const row={seen:0,again:0,due:0,newCount:100};
 ok(advice(row).kind==='sample','unknown not weak');
 ok(advice({...row,seen:2,again:1,due:1}).kind==='again','one again not percentage');
 ok(advice({...row,seen:5,due:1}).kind==='due','due');
 ok(advice({...row,seen:5}).kind==='new','new');
 ok(advice({...row,seen:5,newCount:0}).kind==='wait','no candidate');
 throws(()=>advice({...row,again:1}),'invalid count');
 const large=Array.from({length:25},(_,i)=>q('g'+String(i).padStart(2,'0')));
 ok(select(large,{}, {...opts,mode:'new',limit:10}).cards.length===10,'10 limit');
 ok(select(large,{}, {...opts,mode:'new',limit:20}).cards.length===20,'20 limit');
 return n;
}
console.log('DOMAIN FOCUS PASS: '+focusTests(focusAdvice,selectDomainFocus)+' checks');
