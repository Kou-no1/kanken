// 直前対策の印刷ページと出力条件を検証する。
import {buildFinalReviewPaper,openFinalReviewPaper} from './extended-preview/final-review-print.js';
function checkPaper(build,open){
  let checks=0;
  const assert=(condition,label)=>{if(!condition)throw Error(label);checks++;};
  const assertThrows=(run,label)=>{let threw=false;try{run();}catch{threw=true;}assert(threw,label);};
  const fixture={budget:20,counts:{wrong:2,blank:1,again:1,due:2,future:1},overflow:[{}],schedule:Array.from({length:7},(_,i)=>({date:'2026-12-'+String(i+10),cards:i===0?[{domainLabel:'四字熟語',card:{prompt:'SECRET_QUESTION',answer:'SECRET_ANSWER'}},{domainLabel:'書き取り'}]:i===2?[{domainLabel:'語彙の読み'}]:[]}))};
  const snapshot=JSON.stringify(fixture);
  const html=build(fixture,'pre1');
  assert(html.includes('準1級')&&html.includes('予定 3枚 ／ 枠外 1枚'),'grade and totals');
  assert((html.match(/<tr>/g)||[]).length===8,'seven days');
  assert(html.includes('四字熟語 1')&&html.includes('書き取り 1'),'domain totals');
  assert(html.includes('現在の記録では対象なし'),'empty date');
  assert(html.includes('width:20%')&&html.includes('width:0%'),'bar planned count');
  assert(html.includes('実施記録')&&html.includes('振り返り'),'writing space');
  assert(!html.includes('SECRET_QUESTION')&&!html.includes('SECRET_ANSWER'),'no question or answer');
  assert(!/<script|https?:\/\//i.test(html),'no scripts or network');
  assert(JSON.stringify(fixture)===snapshot,'input immutable');
  assert(build({...fixture,schedule:fixture.schedule.slice(0,1)},'one').includes('1級'),'one day');
  assertThrows(()=>build(fixture,'invalid'),'invalid grade');
  assertThrows(()=>build({...fixture,budget:0},'one'),'invalid budget');
  assertThrows(()=>build({...fixture,schedule:[]},'one'),'empty schedule');
  assertThrows(()=>build({...fixture,schedule:[{date:'<script>',cards:[]}]},'one'),'unsafe date');
  assertThrows(()=>build({...fixture,schedule:[{date:'2026-12-10',cards:[{domainLabel:'<img>'}]}]},'one'),'unknown domain');
  assertThrows(()=>build({...fixture,schedule:[{date:'2026-12-10',cards:Array(21).fill({domainLabel:'書き取り'})}]},'one'),'over budget');
  assertThrows(()=>open(fixture,'one',{open:()=>null}),'blocked popup');
  let written='',handler,printed=0,focused=0,closed=0;
  const child={opener:{},document:{open(){},write(html){written=html;},close(){},getElementById(id){return id==='paper-print'?{addEventListener(name,cb){handler=cb;}}:null;}},print(){printed++;},focus(){focused++;},close(){closed++;}};
  open(fixture,'one',{open:()=>child});
  assert(child.opener===null&&focused===1&&closed===0&&written.includes('1級'),'window isolation');
  assert(printed===0&&typeof handler==='function','print requires action');
  handler();assert(printed===1,'print action');
  assert(JSON.stringify(fixture)===snapshot,'print does not change records');
  return checks;
}
console.log('FINAL REVIEW PAPER PASS: '+checkPaper(buildFinalReviewPaper,openFinalReviewPaper)+' checks');
