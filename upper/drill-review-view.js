import {el,action} from './practice-ui.js';
import {reviewPlan,orderedReview,reviewWarning} from './drill-review.js';
import {homophoneItems} from './homophones.js';
import {wordDrills} from './word-drills.js';
import {textItems} from './text-drills.js';
import {homophonePanel} from './homophone-view.js';
import {wordDrillPanel} from './word-drill-view.js';

export function reviewHub({pool,grade}){
 const host=el('div');
 function show(){
  const plan=reviewPlan(grade);
  const box=el('section',null,'panel'),title=el('h2','苦手の自動復習');
  box.append(title);
  host.replaceChildren(box);
  if(plan.error){box.append(el('p',reviewWarning,'error'));return;}
  box.append(el('p','間違えた問題をこの端末に保存します。正解したら1日後、次は3日後、さらに7日後に復習。最後の復習で正解すると完了です。'));
  const groups=[];
  function group(topic,label,items){
   const all=orderedReview(items,topic,plan.all);
   if(all.length)groups.push({topic,label,all,due:orderedReview(all,topic,plan.due)});
  }
  group('homophones','同音・同訓異字',homophoneItems(pool,grade));
  const relations=wordDrills(pool,grade,'relations');
  for(const kind of ['対義語','類義語'])group('relations',kind,relations.filter(q=>q.kind===kind));
  group('correction','誤字訂正',wordDrills(pool,grade,'correction'));
  for(const [topic,label] of [['proverbs','故事成語・ことわざ'],['classics','古典的文章'],['variants','旧字体・異体字']])group(topic,label,textItems(grade,topic));
  function start(group,items){
   const args={pool,grade,topic:group.topic,reviewItems:items,returnReview:()=>{show();focus();}};
   host.replaceChildren(group.topic==='homophones'?homophonePanel(args):wordDrillPanel(args));
   focus();
  }
  const next=groups.find(g=>g.due.length);
  if(next){
   const list=next.due.slice(0,10);
   box.append(action(next.label+'から復習する（'+list.length+'問）',()=>start(next,list),'learn-action'));
  }else box.append(el('p',groups.length?'今の復習は終わりです。':'苦手問題はまだありません。分野を選んで練習しましょう。','learn-note'));
  if(plan.next)box.append(el('p','次の復習予定　'+new Date(plan.next).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})));
  for(const g of groups){
   const block=el('div',null,'learn-note');
   block.append(el('strong',g.label+'　今の復習 '+g.due.length+'問 ／ 登録 '+g.all.length+'問'));
   const actions=el('div',null,'buttons');
   if(g.due.length)actions.append(action('期限の来た問題',()=>start(g,g.due)));
   actions.append(action('登録した全問',()=>start(g,g.all)));
   block.append(actions);box.append(block);
  }
 }
 function focus(){
  const h=host.querySelector('h2');
  h.tabIndex=-1;h.focus({preventScroll:true});h.scrollIntoView({block:'start'});
 }
 show();
 return host;
}
