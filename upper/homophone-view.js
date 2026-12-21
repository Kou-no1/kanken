import {prioritize,saveDrill,reviewPlan,reviewWarning} from './drill-review.js';
import {homophoneItems} from './homophones.js';

import {el,action,shuffle} from './practice-ui.js';

export function homophonePanel({pool,grade,topic='homophones',reviewItems,returnReview}){
 const items=homophoneItems(pool,grade);
 const section=el('section',null,'panel homophones');
 const title=el('h2','同音・同訓異字の使い分け');
 const body=el('div');
 section.append(title,body);
 function focus(node){
  node.tabIndex=-1;
  node.focus({preventScroll:true});
  node.scrollIntoView({block:'nearest'});
 }
 function menu(){
  const buttons=el('div',null,'learn-grid');
  body.replaceChildren(el('p','同じ読みの二つの語から、文に合う方を選びます。答えたら、二つの意味を比べてみましょう。'),buttons);
  body.append(el('p',reviewPlan(grade).error?reviewWarning:'苦手問題は級ごとにこの端末に保存します。期限の来た問題から優先して出題します。','hint'));
  if(!items.length){body.append(el('p','この級の教材を確認できません。再読み込みしてください。'));return;}
  const total=items.length/2;
  for(const n of new Set([6,12,total,items.length])){
   const b=action('',()=>{
    // 全問でも同じ読みの二問は前半と後半に分ける。
    const first=shuffle(items.filter((_,i)=>i%2===0).map((q,i)=>items[i*2+(Math.random()<.5?0:1)]));
    const second=first.map(q=>items.find(x=>x.word===q.other.word));
    const ordered=prioritize(first.concat(second),grade,topic);
    const seen=new Set();
    run((n<=total?ordered.filter(q=>!seen.has(q.reading)&&seen.add(q.reading)):ordered).slice(0,n));
   },'learn-choice');
   b.append(el('strong',n+'問'),el('small',n===items.length?'全組を両方の例文で':n===total?'全組から一問ずつ':'ランダムに短く練習'));
   buttons.append(b);
  }
  body.append(el('p','表記・読みはJMdict、例文・語釈は独自編集。カードや検定とは別の記録です。','hint'));
 }
 function reset(){if(returnReview)returnReview();else{menu();focus(title);}}
 function run(list){
  let index=0;
  const missed=[];
  function ask(){
   const q=list[index], heading=el('h3',(index+1)+' / '+list.length+' 問　文に合う表記は？');
   const sentence=el('p',null,'context-line'),[before,after]=q.line.split('＿');
   const gap=el('strong','〔'+q.reading+'〕');
   sentence.append(before,gap,after);
   const options=el('div',null,'learn-grid'),feedback=el('div');
   body.replaceChildren(heading,sentence,options,feedback,action(returnReview?'苦手リストへ':'問題数を選び直す',reset));
   let answered=false;
   function answer(selected){
    if(answered||!body.contains(options))return;
    answered=true;
    const ok=selected===q;
    if(!ok)missed.push(q);
    gap.textContent=q.word;
    options.remove();
    const result=el('h3',ok?'正解！　'+q.word:'選んだ語は「'+selected.word+'」。この文では「'+q.word+'」です。');
    feedback.append(result);
    const message=saveDrill(grade,topic,q,ok);
    if(message)feedback.append(el('p',message,'hint'));
    for(const item of [q,q.other]){
     const p=el('p',null,'learn-note');
     p.append(el('strong',item.word+'（'+item.reading+'）'),el('br'),item.note);
     feedback.append(p);
    }
    const source=el('details');
    source.append(el('summary','表記・読みの出典'));
    for(const item of [q,q.other])source.append(el('p',item.word+'　JMdict #'+item.card.sourceIds.join('、#'),'hint'));
    feedback.append(source,action(index+1===list.length?'結果を見る':'次の問題へ',()=>{
     if(!body.contains(feedback))return;
     index++;
     if(index<list.length)ask();else finish();
    },'learn-action'));
    focus(result);
   }
   for(const item of shuffle([q,q.other]))options.append(action(item.word,()=>answer(item),'word-choice'));
   focus(heading);
  }
  function finish(){
   const heading=el('h3',list.length+'問中 '+(list.length-missed.length)+'問正解');
   body.replaceChildren(heading);
   if(missed.length){
    body.append(action('間違えた'+missed.length+'問を解き直す',()=>run(shuffle(missed)),'learn-action'),el('h3','もう一度確かめる語'));
    for(const q of missed)body.append(el('p',q.line.replace('＿','【'+q.word+'】')+'　'+q.reading+' ／ '+q.note,'learn-note'));
   }else body.append(el('p','全問正解！　文に合わせて使い分けられました。'));
   body.append(action(returnReview?'苦手リストへ':'問題数を選び直す',reset));
   focus(heading);
  }
  ask();
 }
 if(reviewItems?.length)run(reviewItems);else menu();
 return section;
}
