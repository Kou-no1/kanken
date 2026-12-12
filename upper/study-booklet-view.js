// 集中学習冊子は単発プリントから独立した設定。学習記録は読み書きしない。
import {makeStudyBooklet} from './study-booklet-model.js';
import {openStudyBooklet} from './study-paper-print.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;};
export function studyBookletPanel({pool,grade}){
 const s=el('section',undefined,'panel diagnostic-panel');s.dataset.studyBooklet='';
 s.append(el('h2','紙で学ぶ｜7日間・30日間の集中学習冊子'),el('p','毎日少しずつ、同じ語を繰り返さずに学ぶ基本練習です。辞書・常用漢字表参照教材だけを使い、表紙の日別記録欄と別冊解答を作ります。','learn-note'));
 const details=el('details',undefined,'diagnostic-details');details.append(el('summary','集中学習冊子を作る'));
 let days=7,perDay=5,domain='all',seed=0,plan=null,ready=false;
 const groups=[],result=el('div',undefined,'diagnostic-plan-summary'),status=el('p','','hint');
 result.dataset.bookletResult='';status.setAttribute('role','status');
 function choices(title,key,items,value,set){
  const section=el('div'),grid=el('div',undefined,'learn-grid');grid.setAttribute('role','group');grid.setAttribute('aria-label',title);section.append(el('h3',title),grid);
  const buttons=[];
  for(const [id,label,note] of items){const b=btn('',()=>{set(id);refresh();},'learn-choice');b.dataset[key]=String(id);b.append(el('strong',label),el('small',note));grid.append(b);buttons.push([id,b]);}
  groups.push({buttons,value});return section;
 }
 const period=choices('1. 学習期間','bookletDays',[[7,'7日間','短期間の集中練習'],[30,'30日間','毎日の習慣づくり']],()=>days,v=>days=v);
 const quantity=choices('2. 1日あたりの問題数','bookletPerDay',[[5,'5問','問題1ページを目安に'],[10,'10問','問題2ページを目安に']],()=>perDay,v=>perDay=v);
 const subject=choices('3. 学習分野','bookletDomain',[['all','全分野','6分野を順に配分'],['character','漢字の音訓','単字の読み'],['word','語彙の読み','難読語'],['write','書き取り','一字記入'],['idiom','四字熟語','読み・書き取り'],['special','特殊読み','熟字訓・当て字等'],['radical','部首・画数','古典部首・基本画数']],()=>domain,v=>domain=v);
 const shuffle=btn('別の問題セットを作る',()=>{seed++;refresh();});shuffle.dataset.bookletShuffle='';
 const buttons=el('div',undefined,'buttons'),prints=[];
 for(const [part,label] of [['questions','問題冊子のみ'],['answers','別冊解答のみ'],['both','問題冊子と別冊解答']]){
  const b=btn(label,()=>{try{if(plan?.total)openStudyBooklet(plan,part);}catch(e){status.textContent=e instanceof Error?e.message:'印刷用ページを開けません。';}},'learn-action');
  b.dataset.bookletPart=part;b.disabled=true;prints.push(b);buttons.append(b);
 }
 function refresh(){
  ready=true;status.textContent='';
  for(const group of groups)for(const [id,b] of group.buttons)b.setAttribute('aria-pressed',String(id===group.value()));
  try{
   plan=makeStudyBooklet(pool,grade,{days,perDay,domain,seed:'booklet-'+seed});
   const pages=plan.total?plan.questionPages:0,answers=plan.total?plan.answerPages:0;
   result.replaceChildren(el('strong',days+'日間・収録 '+plan.total+' / '+(days*perDay)+'問'),el('p','問題冊子 '+pages+'ページ ／ 別冊解答 '+answers+'ページ（それぞれ表紙込みの予定）。'));
   if(plan.missing)result.append(el('p','候補不足 '+plan.missing+'問。重複を避けて全日程に配分します。','learn-note'));
   if(!plan.total)result.append(el('p','作成できる問題がありません。分野を変更してください。','hint'));
   else{
    const grid=el('div',undefined,'learn-grid');
    for(const d of plan.schedule){const x=el('div',undefined,'diagnostic-row');x.append(el('strong',d.day+'日目'),el('span',d.rows.length+'問'+(d.missing?'（不足 '+d.missing+'問）':'')));grid.append(x);}
    const schedule=el('details',undefined,'diagnostic-details');schedule.append(el('summary','日別配分を見る'),grid);result.append(schedule);
   }
  }catch{plan=null;result.replaceChildren(el('p','冊子の条件を確認できません。','error'));}
  for(const b of prints)b.disabled=!plan?.total;
  shuffle.disabled=!plan?.total||plan.available<2;
 }
 details.addEventListener('toggle',()=>{if(details.open&&!ready)refresh();});
 shuffle.disabled=true;
 details.append(period,quantity,subject,result,shuffle,el('h3','4. 印刷・PDF保存する内容'),buttons,status,el('p','問題冊子と別冊解答のセット番号を照合してください。公式の出題級・許容字体は未確認です。ページ数はA4縦の予定で、端末によって変わる場合があります。','hint'));
 s.append(details);return s;
}
