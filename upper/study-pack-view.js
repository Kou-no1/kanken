// 計画・紙教材・復習・検定を、学習室トップの攻略ナビから使う。
import {makeStudyPack,PACK_MODES} from './study-pack-model.js';
import {openStudyPackGuide} from './study-pack-print.js';
import {openStudyBooklet} from './study-paper-print.js';
import {openPocketCards} from './pocket-card-print.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;};
export function studyPackPanel({pool,grade,state,host,referenceOnly=false,onNavigate}){
 const s=el('section',undefined,'panel diagnostic-panel study-pack');s.dataset.studyPack='';
 s.append(el('h2','漢検攻略ナビ｜学習パック'),el('p','計画を立てる、紙で解く、苦手を復習する、練習検定で確かめる。今取り組みたい目的を選びましょう。','learn-note'));
 const jump=selector=>{if(onNavigate){onNavigate(selector==='#final-review'?'final-review':selector==='[data-diagnostic]'?'plan':'words');return;}const t=host.querySelector(selector);if(!t)return;const d=t.querySelector('details');if(d)d.open=true;const h=t.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}t.scrollIntoView({block:'start'});};
 const nav=el('div',undefined,'learn-grid');
 for(const [id,title,desc,selector] of [['plan','計画・自己確認診断','今日の学習と受検日を設定','[data-diagnostic]'],['review','受検直前・苦手復習','検定履歴と学習記録から復習','#final-review'],['yoji','四字熟語を深く学ぶ','意味・故事・使い分け','[data-yoji-studio]']]){
  if(referenceOnly&&id==='yoji')continue;
  const b=btn('',()=>jump(selector),'learn-choice');b.dataset.packNav=id;b.append(el('strong',title),el('small',desc));nav.append(b);
 }
 for(const [id,title,desc,path] of [['mock','60分の練習検定','独自構成・自己採点','mock.html'],['format','大問別の練習','公式構成を参考にした編集教材','format.html']]){
  if(referenceOnly&&id==='format')continue;
  const a=el('a',undefined,'learn-choice pack-link');a.href=path+'?grade='+encodeURIComponent(grade);a.dataset.packNav=id;a.append(el('strong',title),el('small',desc));nav.append(a);
 }
 s.append(nav);
 const details=el('details',undefined,'diagnostic-details');details.append(el('summary','7日・30日の紙の学習パックを作る'));
 let days=7,perDay=5,mode='linked',seed=0,plan=null,ready=false;
 const groups=[],result=el('div',undefined,'diagnostic-plan-summary'),status=el('p','','hint');result.dataset.packResult='';status.setAttribute('role','status');
 function choices(title,key,items,value,set){
  const box=el('div'),grid=el('div',undefined,'learn-grid'),buttons=[];grid.setAttribute('role','group');grid.setAttribute('aria-label',title);
  for(const [id,name,note] of items){const b=btn('',()=>{set(id);refresh();},'learn-choice');b.dataset[key]=String(id);if(key==='packMode'&&id!=='linked'&&!state)b.disabled=true;b.append(el('strong',name),el('small',note));grid.append(b);buttons.push([id,b]);}
  groups.push({buttons,value});box.append(el('h3',title),grid);return box;
 }
 const period=choices('1. 期間','packDays',[[7,'7日間','短期の集中練習'],[30,'30日間','毎日の習慣づくり']],()=>days,v=>days=v);
 const quantity=choices('2. 1日の問題数','packPerDay',[[5,'5問','無理なく続ける'],[10,'10問','しっかり練習']],()=>perDay,v=>perDay=v);
 const purpose=choices('3. 暗記カード','packMode',[['linked',PACK_MODES.linked,'冊子と同じ語・出典の読み'],['again',PACK_MODES.again,'直近に「もう一度」と評価した読み'],['due',PACK_MODES.due,'復習期限が来た読み']],()=>mode,v=>mode=v);
 const printGroup=el('div',undefined,'learn-grid'),prints=[];
 for(const [id,label,action] of [['guide','使い方・日別チェック表',p=>openStudyPackGuide(p)],['questions','問題冊子',p=>openStudyBooklet(p.booklet,'questions')],['answers','別冊解答',p=>openStudyBooklet(p.booklet,'answers')],['cards','折りたたみ暗記カード',p=>openPocketCards(p.cards)]]){
  const b=btn(label+'を印刷・PDF保存',()=>{try{if(plan)action(plan);}catch(e){status.textContent=e instanceof Error?e.message:'印刷用ページを開けません。';}},'learn-action');b.dataset.packPrint=id;b.disabled=true;prints.push([id,b]);printGroup.append(b);
 }
 const shuffle=btn('別の組み合わせを作る',()=>{seed++;refresh();});shuffle.dataset.packShuffle='';shuffle.disabled=true;
 function refresh(){
  ready=true;status.textContent='';
  for(const g of groups)for(const [id,b] of g.buttons)b.setAttribute('aria-pressed',String(id===g.value()));
  try{
   plan=makeStudyPack(pool,grade,{days,perDay,mode,state,seed:'pack-'+seed});
   const b=plan.booklet,c=plan.cards;
   result.replaceChildren(el('strong',days+'日間・収録 '+b.total+' / '+days*perDay+'問'),el('p','パック '+plan.code+' ／ 冊子セット '+plan.bookletCode),el('p','問題 '+(b.total?b.questionPages:0)+'ページ・解答 '+(b.total?b.answerPages:0)+'ページ'));
   const info=el('p',PACK_MODES[mode]+'：暗記カード '+c.rows.length+' / '+c.count+'枚（'+c.pages+'ページ）'+(c.rows.length?' ／ セット '+c.code:''));info.dataset.packCardSummary='';result.append(info);
   if(b.missing||c.missing)result.append(el('p','候補不足：冊子 '+b.missing+'問、暗記カード '+c.missing+'枚。対象外の問題で補いません。','hint'));
   if(mode!=='linked')result.append(el('p','暗記カードは別の復習セットです。冊子と同じ語とは限りません。','hint'));
  }catch{plan=null;result.replaceChildren(el('p','攻略パックの条件を確認できません。','error'));}
  for(const [id,b] of prints)b.disabled=!plan||(id==='cards'?!plan.cards.rows.length:!plan.booklet.total);
  shuffle.disabled=!plan?.booklet.total;
 }
 details.addEventListener('toggle',()=>{if(details.open&&!ready)refresh();});
 details.append(period,quantity,purpose,...(!state?[el('p','学習記録を読み込めないため冊子連動だけ使えます。既存記録は変更しません。','hint')]:[]),result,shuffle,el('h3','4. 同じ設定から教材を出力'),printGroup,status,el('p','出力は個別のA4印刷ページです。ガイドのパック番号・冊子番号・暗記カード番号を照合してください。紙の記録は保存されません。公式の合格・全範囲対応は保証しません。','hint'));
 s.append(details);return s;
}
