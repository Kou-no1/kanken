// 集中学習冊子の印刷構造と問題・解答の対応を検証する。
import {buildStudyBookletHtml,openStudyBooklet} from './extended-preview/study-paper-print.js';
function bookletPrintTests(build,open){
 let n=0;const ok=(x,m)=>{if(!x)throw Error(m);n++},throws=(f,m)=>{let b=false;try{f()}catch{b=true}ok(b,m)};
 const sample=i=>({id:'v-'+i,word:'語'+i,domain:'word',field:'voc-read',prompt:'「語'+i+'」の読みを答えましょう。',solution:'よみ'+i,fullAnswer:null,writing:false,source:'JMdict',sourceIds:[String(100+i)]});
 function fixture(days,perDay,total=days*perDay){
  let i=0;const schedule=Array.from({length:days},(_,j)=>{const n=Math.floor(total/days)+(j<total%days?1:0);return {day:j+1,rows:Array.from({length:n},()=>sample(++i)),missing:perDay-n};});
  const pages=1+schedule.reduce((n,d)=>n+Math.ceil(d.rows.length/5),0);
  return {grade:'pre1',domain:'word',days,perDay,seed:'test',available:total,total,missing:days*perDay-total,schedule,questionPages:pages,answerPages:pages};
 }
 const p=fixture(7,5),before=JSON.stringify(p),q=build(p,'questions'),a=build(p,'answers'),b=build(p,'both');
 const count=(html,regex)=>(html.match(regex)||[]).length;
 const codes=html=>[...new Set([...html.matchAll(/セット ([0-9A-F]{8})/g)].map(m=>m[1]))];
 ok(count(q,/data-booklet-cover="questions"/g)===1&&count(q,/data-part="questions"/g)===7,'7 day question pages');
 ok(count(a,/data-booklet-cover="answers"/g)===1&&count(a,/data-part="answers"/g)===7,'7 day answer pages');
 ok(count(q,/data-part="answers"|data-booklet-cover="answers"/g)===0&&!q.includes('よみ1')&&!q.includes('JMdict ID 101'),'question document has no answers');
 ok(count(a,/data-part="questions"|data-booklet-cover="questions"/g)===0&&a.includes('よみ1')&&a.includes('JMdict ID 101'),'answers only');
 ok(codes(q).length===1&&codes(q)[0]===codes(a)[0]&&codes(q)[0]===codes(b)[0],'consistent set identifier');
 ok(b.lastIndexOf('data-part="questions"')<b.indexOf('data-booklet-cover="answers"'),'questions all before answer cover');
 ok(count(q,/class="cover-day"/g)===7&&q.includes('開始日')&&q.includes('7日目'),'tracker');
 ok(q.includes('全35問')&&q.includes('本冊8ページ')&&q.includes('@page{size:A4 portrait'),'cover metadata and A4');
 const thirty=fixture(30,10),h=build(thirty,'both');
 ok(count(h,/data-part="questions"/g)===60&&count(h,/data-part="answers"/g)===60,'30 day 300 questions');
 ok(count(h,/data-booklet-cover=/g)===2&&count(h,/class="cover-day"/g)===60,'two covers and 30 day indexes');
 ok(h.includes('全300問')&&h.includes('本冊61ページ')&&h.includes('data-day="30"'),'30 day cover');
 const small=fixture(7,5,3),s=build(small,'questions');
 ok(count(s,/data-part="questions"/g)===3&&count(s,/class="cover-day"/g)===7&&s.includes('不足：32問'),'shortage and empty days');
 ok(!s.includes('data-day="4"')&&s.includes('4日目'),'empty days only on cover');
 const dup=JSON.parse(before);dup.schedule[1].rows[0]=dup.schedule[0].rows[0];
 throws(()=>build(dup),'duplicate across days');
 const wrong=JSON.parse(before);wrong.schedule[0].day=2;throws(()=>build(wrong),'incorrect day');
 throws(()=>build({...p,total:34}),'incorrect total');
 throws(()=>build({...p,questionPages:1}),'incorrect page count');
 throws(()=>build(fixture(7,5,0)),'empty plan cannot print');
 throws(()=>build(p,'wrong'),'unsupported part');
 const leak=JSON.parse(before);leak.schedule[0].rows[0].prompt+=' '+leak.schedule[0].rows[0].solution;throws(()=>build(leak,'questions'),'reject answer leakage');
 const xss=JSON.parse(before);xss.schedule[0].rows[0].prompt='<script>alert(1)</script> '+xss.schedule[0].rows[0].prompt;
 ok(build(xss,'questions').includes('&lt;script&gt;')&&!build(xss,'questions').includes('<script>'),'escaped prompt');
 ok(JSON.stringify(p)===before,'no plan mutation');
 let captured='',handler=null,printed=0;
 const child={opener:{},document:{open(){},write(v){captured=v},close(){},getElementById(){return {addEventListener(k,f){handler=f}}}},focus(){},close(){},print(){printed++}};
 open(p,'answers',{open(){return child}});
 ok(captured===a&&child.opener===null&&printed===0,'separate print window and manual print only');
 handler();ok(printed===1,'manual print button');
 throws(()=>open(p,'both',{open(){return null}}),'blocked popup');
 return n;
}
console.log('STUDY BOOKLET PRINT PASS: '+bookletPrintTests(buildStudyBookletHtml,openStudyBooklet)+' checks');
